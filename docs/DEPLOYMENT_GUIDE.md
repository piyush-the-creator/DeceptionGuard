# DeceptionGuard — Production Deployment Guide

## 1. Environment Variables
Configure the following variables in `.env.local` (local) or Vercel Project Settings (production):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
OPENAI_API_KEY=<your-openai-api-key>
OPENAI_MODEL=gpt-4o-mini
NEXT_PUBLIC_APP_URL=https://<your-deployment-domain>
APP_BASE_URL=https://<your-deployment-domain>
```

Never expose `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY` with a `NEXT_PUBLIC_` prefix.

## 2. Supabase Database Setup
Run the SQL migrations in order in the Supabase SQL Editor or via Supabase CLI:
1. `supabase/migrations/0001_initial_schema.sql` (12 tables, constraints, indexes, triggers)
2. `supabase/migrations/0002_rls_policies.sql` (RLS policies for `admin`, `analyst`, `reviewer`, `viewer`)
3. `supabase/seed.sql` (optional demonstration policies, evidence records, and sample cases)

Configure Supabase Auth Redirect URLs to include `https://<your-deployment-domain>/**`.

## 3. Vercel Deployment
1. Push the repository to GitHub/GitLab.
2. Import the project in Vercel and set all environment variables above.
3. Build command: `npm run build`
4. Verify `/`, `/login`, `/dashboard`, and `/api/evaluate` after deployment.
