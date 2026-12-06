import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TRACKS } from '../data/mockCatalog';
import { useLibrary } from './LibraryContext';

const PlayerContext = createContext(null);
const PLAYER_STORAGE_KEY = 'beatify_player_state_v1';

let ytApiPromise = null;

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      resolve(window.YT);
    };

    const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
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
    audioRef.current = new Audio();
    audioRef.current.preload = 'auto';
    audioRef.current.setAttribute('playsinline', '');
  }

  const ytPlayerRef = useRef(null);
  const ytHostRef = useRef(null);
  const ytPollRef = useRef(null);
  const ytPausedInBackgroundRef = useRef(false);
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
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const [ytError, setYtError] = useState(null);
  const [backgroundNotice, setBackgroundNotice] = useState(null);

  const currentTrack = queue[queueIndex] || TRACKS[0];
  const authorizedAudioSrc = currentTrack?.authorizedAudioUrl || currentTrack?.audioUrl || null;
  const isYouTubeTrack = currentTrack?.sourceType === 'youtube' && Boolean(currentTrack?.youtubeVideoId);
  const supportsBackgroundAudio = !isYouTubeTrack && Boolean(authorizedAudioSrc);

  const stateRef = useRef({
    queue,
    queueIndex,
    isShuffled,
    repeatMode,
    isPlaying,
    isYouTubeTrack,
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
    isYouTubeTrack,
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

  const stopYtPolling = useCallback(() => {
    if (ytPollRef.current) {
      clearInterval(ytPollRef.current);
      ytPollRef.current = null;
    }
  }, []);

  const startYtPolling = useCallback(() => {
    stopYtPolling();
    ytPollRef.current = setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      const ct = player.getCurrentTime();
      const dur = player.getDuration();
      if (Number.isFinite(ct)) setCurrentTime(ct);
      if (Number.isFinite(dur) && dur > 0) setDuration(dur);
    }, 250);
  }, [stopYtPolling]);

  const playNext = useCallback(
    (isAutoAdvance = false) => {
      const { queue: q, queueIndex: idx, isShuffled: shuffled, repeatMode: repeat } = stateRef.current;
      if (q.length === 0) return;

      if (isAutoAdvance && repeat === 'one') {
        const current = q[idx];
        if (current?.sourceType === 'youtube' && ytPlayerRef.current?.seekTo) {
          ytPlayerRef.current.seekTo(0, true);
          ytPlayerRef.current.playVideo();
        } else {
          audioRef.current.currentTime = 0;
          audioRef.current.play().catch(() => {});
        }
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
      setQueueIndex(nextIdx);
      setIsPlaying(true);
      if (nextTrack) recordRecentlyPlayed(nextTrack);
    },
    [recordRecentlyPlayed]
  );

  const playPrevious = useCallback(() => {
    if (currentTime > 3) {
      if (stateRef.current.isYouTubeTrack && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(0, true);
      } else {
        audioRef.current.currentTime = 0;
      }
      setCurrentTime(0);
      return;
    }

    const { queue: q, queueIndex: idx } = stateRef.current;
    if (q.length === 0) return;
    const prevIdx = idx - 1 < 0 ? q.length - 1 : idx - 1;
    const prevTrack = q[prevIdx];
    setQueueIndex(prevIdx);
    setIsPlaying(true);
    if (prevTrack) recordRecentlyPlayed(prevTrack);
  }, [currentTime, recordRecentlyPlayed]);

  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => {
      if (!stateRef.current.isYouTubeTrack) setCurrentTime(audio.currentTime || 0);
    };
    const handleLoadedMetadata = () => {
      if (!stateRef.current.isYouTubeTrack && Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handleEnded = () => {
      if (!stateRef.current.isYouTubeTrack) playNext(true);
    };
    const handlePlay = () => {
      if (!stateRef.current.isYouTubeTrack) {
        setIsPlaying(true);
        setIsBuffering(false);
      }
    };
    const handlePause = () => {
      if (!stateRef.current.isYouTubeTrack && !audio.ended) setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
    };
  }, [playNext]);

  // Synchronize HTML5 Audio vs YouTube IFrame Player API
  useEffect(() => {
    if (!currentTrack) return;
    const audio = audioRef.current;
    setYtError(null);
    ytPausedInBackgroundRef.current = false;

    if (isYouTubeTrack) {
      audio.pause();
      setIsVideoOpen(true);
      setCurrentTime(0);
      setDuration(currentTrack.duration || 0);
      setIsBuffering(true);

      let cancelled = false;
      loadYouTubeIframeApi().then((YT) => {
        if (cancelled || !ytHostRef.current) return;

        if (ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
          ytPlayerRef.current.setVolume(
            stateRef.current.isMuted ? 0 : Math.round(stateRef.current.volume * 100)
          );
          ytPlayerRef.current.loadVideoById(currentTrack.youtubeVideoId);
          return;
        }

        ytPlayerRef.current = new YT.Player(ytHostRef.current, {
          videoId: currentTrack.youtubeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            modestbranding: 0,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              event.target.setVolume(
                stateRef.current.isMuted ? 0 : Math.round(stateRef.current.volume * 100)
              );
              const dur = event.target.getDuration();
              if (Number.isFinite(dur) && dur > 0) setDuration(dur);
              if (stateRef.current.isPlaying) event.target.playVideo();
            },
            onStateChange: (event) => {
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;
              if (event.data === YTState.PLAYING) {
                ytPausedInBackgroundRef.current = false;
                setBackgroundNotice(null);
                setIsPlaying(true);
                setIsBuffering(false);
                const dur = event.target.getDuration();
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                startYtPolling();
              } else if (event.data === YTState.PAUSED) {
                setIsPlaying(false);
                setIsBuffering(false);
                stopYtPolling();
                if (typeof document !== 'undefined' && document.hidden) {
                  ytPausedInBackgroundRef.current = true;
                  setBackgroundNotice(
                    'Mobile browsers pause YouTube embeds when the screen locks. Authorised audio tracks continue playing in the background.'
                  );
                }
              } else if (event.data === YTState.BUFFERING) {
                setIsBuffering(true);
              } else if (event.data === YTState.ENDED) {
                stopYtPolling();
                playNext(true);
              }
            },
            onError: () => {
              setIsBuffering(false);
              setIsPlaying(false);
              stopYtPolling();
              setYtError('This video cannot be embedded by the uploader.');
              showToast('Video embed restricted by owner.');
            },
          },
        });
      });

      return () => {
        cancelled = true;
      };
    } else {
      setBackgroundNotice(null);
      stopYtPolling();
      if (ytPlayerRef.current && typeof ytPlayerRef.current.pauseVideo === 'function') {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
      }

      if (!authorizedAudioSrc) {
        audio.pause();
        setIsPlaying(false);
        return;
      }

      const targetHref = new URL(authorizedAudioSrc, window.location.origin).href;
      if (audio.src !== targetHref) {
        audio.src = authorizedAudioSrc;
        audio.load();
        setCurrentTime(0);
        setDuration(currentTrack.duration || 0);
      }

      if (stateRef.current.isPlaying) {
        audio.play().catch(() => setIsPlaying(false));
      }
    }
  }, [currentTrack, isYouTubeTrack, authorizedAudioSrc, startYtPolling, stopYtPolling, playNext, showToast]);

  useEffect(() => {
    const audio = audioRef.current;
    audio.volume = isMuted ? 0 : volume;

    if (ytPlayerRef.current && typeof ytPlayerRef.current.setVolume === 'function') {
      try {
        if (isMuted) ytPlayerRef.current.mute();
        else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(Math.round(volume * 100));
        }
      } catch {
        // Ignore
      }
    }
  }, [volume, isMuted]);

  useEffect(() => () => stopYtPolling(), [stopYtPolling]);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (isYouTubeTrack) {
      const player = ytPlayerRef.current;
      if (!player) return;
      if (isPlaying) player.pauseVideo();
      else player.playVideo();
      return;
    }

    const audio = audioRef.current;
    if (!authorizedAudioSrc) {
      showToast('No authorized audio stream available for this track.');
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src) audio.src = authorizedAudioSrc;
      audio
        .play()
        .then(() => {
          setIsPlaying(true);
          recordRecentlyPlayed(currentTrack);
        })
        .catch(() => setIsPlaying(false));
    }
  }, [currentTrack, isYouTubeTrack, authorizedAudioSrc, isPlaying, recordRecentlyPlayed, showToast]);

  const playTrack = useCallback(
    (track, trackList = TRACKS, context = null) => {
      if (!track) return;
      const list = trackList && trackList.length > 0 ? trackList : [track];
      registerTracks(list);

      const existingIdx = list.findIndex((t) => t.id === track.id);
      const nextList = existingIdx === -1 ? [track, ...list] : list;
      const targetIdx = existingIdx === -1 ? 0 : existingIdx;

      if (currentTrack?.id === track.id && (!context || activeContext?.id === context?.id)) {
        togglePlayPause();
        return;
      }

      setQueue(nextList);
      setQueueIndex(targetIdx);
      if (context) setActiveContext(context);
      setIsPlaying(true);
      recordRecentlyPlayed(track);
    },
    [currentTrack, activeContext, togglePlayPause, recordRecentlyPlayed, registerTracks]
  );

  const playCollection = useCallback(
    (tracks, { startIndex = 0, shuffle = false, context = null } = {}) => {
      if (!tracks || tracks.length === 0) {
        showToast('No playable tracks in this collection.');
        return;
      }
      registerTracks(tracks);

      const ordered = [...tracks];
      if (shuffle) {
        setIsShuffled(true);
        for (let i = ordered.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
        }
      }
      const idx = Math.max(0, Math.min(startIndex, ordered.length - 1));
      const firstTrack = ordered[idx];

      setQueue(ordered);
      setQueueIndex(idx);
      if (context) setActiveContext(context);
      setIsPlaying(true);
      recordRecentlyPlayed(firstTrack);
    },
    [recordRecentlyPlayed, registerTracks, showToast]
  );

  const seekTo = useCallback(
    (seconds) => {
      const clamped = Math.max(0, Math.min(seconds, duration || 0));
      if (isYouTubeTrack && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(clamped, true);
        setCurrentTime(clamped);
        return;
      }
      audioRef.current.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration, isYouTubeTrack]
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
      setQueueIndex(idx);
      setIsPlaying(true);
      recordRecentlyPlayed(track);
    },
    [queue, recordRecentlyPlayed]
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
  const toggleVideoStage = useCallback(() => setIsVideoOpen((prev) => !prev), []);
  const dismissBackgroundNotice = useCallback(() => setBackgroundNotice(null), []);

  // Media Session API: Lock-screen metadata & Bluetooth/headphone transport controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentTrack) {
      return;
    }

    const resolveArtworkSrc = (cover) => {
      if (!cover) return new URL('/favicon.svg', window.location.origin).href;
      try {
        return new URL(cover, window.location.origin).href;
      } catch {
        return new URL('/favicon.svg', window.location.origin).href;
      }
    };

    const artworkUrl = resolveArtworkSrc(currentTrack.cover);
    const artworkList = [
      { src: artworkUrl, sizes: '96x96' },
      { src: artworkUrl, sizes: '256x256' },
      { src: artworkUrl, sizes: '512x512' },
    ];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'BEATIFY',
        artist: currentTrack.artistName || 'BEATIFY Artist',
        album: currentTrack.albumTitle || 'BEATIFY',
        artwork: artworkList,
      });
    } catch {
      // Ignore on browsers without MediaMetadata constructor support
    }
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
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    if (!Number.isFinite(duration) || duration <= 0) return;

    const now = Date.now();
    if (isPlaying && now - lastPositionSyncRef.current < 900) return;
    lastPositionSyncRef.current = now;

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.max(0, Math.min(currentTime, duration)),
      });
    } catch {
      // Ignore invalid position states during track transition
    }
  }, [currentTime, duration, isPlaying]);

  // Register Media Session transport & Bluetooth/headphone handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const actions = [
      [
        'play',
        () => {
          if (!stateRef.current.isPlaying) togglePlayPause();
        },
      ],
      [
        'pause',
        () => {
          if (stateRef.current.isPlaying) togglePlayPause();
        },
      ],
      ['previoustrack', () => playPrevious()],
      ['nexttrack', () => playNext(false)],
      [
        'seekto',
        (details) => {
          if (typeof details?.seekTime === 'number') {
            seekTo(details.seekTime);
          }
        },
      ],
      [
        'seekbackward',
        (details) => {
          const offset = details?.seekOffset || 10;
          seekTo(Math.max(0, stateRef.current.currentTime - offset));
        },
      ],
      [
        'seekforward',
        (details) => {
          const offset = details?.seekOffset || 10;
          seekTo(Math.min(stateRef.current.duration || 0, stateRef.current.currentTime + offset));
        },
      ],
      [
        'stop',
        () => {
          if (stateRef.current.isPlaying) togglePlayPause();
          seekTo(0);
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
  }, [togglePlayPause, playPrevious, playNext, seekTo]);

  // Handle screen lock / background tab transitions gracefully
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (ytPausedInBackgroundRef.current && stateRef.current.isYouTubeTrack) {
          showToast('YouTube paused on screen lock. Authorised audio supports background play.');
        }
        if ('mediaSession' in navigator) {
          try {
            navigator.mediaSession.playbackState = stateRef.current.isPlaying ? 'playing' : 'paused';
          } catch {
            // Ignore
          }
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [showToast]);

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
        isYouTubeTrack,
        supportsBackgroundAudio,
        hasAuthorizedAudio: Boolean(authorizedAudioSrc),
        backgroundNotice,
        dismissBackgroundNotice,
        ytHostRef,
        ytError,
        isVideoOpen,
        setIsVideoOpen,
        toggleVideoStage,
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
