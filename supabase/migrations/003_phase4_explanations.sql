-- Dream Trip Blender - Phase 4 Migration
-- Explanations cache & per-user rate limiting for the explain-trip Edge Function.

CREATE TABLE IF NOT EXISTS public.explanations_cache (
  cache_key text PRIMARY KEY,
  explanations jsonb NOT NULL,
  source text NOT NULL DEFAULT 'llm' CHECK (source IN ('llm', 'fallback')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.explain_rate_limits (
  user_id uuid NOT NULL,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, window_start)
);

-- Keep both tables locked down from direct browser access; Edge Function uses service role.
ALTER TABLE public.explanations_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explain_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_explain_rate_limit(
  p_user_id uuid,
  p_max_requests integer DEFAULT 20
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window timestamptz := date_trunc('hour', now());
  v_count integer;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.explain_rate_limits (user_id, window_start, request_count)
  VALUES (p_user_id, v_window, 1)
  ON CONFLICT (user_id, window_start)
  DO UPDATE SET request_count = public.explain_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_max_requests;
END;
$$;
