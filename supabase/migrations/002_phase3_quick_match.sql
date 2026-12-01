-- Dream Trip Blender - Phase 3 Migration
-- Quick Match queue, atomic find_match() with FOR UPDATE SKIP LOCKED,
-- similarity scoring, preset reactions (no free-text chat), RLS, and Realtime.

-- 1. TABLES
CREATE TABLE IF NOT EXISTS public.match_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  display_name text NOT NULL,
  preferences jsonb NOT NULL,
  mode text NOT NULL DEFAULT 'similar' CHECK (mode IN ('similar', 'opposite')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'matched', 'cancelled')),
  matched_room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  matched_room_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_queue_waiting
  ON public.match_queue (status, mode, created_at)
  WHERE status = 'waiting';

CREATE TABLE IF NOT EXISTS public.reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('A', 'B')),
  target_id text NOT NULL,
  reaction text NOT NULL CHECK (reaction IN ('like', 'love_it', 'not_for_me')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id, target_id)
);

-- 2. UPDATED_AT TRIGGERS
DROP TRIGGER IF EXISTS trg_match_queue_updated_at ON public.match_queue;
CREATE TRIGGER trg_match_queue_updated_at
  BEFORE UPDATE ON public.match_queue
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_reactions_updated_at ON public.reactions;
CREATE TRIGGER trg_reactions_updated_at
  BEFORE UPDATE ON public.reactions
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- 3. RLS & GRANTS
ALTER TABLE public.match_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_queue TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reactions TO authenticated;

DROP POLICY IF EXISTS "match_queue_own_select" ON public.match_queue;
CREATE POLICY "match_queue_own_select"
  ON public.match_queue
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "match_queue_own_insert" ON public.match_queue;
CREATE POLICY "match_queue_own_insert"
  ON public.match_queue
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "match_queue_own_update" ON public.match_queue;
CREATE POLICY "match_queue_own_update"
  ON public.match_queue
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "match_queue_own_delete" ON public.match_queue;
CREATE POLICY "match_queue_own_delete"
  ON public.match_queue
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "reactions_member_select" ON public.reactions;
CREATE POLICY "reactions_member_select"
  ON public.reactions
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

DROP POLICY IF EXISTS "reactions_member_insert" ON public.reactions;
CREATE POLICY "reactions_member_insert"
  ON public.reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_room_member(room_id) AND user_id = auth.uid());

DROP POLICY IF EXISTS "reactions_member_update" ON public.reactions;
CREATE POLICY "reactions_member_update"
  ON public.reactions
  FOR UPDATE
  TO authenticated
  USING (public.is_room_member(room_id) AND user_id = auth.uid())
  WITH CHECK (public.is_room_member(room_id) AND user_id = auth.uid());

DROP POLICY IF EXISTS "reactions_member_delete" ON public.reactions;
CREATE POLICY "reactions_member_delete"
  ON public.reactions
  FOR DELETE
  TO authenticated
  USING (public.is_room_member(room_id) AND user_id = auth.uid());

-- 4. SIMILARITY SCORING & ATOMIC MATCHMAKING
CREATE OR REPLACE FUNCTION public.jsonb_array_jaccard(p_a jsonb, p_b jsonb)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  WITH arr_a AS (
    SELECT DISTINCT value FROM jsonb_array_elements_text(COALESCE(p_a, '[]'::jsonb))
  ),
  arr_b AS (
    SELECT DISTINCT value FROM jsonb_array_elements_text(COALESCE(p_b, '[]'::jsonb))
  ),
  counts AS (
    SELECT
      (SELECT count(*) FROM arr_a) AS cnt_a,
      (SELECT count(*) FROM arr_b) AS cnt_b,
      (SELECT count(*) FROM (SELECT value FROM arr_a INTERSECT SELECT value FROM arr_b) i) AS inter_cnt,
      (SELECT count(*) FROM (SELECT value FROM arr_a UNION SELECT value FROM arr_b) u) AS union_cnt
  )
  SELECT CASE
    WHEN cnt_a = 0 AND cnt_b = 0 THEN 100.0
    WHEN cnt_a = 0 OR cnt_b = 0 THEN 50.0
    WHEN union_cnt = 0 THEN 0.0
    ELSE (inter_cnt::numeric / union_cnt::numeric) * 100.0
  END
  FROM counts;
