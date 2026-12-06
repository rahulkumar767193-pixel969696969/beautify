import { CURATED_PLAYLISTS } from '../data/mockCatalog';

const STORAGE_KEYS = {
  USER_PLAYLISTS: 'beatify_user_playlists_v2',
  LIKED_TRACKS: 'beatify_liked_tracks_v2',
  SAVED_ALBUMS: 'beatify_saved_albums_v2',
  RECENTLY_PLAYED: 'beatify_recently_played_v2',
  FOLLOWED_ARTISTS: 'beatify_followed_artists_v2',
  TRACK_REGISTRY: 'beatify_track_registry_v2',
  ALBUM_REGISTRY: 'beatify_album_registry_v2',
};

const DEFAULT_USER_PLAYLISTS = [
  {
    id: 'user-late-night-edits',
    title: 'My Vibrant Mix',
    description: 'Personal rotation of multi-language favorites and studio tracks.',
    cover: '/covers/playlist-custom.jpg',
    owner: 'You',
    isUserCreated: true,
    createdAt: '2026-01-12T20:00:00Z',
    trackIds: ['trk-01', 'trk-04', 'trk-14'],
  },
];

const DEFAULT_LIKED_IDS = ['trk-01', 'trk-03', 'trk-04', 'trk-14'];
const DEFAULT_SAVED_ALBUMS = ['nocturne-studies', 'ash-and-ivory'];
const DEFAULT_RECENTLY_PLAYED = ['trk-01', 'trk-02', 'trk-03', 'trk-04'];

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const libraryService = {
  async getInitialState() {
    return {
      userPlaylists: readStorage(STORAGE_KEYS.USER_PLAYLISTS, DEFAULT_USER_PLAYLISTS),
      curatedPlaylists: CURATED_PLAYLISTS,
      likedTrackIds: readStorage(STORAGE_KEYS.LIKED_TRACKS, DEFAULT_LIKED_IDS),
      savedAlbumIds: readStorage(STORAGE_KEYS.SAVED_ALBUMS, DEFAULT_SAVED_ALBUMS),
      recentlyPlayedIds: readStorage(STORAGE_KEYS.RECENTLY_PLAYED, DEFAULT_RECENTLY_PLAYED),
      followedArtistIds: readStorage(STORAGE_KEYS.FOLLOWED_ARTISTS, ['kaelen-vance']),
      trackRegistry: readStorage(STORAGE_KEYS.TRACK_REGISTRY, {}),
      albumRegistry: readStorage(STORAGE_KEYS.ALBUM_REGISTRY, {}),
    };
  },

  saveUserPlaylists(playlists) {
    writeStorage(STORAGE_KEYS.USER_PLAYLISTS, playlists);
  },

  saveLikedTrackIds(ids) {
    writeStorage(STORAGE_KEYS.LIKED_TRACKS, ids);
  },

  saveSavedAlbumIds(ids) {
    writeStorage(STORAGE_KEYS.SAVED_ALBUMS, ids);
  },

  saveRecentlyPlayedIds(ids) {
    writeStorage(STORAGE_KEYS.RECENTLY_PLAYED, ids);
  },

  saveFollowedArtistIds(ids) {
    writeStorage(STORAGE_KEYS.FOLLOWED_ARTISTS, ids);
  },

  saveTrackRegistry(registry) {
    writeStorage(STORAGE_KEYS.TRACK_REGISTRY, registry);
  },

  saveAlbumRegistry(registry) {
    writeStorage(STORAGE_KEYS.ALBUM_REGISTRY, registry);
  },
};
