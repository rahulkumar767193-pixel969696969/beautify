import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ALBUMS, ARTISTS, CURATED_PLAYLISTS, TRACKS } from '../data/mockCatalog';
import { useAuth } from './AuthContext';
import { libraryService } from '../services/libraryService';
import { playlistService } from '../services/playlistService';

const LibraryContext = createContext(null);

const EXTRA_STORAGE_KEYS = {
  LIKED_PLAYLISTS: 'beatify_liked_playlists_v2',
  DOWNLOADED_PLAYLISTS: 'beatify_downloaded_playlists_v2',
  LISTENING_HISTORY: 'beatify_listening_history_v2',
};

function readExtra(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeExtra(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage limits
  }
}

function toSongMetadata(track) {
  if (!track || typeof track !== 'object' || !track.id) return null;
  const idStr = String(track.id);
  const rawAud = track.audiusTrackId || (idStr.startsWith('aud-') ? idStr.slice(4) : null);
  const isAudius = track.sourceType === 'audius' || Boolean(rawAud && idStr.startsWith('aud-'));
  const isLicensed = track.sourceType === 'licensed';

  return {
    id: idStr,
    title: String(track.title || 'Untitled Track'),
    artist_id: !isAudius && track.artistId ? String(track.artistId) : null,
    artist_name: String(track.artistName || 'Unknown Artist'),
    album_id: !isAudius && track.albumId ? String(track.albumId) : null,
    album_title: String(track.albumTitle || ''),
    language: String(track.language || 'hindi'),
    genre: String(track.genre || 'Music'),
    mood: String(track.mood || 'trending'),
    duration_seconds: Math.max(0, Math.round(Number(track.duration) || 0)),
    cover_url: track.cover || null,
    provider: isAudius ? 'audius' : isLicensed ? 'licensed' : 'studio_demo',
    youtube_video_id: null,
    audius_track_id: isAudius ? rawAud : null,
    audio_url: track.audioUrl || null,
    is_full_length: Boolean(track.isFullLength ?? false),
  };
}

function toAlbumMetadata(album) {
  if (!album || typeof album !== 'object' || !album.id) return null;
  return {
    id: String(album.id),
    title: String(album.title || 'Untitled Album'),
    artist_id: album.artistId ? String(album.artistId) : null,
    artist_name: String(album.artistName || 'Unknown Artist'),
    genre: String(album.genre || 'Music'),
    language: String(album.language || 'hindi'),
    release_year: album.year ? Number(album.year) : null,
    cover_url: album.cover || null,
    description: String(album.description || ''),
    provider: 'licensed',
  };
}

const DEFAULT_HISTORY = [
  {
    id: 'hist-1',
    trackId: 'trk-01',
    title: 'Obsidian Nocturne',
    artistName: 'Kaelen Vance',
    cover: '/covers/album-1.jpg',
    language: 'hindi',
    durationSeconds: 26,
    playedAt: '2026-12-06T09:10:00Z',
  },
  {
    id: 'hist-2',
    trackId: 'trk-05',
    title: 'Monolith Dub',
    artistName: 'Solen Ray',
    cover: '/covers/album-4.jpg',
    language: 'telugu',
    durationSeconds: 24,
    playedAt: '2026-12-06T08:45:00Z',
  },
  {
    id: 'hist-3',
    trackId: 'trk-02',
    title: 'Chrome Horizon',
    artistName: 'Henrik Holm',
    cover: '/covers/album-2.jpg',
    language: 'english',
    durationSeconds: 25,
    playedAt: '2026-12-06T08:15:00Z',
  },
  {
    id: 'hist-4',
    trackId: 'trk-03',
    title: 'Velvet Static',
    artistName: 'Noctis Collective',
    cover: '/covers/album-3.jpg',
    language: 'punjabi',
    durationSeconds: 24,
    playedAt: '2026-12-06T07:50:00Z',
  },
];