$$;

CREATE OR REPLACE FUNCTION public.compute_queue_match_score(
  p_prefs_a jsonb,
  p_prefs_b jsonb,
  p_mode text
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_climate numeric;
  v_vibe numeric;
  v_budget_a numeric;
  v_budget_b numeric;
  v_budget numeric;
  v_similarity integer;
BEGIN
  v_climate := public.jsonb_array_jaccard(p_prefs_a->'climates', p_prefs_b->'climates');
  v_vibe := public.jsonb_array_jaccard(p_prefs_a->'vibes', p_prefs_b->'vibes');

  v_budget_a := GREATEST(0, COALESCE((p_prefs_a->>'budget')::numeric, 0));
  v_budget_b := GREATEST(0, COALESCE((p_prefs_b->>'budget')::numeric, 0));

  IF v_budget_a = 0 AND v_budget_b = 0 THEN
    v_budget := 100.0;
  ELSIF v_budget_a = 0 OR v_budget_b = 0 THEN
    v_budget := 0.0;
  ELSE
    v_budget := (LEAST(v_budget_a, v_budget_b) / GREATEST(v_budget_a, v_budget_b)) * 100.0;
  END IF;

  v_similarity := GREATEST(0, LEAST(100, round((v_climate + v_vibe + v_budget) / 3.0)::integer));

  IF p_mode = 'opposite' THEN
    RETURN 100 - v_similarity;
  END IF;

  RETURN v_similarity;
END;
$$;

CREATE OR REPLACE FUNCTION public.build_sections_json(p_prefs jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_build_object(
    'regionAndOrigin', (COALESCE(p_prefs->>'regionPreference', '') <> '' AND COALESCE(p_prefs->>'originCity', '') <> ''),
    'climate', (jsonb_array_length(COALESCE(p_prefs->'climates', '[]'::jsonb)) > 0),
    'budget', (COALESCE((p_prefs->>'budget')::numeric, 0) >= 10000),
    'vibes', (jsonb_array_length(COALESCE(p_prefs->'vibes', '[]'::jsonb)) > 0),
    'weightsAndLength', true
  );
$$;

CREATE OR REPLACE FUNCTION public.find_match(
  p_preferences jsonb,
  p_mode text DEFAULT 'similar',
  p_display_name text DEFAULT 'Swift Falcon',
  p_reset_timer boolean DEFAULT false
)
RETURNS TABLE (
  matched boolean,
  room_id uuid,
  room_code text,
  role text,
  match_score integer,
  partner_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_mode text := CASE WHEN p_mode = 'opposite' THEN 'opposite' ELSE 'similar' END;
  v_name text := COALESCE(NULLIF(trim(p_display_name), ''), 'Swift Falcon');
  v_self public.match_queue%ROWTYPE;
  v_partner public.match_queue%ROWTYPE;
  v_started_at timestamptz;
  v_elapsed numeric;
  v_threshold integer;
  v_best_score integer;
  v_room_id uuid;
  v_code text;
  v_attempts integer := 0;
  v_existing_role text;
  v_partner_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Anonymous sign-in required' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.match_queue (user_id, display_name, preferences, mode, status)
  VALUES (v_uid, v_name, p_preferences, v_mode, 'waiting')
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_self
  FROM public.match_queue q
  WHERE q.user_id = v_uid
  FOR UPDATE;

  -- If already matched by another waiting traveler before this poll ran, return the room immediately
  IF NOT p_reset_timer AND v_self.status = 'matched' AND v_self.matched_room_id IS NOT NULL AND v_self.matched_room_code IS NOT NULL THEN
    SELECT p.role INTO v_existing_role
    FROM public.participants p
    WHERE p.room_id = v_self.matched_room_id AND p.user_id = v_uid;

    SELECT p.display_name INTO v_partner_name
    FROM public.participants p
    WHERE p.room_id = v_self.matched_room_id AND p.user_id <> v_uid
    LIMIT 1;

    RETURN QUERY SELECT
      true,
      v_self.matched_room_id,
      v_self.matched_room_code,
      COALESCE(v_existing_role, 'B'),
      100,
      COALESCE(v_partner_name, 'Travel Partner');
    RETURN;
  END IF;

  IF p_reset_timer OR v_self.status <> 'waiting' OR v_self.mode <> v_mode THEN
    v_started_at := now();
  ELSE
    v_started_at := v_self.created_at;
  END IF;

  UPDATE public.match_queue
  SET display_name = v_name,
      preferences = p_preferences,
      mode = v_mode,
      status = 'waiting',
      matched_room_id = NULL,
      matched_room_code = NULL,
      created_at = v_started_at,
      updated_at = now()
  WHERE user_id = v_uid;

  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_started_at)));
  v_threshold := CASE
    WHEN v_elapsed < 15 THEN 70
    WHEN v_elapsed < 30 THEN 50
    WHEN v_elapsed < 45 THEN 30
    ELSE 0
  END;

  SELECT q.* INTO v_partner
  FROM public.match_queue q
  WHERE q.user_id <> v_uid
    AND q.status = 'waiting'
    AND q.mode = v_mode
    AND q.updated_at > now() - interval '90 seconds'
    AND (
      COALESCE(q.preferences->>'regionPreference', 'both') = 'both'
      OR COALESCE(p_preferences->>'regionPreference', 'both') = 'both'
      OR q.preferences->>'regionPreference' = p_preferences->>'regionPreference'
    )
    AND public.compute_queue_match_score(p_preferences, q.preferences, v_mode) >= v_threshold
  ORDER BY public.compute_queue_match_score(p_preferences, q.preferences, v_mode) DESC, q.created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF v_partner.id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::text, NULL::text, 0, NULL::text;
    RETURN;
  END IF;

  v_best_score := public.compute_queue_match_score(p_preferences, v_partner.preferences, v_mode);

  LOOP
    v_attempts := v_attempts + 1;
    v_code := public.generate_trip_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.code = v_code);
    IF v_attempts >= 15 THEN
      RAISE EXCEPTION 'CODE_GENERATION_FAILED' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  INSERT INTO public.rooms (code)
  VALUES (v_code)
  RETURNING id INTO v_room_id;

  INSERT INTO public.participants (room_id, user_id, role, display_name)
  VALUES
    (v_room_id, v_uid, 'A', v_name),
    (v_room_id, v_partner.user_id, 'B', v_partner.display_name);

  INSERT INTO public.preferences (room_id, user_id, role, data, is_ready, completed_sections)
  VALUES
    (v_room_id, v_uid, 'A', p_preferences, true, public.build_sections_json(p_preferences)),
    (v_room_id, v_partner.user_id, 'B', v_partner.preferences, true, public.build_sections_json(v_partner.preferences));

  UPDATE public.match_queue
  SET status = 'matched',
      matched_room_id = v_room_id,
      matched_room_code = v_code,
      updated_at = now()
  WHERE user_id IN (v_uid, v_partner.user_id);

  RETURN QUERY SELECT true, v_room_id, v_code, 'A'::text, v_best_score, v_partner.display_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_match()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.match_queue
  SET status = 'cancelled',
      matched_room_id = NULL,
      matched_room_code = NULL,
      updated_at = now()
  WHERE user_id = v_uid
    AND status = 'waiting';
END;
$$;

GRANT EXECUTE ON FUNCTION public.find_match(jsonb, text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_match() TO authenticated;

-- 5. REALTIME PUBLICATION
ALTER TABLE public.match_queue REPLICA IDENTITY FULL;
ALTER TABLE public.reactions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'match_queue'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.match_queue;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'reactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reactions;
  END IF;
END;
$$;
