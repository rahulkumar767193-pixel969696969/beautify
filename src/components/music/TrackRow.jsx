import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Disc3,
  ExternalLink,
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../../context/LibraryContext';
import { usePlayer } from '../../context/PlayerContext';
import { formatDuration } from '../../utils/formatters';
import { EqualizerBars } from './EqualizerBars';

export function TrackRow({
  track,
  index,
  trackList,
  context,
  showAlbum = true,
  showIndex = true,
  onRemoveFromPlaylist = null,
  onMoveUp = null,
  onMoveDown = null,
}) {
  const { currentTrack, isPlaying, playTrack, addToQueue } = usePlayer();
  const {
    isTrackLiked,
    toggleLikeTrack,
    userPlaylists,
    addTrackToPlaylist,
    openCreatePlaylistModal,
  } = useLibrary();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const isCurrent = currentTrack?.id === track.id;
  const isTrackPlaying = isCurrent && isPlaying;
  const liked = isTrackLiked(track.id);
  const isAudius = track.sourceType === 'audius';
  const isLicensed = track.sourceType === 'licensed';
  const isLegacyUnavailable =
    track.sourceType === 'legacy_video' ||
    track.sourceType === 'youtube' ||
    (!track.audioUrl && !track.authorizedAudioUrl);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const handleRowPlay = () => playTrack(track, trackList, context);

  return (
    <div
      onDoubleClick={handleRowPlay}
      className={`group grid items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-150 ${
        showAlbum
          ? 'grid-cols-[28px_1fr_minmax(0,0.8fr)_auto] sm:grid-cols-[32px_1.4fr_1fr_auto]'
          : 'grid-cols-[28px_1fr_auto] sm:grid-cols-[32px_1fr_auto]'
      } ${
        isCurrent
          ? 'bg-gradient-to-r from-[#A855F7]/20 via-[#3B82F6]/12 to-[#F97316]/10 border border-[#A855F7]/40 shadow-[0_0_18px_rgba(168,85,247,0.16)]'
          : 'hover:bg-white/[0.06] border border-transparent'
      }`}
    >
      {/* Index / Equalizer / Play */}
      <div className="flex items-center justify-center w-7">
        {showIndex ? (
          <>
            <span
              className={`text-xs font-mono-num group-hover:hidden ${
                isCurrent ? 'text-[#A855F7] font-semibold' : 'text-[#8F96A3]'
              }`}
            >
              {isTrackPlaying ? <EqualizerBars /> : index + 1}
            </span>
            <button
              type="button"
              onClick={handleRowPlay}
              aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
              className="hidden group-hover:flex items-center justify-center text-white hover:text-[#A855F7] cursor-pointer"
            >
              {isTrackPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleRowPlay}
            aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className="flex items-center justify-center text-white hover:text-[#A855F7] cursor-pointer"
          >
            {isTrackPlaying ? (
              <EqualizerBars />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        )}
      </div>

      {/* Cover + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={handleRowPlay}
          className="relative w-10 h-10 rounded-lg overflow-hidden bg-[#0A0D1D] shrink-0 border border-white/15 cursor-pointer group-hover:border-[#A855F7]/45 transition-colors"
          aria-label={`Play ${track.title}`}
        >
          <img
            src={track.cover}
            alt={track.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleRowPlay}
              className={`block text-left text-sm font-semibold truncate hover:underline cursor-pointer ${
                isCurrent ? 'text-[#C084FC]' : 'text-white'
              }`}
            >
              {track.title}
            </button>
            {isLegacyUnavailable ? (
              <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.08] text-[#94A3B8] border border-white/15">
                Unavailable
              </span>
            ) : isAudius ? (
              <span
                title={
                  track.isFullLength
                    ? 'Audius Open Audio — supports background playback'
                    : 'Audius audio stream'
                }
                className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#A855F7]/20 text-[#E9D5FF] border border-[#A855F7]/30"
              >
                {track.isFullLength ? 'Audius · Open Audio' : 'Audius · Clip'}
              </span>
            ) : isLicensed ? (
              <span
                title="Licensed direct audio stream — supports background playback"
                className="hidden sm:inline-block shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[#6EE7B7] border border-[#10B981]/25"
              >
                Licensed
              </span>
            ) : (
              <span
                title="Built-in studio demo WAV — supports background and lock-screen playback"
                className="hidden sm:inline-block shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#3B82F6]/15 text-[#93C5FD] border border-[#3B82F6]/25"
              >
                Studio Demo
              </span>
            )}
          </div>

          {track.artistId && !isAudius && !isLegacyUnavailable ? (
            <Link
              to={`/artist/${track.artistId}`}
              onClick={(e) => e.stopPropagation()}
              className="block text-xs text-[#9CA3AF] hover:text-white truncate transition-colors"
            >
              {track.artistName}
            </Link>
          ) : (
            <Link
              to={`/search?q=${encodeURIComponent(track.artistName)}`}
              onClick={(e) => e.stopPropagation()}
              className="block text-xs text-[#9CA3AF] hover:text-[#3B82F6] truncate transition-colors"
            >
              {track.artistName}
            </Link>
          )}
        </div>
      </div>

      {/* Album Column */}
      {showAlbum && (
        <div className="hidden sm:block min-w-0">
          {track.albumId && !isAudius && !isLegacyUnavailable ? (
            <Link
              to={`/album/${track.albumId}`}
              onClick={(e) => e.stopPropagation()}
              className="text-xs text-[#9CA3AF] hover:text-white truncate block transition-colors"
            >
              {track.albumTitle}
            </Link>
          ) : (
            <span className="text-xs text-[#9CA3AF] truncate block">{track.albumTitle}</span>
          )}
        </div>
      )}

      {/* Actions & Duration */}
      <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleLikeTrack(track);
          }}
          aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
            liked
              ? 'text-[#F97316] opacity-100'
              : 'text-[#8F96A3] opacity-70 sm:opacity-0 group-hover:opacity-100 hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-[#F97316] text-[#F97316]' : ''}`} />
        </button>

        <span className="text-xs text-[#8F96A3] font-mono-num w-10 text-right">
          {track.duration > 0 ? formatDuration(track.duration) : '--:--'}
        </span>

        {/* Context Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((prev) => !prev);
            }}
            aria-label={`More options for ${track.title}`}
            className="p-1.5 rounded-full text-[#8F96A3] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-1.5 w-56 rounded-2xl liquid-glass py-1.5 z-50 text-xs text-white"
            >
              <button
                type="button"
                onClick={() => {
                  addToQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                <ListPlus className="w-4 h-4 text-[#A855F7]" />
                Add to Queue
              </button>

              {(onMoveUp || onMoveDown) && (
                <>
                  <div className="my-1 border-t border-white/[0.08]" />
                  {onMoveUp && (
                    <button
                      type="button"
                      onClick={() => {
                        onMoveUp();
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4 text-[#C0C0C0]" />
                      Move Up
                    </button>
                  )}
                  {onMoveDown && (
                    <button
                      type="button"
                      onClick={() => {
                        onMoveDown();
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4 text-[#C0C0C0]" />
                      Move Down
                    </button>
                  )}
                </>
              )}

              <div className="my-1 border-t border-white/[0.08]" />
              <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#8F96A3]">
                Add to Playlist
              </div>

              <div className="max-h-36 overflow-y-auto">
                {userPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addTrackToPlaylist(pl.id, track);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <span className="truncate">{pl.title}</span>
                    {pl.trackIds.includes(track.id) && (
                      <span className="text-[10px] text-[#F97316] font-medium">Added</span>
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openCreatePlaylistModal(track);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 font-medium text-[#A855F7] hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Playlist
              </button>

              <div className="my-1 border-t border-white/[0.08]" />

              {track.albumId && !isAudius && !isLegacyUnavailable && (
                <Link
                  to={`/album/${track.albumId}`}
                  onClick={() => setMenuOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] transition-colors"
                >
                  <Disc3 className="w-4 h-4 text-[#C0C0C0]" />
                  Go to Album
                </Link>
              )}

              <Link
                to={
                  track.artistId && !isAudius && !isLegacyUnavailable
                    ? `/artist/${track.artistId}`
                    : `/search?q=${encodeURIComponent(track.artistName)}`
                }
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] transition-colors"
              >
                <UserRound className="w-4 h-4 text-[#C0C0C0]" />
                Go to Artist
              </Link>

              {track.permalink && (
                <a
                  href={`https://audius.co${track.permalink}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-white/[0.07] transition-colors"
                >
                  <ExternalLink className="w-4 h-4 text-[#C0C0C0]" />
                  View on Audius
                </a>
              )}

              {onRemoveFromPlaylist && (
                <>
                  <div className="my-1 border-t border-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFromPlaylist(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#F87171] hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove from Playlist
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