export function LibraryProvider({ children }) {
  const {
    supabaseConfigured,
    user,
    accessToken,
    authorizedRequest,
    applyRemotePreferences,
  } = useAuth();

  const isSupabaseSession = Boolean(
    supabaseConfigured && accessToken && user?.mode === 'supabase'
  );

  const [userPlaylists, setUserPlaylists] = useState([]);
  const [curatedPlaylists, setCuratedPlaylists] = useState(CURATED_PLAYLISTS);
  const [likedTrackIds, setLikedTrackIds] = useState([]);
  const [likedPlaylistIds, setLikedPlaylistIds] = useState(() =>
    readExtra(EXTRA_STORAGE_KEYS.LIKED_PLAYLISTS, ['bollywood-trending'])
  );
  const [downloadedPlaylistIds, setDownloadedPlaylistIds] = useState(() =>
    readExtra(EXTRA_STORAGE_KEYS.DOWNLOADED_PLAYLISTS, [])
  );
  const [savedAlbumIds, setSavedAlbumIds] = useState([]);
  const [recentlyPlayedIds, setRecentlyPlayedIds] = useState([]);
  const [listeningHistory, setListeningHistory] = useState(() =>
    readExtra(EXTRA_STORAGE_KEYS.LISTENING_HISTORY, DEFAULT_HISTORY)
  );
  const [followedArtistIds, setFollowedArtistIds] = useState([]);
  const [trackRegistry, setTrackRegistry] = useState({});
  const [albumRegistry, setAlbumRegistry] = useState({});
  const [isLoaded, setIsLoaded] = useState(false);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [pendingTrackForNewPlaylist, setPendingTrackForNewPlaylist] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const trackRegistryRef = useRef(trackRegistry);
  const albumRegistryRef = useRef(albumRegistry);
  useEffect(() => {
    trackRegistryRef.current = trackRegistry;
  }, [trackRegistry]);
  useEffect(() => {
    albumRegistryRef.current = albumRegistry;
  }, [albumRegistry]);

  const showToast = useCallback((message) => {
    setToastMessage({ id: Date.now(), text: message });
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadLocalFallback = useCallback(async () => {
    const state = await libraryService.getInitialState();
    setUserPlaylists(state.userPlaylists);
    setCuratedPlaylists(state.curatedPlaylists || CURATED_PLAYLISTS);
    setLikedTrackIds(state.likedTrackIds);
    setLikedPlaylistIds(readExtra(EXTRA_STORAGE_KEYS.LIKED_PLAYLISTS, ['bollywood-trending']));
    setSavedAlbumIds(state.savedAlbumIds);
    setRecentlyPlayedIds(state.recentlyPlayedIds);
    setListeningHistory(readExtra(EXTRA_STORAGE_KEYS.LISTENING_HISTORY, DEFAULT_HISTORY));
    setFollowedArtistIds(state.followedArtistIds || []);
    setTrackRegistry(state.trackRegistry || {});
    setAlbumRegistry(state.albumRegistry || {});
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function hydrateLibrary() {
      if (!isSupabaseSession) {
        await loadLocalFallback();
        return;
      }

      try {
        const remote = await authorizedRequest('/library/state');
        if (!mounted) return;
        if (remote?.synced) {
          const nextTrackMap = {};
          for (const t of remote.tracks || []) {
            if (t?.id) nextTrackMap[t.id] = t;
          }
          const nextAlbumMap = {};
          for (const a of remote.albums || []) {
            if (a?.id) nextAlbumMap[a.id] = a;
          }

          const remoteHistory = remote.history || [];
          const uniqueRecentIds = [];
          for (const h of remoteHistory) {
            if (h.trackId && !uniqueRecentIds.includes(h.trackId)) {
              uniqueRecentIds.push(h.trackId);
            }
          }

          setUserPlaylists(remote.playlists || []);
          setCuratedPlaylists(CURATED_PLAYLISTS);
          setLikedTrackIds(remote.likedSongIds || []);
          setLikedPlaylistIds(remote.likedPlaylistIds || []);
          setSavedAlbumIds(remote.savedAlbumIds || []);
          setFollowedArtistIds(remote.followedArtistIds || []);
          setListeningHistory(remoteHistory);
          setRecentlyPlayedIds(uniqueRecentIds.slice(0, 18));
          setTrackRegistry((prev) => ({ ...prev, ...nextTrackMap }));
          setAlbumRegistry((prev) => ({ ...prev, ...nextAlbumMap }));
          if (remote.preferences) {
            applyRemotePreferences(remote.preferences);
          }
          setIsLoaded(true);
          return;
        }
      } catch {
        // If remote DB tables are not yet created or unreachable, preserve safe fallback
      }

      if (mounted) {
        await loadLocalFallback();
      }
    }

    hydrateLibrary();
    return () => {
      mounted = false;
    };
  }, [isSupabaseSession, user?.id, authorizedRequest, applyRemotePreferences, loadLocalFallback]);

  const registerTracks = useCallback(
    (items) => {
      const list = Array.isArray(items) ? items : [items];
      const valid = list.filter((t) => t && typeof t === 'object' && t.id);
      if (valid.length === 0) return;

      setTrackRegistry((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const t of valid) {
          if (!next[t.id] || next[t.id].title !== t.title || next[t.id].cover !== t.cover) {
            next[t.id] = t;
            changed = true;
          }
        }
        if (!changed) return prev;
        if (!isSupabaseSession) libraryService.saveTrackRegistry(next);
        return next;
      });
    },
    [isSupabaseSession]
  );

  const registerAlbums = useCallback(
    (items) => {
      const list = Array.isArray(items) ? items : [items];
      const valid = list.filter((a) => a && typeof a === 'object' && a.id);
      if (valid.length === 0) return;

      setAlbumRegistry((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const a of valid) {
          if (!next[a.id]) {
            next[a.id] = a;
            changed = true;
          }
        }
        if (!changed) return prev;
        if (!isSupabaseSession) libraryService.saveAlbumRegistry(next);
        return next;
      });
    },
    [isSupabaseSession]
  );

  const resolveTrack = useCallback(
    (trackOrId) => {
      if (!trackOrId) return null;
      if (typeof trackOrId === 'object') return trackOrId;
      return trackRegistryRef.current[trackOrId] || TRACKS.find((t) => t.id === trackOrId) || null;
    },
    []
  );

  const resolveAlbum = useCallback(
    (albumOrId) => {
      if (!albumOrId) return null;
      if (typeof albumOrId === 'object') return albumOrId;
      return albumRegistryRef.current[albumOrId] || ALBUMS.find((a) => a.id === albumOrId) || null;
    },
    []
  );

  const isTrackLiked = useCallback((trackId) => likedTrackIds.includes(trackId), [likedTrackIds]);
  const isPlaylistLiked = useCallback(
    (playlistId) => likedPlaylistIds.includes(playlistId),
    [likedPlaylistIds]
  );
  const isPlaylistDownloaded = useCallback(
    (playlistId) => downloadedPlaylistIds.includes(playlistId),
    [downloadedPlaylistIds]
  );
  const isAlbumSaved = useCallback((albumId) => savedAlbumIds.includes(albumId), [savedAlbumIds]);
  const isArtistFollowed = useCallback(
    (artistId) => followedArtistIds.includes(artistId),
    [followedArtistIds]
  );

  const toggleLikeTrack = useCallback(
    (trackOrId) => {
      const resolved = resolveTrack(trackOrId);
      const trackId = typeof trackOrId === 'object' ? trackOrId?.id : trackOrId;
      if (!trackId) return;
      if (typeof trackOrId === 'object') registerTracks(trackOrId);

      const exists = likedTrackIds.includes(trackId);
      const next = exists
        ? likedTrackIds.filter((id) => id !== trackId)
        : [trackId, ...likedTrackIds];
      setLikedTrackIds(next);
      if (!isSupabaseSession) libraryService.saveLikedTrackIds(next);
      showToast(exists ? 'Removed from Liked Songs' : 'Added to Liked Songs');

      if (isSupabaseSession) {
        const req = exists
          ? authorizedRequest(`/library/likes/${encodeURIComponent(trackId)}`, {
              method: 'DELETE',
            })
          : authorizedRequest('/library/likes', {
              method: 'POST',
              body: JSON.stringify({
                song: toSongMetadata(resolved || { id: trackId, title: trackId }),
              }),
            });
        req.catch((err) => {
          setLikedTrackIds(likedTrackIds);
          showToast(err?.message || 'Failed to sync liked song to Supabase');
        });
      }
    },
    [likedTrackIds, isSupabaseSession, registerTracks, resolveTrack, authorizedRequest, showToast]
  );

  const toggleLikePlaylist = useCallback(
    (playlistId) => {
      const exists = likedPlaylistIds.includes(playlistId);
      const next = exists
        ? likedPlaylistIds.filter((id) => id !== playlistId)
        : [playlistId, ...likedPlaylistIds];
      setLikedPlaylistIds(next);
      if (!isSupabaseSession) writeExtra(EXTRA_STORAGE_KEYS.LIKED_PLAYLISTS, next);
      showToast(exists ? 'Removed playlist from Library' : 'Saved playlist to Library');

      if (isSupabaseSession) {
        authorizedRequest(`/library/playlists/${encodeURIComponent(playlistId)}/save`, {
          method: exists ? 'DELETE' : 'POST',
        }).catch((err) => {
          setLikedPlaylistIds(likedPlaylistIds);
          showToast(err?.message || 'Failed to sync saved playlist');
        });
      }
    },
    [likedPlaylistIds, isSupabaseSession, authorizedRequest, showToast]
  );

  const toggleDownloadPlaylist = useCallback(
    (playlistId, hasExternalStreams = false) => {
      if (hasExternalStreams) {
        showToast('External streams require internet. Local studio demo tracks cached.');
      }
      setDownloadedPlaylistIds((prev) => {
        const exists = prev.includes(playlistId);
        const next = exists ? prev.filter((id) => id !== playlistId) : [playlistId, ...prev];
        writeExtra(EXTRA_STORAGE_KEYS.DOWNLOADED_PLAYLISTS, next);
        if (!hasExternalStreams) {
          showToast(exists ? 'Removed offline cache' : 'Available offline for local demo tracks');
        }
        return next;
      });
    },
    [showToast]
  );

  const toggleSaveAlbum = useCallback(
    (albumOrId) => {
      const resolved = resolveAlbum(albumOrId);
      const albumId = typeof albumOrId === 'object' ? albumOrId?.id : albumOrId;
      if (!albumId) return;
      if (typeof albumOrId === 'object') registerAlbums(albumOrId);

      const exists = savedAlbumIds.includes(albumId);
      const next = exists
        ? savedAlbumIds.filter((id) => id !== albumId)
        : [albumId, ...savedAlbumIds];
      setSavedAlbumIds(next);
      if (!isSupabaseSession) libraryService.saveSavedAlbumIds(next);
      showToast(exists ? 'Removed album from Library' : 'Saved album to Library');

      if (isSupabaseSession) {
        const req = exists
          ? authorizedRequest(`/library/albums/${encodeURIComponent(albumId)}`, {
              method: 'DELETE',
            })
          : authorizedRequest('/library/albums', {
              method: 'POST',
              body: JSON.stringify({
                album: toAlbumMetadata(resolved || { id: albumId, title: albumId }),
              }),
            });
        req.catch((err) => {
          setSavedAlbumIds(savedAlbumIds);
          showToast(err?.message || 'Failed to sync saved album to Supabase');
        });
      }
    },
    [savedAlbumIds, isSupabaseSession, registerAlbums, resolveAlbum, authorizedRequest, showToast]
  );

  const toggleFollowArtist = useCallback(
    (artistId) => {
      const exists = followedArtistIds.includes(artistId);
      const next = exists
        ? followedArtistIds.filter((id) => id !== artistId)
        : [artistId, ...followedArtistIds];
      setFollowedArtistIds(next);
      if (!isSupabaseSession) libraryService.saveFollowedArtistIds(next);
      showToast(exists ? 'Unfollowed artist' : 'Following artist');

      if (isSupabaseSession) {
        const artistObj = ARTISTS.find((a) => a.id === artistId);
        authorizedRequest(`/library/follows/${encodeURIComponent(artistId)}`, {
          method: exists ? 'DELETE' : 'POST',
          ...(exists
            ? {}
            : {
                body: JSON.stringify({
                  artist: {
                    id: artistId,
                    name: artistObj?.name || artistId,
                    genre: artistObj?.genre || 'Music',
                    language: artistObj?.language || 'hindi',
                    image_url: artistObj?.image || null,
                    bio: artistObj?.bio || '',
                  },
                }),
              }),
        }).catch((err) => {
          setFollowedArtistIds(followedArtistIds);
          showToast(err?.message || 'Failed to sync artist follow');
        });
      }
    },
    [followedArtistIds, isSupabaseSession, authorizedRequest, showToast]
  );

  const recordRecentlyPlayed = useCallback(
    (trackOrId) => {
      const trackObj = resolveTrack(trackOrId);
      const trackId = trackObj?.id || (typeof trackOrId === 'string' ? trackOrId : null);
      if (!trackId) return;
      if (trackObj) registerTracks(trackObj);

      setRecentlyPlayedIds((prev) => {
        const next = [trackId, ...prev.filter((id) => id !== trackId)].slice(0, 18);
        if (!isSupabaseSession) libraryService.saveRecentlyPlayedIds(next);
        return next;
      });

      if (trackObj) {
        setListeningHistory((prev) => {
          const entry = {
            id: `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            trackId: trackObj.id,
            title: trackObj.title,
            artistName: trackObj.artistName,
            cover: trackObj.cover,
            language: trackObj.language || 'english',
            durationSeconds: trackObj.duration || 25,
            playedAt: new Date().toISOString(),
          };
          const next = [entry, ...prev].slice(0, 100);
          if (!isSupabaseSession) writeExtra(EXTRA_STORAGE_KEYS.LISTENING_HISTORY, next);
          return next;
        });
      }

      if (isSupabaseSession) {
        authorizedRequest('/library/history', {
          method: 'POST',
          body: JSON.stringify({
            song_id: trackId,
            language: trackObj?.language || 'hindi',
            duration_listened_seconds: Math.max(0, Math.round(Number(trackObj?.duration) || 25)),
            song: toSongMetadata(trackObj),
          }),
        }).catch(() => {});
      }
    },
    [isSupabaseSession, registerTracks, resolveTrack, authorizedRequest]
  );

  const clearListeningHistory = useCallback(() => {
    setListeningHistory([]);
    setRecentlyPlayedIds([]);
    if (!isSupabaseSession) {
      writeExtra(EXTRA_STORAGE_KEYS.LISTENING_HISTORY, []);
      libraryService.saveRecentlyPlayedIds([]);
    } else {
      authorizedRequest('/library/history', { method: 'DELETE' }).catch(() => {});
    }
    showToast('Listening history cleared');
  }, [isSupabaseSession, authorizedRequest, showToast]);

  const openCreatePlaylistModal = useCallback(
    (initialTrackOrId = null) => {
      if (initialTrackOrId && typeof initialTrackOrId === 'object') {
        registerTracks(initialTrackOrId);
        setPendingTrackForNewPlaylist(initialTrackOrId.id);
      } else {
        setPendingTrackForNewPlaylist(initialTrackOrId);
      }
      setIsCreateModalOpen(true);
    },
    [registerTracks]
  );

  const closeCreatePlaylistModal = useCallback(() => {
    setIsCreateModalOpen(false);
    setPendingTrackForNewPlaylist(null);
  }, []);

  const createPlaylist = useCallback(
    async ({ title, description }) => {
      const initialTrackId = pendingTrackForNewPlaylist;
      const newPlaylist = playlistService.createPlaylistPayload({ title, description });
      if (initialTrackId) {
        newPlaylist.trackIds = [initialTrackId];
      }

      if (isSupabaseSession) {
        const res = await authorizedRequest('/library/playlists', {
          method: 'POST',
          body: JSON.stringify({
            title: newPlaylist.title,
            description: newPlaylist.description,
            language: newPlaylist.language,
            cover_url: newPlaylist.cover,
            is_public: true,
          }),
        });
        const remotePl = res?.playlist;
        if (remotePl?.id) {
          if (initialTrackId) {
            const songObj = resolveTrack(initialTrackId);
            await authorizedRequest(`/library/playlists/${encodeURIComponent(remotePl.id)}/songs`, {
              method: 'POST',
              body: JSON.stringify({
                song_id: initialTrackId,
                position: 0,
                song: toSongMetadata(songObj),
              }),
            });
          }
          const hydrated = {
            ...remotePl,
            trackIds: initialTrackId ? [initialTrackId] : [],
          };
          setUserPlaylists((prev) => [hydrated, ...prev]);
          showToast(`Created playlist "${hydrated.title}"`);
          closeCreatePlaylistModal();
          return hydrated;
        }
      }

      setUserPlaylists((prev) => {
        const next = [newPlaylist, ...prev];
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });
      showToast(`Created playlist "${newPlaylist.title}"`);
      closeCreatePlaylistModal();
      return newPlaylist;
    },
    [
      pendingTrackForNewPlaylist,
      isSupabaseSession,
      authorizedRequest,
      resolveTrack,
      closeCreatePlaylistModal,
      showToast,
    ]
  );

  const updatePlaylist = useCallback(
    (playlistId, { title, description }) => {
      const previous = userPlaylists;
      setUserPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                title: title.trim() || pl.title,
                description: description?.trim() || pl.description,
              }
            : pl
        );
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });
      showToast('Playlist updated');

      if (isSupabaseSession) {
        authorizedRequest(`/library/playlists/${encodeURIComponent(playlistId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title?.trim() || undefined,
            description: description?.trim() || undefined,
          }),
        }).catch((err) => {
          setUserPlaylists(previous);
          showToast(err?.message || 'Failed to update playlist');
        });
      }
    },
    [userPlaylists, isSupabaseSession, authorizedRequest, showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId) => {
      const previous = userPlaylists;
      setUserPlaylists((prev) => {
        const next = prev.filter((pl) => pl.id !== playlistId);
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });
      showToast('Playlist deleted');

      if (isSupabaseSession) {
        authorizedRequest(`/library/playlists/${encodeURIComponent(playlistId)}`, {
          method: 'DELETE',
        }).catch((err) => {
          setUserPlaylists(previous);
          showToast(err?.message || 'Failed to delete playlist');
        });
      }
    },
    [userPlaylists, isSupabaseSession, authorizedRequest, showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId, trackOrId) => {
      const resolved = resolveTrack(trackOrId);
      const trackId = typeof trackOrId === 'object' ? trackOrId?.id : trackOrId;
      if (!trackId) return;
      if (typeof trackOrId === 'object') registerTracks(trackOrId);

      const target = userPlaylists.find((pl) => pl.id === playlistId);
      if (!target) return;
      if (target.trackIds.includes(trackId)) {
        showToast(`Already in "${target.title}"`);
        return;
      }

      const nextPosition = target.trackIds.length;
      const previous = userPlaylists;
      setUserPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId && !pl.trackIds.includes(trackId)
            ? { ...pl, trackIds: [...pl.trackIds, trackId] }
            : pl
        );
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });
      showToast(`Added to "${target.title}"`);

      if (isSupabaseSession) {
        authorizedRequest(`/library/playlists/${encodeURIComponent(playlistId)}/songs`, {
          method: 'POST',
          body: JSON.stringify({
            song_id: trackId,
            position: nextPosition,
            song: toSongMetadata(resolved || { id: trackId, title: trackId }),
          }),
        }).catch((err) => {
          setUserPlaylists(previous);
          showToast(err?.message || 'Failed to add track to playlist');
        });
      }
    },
    [userPlaylists, isSupabaseSession, registerTracks, resolveTrack, authorizedRequest, showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId, trackId) => {
      const previous = userPlaylists;
      setUserPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
            : pl
        );
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });
      showToast('Removed track from playlist');

      if (isSupabaseSession) {
        authorizedRequest(
          `/library/playlists/${encodeURIComponent(playlistId)}/songs/${encodeURIComponent(trackId)}`,
          { method: 'DELETE' }
        ).catch((err) => {
          setUserPlaylists(previous);
          showToast(err?.message || 'Failed to remove track from playlist');
        });
      }
    },
    [userPlaylists, isSupabaseSession, authorizedRequest, showToast]
  );

  const reorderPlaylistTrack = useCallback(
    (playlistId, fromIndex, toIndex) => {
      const target = userPlaylists.find((pl) => pl.id === playlistId);
      if (!target) return;
      const reorderedIds = [...target.trackIds];
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= reorderedIds.length ||
        toIndex >= reorderedIds.length
      ) {
        return;
      }
      const [moved] = reorderedIds.splice(fromIndex, 1);
      reorderedIds.splice(toIndex, 0, moved);

      const previous = userPlaylists;
      setUserPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId ? { ...pl, trackIds: reorderedIds } : pl
        );
        if (!isSupabaseSession) libraryService.saveUserPlaylists(next);
        return next;
      });

      if (isSupabaseSession) {
        authorizedRequest(`/library/playlists/${encodeURIComponent(playlistId)}/reorder`, {
          method: 'PUT',
          body: JSON.stringify({ song_ids: reorderedIds }),
        }).catch((err) => {
          setUserPlaylists(previous);
          showToast(err?.message || 'Failed to reorder playlist tracks');
        });
      }
    },
    [userPlaylists, isSupabaseSession, authorizedRequest, showToast]
  );

  const likedTracks = useMemo(
    () => likedTrackIds.map((id) => resolveTrack(id)).filter(Boolean),
    [likedTrackIds, resolveTrack]
  );

  const savedAlbums = useMemo(
    () =>
      savedAlbumIds
        .map((id) => albumRegistry[id] || ALBUMS.find((a) => a.id === id))
        .filter(Boolean),
    [savedAlbumIds, albumRegistry]
  );

  const recentlyPlayedTracks = useMemo(
    () => recentlyPlayedIds.map((id) => resolveTrack(id)).filter(Boolean),
    [recentlyPlayedIds, resolveTrack]
  );

  const allPlaylists = useMemo(
    () => [...userPlaylists, ...curatedPlaylists],
    [userPlaylists, curatedPlaylists]
  );

  const getPlaylistById = useCallback(
    (playlistId) => {
      if (playlistId === 'liked') {
        return {
          id: 'liked',
          title: 'Liked Songs',
          description: 'Your personal archive of favorite songs and music videos on BEATIFY.',
          cover: '/covers/liked-songs.jpg',
          owner: 'You',
          isUserCreated: false,
          isLikedCollection: true,
          tracks: likedTracks,
        };
      }
      const pl = allPlaylists.find((p) => p.id === playlistId);
      if (!pl) return null;
      const tracks = pl.trackIds.map((id) => resolveTrack(id)).filter(Boolean);
      return { ...pl, tracks };
    },
    [allPlaylists, likedTracks, resolveTrack]
  );

  const wrappedStats = useMemo(() => {
    const songCounts = {};
    const artistCounts = {};
    const langCounts = {};
    let totalSeconds = 0;

    for (const item of listeningHistory) {
      totalSeconds += item.durationSeconds || 25;

      if (!songCounts[item.trackId]) {
        songCounts[item.trackId] = {
          trackId: item.trackId,
          title: item.title,
          artistName: item.artistName,
          cover: item.cover,
          count: 0,
        };
      }
      songCounts[item.trackId].count += 1;

      if (!artistCounts[item.artistName]) {
        artistCounts[item.artistName] = { name: item.artistName, count: 0, cover: item.cover };
      }
      artistCounts[item.artistName].count += 1;

      const lang = (item.language || 'english').toLowerCase();
      langCounts[lang] = (langCounts[lang] || 0) + 1;
    }

    const totalPlays = listeningHistory.length;
    const topSongs = Object.values(songCounts).sort((a, b) => b.count - a.count).slice(0, 5);
    const topArtists = Object.values(artistCounts).sort((a, b) => b.count - a.count).slice(0, 5);
    const topLanguages = Object.entries(langCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([language, count]) => ({
        language,
        count,
        percent: totalPlays > 0 ? Math.round((count / totalPlays) * 100) : 0,
      }));

    return {
      totalPlays,
      totalMinutes: Math.max(1, Math.round(totalSeconds / 60)),
      topSongs,
      topArtists,
      topLanguages,
    };
  }, [listeningHistory]);

  const value = {
    isLoaded,
    isSupabaseSynced: isSupabaseSession,
    userPlaylists,
    curatedPlaylists,
    allPlaylists,
    likedTrackIds,
    likedTracks,
    likedPlaylistIds,
    downloadedPlaylistIds,
    savedAlbumIds,
    savedAlbums,
    recentlyPlayedIds,
    recentlyPlayedTracks,
    listeningHistory,
    wrappedStats,
    followedArtistIds,
    isTrackLiked,
    isPlaylistLiked,
    isPlaylistDownloaded,
    isAlbumSaved,
    isArtistFollowed,
    toggleLikeTrack,
    toggleLikePlaylist,
    toggleDownloadPlaylist,
    toggleSaveAlbum,
    toggleFollowArtist,
    recordRecentlyPlayed,
    clearListeningHistory,
    resolveTrack,
    registerTracks,
    registerAlbums,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTrack,
    getPlaylistById,
    isCreateModalOpen,
    openCreatePlaylistModal,
    closeCreatePlaylistModal,
    toastMessage,
    showToast,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within a LibraryProvider');
  return ctx;
}
