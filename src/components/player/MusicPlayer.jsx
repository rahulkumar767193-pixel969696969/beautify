import {
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../../context/LibraryContext';
import { usePlayer } from '../../context/PlayerContext';
import { formatDuration } from '../../utils/formatters';

export function MusicPlayer() {
  const {
    currentTrack,
    isYouTubeTrack,
    isVideoOpen,
    toggleVideoStage,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    isQueueOpen,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolumeLevel,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleQueueDrawer,
  } = usePlayer();

  const { isTrackLiked, toggleLikeTrack } = useLibrary();

  const liked = currentTrack ? isTrackLiked(currentTrack.id) : false;
  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;
  const VolumeIcon = effectiveVolume === 0 ? VolumeX : effectiveVolume < 0.5 ? Volume1 : Volume2;

  const sourceLabel =
    currentTrack?.sourceType === 'youtube'
      ? 'YouTube · Screen-On'
      : currentTrack?.sourceType === 'licensed'
        ? 'Licensed · Background Audio'
        : 'Studio Demo · Background Audio';

  return (
    <>
      {/* Mobile Floating Liquid-Glass Mini-Player */}
      {currentTrack && (
        <div className="md:hidden mx-2 mb-1.5 rounded-2xl liquid-glass-player overflow-hidden shrink-0">
          <div className="px-3 py-2 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/15"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{currentTrack.title}</p>
                <p className="text-[11px] text-[#CBD5E1] truncate">
                  {currentTrack.artistName} · {isYouTubeTrack ? 'YouTube (Screen-On)' : 'Background Audio'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack)}
                aria-label="Like track"
                className="p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-[#F97316] text-[#F97316]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={toggleQueueDrawer}
                aria-label="Toggle queue"
                className="p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <ListMusic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-8 h-8 rounded-full beatify-accent-gradient text-white flex items-center justify-center liquid-control-active cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
          <div className="h-[2.5px] w-full bg-white/[0.12]">
            <div
              className="h-full bg-gradient-to-r from-[#A855F7] via-[#3B82F6] to-[#F97316] transition-[width] duration-75"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Desktop Floating Liquid-Glass Bottom Player */}
      <footer className="hidden md:flex h-[84px] mx-3 mb-3 rounded-3xl liquid-glass-player text-white px-5 items-center justify-between gap-4 shrink-0 z-40">
        {/* Left: Artwork & Track Info */}
        <div className="flex items-center gap-3.5 min-w-0 w-[29%]">
          {currentTrack && (
            <>
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/[0.06] border border-white/[0.18] shrink-0 shadow-lg">
                <img
                  src={currentTrack.cover}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                {currentTrack.albumId ? (
                  <Link
                    to={`/album/${currentTrack.albumId}`}
                    className="block text-sm font-semibold text-white hover:underline truncate"
                  >
                    {currentTrack.title}
                  </Link>
                ) : (
                  <p className="text-sm font-semibold text-white truncate">{currentTrack.title}</p>
                )}
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <p className="text-xs text-[#CBD5E1] truncate">{currentTrack.artistName}</p>
                  <span className="hidden lg:inline-block text-[10px] px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.1] text-[#CBD5E1] shrink-0">
                    {sourceLabel}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleLikeTrack(currentTrack)}
                aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                className="p-1.5 rounded-full text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-[#F97316] text-[#F97316]' : ''}`} />
              </button>
            </>
          )}
        </div>

        {/* Center: Playback Controls & Smooth Glass Progress Bar */}
        <div className="flex flex-col items-center justify-center flex-1 max-w-xl gap-1.5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={isShuffled}
              className={`p-1.5 rounded-full transition-all cursor-pointer relative ${
                isShuffled
                  ? 'text-[#A855F7] bg-[#A855F7]/15 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
                  : 'text-[#CBD5E1]/70 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={playPrevious}
              aria-label="Previous track"
              className="p-1.5 text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className={`w-10 h-10 rounded-full beatify-accent-gradient text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer ${
                isPlaying ? 'liquid-control-active' : 'shadow-lg shadow-black/50'
              }`}
            >
              {isBuffering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => playNext(false)}
              aria-label="Next track"
              className="p-1.5 text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`p-1.5 rounded-full transition-all cursor-pointer relative ${
                repeatMode !== 'off'
                  ? 'text-[#F97316] bg-[#F97316]/15 shadow-[0_0_12px_rgba(249,115,22,0.35)]'
                  : 'text-[#CBD5E1]/70 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-mono-num text-[#94A3B8] w-9 text-right">
              {formatDuration(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center group">
              <div className="w-full h-1.5 rounded-full bg-white/[0.14] overflow-hidden border border-white/[0.06]">
                <div
                  className="h-full bg-gradient-to-r from-[#A855F7] via-[#3B82F6] to-[#F97316] rounded-full transition-[width] duration-75 shadow-[0_0_12px_rgba(168,85,247,0.45)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek position"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[11px] font-mono-num text-[#94A3B8] w-9">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Right: Video Stage, Queue & Volume */}
        <div className="flex items-center justify-end gap-2.5 w-[29%]">
          {isYouTubeTrack && (
            <button
              type="button"
              onClick={toggleVideoStage}
              aria-label="Toggle video size"
              className={`p-2 rounded-xl transition-all cursor-pointer ${
                isVideoOpen
                  ? 'bg-[#A855F7]/25 text-white border border-[#A855F7]/45 shadow-[0_0_14px_rgba(168,85,247,0.3)]'
                  : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Video className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleQueueDrawer}
            aria-label="Toggle queue"
            aria-pressed={isQueueOpen}
            className={`p-2 rounded-xl transition-all cursor-pointer ${
              isQueueOpen
                ? 'bg-[#3B82F6]/25 text-white border border-[#3B82F6]/50 shadow-[0_0_14px_rgba(59,130,246,0.35)]'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 w-28">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
            >
              <VolumeIcon className="w-4 h-4" />
            </button>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-white/[0.14] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#A855F7] via-[#3B82F6] to-[#F97316] rounded-full"
                  style={{ width: `${effectiveVolume * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={effectiveVolume}
                onChange={(e) => setVolumeLevel(Number(e.target.value))}
                aria-label="Volume"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
