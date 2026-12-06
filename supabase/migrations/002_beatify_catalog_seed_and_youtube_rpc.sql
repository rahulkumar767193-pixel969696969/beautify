-- ============================================================================
-- BEATIFY Migration 002 (Revised): Demo Catalog Seed & Hardened YouTube RPC
-- Strictly Additive / Non-Destructive:
--   - Does NOT execute any DROP, TRUNCATE, DELETE, or policy/table alteration.
--   - Preserves all existing tables, user data, triggers, and RLS policies.
--   - Seeds built-in studio artists, albums, and local WAV demo tracks accurately
--     as provider='studio_demo' (is_full_length=FALSE), never mislabeled as
--     external commercial licensed assets.
--   - Hardens public.register_youtube_track_metadata with explicit search_path,
--     trusted owner check, REVOKE/GRANT isolation, and strict input validation.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Seed Built-In Catalog Artists (matches src/data/mockCatalog.js ARTISTS)
-- ----------------------------------------------------------------------------
INSERT INTO public.artists (id, name, genre, language, image_url, bio, monthly_listeners, verified)
VALUES
  (
    'kaelen-vance',
    'Kaelen Vance',
    'Electronic · Bollywood Fusion',
    'hindi',
    '/covers/artist-1.jpg',
    'Composer sculpting nocturnal electronic architecture, Hindi acoustic crossovers, and analog electric piano studies.',
    2480910,
    TRUE
  ),
  (
    'solen-ray',
    'Solen Ray',
    'Ambient Jazz · Telugu Soul',
    'telugu',
    '/covers/artist-2.jpg',
    'Blending Fender Rhodes voicings with expressive Tollywood-inspired melodies and restrained minimalist percussion.',
    1840320,
    TRUE
  ),
  (
    'mireille',
    'Mireille',
    'Neo-Classical · Tamil Acoustic',
    'tamil',
    '/covers/artist-3.jpg',
    'Pianist and sound designer known for intimate felt-piano recordings, South Indian classical motifs, and ambient strings.',
    3120450,
    TRUE
  ),
  (
    'henrik-holm',
    'Henrik Holm',
    'Deep Minimal · International',
    'english',
    '/covers/artist-4.jpg',
    'Scandinavian producer exploring precision-engineered club rhythms, chrome textures, and hypnotic basslines.',
    1420180,
    TRUE
  ),
  (
    'noctis-collective',
    'Noctis Collective',
    'Lo-Fi · Punjabi & Folk Beats',
    'punjabi',
    '/covers/artist-5.jpg',
    'Studio collective crafting warm rhythmic instrumentals across Punjabi, Bhojpuri, Malayalam, and Kannada soundscapes.',
    2915600,
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Seed Built-In Demo Albums (matches src/data/mockCatalog.js ALBUMS)
-- ----------------------------------------------------------------------------
INSERT INTO public.albums (id, title, artist_id, artist_name, genre, language, release_year, cover_url, description, provider)
VALUES
  (
    'nocturne-studies',
    'Bombay Nocturnes',
    'kaelen-vance',
    'Kaelen Vance',
    'Bollywood Fusion',
    'hindi',
    2026,
    '/covers/album-1.jpg',
    'Late-night Hindi acoustic melodies fused with vintage electric keys and deep sub oscillators.',
    'studio_demo'
  ),
  (
    'chrome-horizon',
    'Chrome Horizon',
    'henrik-holm',
    'Henrik Holm',
    'International Electronic',
    'english',
    2026,
    '/covers/album-2.jpg',
    'Clean metallic arpeggios suspended over disciplined international dance architecture.',
    'studio_demo'
  ),
  (
    'velvet-static',
    'Velvet Punjab',
    'noctis-collective',
    'Noctis Collective',
    'Punjabi Lo-Fi',
    'punjabi',
    2025,
    '/covers/album-3.jpg',
    'Warm Punjabi grooves, dust-warmed Rhodes chords, and unhurried late-evening rhythms.',
    'studio_demo'
  ),
  (
    'monolith-dub',
    'Deccan Pulse',
    'solen-ray',
    'Solen Ray',
    'Tollywood Instrumental',
    'telugu',
    2025,
    '/covers/album-4.jpg',
    'Tollywood rhythmic energy rendered in crisp percussive echoes and cinematic sub-bass.',
    'studio_demo'
  ),
  (
    'ash-and-ivory',
    'Marina & Monsoon',
    'mireille',
    'Mireille',
    'Tamil & Malayalam Acoustic',
    'tamil',
    2026,
    '/covers/album-5.jpg',
    'Close-mic felt piano improvisations inspired by Chennai and Kochi coastal rains.',
    'studio_demo'
  ),
  (
    'silver-pulse',
    'Silver Pulse',
    'solen-ray',
    'Solen Ray',
    'Ambient Jazz',
    'kannada',
    2026,
    '/covers/album-6.jpg',
    'After-hours jazz harmonies meeting Bengaluru indie electronic pulse dynamics.',
    'studio_demo'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Seed Built-In Local Demo Tracks (matches mockCatalog.js + public/audio/*.wav)
--    Marked accurately as provider='studio_demo', is_full_length=FALSE
-- ----------------------------------------------------------------------------
INSERT INTO public.songs (
  id, title, artist_id, artist_name, album_id, album_title,
  language, genre, mood, duration_seconds, cover_url,
  provider, youtube_video_id, audio_url, is_full_length, release_year
)
VALUES
  ('trk-01', 'Obsidian Nocturne', 'kaelen-vance', 'Kaelen Vance', 'nocturne-studies', 'Bombay Nocturnes', 'hindi', 'Bollywood Fusion', 'romantic', 26, '/covers/album-1.jpg', 'studio_demo', NULL, '/audio/obsidian-nocturne.wav', FALSE, 2026),
  ('trk-02', 'Chrome Horizon', 'henrik-holm', 'Henrik Holm', 'chrome-horizon', 'Chrome Horizon', 'english', 'Electronic', 'party', 25, '/covers/album-2.jpg', 'studio_demo', NULL, '/audio/chrome-horizon.wav', FALSE, 2026),
  ('trk-03', 'Velvet Static', 'noctis-collective', 'Noctis Collective', 'velvet-static', 'Velvet Punjab', 'punjabi', 'Punjabi Pop', 'trending', 24, '/covers/album-3.jpg', 'studio_demo', NULL, '/audio/velvet-static.wav', FALSE, 2025),
  ('trk-04', 'Silver Echo', 'mireille', 'Mireille', 'ash-and-ivory', 'Marina & Monsoon', 'tamil', 'Tamil Acoustic', 'romantic', 28, '/covers/album-5.jpg', 'studio_demo', NULL, '/audio/silver-echo.wav', FALSE, 2026),
  ('trk-05', 'Monolith Dub', 'solen-ray', 'Solen Ray', 'monolith-dub', 'Deccan Pulse', 'telugu', 'Tollywood Beats', 'party', 24, '/covers/album-4.jpg', 'studio_demo', NULL, '/audio/monolith-dub.wav', FALSE, 2025),
  ('trk-06', 'Glass Rain', 'mireille', 'Mireille', 'ash-and-ivory', 'Marina & Monsoon', 'malayalam', 'Malayalam Melody', 'romantic', 26, '/covers/album-5.jpg', 'studio_demo', NULL, '/audio/glass-rain.wav', FALSE, 2026),
  ('trk-07', 'Midnight Transit', 'kaelen-vance', 'Kaelen Vance', 'nocturne-studies', 'Bombay Nocturnes', 'hindi', 'Hindi Electronic', 'party', 24, '/covers/album-1.jpg', 'studio_demo', NULL, '/audio/midnight-transit.wav', FALSE, 2026),
  ('trk-08', 'Ash & Ivory', 'kaelen-vance', 'Kaelen Vance', 'nocturne-studies', 'Bombay Nocturnes', 'hindi', 'Hindi Classics', 'classics', 26, '/covers/album-1.jpg', 'studio_demo', NULL, '/audio/ash-and-ivory.wav', FALSE, 2026),
  ('trk-09', 'Chrome Reverie', 'solen-ray', 'Solen Ray', 'silver-pulse', 'Silver Pulse', 'kannada', 'Kannada Indie', 'romantic', 27, '/covers/album-6.jpg', 'studio_demo', NULL, '/audio/chrome-reverie.wav', FALSE, 2026),
  ('trk-10', 'Shadow Groove', 'noctis-collective', 'Noctis Collective', 'velvet-static', 'Velvet Punjab', 'bhojpuri', 'Bhojpuri Folk Beat', 'party', 24, '/covers/album-3.jpg', 'studio_demo', NULL, '/audio/shadow-groove.wav', FALSE, 2025),
  ('trk-11', 'Lunar Tide', 'henrik-holm', 'Henrik Holm', 'chrome-horizon', 'Chrome Horizon', 'english', 'International Pop', 'latest', 25, '/covers/album-2.jpg', 'studio_demo', NULL, '/audio/lunar-tide.wav', FALSE, 2026),
  ('trk-12', 'Graphite Sky', 'henrik-holm', 'Henrik Holm', 'chrome-horizon', 'Chrome Horizon', 'english', 'Ambient', 'classics', 26, '/covers/album-2.jpg', 'studio_demo', NULL, '/audio/graphite-sky.wav', FALSE, 2026),
  ('trk-13', 'Silver Pulse', 'solen-ray', 'Solen Ray', 'monolith-dub', 'Deccan Pulse', 'telugu', 'Telugu Mass', 'latest', 23, '/covers/album-4.jpg', 'studio_demo', NULL, '/audio/silver-pulse.wav', FALSE, 2025),
  ('trk-14', 'After Hours', 'solen-ray', 'Solen Ray', 'silver-pulse', 'Silver Pulse', 'english', 'Podcast · Sound Stories', 'podcast', 27, '/covers/album-6.jpg', 'studio_demo', NULL, '/audio/after-hours.wav', FALSE, 2026)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Hardened Insert-Only RPC for Authenticated YouTube Track Metadata
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_youtube_track_metadata(
  p_youtube_video_id TEXT,
  p_title TEXT,
  p_artist_name TEXT DEFAULT 'YouTube Music',
  p_language TEXT DEFAULT 'english',
  p_genre TEXT DEFAULT 'Music',
  p_duration_seconds INT DEFAULT 0,
  p_cover_url TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_vid TEXT;
  v_song_id TEXT;
  v_title TEXT;
  v_artist TEXT;
  v_lang TEXT;
  v_genre TEXT;
  v_duration INT;
  v_cover TEXT;
BEGIN
  -- 1. Enforce authenticated caller identity
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to register YouTube track metadata'
      USING ERRCODE = '42501';
  END IF;

  -- 2. Strict 11-character YouTube video ID check
  v_vid := pg_catalog.btrim(COALESCE(p_youtube_video_id, ''));
  IF v_vid !~ '^[A-Za-z0-9_-]{11}$' THEN
    RAISE EXCEPTION 'Invalid YouTube video ID format'
      USING ERRCODE = '22023';
  END IF;

  -- 3. Validate and normalize title & artist metadata (reject control chars & empty title)
  v_title := pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_title, ''), '[[:cntrl:]]+', ' ', 'g'));
  IF v_title = '' THEN
    RAISE EXCEPTION 'Track title cannot be empty'
      USING ERRCODE = '22023';
  END IF;
  v_title := pg_catalog.left(v_title, 200);

  v_artist := pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_artist_name, ''), '[[:cntrl:]]+', ' ', 'g'));
  IF v_artist = '' THEN
    v_artist := 'YouTube Music';
  END IF;
  v_artist := pg_catalog.left(v_artist, 150);

  -- 4. Bound duration (0 .. 43200 seconds = 12 hours max)
  v_duration := COALESCE(p_duration_seconds, 0);
  IF v_duration < 0 OR v_duration > 43200 THEN
    RAISE EXCEPTION 'Duration must be between 0 and 43200 seconds'
      USING ERRCODE = '22023';
  END IF;

  -- 5. Restrict language to supported codes and sanitize genre
  v_lang := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_language, 'english')));
  IF v_lang NOT IN ('hindi', 'telugu', 'english', 'punjabi', 'bhojpuri', 'tamil', 'malayalam', 'kannada') THEN
    v_lang := 'english';
  END IF;

  v_genre := pg_catalog.left(
    COALESCE(NULLIF(pg_catalog.btrim(pg_catalog.regexp_replace(COALESCE(p_genre, ''), '[[:cntrl:]]+', ' ', 'g')), ''), 'Music'),
    80
  );

  -- 6. Restrict cover URL strictly to HTTPS URLs or safe local /covers/ paths (block .. traversal)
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

  v_song_id := 'yt-' || v_vid;

  -- 7. Insert-only (never overwrites existing records; audio_url/artist_id/album_id forced NULL)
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
    'YouTube Music Video',
    v_lang,
    v_genre,
    'trending',
    v_duration,
    v_cover,
    'youtube',
    v_vid,
    NULL,
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN v_song_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Permissions & Trusted Owner Verification
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.register_youtube_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_youtube_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.register_youtube_track_metadata(TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT) TO authenticated;

DO $verify_owner$
DECLARE
  v_owner_name TEXT;
  v_is_super BOOLEAN;
BEGIN
  SELECT r.rolname, r.rolsuper
  INTO v_owner_name, v_is_super
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_roles r ON r.oid = p.proowner
  WHERE p.oid = 'public.register_youtube_track_metadata(text, text, text, text, text, integer, text)'::regprocedure;

  IF v_owner_name IS NULL THEN
    RAISE EXCEPTION 'Expected function public.register_youtube_track_metadata was not found';
  END IF;

  IF NOT (v_owner_name IN ('postgres', 'supabase_admin') OR v_is_super) THEN
    RAISE EXCEPTION 'Untrusted function owner % for SECURITY DEFINER RPC', v_owner_name;
  END IF;
END
$verify_owner$;
