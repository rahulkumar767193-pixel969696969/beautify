import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TRACKS } from '../data/mockCatalog';
import { useLibrary } from './LibraryContext';

const PlayerContext = createContext(null);
const PLAYER_STORAGE_KEY = 'beatify_player_state_v1';

let persistentAudioEl = null;

function getTrackAudioSource(track) {
  return track?.authorizedAudioUrl || track?.audioUrl || null;
}

function inferImageMimeType(url) {
  const clean = (url || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  return undefined;
}

function buildMediaArtworkList(cover) {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://beautify-coral.vercel.app';
  const png192 = new URL('/icons/icon-192.png', origin).href;
  const png512 = new URL('/icons/icon-512.png', origin).href;

  if (!cover) {
    return [
      { src: png192, sizes: '192x192', type: 'image/png' },
      { src: png512, sizes: '512x512', type: 'image/png' },
    ];
  }

  let resolved = png512;
  try {
    resolved = new URL(cover, origin).href;
  } catch {
    resolved = png512;
  }

  const mime = inferImageMimeType(resolved);
  // Android Chrome lock-screen notifications reliably decode raster PNG/JPG/WebP,
  // whereas SVG covers are frequently dropped by Android MediaMetadata decoders.
  if (mime === 'image/svg+xml') {
    return [
      { src: png192, sizes: '192x192', type: 'image/png' },
      { src: png512, sizes: '512x512', type: 'image/png' },
    ];
  }

  const entry512 = mime
    ? { src: resolved, sizes: '512x512', type: mime }
    : { src: resolved, sizes: '512x512' };
  const entry256 = mime
    ? { src: resolved, sizes: '256x256', type: mime }
    : { src: resolved, sizes: '256x256' };
  const entry96 = mime
    ? { src: resolved, sizes: '96x96', type: mime }
    : { src: resolved, sizes: '96x96' };
  return [entry96, entry256, entry512];
}

function syncMediaMetadataForTrack(track) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
  if (typeof MediaMetadata === 'undefined') return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || 'BEATIFY',
      artist: track.artistName || 'BEATIFY Artist',
      album: track.albumTitle || 'BEATIFY',
      artwork: buildMediaArtworkList(track.cover),
    });
  } catch {
    // Ignore on browsers without MediaMetadata constructor support
  }
}

function syncMediaPositionState(durationVal, positionVal, playingVal) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  if (typeof navigator.mediaSession.setPositionState !== 'function') return;
  if (!Number.isFinite(durationVal) || durationVal <= 0) return;

  try {
    navigator.mediaSession.setPositionState({
      duration: durationVal,
      playbackRate: playingVal ? 1 : 0,
      position: Math.max(0, Math.min(Number.isFinite(positionVal) ? positionVal : 0, durationVal)),
    });
  } catch {
    // Ignore invalid position states during rapid track switches
  }
}

function getPersistentAudioElement() {
  if (typeof document === 'undefined') return null;
  if (persistentAudioEl && document.body?.contains(persistentAudioEl)) {
    return persistentAudioEl;
  }

  let existing = document.getElementById('beatify-persistent-audio');
  if (!existing) {
    existing = document.createElement('audio');
    existing.id = 'beatify-persistent-audio';
    existing.preload = 'auto';
    existing.playsInline = true;
    existing.setAttribute('playsinline', '');
    existing.setAttribute('webkit-playsinline', '');
    existing.setAttribute('aria-hidden', 'true');
    (document.body || document.documentElement).appendChild(existing);
  }
  persistentAudioEl = existing;
  return persistentAudioEl;
}

