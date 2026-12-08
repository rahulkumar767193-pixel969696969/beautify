import {
  ALBUMS,
  ARTISTS,
  CATEGORIES,
  CURATED_PLAYLISTS,
  LANGUAGE_CATEGORIES,
  PODCAST_EPISODES,
  TRACKS,
} from '../data/mockCatalog';
import { apiRequest } from './apiClient';

/**
 * Modular Music Service
 * Connects to Python FastAPI backend (YouTube Data API v3 + Licensed Provider Adapter)
 * and resolves authorized local Beatify studio collections without 30-second iTunes previews.
 */
export const musicService = {
  async checkHealth() {
    try {
      const data = await apiRequest('/health');
      if (data && typeof data === 'object' && 'status' in data) {
        return data;
      }
      return {
        status: 'offline',
        providers: { youtube: false, licensed: false },
        supabaseConfigured: false,
      };
    } catch {
      return {
        status: 'offline',
        providers: { youtube: false, licensed: false },
        supabaseConfigured: false,
      };
    }
  },

  async getProviders() {
    try {
      const data = await apiRequest('/providers');
      if (data && typeof data === 'object' && Array.isArray(data.providers)) {
        return data;
      }
      return { providers: [] };
    } catch {
      return { providers: [] };
    }
  },

  async getHomeFeed() {
    return {
      trendingTracks: TRACKS.filter((t) => t.trending),
      popularAlbums: ALBUMS,
      recommendedArtists: ARTISTS,
      curatedPlaylists: CURATED_PLAYLISTS,
      languageCategories: LANGUAGE_CATEGORIES,
      podcasts: PODCAST_EPISODES,
      allTracks: TRACKS,
    };
  },

  async getLanguageSection(langId, section = 'trending', pageToken = null) {
    const params = new URLSearchParams({ section });
    if (pageToken) params.set('page_token', pageToken);
    return apiRequest(`/languages/${encodeURIComponent(langId)}?${params.toString()}`);
  },

  async searchCatalog({
    query,
    language = 'all',
    latest = false,
    pageToken = null,
    userPlaylists = [],
  }) {
    const trimmed = query.trim();
    const qLower = trimmed.toLowerCase();
    const allPlaylists = [...CURATED_PLAYLISTS, ...userPlaylists];

    const localTracks = trimmed
      ? TRACKS.filter(
          (t) =>
            (language === 'all' || t.language === language) &&
            (t.title.toLowerCase().includes(qLower) ||
              t.artistName.toLowerCase().includes(qLower) ||
              t.albumTitle.toLowerCase().includes(qLower) ||
              t.genre.toLowerCase().includes(qLower) ||
              t.language.toLowerCase().includes(qLower))
        )
      : [];

    const localAlbums = trimmed
      ? ALBUMS.filter(
          (a) =>
            (language === 'all' || a.language === language) &&
            (a.title.toLowerCase().includes(qLower) ||
              a.artistName.toLowerCase().includes(qLower) ||
              a.genre.toLowerCase().includes(qLower))
        )
      : [];

    const localArtists = trimmed
      ? ARTISTS.filter(
          (ar) =>
            (language === 'all' || ar.language === language) &&
            (ar.name.toLowerCase().includes(qLower) || ar.genre.toLowerCase().includes(qLower))
        )
      : [];

    const matchingPlaylists = trimmed
      ? allPlaylists.filter(
          (p) =>
            p.title.toLowerCase().includes(qLower) ||
            (p.description && p.description.toLowerCase().includes(qLower))
        )
      : [];

    if (!trimmed) {
      return {
        query: '',
        language,
        youtube: { configured: false, items: [], nextPageToken: null, prevPageToken: null, error: null },
        licensed: { configured: false, items: [], error: null },
        localTracks: [],
        albums: [],
        artists: [],
        playlists: [],
      };
    }

    let remoteData = {
      youtube: {
        configured: null,
        items: [],
        nextPageToken: null,
        prevPageToken: null,
        error: null,
      },
      licensed: { configured: null, items: [], error: null },
    };

    try {
      const params = new URLSearchParams({
        q: trimmed,
        language,
        latest: String(latest),
      });
      if (pageToken) params.set('page_token', pageToken);
      const res = await apiRequest(`/search?${params.toString()}`);
      if (res && typeof res === 'object') {
        remoteData = {
          youtube: res.youtube || remoteData.youtube,
          licensed: res.licensed || remoteData.licensed,
        };
      }
    } catch (err) {
      remoteData.youtube.configured = null;
      remoteData.youtube.error = err?.message || 'Backend search unreachable.';
    }

    return {
      query: trimmed,
      language,
      youtube: remoteData.youtube,
      licensed: remoteData.licensed,
      localTracks,
      albums: localAlbums,
      artists: localArtists,
      playlists: matchingPlaylists,
    };
  },

  async getAlbumById(albumId) {
    const album = ALBUMS.find((a) => a.id === albumId);
    if (!album) return null;
    const tracks = TRACKS.filter((t) => t.albumId === albumId);
    return { ...album, tracks };
  },

  async getArtistById(artistId) {
    const artist = ARTISTS.find((a) => a.id === artistId);
    if (!artist) return null;
    const tracks = TRACKS.filter((t) => t.artistId === artistId);
    const albums = ALBUMS.filter((a) => a.artistId === artistId);
    const relatedArtists = ARTISTS.filter((a) => a.id !== artistId).slice(0, 4);
    return { ...artist, tracks, albums, relatedArtists };
  },

  async getCategories() {
    return CATEGORIES;
  },
};
