-- ============================================================================
-- BEATIFY PostgreSQL / Supabase Migration 001 (Strictly Additive / Non-Destructive)
-- Preserves all existing tables, records, triggers, and RLS policies.
-- Does NOT drop, truncate, or delete any existing objects or data.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. User Profiles (extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'BEATIFY Listener',
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Artists (shared read-only catalog metadata)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT 'Music',
  language TEXT NOT NULL DEFAULT 'hindi',
  image_url TEXT,
  bio TEXT DEFAULT '',
  monthly_listeners BIGINT NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Albums (shared read-only catalog metadata)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT REFERENCES public.artists(id) ON DELETE SET NULL,
  artist_name TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT 'Music',
  language TEXT NOT NULL DEFAULT 'hindi',
  release_year INT,
  cover_url TEXT,
  description TEXT DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'licensed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Songs (metadata + YouTube ID / authorized URL only; zero audio binaries)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.songs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id TEXT REFERENCES public.artists(id) ON DELETE SET NULL,
  artist_name TEXT NOT NULL,
  album_id TEXT REFERENCES public.albums(id) ON DELETE SET NULL,
  album_title TEXT DEFAULT '',
  language TEXT NOT NULL DEFAULT 'hindi',
  genre TEXT NOT NULL DEFAULT 'Music',
  mood TEXT DEFAULT 'trending',
  duration_seconds INT NOT NULL DEFAULT 0,
  cover_url TEXT,
  provider TEXT NOT NULL DEFAULT 'youtube',
  youtube_video_id TEXT,
  audio_url TEXT,
  is_full_length BOOLEAN NOT NULL DEFAULT TRUE,
  release_year INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. Playlists
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.playlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  cover_url TEXT,
  language TEXT DEFAULT 'all',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_editorial BOOLEAN NOT NULL DEFAULT FALSE,
  share_slug TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. Playlist Songs (ordered)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.playlist_songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id UUID NOT NULL REFERENCES public.playlists(id) ON DELETE CASCADE,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  position INT NOT NULL DEFAULT 0,
  added_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (playlist_id, song_id)
);

-- ----------------------------------------------------------------------------
-- 7. Liked Songs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.liked_songs (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  liked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, song_id)
);

-- ----------------------------------------------------------------------------
-- 8. Artist Follows
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follows (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  artist_id TEXT NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
  followed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, artist_id)
);

-- ----------------------------------------------------------------------------
-- 9. Listening History (Recently Played & Wrapped)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.listening_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  song_id TEXT NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'hindi',
  duration_listened_seconds INT NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. User Preferences
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_languages TEXT[] NOT NULL DEFAULT ARRAY['hindi', 'telugu', 'english'],
  audio_quality TEXT NOT NULL DEFAULT 'high',
  autoplay BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. Saved Albums (Library album bookmarks)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_albums (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  album_id TEXT NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, album_id)
);

-- ----------------------------------------------------------------------------
-- 12. Liked Playlists (TEXT playlist_id supports both curated slugs & UUIDs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.liked_playlists (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  playlist_id TEXT NOT NULL,
  liked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, playlist_id)
);

