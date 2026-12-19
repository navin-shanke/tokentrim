-- TokenTrim Security & Atomic Rate-Limiting Migration
-- Run this in Supabase SQL Editor for project imlaxcznjlbolpprpkgc

-- 1. Enable Row Level Security on tokentrim_reports and deny all anon/authenticated public access
--    (Only service_role backend API routes can read/write private lead columns: email, company_name, role, spend_band)
ALTER TABLE IF EXISTS public.tokentrim_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.tokentrim_reports FROM anon, authenticated;

-- 2. Atomic rate-limit & daily AI spend-cap counter table
CREATE TABLE IF NOT EXISTS public.tokentrim_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hit_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tokentrim_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tokentrim_rate_limits FROM anon, authenticated;

-- 3. Atomic check-and-increment RPC (executes in a single Postgres transaction)
CREATE OR REPLACE FUNCTION public.check_and_increment_quota(
  p_bucket_key TEXT,
  p_window_seconds INTEGER,
  p_max_hits INTEGER
)
RETURNS TABLE(allowed BOOLEAN, current_count INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_count INTEGER;
BEGIN
  INSERT INTO public.tokentrim_rate_limits (bucket_key, window_start, hit_count, updated_at)
  VALUES (p_bucket_key, v_now, 1, v_now)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    hit_count = CASE
      WHEN public.tokentrim_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
        THEN 1
      ELSE public.tokentrim_rate_limits.hit_count + 1
    END,
    window_start = CASE
      WHEN public.tokentrim_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
        THEN v_now
      ELSE public.tokentrim_rate_limits.window_start
    END,
    updated_at = v_now
  RETURNING hit_count INTO v_count;

  RETURN QUERY SELECT (v_count <= p_max_hits) AS allowed, v_count AS current_count;
END;
$$;
