-- Dream Trip Blender - Phase 2 Initial Migration
-- Tables, RLS, Max-2 participant trigger, Safe RPCs, Realtime, and Destinations seed

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. TABLES
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  chosen_destination_id text,
  scoring_mode text NOT NULL DEFAULT 'average' CHECK (scoring_mode IN ('average', 'no_one_unhappy')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('A', 'B')),
  display_name text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, role)
);

CREATE TABLE IF NOT EXISTS public.preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('A', 'B')),
  data jsonb NOT NULL,
  is_ready boolean NOT NULL DEFAULT false,
  completed_sections jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, role)
);

CREATE TABLE IF NOT EXISTS public.destinations (
  id text PRIMARY KEY,
  name text NOT NULL,
  country text NOT NULL,
  region text NOT NULL CHECK (region IN ('india', 'international')),
  climate text NOT NULL CHECK (climate IN ('cold', 'mild', 'warm', 'hot')),
  avg_daily_cost integer NOT NULL,
  flight_cost_estimate integer NOT NULL,
  flight_hours numeric NOT NULL,
  vibes jsonb NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  best_months jsonb NOT NULL,
  visa_note text,
  activities jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.itineraries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL UNIQUE REFERENCES public.rooms(id) ON DELETE CASCADE,
  destination_id text,
  days jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  reporter_user_id uuid NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. UPDATED_AT & MAX 2 PARTICIPANTS TRIGGER
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_preferences_updated_at ON public.preferences;
CREATE TRIGGER trg_preferences_updated_at
  BEFORE UPDATE ON public.preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_itineraries_updated_at ON public.itineraries;
CREATE TRIGGER trg_itineraries_updated_at
  BEFORE UPDATE ON public.itineraries
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_max_two_participants()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_count integer;
BEGIN
  PERFORM 1 FROM public.rooms WHERE id = NEW.room_id FOR UPDATE;

  SELECT COUNT(*) INTO current_count
  FROM public.participants
  WHERE room_id = NEW.room_id;

  IF current_count >= 2 THEN
    RAISE EXCEPTION 'ROOM_FULL: Room already has maximum 2 participants'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_max_two_participants ON public.participants;
CREATE TRIGGER trg_max_two_participants
  BEFORE INSERT ON public.participants
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_two_participants();

-- 3. RLS HELPER & POLICIES
CREATE OR REPLACE FUNCTION public.is_room_member(p_room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.participants
    WHERE room_id = p_room_id
      AND user_id = auth.uid()
  );
$$;

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itineraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Table-level grants (RLS still enforces per-row access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.destinations TO anon, authenticated;
GRANT SELECT, UPDATE ON public.rooms TO authenticated;
GRANT SELECT, DELETE ON public.participants TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.itineraries TO authenticated;
GRANT SELECT, INSERT ON public.reports TO authenticated;

-- Destinations: readable by anyone signed in (including anonymous auth) or anon
DROP POLICY IF EXISTS "destinations_select_all" ON public.destinations;
CREATE POLICY "destinations_select_all"
  ON public.destinations
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Rooms: only members can read or update their room
DROP POLICY IF EXISTS "rooms_member_select" ON public.rooms;
CREATE POLICY "rooms_member_select"
  ON public.rooms
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(id));

DROP POLICY IF EXISTS "rooms_member_update" ON public.rooms;
CREATE POLICY "rooms_member_update"
  ON public.rooms
  FOR UPDATE
  TO authenticated
  USING (public.is_room_member(id))
  WITH CHECK (public.is_room_member(id));

-- Participants: members can read participants in their room, and leave (delete self)
DROP POLICY IF EXISTS "participants_member_select" ON public.participants;
CREATE POLICY "participants_member_select"
  ON public.participants
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

DROP POLICY IF EXISTS "participants_delete_self" ON public.participants;
CREATE POLICY "participants_delete_self"
  ON public.participants
  FOR DELETE
  TO authenticated
  USING (public.is_room_member(room_id) AND user_id = auth.uid());

-- Preferences: members can read room preferences; each user writes only their own row
DROP POLICY IF EXISTS "preferences_member_select" ON public.preferences;
CREATE POLICY "preferences_member_select"
  ON public.preferences
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

DROP POLICY IF EXISTS "preferences_insert_own" ON public.preferences;
CREATE POLICY "preferences_insert_own"
  ON public.preferences
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_room_member(room_id) AND user_id = auth.uid());

DROP POLICY IF EXISTS "preferences_update_own" ON public.preferences;
CREATE POLICY "preferences_update_own"
  ON public.preferences
  FOR UPDATE
  TO authenticated
  USING (public.is_room_member(room_id) AND user_id = auth.uid())
  WITH CHECK (public.is_room_member(room_id) AND user_id = auth.uid());

-- Itineraries: members can read, insert, and update shared room itinerary
DROP POLICY IF EXISTS "itineraries_member_select" ON public.itineraries;
CREATE POLICY "itineraries_member_select"
  ON public.itineraries
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id));

DROP POLICY IF EXISTS "itineraries_member_insert" ON public.itineraries;
CREATE POLICY "itineraries_member_insert"
  ON public.itineraries
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_room_member(room_id));

DROP POLICY IF EXISTS "itineraries_member_update" ON public.itineraries;
CREATE POLICY "itineraries_member_update"
  ON public.itineraries
  FOR UPDATE
  TO authenticated
  USING (public.is_room_member(room_id))
  WITH CHECK (public.is_room_member(room_id));

-- Reports: members can insert/read their own reports in the room
DROP POLICY IF EXISTS "reports_insert_own" ON public.reports;
CREATE POLICY "reports_insert_own"
  ON public.reports
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_room_member(room_id) AND reporter_user_id = auth.uid());

DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
CREATE POLICY "reports_select_own"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING (public.is_room_member(room_id) AND reporter_user_id = auth.uid());

-- 4. SAFE ROOM CREATION / JOIN / LEAVE RPCS
CREATE OR REPLACE FUNCTION public.generate_trip_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  hex_str text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  result text := 'TRIP-';
  i integer;
  byte_val integer;