function readPersistedPlayer() {
  try {
    const raw = localStorage.getItem(PLAYER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function PlayerProvider({ children }) {
  const { recordRecentlyPlayed, registerTracks, showToast } = useLibrary();

  const saved = useRef(readPersistedPlayer()).current;

  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = getPersistentAudioElement() || new Audio();
    audioRef.current.preload = 'auto';
    audioRef.current.playsInline = true;
    audioRef.current.setAttribute('playsinline', '');
  }

  const lastPositionSyncRef = useRef(0);

  const [queue, setQueue] = useState(() => (saved?.queue?.length ? saved.queue : TRACKS));
  const [queueIndex, setQueueIndex] = useState(() => {
    const idx = saved?.queueIndex ?? 0;
    return idx >= 0 && idx < (saved?.queue?.length || TRACKS.length) ? idx : 0;
  });
  const [activeContext, setActiveContext] = useState(
    () => saved?.activeContext || { type: 'catalog', id: 'featured', name: 'BEATIFY Studio' }
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(saved?.currentTime || 0);
  const [duration, setDuration] = useState(() => {
    const t = (saved?.queue?.length ? saved.queue : TRACKS)[saved?.queueIndex || 0];
    return t?.duration || 26;
  });
  const [volume, setVolume] = useState(saved?.volume ?? 0.78);
  const [isMuted, setIsMuted] = useState(Boolean(saved?.isMuted));
  const [isShuffled, setIsShuffled] = useState(Boolean(saved?.isShuffled));
  const [repeatMode, setRepeatMode] = useState(saved?.repeatMode || 'off');
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  const currentTrack = queue[queueIndex] || TRACKS[0];
  const authorizedAudioSrc = getTrackAudioSource(currentTrack);
  const supportsBackgroundAudio = Boolean(authorizedAudioSrc);

  const stateRef = useRef({
    queue,
    queueIndex,
    isShuffled,
    repeatMode,
    isPlaying,
    volume,
    isMuted,
    currentTime,
    duration,
  });
  stateRef.current = {
    queue,
    queueIndex,
    isShuffled,
    repeatMode,
    isPlaying,
    volume,
    isMuted,
    currentTime,
    duration,
  };

  // Persist playback state cleanly
  useEffect(() => {
    try {
      localStorage.setItem(
        PLAYER_STORAGE_KEY,
        JSON.stringify({
          queue: queue.slice(0, 30),
          queueIndex,
          activeContext,
          currentTime: Math.floor(currentTime),
          volume,
          isMuted,
          isShuffled,
          repeatMode,
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [queue, queueIndex, activeContext, Math.floor(currentTime), volume, isMuted, isShuffled, repeatMode]);

  const startHtmlAudioDirect = useCallback(
    (track, shouldPlay = true) => {
      const audio = audioRef.current;
      if (!audio || !track) return false;
      const src = getTrackAudioSource(track);
      if (!src) {
        audio.pause();
        setIsPlaying(false);
        setIsBuffering(false);
        showToast('No authorized audio stream is available for this track.');
        return false;
      }

      const targetHref = new URL(src, window.location.origin).href;
      if (audio.src !== targetHref) {
        audio.src = src;
        audio.load();
        setCurrentTime(0);
        setDuration(track.duration || 0);
      }

      syncMediaMetadataForTrack(track);

      if (shouldPlay) {
        setIsBuffering(true);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (audio.src === targetHref) {
                setIsPlaying(true);
                setIsBuffering(false);
                if ('mediaSession' in navigator) {
                  try {
                    navigator.mediaSession.playbackState = 'playing';
                  } catch {
                    // Ignore
                  }
                }
              }
            })
            .catch(() => {
              if (audio.src === targetHref) {
                setIsBuffering(false);
                setIsPlaying(false);
              }
            });
        }
      }
      return true;
    },
    [showToast]
  );

  const playNext = useCallback(
    (isAutoAdvance = false) => {
      const { queue: q, queueIndex: idx, isShuffled: shuffled, repeatMode: repeat } = stateRef.current;
      if (q.length === 0) return;

      if (isAutoAdvance && repeat === 'one') {
        const current = q[idx];
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
        syncMediaPositionState(
          Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
            ? audioRef.current.duration
            : current?.duration || 0,
          0,
          true
        );
        setCurrentTime(0);
        setIsPlaying(true);
        return;
      }

      let nextIdx = idx + 1;
      if (shuffled && q.length > 1) {
        let rand = Math.floor(Math.random() * q.length);
        while (rand === idx) rand = Math.floor(Math.random() * q.length);
        nextIdx = rand;
      } else if (nextIdx >= q.length) {
        if (repeat === 'all' || !isAutoAdvance) {
          nextIdx = 0;
        } else {
          setIsPlaying(false);
          setCurrentTime(0);
          return;
        }
      }

      const nextTrack = q[nextIdx];
      // Drive the persistent HTMLAudioElement synchronously inside ended/next handlers
      // so Android Chrome keeps background audio focus alive while screen is locked.
      const started = nextTrack ? startHtmlAudioDirect(nextTrack, true) : false;
      setQueueIndex(nextIdx);
      setIsPlaying(started);
      if (nextTrack && started) recordRecentlyPlayed(nextTrack);
    },
    [recordRecentlyPlayed, startHtmlAudioDirect]
  );

  const playPrevious = useCallback(() => {
    const activeTime = audioRef.current.currentTime || currentTime;
    if (activeTime > 3) {
      audioRef.current.currentTime = 0;
      syncMediaPositionState(
        Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
          ? audioRef.current.duration
          : stateRef.current.duration,
        0,
        !audioRef.current.paused
      );
      setCurrentTime(0);
      return;
    }

    const { queue: q, queueIndex: idx } = stateRef.current;
    if (q.length === 0) return;
    const prevIdx = idx - 1 < 0 ? q.length - 1 : idx - 1;
    const prevTrack = q[prevIdx];
    const started = prevTrack ? startHtmlAudioDirect(prevTrack, true) : false;
    setQueueIndex(prevIdx);
    setIsPlaying(started);
    if (prevTrack && started) recordRecentlyPlayed(prevTrack);
  }, [currentTime, recordRecentlyPlayed, startHtmlAudioDirect]);

  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const handleDurationSync = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        syncMediaPositionState(audio.duration, audio.currentTime || 0, !audio.paused);
      }
    };
    const handleEnded = () => {
      playNext(true);
    };
    const handlePlay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      handleDurationSync();
    };
    const handlePause = () => {
      if (!audio.ended) {
        setIsPlaying(false);
        setIsBuffering(false);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          syncMediaPositionState(audio.duration, audio.currentTime || 0, false);
        }
      }
    };
    const handleWaiting = () => {
      setIsBuffering(true);
    };
    const handleCanPlay = () => {
      setIsBuffering(false);
    };
    const handleSeeked = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        syncMediaPositionState(audio.duration, audio.currentTime || 0, !audio.paused);
      }
    };
    const handleAudioError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleDurationSync);
    audio.addEventListener('durationchange', handleDurationSync);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('playing', handleCanPlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('stalled', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('seeked', handleSeeked);
    audio.addEventListener('error', handleAudioError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleDurationSync);
      audio.removeEventListener('durationchange', handleDurationSync);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('playing', handleCanPlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('stalled', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('seeked', handleSeeked);
      audio.removeEventListener('error', handleAudioError);
    };
  }, [playNext]);

  // Keep HTMLAudioElement synchronized with current track selection
  useEffect(() => {
    if (!currentTrack) return;
    const audio = audioRef.current;

    if (!authorizedAudioSrc) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    const targetHref = new URL(authorizedAudioSrc, window.location.origin).href;
    const srcChanged = audio.src !== targetHref;
    if (srcChanged) {
      audio.src = authorizedAudioSrc;
      audio.load();
      setCurrentTime(0);
      setDuration(currentTrack.duration || 0);
    }

    if (stateRef.current.isPlaying && (srcChanged || audio.paused)) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [currentTrack, authorizedAudioSrc]);

  useEffect(() => {
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    const audio = audioRef.current;
    if (!authorizedAudioSrc) {
      showToast('No authorized audio stream is available for this track.');
      return;
    }

    if (!audio.paused && !audio.ended) {
      audio.pause();
      setIsPlaying(false);
    } else {
      const targetHref = new URL(authorizedAudioSrc, window.location.origin).href;
      if (audio.src !== targetHref) {
        audio.src = authorizedAudioSrc;
        audio.load();
      }
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          recordRecentlyPlayed(currentTrack);
        })
        .catch(() => setIsPlaying(false));
    }
  }, [currentTrack, authorizedAudioSrc, recordRecentlyPlayed, showToast]);

  const playTrack = useCallback(
    (track, trackList = TRACKS, context = null) => {
      if (!track) return;
      if (!getTrackAudioSource(track)) {
        showToast('No authorized audio stream is available for this track.');
        return;
      }

      const list = trackList && trackList.length > 0 ? trackList : [track];
      registerTracks(list);

      const existingIdx = list.findIndex((t) => t.id === track.id);
      const nextList = existingIdx === -1 ? [track, ...list] : list;
      const targetIdx = existingIdx === -1 ? 0 : existingIdx;

      if (currentTrack?.id === track.id && (!context || activeContext?.id === context?.id)) {
        togglePlayPause();
        return;
      }

      startHtmlAudioDirect(track, true);
      setQueue(nextList);
      setQueueIndex(targetIdx);
      if (context) setActiveContext(context);
      setIsPlaying(true);
      recordRecentlyPlayed(track);
    },
    [currentTrack, activeContext, togglePlayPause, recordRecentlyPlayed, registerTracks, startHtmlAudioDirect, showToast]
  );

  const playCollection = useCallback(
    (tracks, { startIndex = 0, shuffle = false, context = null } = {}) => {
      const playable = (tracks || []).filter((t) => Boolean(getTrackAudioSource(t)));
      if (playable.length === 0) {
        showToast('No playable audio tracks in this collection.');
        return;
      }
      registerTracks(playable);

      const ordered = [...playable];
      if (shuffle) {
        setIsShuffled(true);
        for (let i = ordered.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
        }
      }
      const idx = Math.max(0, Math.min(startIndex, ordered.length - 1));
      const firstTrack = ordered[idx];

      if (firstTrack) {
        startHtmlAudioDirect(firstTrack, true);
      }
      setQueue(ordered);
      setQueueIndex(idx);
      if (context) setActiveContext(context);
      setIsPlaying(true);
      recordRecentlyPlayed(firstTrack);
    },
    [recordRecentlyPlayed, registerTracks, showToast, startHtmlAudioDirect]
  );

  const seekTo = useCallback(
    (seconds) => {
      const maxDur =
        Number.isFinite(audioRef.current?.duration) && audioRef.current.duration > 0
          ? audioRef.current.duration
          : duration || 0;
      const clamped = Math.max(0, Math.min(seconds, maxDur));
      audioRef.current.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration]
  );

  const setVolumeLevel = useCallback(
    (val) => {
      const clamped = Math.max(0, Math.min(1, val));
      setVolume(clamped);
      if (clamped > 0 && isMuted) setIsMuted(false);
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => setIsMuted((prev) => !prev), []);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => {
      const next = !prev;
      showToast(next ? 'Shuffle enabled' : 'Shuffle disabled');
      return next;
    });
  }, [showToast]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      const labels = {
        off: 'Repeat off',
        all: 'Repeat queue',
        one: 'Repeat current track',
      };
      showToast(labels[next]);
      return next;
    });
  }, [showToast]);

  const addToQueue = useCallback(
    (track) => {
      if (!track) return;
      if (!getTrackAudioSource(track)) {
        showToast('Track cannot be queued without an authorized audio stream.');
        return;
      }
      registerTracks(track);
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.title}" to queue`);
    },
    [registerTracks, showToast]
  );

  const playFromQueueIndex = useCallback(
    (idx) => {
      const track = queue[idx];
      if (!track) return;
      const started = startHtmlAudioDirect(track, true);
      setQueueIndex(idx);
      setIsPlaying(started);
      if (started) recordRecentlyPlayed(track);
    },
    [queue, recordRecentlyPlayed, startHtmlAudioDirect]
  );

  const removeFromQueue = useCallback(
    (idx) => {
      setQueue((prev) => {
        if (idx === queueIndex || prev.length <= 1) return prev;
        const next = prev.filter((_, i) => i !== idx);
        if (idx < queueIndex) setQueueIndex((qi) => Math.max(0, qi - 1));
        return next;
      });
    },
    [queueIndex]
  );

  const clearUpcomingQueue = useCallback(() => {
    setQueue((prev) => (prev[queueIndex] ? [prev[queueIndex]] : prev));
    setQueueIndex(0);
    showToast('Cleared upcoming queue');
  }, [queueIndex, showToast]);

  const toggleQueueDrawer = useCallback(() => setIsQueueOpen((prev) => !prev), []);

  // Media Session API: Lock-screen metadata & Bluetooth/headphone transport controls
  useEffect(() => {
    syncMediaMetadataForTrack(currentTrack);
  }, [currentTrack]);

  // Keep Media Session playbackState synchronized
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore
    }
  }, [isPlaying]);

  // Keep Media Session positionState synchronized for lock-screen scrubber
  useEffect(() => {
    const activeDuration =
      Number.isFinite(audioRef.current?.duration) && audioRef.current.duration > 0
        ? audioRef.current.duration
        : duration;
    const activePosition = Number.isFinite(audioRef.current?.currentTime)
      ? audioRef.current.currentTime
      : currentTime;

    if (!Number.isFinite(activeDuration) || activeDuration <= 0) return;

    const now = Date.now();
    if (isPlaying && now - lastPositionSyncRef.current < 900) return;
    lastPositionSyncRef.current = now;

    syncMediaPositionState(activeDuration, activePosition, isPlaying);
  }, [currentTime, duration, isPlaying]);

  // Register Media Session transport & Bluetooth/headphone handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const getEffectiveDuration = () => {
      const ad = audioRef.current?.duration;
      if (Number.isFinite(ad) && ad > 0) return ad;
      return stateRef.current.duration || 0;
    };

    const getEffectivePosition = () => audioRef.current?.currentTime || 0;

    const actions = [
      [
        'play',
        () => {
          const audio = audioRef.current;
          const activeTrack = stateRef.current.queue[stateRef.current.queueIndex];
          const src = getTrackAudioSource(activeTrack);
          if (!audio || !src) return;
          const targetHref = new URL(src, window.location.origin).href;
          if (audio.src !== targetHref) {
            audio.src = src;
            audio.load();
          }
          if (audio.paused) {
            audio
              .play()
              .then(() => {
                setIsPlaying(true);
                syncMediaPositionState(getEffectiveDuration(), audio.currentTime || 0, true);
              })
              .catch(() => setIsPlaying(false));
          }
        },
      ],
      [
        'pause',
        () => {
          const audio = audioRef.current;
          if (audio && !audio.paused) audio.pause();
          setIsPlaying(false);
          syncMediaPositionState(getEffectiveDuration(), audio?.currentTime || 0, false);
        },
      ],
      ['previoustrack', () => playPrevious()],
      ['nexttrack', () => playNext(false)],
      [
        'seekto',
        (details) => {
          if (typeof details?.seekTime === 'number') {
            seekTo(details.seekTime);
            syncMediaPositionState(getEffectiveDuration(), details.seekTime, stateRef.current.isPlaying);
          }
        },
      ],
      [
        'seekbackward',
        (details) => {
          const offset = details?.seekOffset || 10;
          const nextPos = Math.max(0, getEffectivePosition() - offset);
          seekTo(nextPos);
          syncMediaPositionState(getEffectiveDuration(), nextPos, stateRef.current.isPlaying);
        },
      ],
      [
        'seekforward',
        (details) => {
          const offset = details?.seekOffset || 10;
          const dur = getEffectiveDuration();
          const nextPos = Math.min(dur, getEffectivePosition() + offset);
          seekTo(nextPos);
          syncMediaPositionState(dur, nextPos, stateRef.current.isPlaying);
        },
      ],
      [
        'stop',
        () => {
          const audio = audioRef.current;
          if (audio) {
            audio.pause();
            audio.currentTime = 0;
          }
          setIsPlaying(false);
          setCurrentTime(0);
          syncMediaPositionState(getEffectiveDuration(), 0, false);
        },
      ],
    ];

    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Action not supported on this browser
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore
        }
      }
    };
  }, [playPrevious, playNext, seekTo]);

  // Never pause authorized HTML5 audio on screen lock / hidden tab;
  // reconcile playback UI & Media Session state when returning to foreground.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && audioRef.current) {
        const audio = audioRef.current;
        const actuallyPlaying = !audio.paused && !audio.ended;
        setIsPlaying(actuallyPlaying);
        if (Number.isFinite(audio.currentTime)) {
          setCurrentTime(audio.currentTime);
        }
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
          syncMediaPositionState(audio.duration, audio.currentTime || 0, actuallyPlaying);
        }
        if ('mediaSession' in navigator) {
          try {
            navigator.mediaSession.playbackState = actuallyPlaying ? 'playing' : 'paused';
          } catch {
            // Ignore
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'Space') return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) return;
      e.preventDefault();
      togglePlayPause();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlayPause]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        supportsBackgroundAudio,
        hasAuthorizedAudio: Boolean(authorizedAudioSrc),
        queue,
        queueIndex,
        activeContext,
        isPlaying,
        isBuffering,
        currentTime,
        duration,
        volume,
        isMuted,
        isShuffled,
        repeatMode,
        isQueueOpen,
        setIsQueueOpen,
        toggleQueueDrawer,
        playTrack,
        playCollection,
        togglePlayPause,
        playNext,
        playPrevious,
        seekTo,
        setVolumeLevel,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        addToQueue,
        playFromQueueIndex,
        removeFromQueue,
        clearUpcomingQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within a PlayerProvider');
  return ctx;
}
