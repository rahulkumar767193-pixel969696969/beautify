-- ============================================================================
-- BEATIFY Migration 003: Additive Audius Open-Audio Track Registration RPC
-- Strictly Additive / Non-Destructive:
--   - Does NOT execute any DROP, TRUNCATE, DELETE, or policy/table alteration.
--   - Preserves all existing tables, seeded catalog, user data, and RLS policies.
--   - Adds public.register_audius_track_metadata RPC so authenticated users
--     can like, playlist, and record listening history for verified Audius audio
--     tracks under JWT RLS without needing service_role.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.register_audius_track_metadata(
  p_audius_track_id TEXT,
  p_title TEXT,
  p_artist_name TEXT DEFAULT 'Audius Artist',
  p_language TEXT DEFAULT 'english',
  p_genre TEXT DEFAULT 'Independent',
  p_duration_seconds INT DEFAULT 0,
  p_cover_url TEXT DEFAULT NULL,
  p_audio_url TEXT DEFAULT NULL,
  p_is_full_length BOOLEAN DEFAULT FALSE
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tid TEXT;
  v_title TEXT;
  v_artist TEXT;
  v_lang TEXT;
  v_genre TEXT;
  v_duration INT;
  v_cover TEXT;
  v_audio TEXT;
  v_song_id TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to register Audius track metadata'
      USING ERRCODE = '42501';
  END IF;

  v_tid := pg_catalog.btrim(COALESCE(p_audius_track_id, ''));
  IF v_tid !~ '^[A-Za-z0-9_-]{3,32}$' THEN
    RAISE EXCEPTION 'Invalid Audius track ID format'
      USING ERRCODE = '22023';
  END IF;

  v_title := pg_catalog.left(
    pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_title, ''), '[[:cntrl:]]+', ' ', 'g')),
    200
  );
  IF v_title = '' THEN
    RAISE EXCEPTION 'Track title cannot be empty'
      USING ERRCODE = '22023';
  END IF;

  v_artist := pg_catalog.left(
    COALESCE(NULLIF(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_artist_name, ''), '[[:cntrl:]]+', ' ', 'g')), ''), 'Audius Artist'),
    150
  );

  v_duration := COALESCE(p_duration_seconds, 0);
  IF v_duration < 0 OR v_duration > 43200 THEN
    RAISE EXCEPTION 'Track duration out of bounds (0..43200 seconds)'
      USING ERRCODE = '22023';
  END IF;

  v_lang := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_language, 'english')));
  IF v_lang NOT IN ('hindi', 'telugu', 'english', 'punjabi', 'bhojpuri', 'tamil', 'malayalam', 'kannada') THEN
    v_lang := 'english';
  END IF;

  v_genre := pg_catalog.left(
    COALESCE(NULLIF(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_genre, ''), '[[:cntrl:]]+', ' ', 'g')), ''), 'Independent'),
    80
  );

  v_cover := NULLIF(pg_catalog.btrim(COALESCE(p_cover_url, '')), '');
  IF v_cover IS NOT NULL THEN
    IF v_cover ~ '^https://[^[:space:]<>"{}|\\^`]+$'
       OR (v_cover ~ '^/covers/[A-Za-z0-9._/-]+$' AND v_cover !~ '\.\.') THEN
      v_cover := pg_catalog.left(v_cover, 500);
    ELSE
      RAISE EXCEPTION 'Invalid cover URL scheme or path'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  v_audio := pg_catalog.btrim(COALESCE(p_audio_url, ''));
  IF v_audio !~ '^https://[^[:space:]<>"{}|\\^`]+$' THEN
    RAISE EXCEPTION 'Audius audio URL must be a valid HTTPS stream URL'
      USING ERRCODE = '22023';
  END IF;
  v_audio := pg_catalog.left(v_audio, 500);

  v_song_id := 'aud-' || v_tid;

  INSERT INTO public.songs (
    id,
    title,
    artist_id,
    artist_name,
    album_id,
    album_title,
    language,
    genre,
    mood,
    duration_seconds,
    cover_url,
    provider,
    youtube_video_id,
    audio_url,
    is_full_length
  )
  VALUES (
    v_song_id,
    v_title,
    NULL,
    v_artist,
    NULL,
    'Audius Open Audio',
    v_lang,
    v_genre,
    'trending',
    v_duration,
    v_cover,
    'audius',
    NULL,
    v_audio,
    COALESCE(p_is_full_length, FALSE)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN v_song_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_audius_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_audius_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, TEXT, BOOLEAN) FROM anon;
GRANT EXECUTE ON FUNCTION public.register_audius_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, TEXT, BOOLEAN) TO authenticated;

CREATE INDEX IF NOT EXISTS idx_songs_audio_lang_provider
  ON public.songs(language, provider)
  WHERE audio_url IS NOT NULL;