BEGIN
  FOR i IN 0..5 LOOP
    byte_val := ('x' || substr(hex_str, i * 2 + 1, 2))::bit(8)::int;
    result := result || substr(alphabet, (byte_val % length(alphabet)) + 1, 1);
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_room_with_participant(p_display_name text)
RETURNS TABLE (room_id uuid, code text, role text, display_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
  v_room_id uuid;
  v_attempts integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Anonymous sign-in required' USING ERRCODE = 'P0001';
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    v_code := public.generate_trip_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.rooms r WHERE r.code = v_code);
    IF v_attempts >= 15 THEN
      RAISE EXCEPTION 'CODE_GENERATION_FAILED: Could not generate unique code' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  INSERT INTO public.rooms (code)
  VALUES (v_code)
  RETURNING id INTO v_room_id;

  INSERT INTO public.participants (room_id, user_id, role, display_name)
  VALUES (v_room_id, v_uid, 'A', COALESCE(NULLIF(trim(p_display_name), ''), 'Swift Falcon'));

  RETURN QUERY SELECT v_room_id, v_code, 'A'::text, COALESCE(NULLIF(trim(p_display_name), ''), 'Swift Falcon');
END;
$$;

CREATE OR REPLACE FUNCTION public.join_room_by_code(p_code text, p_display_name text)
RETURNS TABLE (room_id uuid, code text, role text, display_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_norm_code text := upper(trim(p_code));
  v_room_id uuid;
  v_existing_role text;
  v_existing_name text;
  v_target_role text;
  v_has_a boolean;
  v_has_b boolean;
  v_clean_name text := COALESCE(NULLIF(trim(p_display_name), ''), 'Coastal Otter');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Anonymous sign-in required' USING ERRCODE = 'P0001';
  END IF;

  SELECT r.id INTO v_room_id
  FROM public.rooms r
  WHERE r.code = v_norm_code
  FOR UPDATE;

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_CODE: No trip found for code %', v_norm_code USING ERRCODE = 'P0001';
  END IF;

  -- Allow seamless rejoin if this user already belongs to the room
  SELECT p.role, p.display_name INTO v_existing_role, v_existing_name
  FROM public.participants p
  WHERE p.room_id = v_room_id AND p.user_id = v_uid;

  IF v_existing_role IS NOT NULL THEN
    RETURN QUERY SELECT v_room_id, v_norm_code, v_existing_role, v_existing_name;
    RETURN;
  END IF;

  SELECT EXISTS(SELECT 1 FROM public.participants p WHERE p.room_id = v_room_id AND p.role = 'A'),
         EXISTS(SELECT 1 FROM public.participants p WHERE p.room_id = v_room_id AND p.role = 'B')
  INTO v_has_a, v_has_b;

  IF NOT v_has_a THEN
    v_target_role := 'A';
  ELSIF NOT v_has_b THEN
    v_target_role := 'B';
  ELSE
    RAISE EXCEPTION 'ROOM_FULL: Room already has 2 participants' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.participants (room_id, user_id, role, display_name)
  VALUES (v_room_id, v_uid, v_target_role, v_clean_name);

  RETURN QUERY SELECT v_room_id, v_norm_code, v_target_role, v_clean_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_room(p_room_id uuid)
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

  DELETE FROM public.preferences
  WHERE room_id = p_room_id AND user_id = v_uid;

  DELETE FROM public.participants
  WHERE room_id = p_room_id AND user_id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_room_with_participant(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_room_by_code(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_room(uuid) TO authenticated;

-- 5. REALTIME PUBLICATION
ALTER TABLE public.rooms REPLICA IDENTITY FULL;
ALTER TABLE public.participants REPLICA IDENTITY FULL;
ALTER TABLE public.preferences REPLICA IDENTITY FULL;
ALTER TABLE public.itineraries REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.participants;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'preferences'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.preferences;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'itineraries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.itineraries;
  END IF;
END;
$$;

-- 6. SEED DATA (30 Destinations)
INSERT INTO public.destinations (
  id, name, country, region, climate, avg_daily_cost,
  flight_cost_estimate, flight_hours, vibes, lat, lng,
  best_months, visa_note, activities
)
VALUES
('manali', 'Manali', 'India', 'india', 'cold', 3800, 8500, 2.5, '["mountains","adventure","nature","relaxation"]'::jsonb, 32.2432, 77.1892, '["Mar","Apr","May","Jun","Oct","Dec"]'::jsonb, NULL, '[{"id":"man-1","name":"Solang Valley paragliding & zorbing","vibe":"adventure","cost":2800},{"id":"man-2","name":"Atal Tunnel to Sissu waterfall drive","vibe":"mountains","cost":1800},{"id":"man-3","name":"Old Manali riverside cafe & bakery hop","vibe":"food","cost":1100},{"id":"man-4","name":"Jogini Falls pine forest trek","vibe":"nature","cost":400},{"id":"man-5","name":"Hadimba Devi cedar temple heritage walk","vibe":"culture","cost":200},{"id":"man-6","name":"Vashisht hot water springs & spa soak","vibe":"relaxation","cost":600},{"id":"man-7","name":"Hampta Pass scenic ridge day hike","vibe":"mountains","cost":2200},{"id":"man-8","name":"Mall Road & Old Manali acoustic lounge evening","vibe":"nightlife","cost":1400}]'::jsonb),
('leh-ladakh', 'Leh-Ladakh', 'India', 'india', 'cold', 4600, 12500, 2.5, '["mountains","adventure","nature","culture"]'::jsonb, 34.1526, 77.5771, '["May","Jun","Jul","Aug","Sep"]'::jsonb, NULL, '[{"id":"leh-1","name":"Pangong Tso high-altitude lake excursion","vibe":"nature","cost":3500},{"id":"leh-2","name":"Khardung La pass & Nubra Valley camel dunes","vibe":"mountains","cost":4200},{"id":"leh-3","name":"Thiksey & Hemis Buddhist monastery morning","vibe":"culture","cost":600},{"id":"leh-4","name":"Zanskar Sangam white-water rafting","vibe":"adventure","cost":2400},{"id":"leh-5","name":"Shanti Stupa golden hour meditation","vibe":"relaxation","cost":200},{"id":"leh-6","name":"Ladakhi thukpa, skyu & butter tea tasting","vibe":"food","cost":900},{"id":"leh-7","name":"Magnetic Hill & Hall of Fame heritage trail","vibe":"city","cost":500},{"id":"leh-8","name":"Turtuk village apricot orchard walk","vibe":"nature","cost":1200}]'::jsonb),
('goa', 'Goa', 'India', 'india', 'warm', 4800, 8000, 2.2, '["beaches","nightlife","food","relaxation"]'::jsonb, 15.2993, 74.124, '["Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"goa-1","name":"Palolem & Agonda golden cove beach chill","vibe":"beaches","cost":800},{"id":"goa-2","name":"Anjuna & Vagator cliffside sunset party","vibe":"nightlife","cost":2200},{"id":"goa-3","name":"Fontainhas Latin Quarter & Old Goa churches","vibe":"culture","cost":700},{"id":"goa-4","name":"Goan fish thali, vindaloo & feni tasting","vibe":"food","cost":1500},{"id":"goa-5","name":"Dudhsagar Falls jeep & spice plantation trail","vibe":"nature","cost":2600},{"id":"goa-6","name":"Grande Island snorkeling & dolphin cruise","vibe":"adventure","cost":2200},{"id":"goa-7","name":"Ashwem beachfront yoga & Ayurvedic massage","vibe":"relaxation","cost":1800},{"id":"goa-8","name":"Chapora Fort sunset coastal viewpoint","vibe":"beaches","cost":200}]'::jsonb),
('jaipur', 'Jaipur', 'India', 'india', 'hot', 4200, 7000, 1.8, '["culture","food","city","relaxation"]'::jsonb, 26.9124, 75.7873, '["Oct","Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"jai-1","name":"Amber Fort & Sheesh Mahal royal tour","vibe":"culture","cost":1200},{"id":"jai-2","name":"Nahargarh Fort sunset overlook & ridge walk","vibe":"mountains","cost":500},{"id":"jai-3","name":"Johari Bazaar & dal baati churma food walk","vibe":"food","cost":1300},{"id":"jai-4","name":"Hawa Mahal & City Palace heritage stroll","vibe":"city","cost":1000},{"id":"jai-5","name":"Hot air balloon ride over Aravalli forts","vibe":"adventure","cost":8500},{"id":"jai-6","name":"Heritage haveli courtyard high tea & spa","vibe":"relaxation","cost":2000},{"id":"jai-7","name":"Jhalana leopard reserve morning safari","vibe":"nature","cost":2800},{"id":"jai-8","name":"C-Scheme rooftop craft cocktail evening","vibe":"nightlife","cost":1800}]'::jsonb),
('udaipur', 'Udaipur', 'India', 'india', 'warm', 4900, 8200, 2, '["culture","relaxation","food","city"]'::jsonb, 24.5854, 73.7125, '["Oct","Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"uda-1","name":"Lake Pichola sunset boat cruise past Jag Mandir","vibe":"relaxation","cost":1200},{"id":"uda-2","name":"City Palace museum & Bagore Ki Haveli dance","vibe":"culture","cost":900},{"id":"uda-3","name":"Karni Mata ropeway & Sajjangarh Monsoon Palace","vibe":"mountains","cost":700},{"id":"uda-4","name":"Lakeside Rajasthani thali & rooftop dinner","vibe":"food","cost":1600},{"id":"uda-5","name":"Fateh Sagar promenade & Old City cycle tour","vibe":"city","cost":900},{"id":"uda-6","name":"Badi Lake Bahubali Hills sunrise trek","vibe":"nature","cost":400},{"id":"uda-7","name":"Kumbhalgarh Fort day trip & zip-lining","vibe":"adventure","cost":2400},{"id":"uda-8","name":"Ambrai Ghat candlelit lakefront lounge","vibe":"nightlife","cost":1500}]'::jsonb),
('rishikesh', 'Rishikesh', 'India', 'india', 'mild', 3100, 7200, 1.5, '["adventure","nature","relaxation","mountains"]'::jsonb, 30.0869, 78.2676, '["Feb","Mar","Apr","Sep","Oct","Nov"]'::jsonb, NULL, '[{"id":"ris-1","name":"Shivpuri to Lakshman Jhula river rafting","vibe":"adventure","cost":1500},{"id":"ris-2","name":"Triveni Ghat evening Ganga Aarti ceremony","vibe":"culture","cost":100},{"id":"ris-3","name":"Sunrise riverside hatha yoga & sound bath","vibe":"relaxation","cost":900},{"id":"ris-4","name":"Neer Garh waterfall & Shivalik hill hike","vibe":"mountains","cost":400},{"id":"ris-5","name":"Rajaji National Park jungle safari","vibe":"nature","cost":2200},{"id":"ris-6","name":"Tapovan organic cafe & Garhwali food trail","vibe":"food","cost":850},{"id":"ris-7","name":"Giant cliff swing & bungee jump at Mohan Chatti","vibe":"adventure","cost":3800},{"id":"ris-8","name":"Beatles Ashram street art & forest walk","vibe":"culture","cost":600}]'::jsonb),
('alleppey', 'Alleppey', 'India', 'india', 'warm', 4400, 9200, 2.8, '["relaxation","nature","beaches","food"]'::jsonb, 9.4981, 76.3388, '["Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"all-1","name":"Vembanad backwaters private houseboat cruise","vibe":"relaxation","cost":4500},{"id":"all-2","name":"Marari Beach golden sand & palm hammock day","vibe":"beaches","cost":600},{"id":"all-3","name":"Narrow canal sunrise shikara kayak paddle","vibe":"nature","cost":1200},{"id":"all-4","name":"Kerala appam, karimeen pollichathu & toddy feast","vibe":"food","cost":1100},{"id":"all-5","name":"Authentic Panchakarma Ayurvedic oil massage","vibe":"relaxation","cost":2200},{"id":"all-6","name":"Kuttanad paddy field & coir village walk","vibe":"culture","cost":500},{"id":"all-7","name":"Alappuzha lighthouse & pier sunset walk","vibe":"beaches","cost":200},{"id":"all-8","name":"Kumarakom bird sanctuary morning boat ride","vibe":"nature","cost":1000}]'::jsonb),
('munnar', 'Munnar', 'India', 'india', 'mild', 3700, 9200, 2.8, '["mountains","nature","relaxation","adventure"]'::jsonb, 10.0889, 77.0595, '["Sep","Oct","Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"mun-1","name":"Kolukkumalai world’s highest tea estate sunrise","vibe":"mountains","cost":1800},{"id":"mun-2","name":"Eravikulam National Park Nilgiri tahr trail","vibe":"nature","cost":750},{"id":"mun-3","name":"Top Station & Kundala misty ridge trek","vibe":"mountains","cost":600},{"id":"mun-4","name":"Tea tasting & spice plantation heritage tour","vibe":"food","cost":700},{"id":"mun-5","name":"Mattupetty Dam speed boat & mountain zip-line","vibe":"adventure","cost":1200},{"id":"mun-6","name":"Cardamom hill spa & misty balcony unwind","vibe":"relaxation","cost":1900},{"id":"mun-7","name":"Attukad & Lakkam cascading waterfalls visit","vibe":"nature","cost":400},{"id":"mun-8","name":"Kalaripayattu martial arts & Kathakali evening","vibe":"culture","cost":600}]'::jsonb),
('andaman', 'Andaman (Havelock)', 'India', 'india', 'warm', 5500, 16500, 4.5, '["beaches","nature","adventure","relaxation"]'::jsonb, 11.9761, 92.9876, '["Nov","Dec","Jan","Feb","Mar","Apr"]'::jsonb, NULL, '[{"id":"and-1","name":"Radhanagar Beach crystal sunset swim","vibe":"beaches","cost":300},{"id":"and-2","name":"Nemo Reef introductory scuba diving session","vibe":"adventure","cost":4200},{"id":"and-3","name":"Elephant Beach sea walk & coral snorkeling","vibe":"beaches","cost":1800},{"id":"and-4","name":"Bioluminescent night mangrove kayaking","vibe":"nature","cost":2800},{"id":"and-5","name":"Kalapathar turquoise shore morning lounge","vibe":"relaxation","cost":400},{"id":"and-6","name":"Fresh Andaman grilled lobster & seafood dinner","vibe":"food","cost":1800},{"id":"and-7","name":"Cellular Jail light & sound heritage show","vibe":"culture","cost":500},{"id":"and-8","name":"Neil Island natural rock bridge tide-pool walk","vibe":"nature","cost":1500}]'::jsonb),
('darjeeling', 'Darjeeling', 'India', 'india', 'cold', 3400, 9800, 2.5, '["mountains","culture","nature","food"]'::jsonb, 27.041, 88.2663, '["Mar","Apr","May","Oct","Nov","Dec"]'::jsonb, NULL, '[{"id":"dar-1","name":"Tiger Hill Kanchenjunga sunrise panorama","vibe":"mountains","cost":800},{"id":"dar-2","name":"UNESCO Himalayan Toy Train Batasia Loop ride","vibe":"culture","cost":1500},{"id":"dar-3","name":"Happy Valley first-flush Darjeeling tea tasting","vibe":"food","cost":650},{"id":"dar-4","name":"Sandakphu ridge day hike & rhododendron forest","vibe":"mountains","cost":1800},{"id":"dar-5","name":"Padmaja Naidu Himalayan wildlife & nature park","vibe":"nature","cost":400},{"id":"dar-6","name":"Keventers & Glenary’s heritage breakfast & momos","vibe":"food","cost":900},{"id":"dar-7","name":"Peace Pagoda & Ghoom Monastery quiet morning","vibe":"relaxation","cost":250},{"id":"dar-8","name":"Teesta River valley rafting excursion","vibe":"adventure","cost":2100}]'::jsonb),
('varanasi', 'Varanasi', 'India', 'india', 'hot', 3000, 7500, 1.8, '["culture","food","city","relaxation"]'::jsonb, 25.3176, 82.9739, '["Oct","Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"var-1","name":"Subah-e-Banaras sunrise boat ride along ghats","vibe":"culture","cost":700},{"id":"var-2","name":"Dashashwamedh Ghat evening Ganga Aarti","vibe":"culture","cost":200},{"id":"var-3","name":"Kachori sabzi, malaiyyo & Banarasi chaat walk","vibe":"food","cost":800},{"id":"var-4","name":"Sarnath Buddhist stupa & museum excursion","vibe":"culture","cost":600},{"id":"var-5","name":"Ramnagar Fort & riverside heritage walk","vibe":"city","cost":450},{"id":"var-6","name":"Banarasi silk handloom weaver studio visit","vibe":"city","cost":500},{"id":"var-7","name":"Classical sitar concert & ghat sunset meditation","vibe":"relaxation","cost":900},{"id":"var-8","name":"Chunar sandstone cliff & Vindhya waterfall trip","vibe":"nature","cost":1400}]'::jsonb),
('shimla', 'Shimla', 'India', 'india', 'cold', 3600, 7600, 1.8, '["mountains","relaxation","nature","city"]'::jsonb, 31.1048, 77.1734, '["Mar","Apr","May","Jun","Dec","Jan"]'::jsonb, NULL, '[{"id":"shi-1","name":"Kalka-Shimla scenic toy train mountain ride","vibe":"mountains","cost":900},{"id":"shi-2","name":"The Ridge & Mall Road colonial heritage walk","vibe":"city","cost":300},{"id":"shi-3","name":"Kufri & Mashobra cedar forest trail walk","vibe":"nature","cost":800},{"id":"shi-4","name":"Jakhoo Hill summit temple & pine hike","vibe":"mountains","cost":300},{"id":"shi-5","name":"Wildflower Hall cedar spa & mountain high tea","vibe":"relaxation","cost":2800},{"id":"shi-6","name":"Himachali siddu, madra & bakery tasting","vibe":"food","cost":950},{"id":"shi-7","name":"Tattapani river rafting & sulfur hot springs","vibe":"adventure","cost":1900},{"id":"shi-8","name":"Viceregal Lodge botanical gardens tour","vibe":"culture","cost":400}]'::jsonb),
('coorg', 'Coorg', 'India', 'india', 'mild', 4100, 8800, 2.5, '["nature","mountains","relaxation","food"]'::jsonb, 12.3375, 75.8069, '["Oct","Nov","Dec","Jan","Feb","Mar"]'::jsonb, NULL, '[{"id":"coo-1","name":"Coffee & cardamom estate guided plantation walk","vibe":"nature","cost":700},{"id":"coo-2","name":"Tadiandamol Western Ghats peak trek","vibe":"mountains","cost":1100},{"id":"coo-3","name":"Abbey Falls & Raja’s Seat misty sunset","vibe":"nature","cost":400},{"id":"coo-4","name":"Kodava pandi curry, akki roti & filter coffee feast","vibe":"food","cost":1000},{"id":"coo-5","name":"Barapole river white-water rafting","vibe":"adventure","cost":1800},{"id":"coo-6","name":"Namdroling Golden Temple Tibetan monastery","vibe":"culture","cost":300},{"id":"coo-7","name":"Rainforest cottage bonfire & spa afternoon","vibe":"relaxation","cost":2100},{"id":"coo-8","name":"Dubare riverside elephant camp visit","vibe":"nature","cost":900}]'::jsonb),
('hampi', 'Hampi', 'India', 'india', 'hot', 2900, 8400, 2.3, '["culture","adventure","nature","relaxation"]'::jsonb, 15.335, 76.46, '["Oct","Nov","Dec","Jan","Feb"]'::jsonb, NULL, '[{"id":"ham-1","name":"Vittala Temple stone chariot & musical pillars","vibe":"culture","cost":600},{"id":"ham-2","name":"Matanga Hill sunrise boulder scramble","vibe":"mountains","cost":200},{"id":"ham-3","name":"Tungabhadra River coracle boat float","vibe":"relaxation","cost":500},{"id":"ham-4","name":"Hampi boulder-strewn rock climbing session","vibe":"adventure","cost":1800},{"id":"ham-5","name":"Hippie Island paddy fields sunset cycle ride","vibe":"nature","cost":550},{"id":"ham-6","name":"Virupaksha Temple & Royal Enclosure heritage walk","vibe":"culture","cost":400},{"id":"ham-7","name":"Sanapur lakeside cliffside cafe & thali dinner","vibe":"food","cost":800},{"id":"ham-8","name":"Daroji sloth bear sanctuary afternoon safari","vibe":"nature","cost":1200}]'::jsonb),
('spiti-valley', 'Spiti Valley', 'India', 'india', 'cold', 3500, 10500, 2.5, '["mountains","adventure","nature","culture"]'::jsonb, 32.2461, 78.0349, '["Jun","Jul","Aug","Sep","Oct"]'::jsonb, NULL, '[{"id":"spi-1","name":"Key Monastery cliffside meditation & tea","vibe":"culture","cost":300},{"id":"spi-2","name":"Chandratal Moon Lake high-altitude camp","vibe":"nature","cost":2600},{"id":"spi-3","name":"Langza fossil village & Komic sky road trek","vibe":"mountains","cost":1200},{"id":"spi-4","name":"Pin Valley National Park alpine expedition","vibe":"adventure","cost":2200},{"id":"spi-5","name":"Hikkim world’s highest post office postcard stop","vibe":"culture","cost":250},{"id":"spi-6","name":"Spitian seabuckthorn tea & homestay momos","vibe":"food","cost":750},{"id":"spi-7","name":"Chicham Bridge gorge & Milky Way stargazing","vibe":"nature","cost":600},{"id":"spi-8","name":"Tabo thousand-year mud monastery quiet afternoon","vibe":"relaxation","cost":400}]'::jsonb),
('bali', 'Bali', 'Indonesia', 'international', 'hot', 5800, 34000, 7.5, '["beaches","relaxation","culture","nature","food"]'::jsonb, -8.4095, 115.1889, '["Apr","May","Jun","Jul","Aug","Sep"]'::jsonb, 'Indian passport: Visa on Arrival (~₹2,700) or e-VOA; passport valid 6+ months.', '[{"id":"bali-1","name":"Uluwatu cliffside beach & beginner surf","vibe":"beaches","cost":2400},{"id":"bali-2","name":"Tegallalang rice terrace sunrise walk","vibe":"nature","cost":900},{"id":"bali-3","name":"Tirta Empul water temple purification","vibe":"culture","cost":1200},{"id":"bali-4","name":"Ubud flower bath & Balinese jungle spa","vibe":"relaxation","cost":3400},{"id":"bali-5","name":"Jimbaran Bay grilled seafood sunset dinner","vibe":"food","cost":2600},{"id":"bali-6","name":"Mount Batur volcano sunrise trek","vibe":"adventure","cost":3800},{"id":"bali-7","name":"Canggu & Seminyak beachfront sunset club","vibe":"nightlife","cost":3200},{"id":"bali-8","name":"Nusa Penida Kelingking cliff & snorkel trip","vibe":"beaches","cost":4500}]'::jsonb),
('phuket', 'Phuket', 'Thailand', 'international', 'hot', 5400, 24000, 4.5, '["beaches","nightlife","adventure","relaxation","food"]'::jsonb, 7.8804, 98.3923, '["Nov","Dec","Jan","Feb","Mar"]'::jsonb, 'Indian passport: Visa-free / Digital Arrival Card entry for short tourism stays; passport valid 6+ months.', '[{"id":"phu-1","name":"Phi Phi & Maya Bay speedboat island hop","vibe":"beaches","cost":4200},{"id":"phu-2","name":"Phang Nga Bay limestone sea kayaking","vibe":"adventure","cost":3600},{"id":"phu-3","name":"Kata & Nai Harn turquoise beach chill day","vibe":"relaxation","cost":900},{"id":"phu-4","name":"Old Phuket Town Sino-Portuguese & street food","vibe":"food","cost":1500},{"id":"phu-5","name":"Bangla Road & Kamala beach club night","vibe":"nightlife","cost":2800},{"id":"phu-6","name":"Big Buddha hilltop & Wat Chalong visit","vibe":"culture","cost":800},{"id":"phu-7","name":"Sirinat coastal rainforest & turtle trail","vibe":"nature","cost":1100},{"id":"phu-8","name":"Thai aromatic oil massage & sunset foot spa","vibe":"relaxation","cost":1600}]'::jsonb),
('dubai', 'Dubai', 'UAE', 'international', 'hot', 9500, 23000, 3.5, '["city","nightlife","adventure","food","beaches"]'::jsonb, 25.2048, 55.2708, '["Nov","Dec","Jan","Feb","Mar"]'::jsonb, 'Indian passport: Pre-arranged UAE tourist e-Visa required (or VOA with valid US/UK/EU visa).', '[{"id":"dub-1","name":"Burj Khalifa At The Top & Dubai Fountain show","vibe":"city","cost":4500},{"id":"dub-2","name":"Red dunes 4x4 desert safari & BBQ camp","vibe":"adventure","cost":4200},{"id":"dub-3","name":"JBR & Kite Beach turquoise swim afternoon","vibe":"beaches","cost":1000},{"id":"dub-4","name":"Al Fahidi Old Dubai abra boat & spice souk","vibe":"culture","cost":1200},{"id":"dub-5","name":"Dubai Marina dhow dinner cruise & skyline bars","vibe":"nightlife","cost":4800},{"id":"dub-6","name":"Shawarma, mandi & Levantine culinary tour","vibe":"food","cost":2500},{"id":"dub-7","name":"Talise luxury beachfront spa retreat","vibe":"relaxation","cost":5500},{"id":"dub-8","name":"Hatta mountain kayak & wadi hike day trip","vibe":"mountains","cost":3900}]'::jsonb),
('singapore', 'Singapore', 'Singapore', 'international', 'hot', 10500, 27000, 5.5, '["city","food","nature","nightlife","culture"]'::jsonb, 1.3521, 103.8198, '["Feb","Mar","Apr","Jul","Aug"]'::jsonb, 'Indian passport: Singapore e-Visa required prior to travel via authorized agents.', '[{"id":"sin-1","name":"Gardens by the Bay Cloud Forest & Supertrees","vibe":"nature","cost":2600},{"id":"sin-2","name":"Maxwell & Lau Pa Sat Michelin hawker feast","vibe":"food","cost":1800},{"id":"sin-3","name":"Marina Bay Sands SkyPark & riverfront walk","vibe":"city","cost":2400},{"id":"sin-4","name":"Sentosa Palawan Beach & Skyline Luge","vibe":"beaches","cost":2800},{"id":"sin-5","name":"Clarke Quay & Haji Lane speakeasy bars","vibe":"nightlife","cost":3400},{"id":"sin-6","name":"Kampong Glam, Little India & Chinatown walk","vibe":"culture","cost":900},{"id":"sin-7","name":"Southern Ridges canopy & Bukit Timah trail","vibe":"adventure","cost":600},{"id":"sin-8","name":"Botanic Gardens orchid walk & tranquil tea","vibe":"relaxation","cost":1200}]'::jsonb),
('maldives', 'Maldives', 'Maldives', 'international', 'warm', 14500, 25000, 3.5, '["beaches","relaxation","nature","adventure"]'::jsonb, 3.2028, 73.2207, '["Nov","Dec","Jan","Feb","Mar","Apr"]'::jsonb, 'Indian passport: Free 30-day Visa on Arrival; return ticket, hotel booking & IMUGA form required.', '[{"id":"mal-1","name":"Maafushi & Biyadhoo house reef snorkeling","vibe":"beaches","cost":3500},{"id":"mal-2","name":"Sandbank picnic & turquoise lagoon swim","vibe":"relaxation","cost":4800},{"id":"mal-3","name":"Manta ray & whale shark speedboat safari","vibe":"nature","cost":6500},{"id":"mal-4","name":"Sunset dolphin cruise on traditional dhoni","vibe":"relaxation","cost":3200},{"id":"mal-5","name":"Jet ski, parasailing & sea bob lagoon thrills","vibe":"adventure","cost":5800},{"id":"mal-6","name":"Maldivian mas huni & grilled reef fish dinner","vibe":"food","cost":2900},{"id":"mal-7","name":"Malé fish market & Hukuru Miskiy coral mosque","vibe":"culture","cost":1200},{"id":"mal-8","name":"Overwater sunset mocktail & stargazing deck","vibe":"nightlife","cost":3000}]'::jsonb),
('vietnam', 'Vietnam', 'Vietnam', 'international', 'warm', 4500, 26000, 5, '["culture","food","beaches","nature","mountains"]'::jsonb, 16.0544, 108.2022, '["Feb","Mar","Apr","Oct","Nov"]'::jsonb, 'Indian passport: Vietnam e-Visa (~₹2,100) applied online before departure; passport valid 6+ months.', '[{"id":"vie-1","name":"Ha Long Bay limestone karst overnight cruise","vibe":"nature","cost":6500},{"id":"vie-2","name":"Hoi An lantern Old Town & Thu Bon river boat","vibe":"culture","cost":1400},{"id":"vie-3","name":"My Khe Beach sunrise swim & coastal chill","vibe":"beaches","cost":900},{"id":"vie-4","name":"Pho, banh mi & Vietnamese egg coffee food tour","vibe":"food","cost":1600},{"id":"vie-5","name":"Ba Na Hills Golden Bridge & Marble Mountains","vibe":"mountains","cost":3200},{"id":"vie-6","name":"Cham Islands coral snorkeling & kayak","vibe":"adventure","cost":2800},{"id":"vie-7","name":"Coconut forest basket boat & herbal spa","vibe":"relaxation","cost":1900},{"id":"vie-8","name":"Hanoi Train Street & beer corner night","vibe":"nightlife","cost":1500}]'::jsonb),
('sri-lanka', 'Sri Lanka', 'Sri Lanka', 'international', 'warm', 4800, 19000, 2.5, '["beaches","nature","mountains","culture","food"]'::jsonb, 7.2906, 80.6337, '["Dec","Jan","Feb","Mar","Apr"]'::jsonb, 'Indian passport: Electronic Travel Authorization (ETA) required online prior to arrival.', '[{"id":"sri-1","name":"Kandy to Ella scenic tea-country train ride","vibe":"mountains","cost":1500},{"id":"sri-2","name":"Mirissa whale watching & Weligama surf beach","vibe":"beaches","cost":3400},{"id":"sri-3","name":"Sigiriya Lion Rock & Dambulla cave temples","vibe":"culture","cost":3200},{"id":"sri-4","name":"Yala National Park leopard jeep safari","vibe":"nature","cost":4200},{"id":"sri-5","name":"Galle Dutch Fort ramparts & café sunset","vibe":"city","cost":1100},{"id":"sri-6","name":"Sri Lankan hopper, kottu & Ceylon spice feast","vibe":"food","cost":1400},{"id":"sri-7","name":"Little Adam’s Peak & Nine Arches Bridge hike","vibe":"adventure","cost":700},{"id":"sri-8","name":"Bentota lagoon Ayurvedic spa afternoon","vibe":"relaxation","cost":2400}]'::jsonb),
('pokhara', 'Pokhara', 'Nepal', 'international', 'mild', 3600, 15000, 2, '["mountains","adventure","nature","relaxation"]'::jsonb, 28.2096, 83.9856, '["Oct","Nov","Mar","Apr"]'::jsonb, 'Indian citizens: No visa needed — carry a valid Passport or Voter ID card.', '[{"id":"pok-1","name":"Sarangkot Annapurna sunrise & ridge trek","vibe":"mountains","cost":1200},{"id":"pok-2","name":"Phewa Lake wooden boat & World Peace Pagoda","vibe":"relaxation","cost":900},{"id":"pok-3","name":"Tandem paragliding beside Himalayan peaks","vibe":"adventure","cost":6800},{"id":"pok-4","name":"Australian Camp forested ridge nature hike","vibe":"nature","cost":1800},{"id":"pok-5","name":"Newari momo, thakali thali & lakeside dining","vibe":"food","cost":1100},{"id":"pok-6","name":"Tibetan monastery & International Mountain Museum","vibe":"culture","cost":700},{"id":"pok-7","name":"Devi’s Falls & Gupteshwor limestone cave","vibe":"nature","cost":500},{"id":"pok-8","name":"Lakeside live acoustic cafe evening","vibe":"nightlife","cost":1200}]'::jsonb),
('bhutan', 'Bhutan', 'Bhutan', 'international', 'mild', 6500, 19500, 2.5, '["mountains","culture","nature","relaxation"]'::jsonb, 27.4728, 89.639, '["Mar","Apr","May","Oct","Nov"]'::jsonb, 'Indian citizens: Entry permit & SDF (₹1,200/night) required; valid Passport or Voter ID accepted.', '[{"id":"bhu-1","name":"Tiger’s Nest (Taktsang) cliff monastery hike","vibe":"mountains","cost":2800},{"id":"bhu-2","name":"Punakha Dzong & Pho Chhu suspension bridge","vibe":"culture","cost":1500},{"id":"bhu-3","name":"Dochula Pass 108 chortens & Himalayan views","vibe":"nature","cost":1200},{"id":"bhu-4","name":"Traditional Bhutanese hot stone bath soak","vibe":"relaxation","cost":2200},{"id":"bhu-5","name":"Ema datshi, red rice & butter tea tasting","vibe":"food","cost":1200},{"id":"bhu-6","name":"Phobjikha glacial valley pine nature trail","vibe":"nature","cost":1400},{"id":"bhu-7","name":"Mo Chhu gentle river rafting & archery lesson","vibe":"adventure","cost":2600},{"id":"bhu-8","name":"Thimphu craft bazaar & Buddha Dordenma walk","vibe":"city","cost":800}]'::jsonb),
('switzerland', 'Switzerland', 'Switzerland', 'international', 'cold', 21500, 64000, 9, '["mountains","nature","adventure","relaxation"]'::jsonb, 46.6863, 7.8632, '["Jun","Jul","Aug","Sep","Dec","Feb"]'::jsonb, 'Indian passport: Schengen tourist visa required (apply via VFS well in advance).', '[{"id":"swi-1","name":"Jungfraujoch Top of Europe alpine glacier train","vibe":"mountains","cost":15500},{"id":"swi-2","name":"Lauterbrunnen 72 waterfalls valley bike ride","vibe":"nature","cost":3800},{"id":"swi-3","name":"Interlaken tandem paragliding over twin lakes","vibe":"adventure","cost":14500},{"id":"swi-4","name":"Lake Lucerne & Lake Thun paddle steamer cruise","vibe":"relaxation","cost":4200},{"id":"swi-5","name":"Swiss cheese fondue, raclette & chocolate tour","vibe":"food","cost":6200},{"id":"swi-6","name":"Grindelwald First cliff walk & mountain cart","vibe":"mountains","cost":6500},{"id":"swi-7","name":"Lucerne Chapel Bridge & Old Town walk","vibe":"city","cost":1500},{"id":"swi-8","name":"Thermal alpine mineral bath afternoon","vibe":"relaxation","cost":5200}]'::jsonb),
('paris', 'Paris', 'France', 'international', 'mild', 18500, 62000, 9.5, '["city","culture","food","relaxation","nightlife"]'::jsonb, 48.8566, 2.3522, '["Apr","May","Jun","Sep","Oct"]'::jsonb, 'Indian passport: Schengen tourist visa required; passport valid 3+ months beyond return.', '[{"id":"par-1","name":"Louvre & Musée d’Orsay masterpiece morning","vibe":"culture","cost":3800},{"id":"par-2","name":"Le Marais croissant, cheese & pastry walk","vibe":"food","cost":5500},{"id":"par-3","name":"Seine sunset picnic & Bateaux river cruise","vibe":"relaxation","cost":2800},{"id":"par-4","name":"Eiffel Tower Trocadéro & Montmartre stroll","vibe":"city","cost":2600},{"id":"par-5","name":"Pigalle & Canal Saint-Martin jazz bar evening","vibe":"nightlife","cost":4200},{"id":"par-6","name":"Jardin du Luxembourg & Tuileries quiet walk","vibe":"nature","cost":400},{"id":"par-7","name":"Fontainebleau forest bouldering & château","vibe":"adventure","cost":4400},{"id":"par-8","name":"Saint-Germain-des-Prés classic bistro dinner","vibe":"food","cost":5200}]'::jsonb),
('tokyo', 'Tokyo', 'Japan', 'international', 'mild', 14500, 58000, 8.5, '["city","food","culture","nightlife"]'::jsonb, 35.6762, 139.6503, '["Mar","Apr","May","Oct","Nov"]'::jsonb, 'Indian passport: Japan tourist visa (sticker or e-Visa) required before travel.', '[{"id":"tok-1","name":"Tsukiji outer market & sushi tasting walk","vibe":"food","cost":5200},{"id":"tok-2","name":"Shibuya Sky sunset & Harajuku street stroll","vibe":"city","cost":2600},{"id":"tok-3","name":"Senso-ji Temple & Asakusa heritage district","vibe":"culture","cost":1200},{"id":"tok-4","name":"Shinjuku Omoide Yokocho & Golden Gai night","vibe":"nightlife","cost":4200},{"id":"tok-5","name":"Mount Takao scenic cable car & ridge hike","vibe":"mountains","cost":1800},{"id":"tok-6","name":"TeamLab Borderless digital art museum","vibe":"city","cost":3100},{"id":"tok-7","name":"Meiji Jingu forest shrine & Odaiba bay walk","vibe":"relaxation","cost":900},{"id":"tok-8","name":"Kawaguchiko Mount Fuji day adventure","vibe":"nature","cost":4800}]'::jsonb),
('istanbul', 'Istanbul', 'Turkey', 'international', 'mild', 8200, 46000, 7, '["culture","food","city","nightlife","relaxation"]'::jsonb, 41.0082, 28.9784, '["Apr","May","Sep","Oct"]'::jsonb, 'Indian passport: Turkey sticker visa required (or e-Visa if holding valid US/UK/Schengen visa).', '[{"id":"ist-1","name":"Hagia Sophia, Blue Mosque & Basilica Cistern","vibe":"culture","cost":4200},{"id":"ist-2","name":"Kadıköy & Karaköy ferry-hopping food tour","vibe":"food","cost":3200},{"id":"ist-3","name":"Bosphorus sunset cruise between two continents","vibe":"relaxation","cost":2800},{"id":"ist-4","name":"Grand Bazaar & Spice Market alley walk","vibe":"city","cost":1000},{"id":"ist-5","name":"Historic Turkish hammam marble scrub ritual","vibe":"relaxation","cost":4500},{"id":"ist-6","name":"Princes’ Islands car-free pine coastal cycle","vibe":"nature","cost":1900},{"id":"ist-7","name":"Beyoğlu rooftop meyhane & Galata night","vibe":"nightlife","cost":3400},{"id":"ist-8","name":"Balat colorful houses & sea kayak morning","vibe":"adventure","cost":2600}]'::jsonb),
('kuala-lumpur', 'Kuala Lumpur', 'Malaysia', 'international', 'hot', 5200, 22000, 5, '["city","food","culture","nightlife","nature"]'::jsonb, 3.139, 101.6869, '["May","Jun","Jul","Dec","Jan","Feb"]'::jsonb, 'Indian passport: Visa-free short entry with mandatory MDAC digital arrival card.', '[{"id":"kl-1","name":"Petronas Twin Towers & KLCC Park light show","vibe":"city","cost":2100},{"id":"kl-2","name":"Jalan Alor night market & nasi lemak food crawl","vibe":"food","cost":1400},{"id":"kl-3","name":"Batu Caves 272 rainbow steps & limestone shrine","vibe":"culture","cost":800},{"id":"kl-4","name":"KL Forest Eco Park canopy suspension walk","vibe":"nature","cost":900},{"id":"kl-5","name":"Changkat Bukit Bintang & heli-pad rooftop bar","vibe":"nightlife","cost":2600},{"id":"kl-6","name":"Genting Highlands cable car misty mountain day","vibe":"mountains","cost":2200},{"id":"kl-7","name":"Perdana Botanical Gardens & tea house chill","vibe":"relaxation","cost":700},{"id":"kl-8","name":"Sunway Lagoon surf pool & adventure park","vibe":"adventure","cost":3600}]'::jsonb),
('seoul', 'Seoul', 'South Korea', 'international', 'mild', 11500, 54000, 8, '["city","food","culture","nightlife","mountains"]'::jsonb, 37.5665, 126.978, '["Apr","May","Sep","Oct"]'::jsonb, 'Indian passport: South Korea tourist visa required prior to departure.', '[{"id":"seo-1","name":"Gyeongbokgung Palace & Bukchon Hanok walk","vibe":"culture","cost":1600},{"id":"seo-2","name":"Gwangjang Market & Korean BBQ tasting tour","vibe":"food","cost":3400},{"id":"seo-3","name":"Bukhansan National Park granite peak hike","vibe":"mountains","cost":900},{"id":"seo-4","name":"Hongdae street music, cafes & nightlife","vibe":"nightlife","cost":3600},{"id":"seo-5","name":"Myeongdong & Seongsu-dong design stroll","vibe":"city","cost":2200},{"id":"seo-6","name":"Traditional jjimjilbang spa & bathhouse reset","vibe":"relaxation","cost":2400},{"id":"seo-7","name":"Han River sunset e-bike & picnic","vibe":"nature","cost":1800},{"id":"seo-8","name":"Namsan Seoul Tower cable car panorama","vibe":"adventure","cost":1900}]'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  country = EXCLUDED.country,
  region = EXCLUDED.region,
  climate = EXCLUDED.climate,
  avg_daily_cost = EXCLUDED.avg_daily_cost,
  flight_cost_estimate = EXCLUDED.flight_cost_estimate,
  flight_hours = EXCLUDED.flight_hours,
  vibes = EXCLUDED.vibes,
  lat = EXCLUDED.lat,
  lng = EXCLUDED.lng,
  best_months = EXCLUDED.best_months,
  visa_note = EXCLUDED.visa_note,
  activities = EXCLUDED.activities;
