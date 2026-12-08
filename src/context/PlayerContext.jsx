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

let persistentAudioEl = null;

function getTrackAudioSource(track) {
  return track?.authorizedAudioUrl || track?.audioUrl || null;
}

function isTrackYouTube(track) {
  return track?.sourceType === 'youtube' && Boolean(track?.youtubeVideoId);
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
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://beautify-coral.vercel.app';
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

  const entry512 = mime ? { src: resolved, sizes: '512x512', type: mime } : { src: resolved, sizes: '512x512' };
  const entry256 = mime ? { src: resolved, sizes: '256x256', type: mime } : { src: resolved, sizes: '256x256' };
  const entry96 = mime ? { src: resolved, sizes: '96x96', type: mime } : { src: resolved, sizes: '96x96' };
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

  const startHtmlAudioDirect = useCallback(
    (track, shouldPlay = true) => {
      const audio = audioRef.current;
      if (!audio || !track || isTrackYouTube(track)) return false;
      const src = getTrackAudioSource(track);
      if (!src) {
        audio.pause();
        setIsPlaying(false);
        return false;
      }

      if (ytPlayerRef.current && typeof ytPlayerRef.current.pauseVideo === 'function') {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // Ignore
        }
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
    []
  );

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
          syncMediaPositionState(
            Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
              ? audioRef.current.duration
              : current?.duration || 0,
            0,
            true
          );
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
      // Drive the persistent HTMLAudioElement synchronously inside the ended/next event
      // so Android Chrome keeps background audio focus alive while screen is locked.
      if (nextTrack && !isTrackYouTube(nextTrack)) {
        startHtmlAudioDirect(nextTrack, true);
      }
      setQueueIndex(nextIdx);
      setIsPlaying(true);
      if (nextTrack) recordRecentlyPlayed(nextTrack);
    },
    [recordRecentlyPlayed, startHtmlAudioDirect]
  );

  const playPrevious = useCallback(() => {
    const activeTime = !stateRef.current.isYouTubeTrack
      ? audioRef.current.currentTime || currentTime
      : currentTime;
    if (activeTime > 3) {
      if (stateRef.current.isYouTubeTrack && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(0, true);
      } else {
        audioRef.current.currentTime = 0;
        syncMediaPositionState(
          Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
            ? audioRef.current.duration
            : stateRef.current.duration,
          0,
          !audioRef.current.paused
        );
      }
      setCurrentTime(0);
      return;
    }

    const { queue: q, queueIndex: idx } = stateRef.current;
    if (q.length === 0) return;
    const prevIdx = idx - 1 < 0 ? q.length - 1 : idx - 1;
    const prevTrack = q[prevIdx];
    if (prevTrack && !isTrackYouTube(prevTrack)) {
      startHtmlAudioDirect(prevTrack, true);
    }
    setQueueIndex(prevIdx);
    setIsPlaying(true);
    if (prevTrack) recordRecentlyPlayed(prevTrack);
  }, [currentTime, recordRecentlyPlayed, startHtmlAudioDirect]);

  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => {
      if (!stateRef.current.isYouTubeTrack) setCurrentTime(audio.currentTime || 0);
    };
    const handleDurationSync = () => {
      if (!stateRef.current.isYouTubeTrack && Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        syncMediaPositionState(audio.duration, audio.currentTime || 0, !audio.paused);
      }
    };
    const handleEnded = () => {
      if (!stateRef.current.isYouTubeTrack) playNext(true);
    };
    const handlePlay = () => {
      if (!stateRef.current.isYouTubeTrack) {
        setIsPlaying(true);
        setIsBuffering(false);
        handleDurationSync();
      }
    };
    const handlePause = () => {
      if (!stateRef.current.isYouTubeTrack && !audio.ended) {
        setIsPlaying(false);
        setIsBuffering(false);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          syncMediaPositionState(audio.duration, audio.currentTime || 0, false);
        }
      }
    };
    const handleWaiting = () => {
      if (!stateRef.current.isYouTubeTrack) setIsBuffering(true);
    };
    const handleCanPlay = () => {
      if (!stateRef.current.isYouTubeTrack) setIsBuffering(false);
    };
    const handleSeeked = () => {
      if (!stateRef.current.isYouTubeTrack && Number.isFinite(audio.duration) && audio.duration > 0) {
        syncMediaPositionState(audio.duration, audio.currentTime || 0, !audio.paused);
      }
    };
    const handleAudioError = () => {
      if (!stateRef.current.isYouTubeTrack) {
        setIsBuffering(false);
        setIsPlaying(false);
      }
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

      if (!isTrackYouTube(track)) {
        startHtmlAudioDirect(track, true);
      }
      setQueue(nextList);
      setQueueIndex(targetIdx);
      if (context) setActiveContext(context);
      setIsPlaying(true);
      recordRecentlyPlayed(track);
    },
    [currentTrack, activeContext, togglePlayPause, recordRecentlyPlayed, registerTracks, startHtmlAudioDirect]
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

      if (firstTrack && !isTrackYouTube(firstTrack)) {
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
      if (!isTrackYouTube(track)) {
        startHtmlAudioDirect(track, true);
      }
      setQueueIndex(idx);
      setIsPlaying(true);
      recordRecentlyPlayed(track);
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
  const toggleVideoStage = useCallback(() => setIsVideoOpen((prev) => !prev), []);
  const dismissBackgroundNotice = useCallback(() => setBackgroundNotice(null), []);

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
    const activeDuration = !isYouTubeTrack && Number.isFinite(audioRef.current?.duration) && audioRef.current.duration > 0
      ? audioRef.current.duration
      : duration;
    const activePosition = !isYouTubeTrack && Number.isFinite(audioRef.current?.currentTime)
      ? audioRef.current.currentTime
      : currentTime;

    if (!Number.isFinite(activeDuration) || activeDuration <= 0) return;

    const now = Date.now();
    if (isPlaying && now - lastPositionSyncRef.current < 900) return;
    lastPositionSyncRef.current = now;

    syncMediaPositionState(activeDuration, activePosition, isPlaying);
  }, [currentTime, duration, isPlaying, isYouTubeTrack]);

  // Register Media Session transport & Bluetooth/headphone handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const getEffectiveDuration = () => {
      if (!stateRef.current.isYouTubeTrack) {
        const ad = audioRef.current?.duration;
        if (Number.isFinite(ad) && ad > 0) return ad;
      }
      return stateRef.current.duration || 0;
    };

    const getEffectivePosition = () => {
      if (!stateRef.current.isYouTubeTrack) {
        return audioRef.current?.currentTime || 0;
      }
      return stateRef.current.currentTime || 0;
    };

    const actions = [
      [
        'play',
        () => {
          if (!stateRef.current.isYouTubeTrack) {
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
          } else if (!stateRef.current.isPlaying) {
            togglePlayPause();
          }
        },
      ],
      [
        'pause',
        () => {
          if (!stateRef.current.isYouTubeTrack) {
            const audio = audioRef.current;
            if (audio && !audio.paused) audio.pause();
            setIsPlaying(false);
            syncMediaPositionState(getEffectiveDuration(), audio?.currentTime || 0, false);
          } else if (stateRef.current.isPlaying) {
            togglePlayPause();
          }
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
          if (!stateRef.current.isYouTubeTrack) {
            const audio = audioRef.current;
            if (audio) {
              audio.pause();
              audio.currentTime = 0;
            }
            setIsPlaying(false);
            setCurrentTime(0);
            syncMediaPositionState(getEffectiveDuration(), 0, false);
          } else {
            if (stateRef.current.isPlaying) togglePlayPause();
            seekTo(0);
          }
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

  // Never pause authorized HTML5 audio on screen lock / hidden tab;
  // reconcile playback UI & Media Session state when returning to foreground.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (ytPausedInBackgroundRef.current && stateRef.current.isYouTubeTrack) {
          showToast('YouTube paused on screen lock. Authorised audio supports background play.');
        }

        if (!stateRef.current.isYouTubeTrack && audioRef.current) {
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
          return;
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
