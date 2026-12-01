# Dream Trip Blender

Two travelers enter their preferences on their own devices, find destinations in India and abroad that make **both** happy, and collaborate on a balanced day-by-day itinerary synced in real time.

## Tech Stack
- **Frontend**: Vite, React, TypeScript (strict), Tailwind CSS
- **Map**: Leaflet + `react-leaflet` + OpenStreetMap
- **Drag & Drop**: `@dnd-kit`
- **Backend / Sync**: Supabase (Postgres, Anonymous Auth, Row Level Security, Realtime)
- **Tests**: Vitest

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```
   > Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or frontend code.

3. **Initialize the Supabase database**:
   - Open your Supabase project → **SQL Editor**.
   - Paste and run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) (tables, RLS, max-2 participant trigger, Realtime, and 30 seeded destinations).
   - Then paste and run [`supabase/migrations/002_phase3_quick_match.sql`](supabase/migrations/002_phase3_quick_match.sql) (Quick Match queue, atomic `find_match()`, preset reactions, and Realtime).
   - Then paste and run [`supabase/migrations/003_phase4_explanations.sql`](supabase/migrations/003_phase4_explanations.sql) (LLM explanations cache and per-user rate limit table).
   - Go to **Authentication → Providers → Anonymous Sign-Ins** and enable **Allow anonymous sign-ins**.
   - *(Optional Phase 4 LLM Explanations)*: Deploy the Edge Function [`supabase/functions/explain-trip/index.ts`](supabase/functions/explain-trip/index.ts) and set either `GEMINI_API_KEY` or `OPENAI_API_KEY` as a Supabase Edge Function secret (never in frontend `.env.local`). Without an LLM key, the app automatically keeps the built-in template explanations.

4. **Run the dev server (LAN-accessible for phone testing)**:
   ```bash
   npm run dev
   ```
   Vite runs with `--host`, printing both `Local` and `Network` URLs so you can open the app on your phone over Wi-Fi alongside your laptop browser.

5. **Run unit tests & production build**:
   ```bash
   npm run test
   npm run build
   ```

---

## Deploying to Vercel or Netlify

### Vercel
1. Push your repository to GitHub and import it in [Vercel](https://vercel.com/new).
2. Framework preset: **Vite** (Build command: `npm run build`, Output directory: `dist`).
3. Under **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. Both variables are exposed safely to the client bundle (anon/publishable key only, protected by Supabase RLS).

### Netlify
1. Push your repository to GitHub and select **Add new site → Import an existing project** in [Netlify](https://app.netlify.com/).
2. Build settings:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. Under **Site configuration → Environment variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Trigger a deploy.