-- ============================================================================
-- Indexes (IF NOT EXISTS)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_songs_language ON public.songs(language);
CREATE INDEX IF NOT EXISTS idx_songs_artist_id ON public.songs(artist_id);
CREATE INDEX IF NOT EXISTS idx_songs_album_id ON public.songs(album_id);
CREATE INDEX IF NOT EXISTS idx_albums_artist_id ON public.albums(artist_id);
CREATE INDEX IF NOT EXISTS idx_albums_language ON public.albums(language);
CREATE INDEX IF NOT EXISTS idx_playlists_user_id ON public.playlists(user_id);
CREATE INDEX IF NOT EXISTS idx_playlist_songs_playlist_pos ON public.playlist_songs(playlist_id, position);
CREATE INDEX IF NOT EXISTS idx_liked_songs_user_id ON public.liked_songs(user_id);
CREATE INDEX IF NOT EXISTS idx_follows_user_id ON public.follows(user_id);
CREATE INDEX IF NOT EXISTS idx_history_user_played ON public.listening_history(user_id, played_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_albums_user_id ON public.saved_albums(user_id);
CREATE INDEX IF NOT EXISTS idx_liked_playlists_user_id ON public.liked_playlists(user_id);

-- ============================================================================
-- Trigger Functions & Additive Trigger Creation (preserves existing triggers)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data->>'display_name', ''),
      NULLIF(split_part(NEW.email, '@', 1), ''),
      'BEATIFY Listener'
    )
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $triggers$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname = 'public' AND c.relname = 'profiles' AND t.tgname = 'trg_profiles_updated_at'
  ) THEN
    CREATE TRIGGER trg_profiles_updated_at
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname = 'public' AND c.relname = 'playlists' AND t.tgname = 'trg_playlists_updated_at'
  ) THEN
    CREATE TRIGGER trg_playlists_updated_at
      BEFORE UPDATE ON public.playlists
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname = 'public' AND c.relname = 'user_preferences' AND t.tgname = 'trg_user_preferences_updated_at'
  ) THEN
    CREATE TRIGGER trg_user_preferences_updated_at
      BEFORE UPDATE ON public.user_preferences
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE NOT t.tgisinternal AND n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END
$triggers$;

-- ============================================================================
-- Row Level Security (RLS) — Additive Only (preserves any existing policies)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlist_songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.liked_songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listening_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.liked_playlists ENABLE ROW LEVEL SECURITY;

DO $policies$
BEGIN
  -- Shared catalog tables (public read; writes remain server-only via service_role)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'artists' AND policyname = 'Public read artists'
  ) THEN
    CREATE POLICY "Public read artists" ON public.artists FOR SELECT USING (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'albums' AND policyname = 'Public read albums'
  ) THEN
    CREATE POLICY "Public read albums" ON public.albums FOR SELECT USING (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'songs' AND policyname = 'Public read songs'
  ) THEN
    CREATE POLICY "Public read songs" ON public.songs FOR SELECT USING (TRUE);
  END IF;

  -- Profiles policies
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users read own profile'
  ) THEN
    CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users update own profile'
  ) THEN
    CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users insert own profile'
  ) THEN
    CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;

  -- Playlists policies
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'playlists' AND policyname = 'Read public or own playlists'
  ) THEN
    CREATE POLICY "Read public or own playlists" ON public.playlists
      FOR SELECT USING (is_public = TRUE OR auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'playlists' AND policyname = 'Manage own playlists'
  ) THEN
    CREATE POLICY "Manage own playlists" ON public.playlists
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Playlist songs policies
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'playlist_songs' AND policyname = 'Read accessible playlist songs'
  ) THEN
    CREATE POLICY "Read accessible playlist songs" ON public.playlist_songs
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.playlists p
          WHERE p.id = playlist_id AND (p.is_public = TRUE OR p.user_id = auth.uid())
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'playlist_songs' AND policyname = 'Modify own playlist songs'
  ) THEN
    CREATE POLICY "Modify own playlist songs" ON public.playlist_songs
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.playlists p
          WHERE p.id = playlist_id AND p.user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.playlists p
          WHERE p.id = playlist_id AND p.user_id = auth.uid()
        )
      );
  END IF;

  -- Owner-only personal library tables
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'liked_songs' AND policyname = 'Own liked songs'
  ) THEN
    CREATE POLICY "Own liked songs" ON public.liked_songs
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'follows' AND policyname = 'Own follows'
  ) THEN
    CREATE POLICY "Own follows" ON public.follows
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'listening_history' AND policyname = 'Own listening history'
  ) THEN
    CREATE POLICY "Own listening history" ON public.listening_history
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'Own user preferences'
  ) THEN
    CREATE POLICY "Own user preferences" ON public.user_preferences
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'saved_albums' AND policyname = 'Own saved albums'
  ) THEN
    CREATE POLICY "Own saved albums" ON public.saved_albums
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'liked_playlists' AND policyname = 'Own liked playlists'
  ) THEN
    CREATE POLICY "Own liked playlists" ON public.liked_playlists
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END
$policies$;
