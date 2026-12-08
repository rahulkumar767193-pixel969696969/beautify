import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Disc3,
  Download,
  Edit3,
  Heart,
  Pause,
  Play,
  Plus,
  Share2,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TrackRow } from '../components/music/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { TRACKS } from '../data/mockCatalog';
import { extractArtworkAccent } from '../utils/colorExtractor';
import { formatDuration, formatTotalDuration, pluralize } from '../utils/formatters';

export function PlaylistPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    getPlaylistById,
    isPlaylistLiked,
    toggleLikePlaylist,
    isPlaylistDownloaded,
    toggleDownloadPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTrack,
    showToast,
  } = useLibrary();
  const { activeContext, isPlaying, playCollection, togglePlayPause } = usePlayer();

  const playlist = getPlaylistById(id);

  const [accentRgb, setAccentRgb] = useState('rgb(37, 99, 235)');
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [showAddSongs, setShowAddSongs] = useState(false);

  useEffect(() => {
    if (!playlist) return;
    extractArtworkAccent(playlist.cover).then(setAccentRgb);
  }, [playlist?.cover]);

  if (!playlist) {
    return (
      <div className="rounded-2xl beatify-card p-12 text-center space-y-4">
        <Disc3 className="w-10 h-10 text-[#8F96A3] mx-auto" />
        <h1 className="font-display text-xl font-bold text-white">Playlist not found</h1>
        <p className="text-xs text-[#8F96A3]">
          This playlist may have been deleted or does not exist.
        </p>
        <Link
          to="/library"
          className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold"
        >
          Back to Library
        </Link>
      </div>
    );
  }

  const isCurrentContext =
    activeContext?.type === 'playlist' && activeContext?.id === playlist.id;
  const isPlaylistPlaying = isCurrentContext && isPlaying;
  const tracks = playlist.tracks || [];
  const playlistSaved = isPlaylistLiked(playlist.id);
  const playlistDownloaded = isPlaylistDownloaded(playlist.id);
  const hasExternalStreams = tracks.some((t) => t.sourceType === 'audius' || t.sourceType === 'licensed');

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    if (isCurrentContext) {
      togglePlayPause();
      return;
    }
    playCollection(tracks, {
      context: { type: 'playlist', id: playlist.id, name: playlist.title },
    });
  };

  const handleShuffle = () => {
    if (tracks.length === 0) return;
    playCollection(tracks, {
      shuffle: true,
      context: { type: 'playlist', id: playlist.id, name: playlist.title },
    });
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${playlist.title} · BEATIFY`, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Playlist link copied to clipboard');
      }
    } catch {
      showToast('Share link ready: ' + shareUrl);
    }
  };

  const startEditing = () => {
    setEditTitle(playlist.title);
    setEditDesc(playlist.description || '');
    setIsEditing(true);
  };

  const saveEdits = (e) => {
    e.preventDefault();
    updatePlaylist(playlist.id, { title: editTitle, description: editDesc });
    setIsEditing(false);
  };

  const handleDelete = () => {
    deletePlaylist(playlist.id);
    navigate('/library');
  };

  const availableToAdd = TRACKS.filter(
    (t) => !(playlist.trackIds || []).includes(t.id)
  );

  return (
    <div className="space-y-6">
      {/* Reference Screen 2: Blurred Artwork Backdrop + Liquid Glass Info Panel */}
      <section
        className="relative overflow-hidden rounded-3xl border border-white/[0.14] p-6 sm:p-8 shadow-2xl transition-all duration-500"
        style={{
          background: `linear-gradient(155deg, ${accentRgb}48 0%, rgba(15, 18, 26, 0.85) 75%)`,
        }}
      >
        {!playlist.isLikedCollection && playlist.cover && (
          <img
            src={playlist.cover}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover blur-3xl scale-125 opacity-35 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-end gap-6">
          {playlist.isLikedCollection ? (
            <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl blue-teal-gradient flex items-center justify-center text-white shadow-2xl shadow-black/60 border border-white/25 shrink-0">
              <Heart className="w-24 h-24 fill-current" />
            </div>
          ) : (
            <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden bg-white/[0.06] shadow-2xl shadow-black/70 border border-white/20 shrink-0">
              <img
                src={playlist.cover}
                alt={playlist.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex-1 min-w-0 text-center md:text-left space-y-3 rounded-2xl liquid-glass p-5 sm:p-6 w-full">
            <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-[#CBD5E1] px-3 py-1 rounded-full liquid-glass-pill">
              {playlist.isLikedCollection
                ? 'Personal Archive'
                : playlist.isUserCreated
                  ? 'Your Playlist'
                  : 'Curated Playlist'}
            </span>

            {isEditing ? (
              <form onSubmit={saveEdits} className="space-y-2.5 max-w-xl mx-auto md:mx-0">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl liquid-glass-input px-3 py-2 font-display text-xl font-bold text-white outline-none"
                />
                <input
                  type="text"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Playlist description"
                  className="w-full rounded-xl liquid-glass-input px-3 py-1.5 text-xs text-[#CBD5E1] outline-none"
                />
                <div className="flex items-center justify-center md:justify-start gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass-pill text-xs text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight break-words">
                  {playlist.title}
                </h1>
                {playlist.description && (
                  <p className="text-sm text-[#E2E8F0] max-w-2xl leading-relaxed">
                    {playlist.description}
                  </p>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-[#CBD5E1] pt-1">
              <span className="font-bold text-white">{playlist.owner}</span>
              <span>·</span>
              <span>{pluralize(tracks.length, 'song')}</span>
              {tracks.length > 0 && (
                <>
                  <span>·</span>
                  <span className="font-mono-num">{formatTotalDuration(tracks)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Reference Screen 2 Action Row: Like, Download, Share, Shuffle, Prominent Play */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3">
            {!playlist.isLikedCollection && (
              <button
                type="button"
                onClick={() => toggleLikePlaylist(playlist.id)}
                aria-label={playlistSaved ? 'Remove playlist from library' : 'Save playlist'}
                title={playlistSaved ? 'Saved in Library' : 'Save Playlist'}
                className={`p-2.5 rounded-full border transition-all cursor-pointer ${
                  playlistSaved
                    ? 'bg-[#F97316]/20 border-[#F97316]/50 text-[#F97316]'
                    : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${playlistSaved ? 'fill-current' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleDownloadPlaylist(playlist.id, hasExternalStreams)}
              aria-label="Download authorized tracks"
              title={playlistDownloaded ? 'Offline Cached' : 'Download Authorized Audio'}
              className={`p-2.5 rounded-full border transition-all cursor-pointer ${
                playlistDownloaded
                  ? 'bg-[#A855F7]/20 border-[#A855F7]/50 text-[#E9D5FF]'
                  : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Share playlist"
              title="Share Playlist"
              className="p-2.5 rounded-full liquid-glass-pill text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {playlist.isUserCreated && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAddSongs((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full liquid-glass-pill text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#A855F7]" />
                  <span>{showAddSongs ? 'Hide Picker' : 'Add Songs'}</span>
                </button>
                <button
                  type="button"
                  onClick={startEditing}
                  aria-label="Edit playlist"
                  className="p-2.5 rounded-full liquid-glass-pill text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete playlist"
                  className="p-2.5 rounded-full liquid-glass-pill text-[#F87171] hover:bg-white/[0.12] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={handleShuffle}
              aria-label="Shuffle playlist"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full liquid-glass-pill text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              <Shuffle className="w-4 h-4 text-[#F97316]" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={handlePlayAll}
              aria-label={isPlaylistPlaying ? 'Pause playlist' : 'Play playlist'}
              className="w-12 h-12 rounded-full blue-teal-gradient text-white flex items-center justify-center liquid-control-active hover:scale-105 active:scale-95 disabled:opacity-40 transition-transform cursor-pointer"
            >
              {isPlaylistPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Complete Track Listing */}
      {tracks.length === 0 ? (
        <section className="rounded-2xl beatify-card p-10 text-center space-y-4">
          <Disc3 className="w-9 h-9 text-[#8F96A3] mx-auto" />
          <div>
            <h2 className="text-base font-bold text-white">This playlist is empty</h2>
            <p className="text-xs text-[#8F96A3] mt-1">
              {playlist.isLikedCollection
                ? 'Tap the heart icon on any studio or Audius track to save it here.'
                : 'Add studio tracks or Audius search results to start building this playlist.'}
            </p>
          </div>
          {playlist.isUserCreated ? (
            <button
              type="button"
              onClick={() => setShowAddSongs(true)}
              className="px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer"
            >
              Add Songs Now
            </button>
          ) : (
            <Link
              to="/search"
              className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-xs font-semibold text-white"
            >
              Explore Music
            </Link>
          )}
        </section>
      ) : (
        <section className="rounded-2xl beatify-card p-2 sm:p-4">
          <div className="grid grid-cols-[28px_1fr_auto] sm:grid-cols-[32px_1.4fr_1fr_auto] items-center gap-3 px-3 pb-2.5 mb-1 border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8F96A3]">
            <span className="text-center">#</span>
            <span>Title</span>
            <span className="hidden sm:block">Album</span>
            <span className="flex items-center justify-end pr-9">
              <Clock className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="space-y-0.5">
            {tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                trackList={tracks}
                context={{ type: 'playlist', id: playlist.id, name: playlist.title }}
                onRemoveFromPlaylist={
                  playlist.isUserCreated
                    ? (trackId) => removeTrackFromPlaylist(playlist.id, trackId)
                    : null
                }
                onMoveUp={
                  playlist.isUserCreated && idx > 0
                    ? () => reorderPlaylistTrack(playlist.id, idx, idx - 1)
                    : null
                }
                onMoveDown={
                  playlist.isUserCreated && idx < tracks.length - 1
                    ? () => reorderPlaylistTrack(playlist.id, idx, idx + 1)
                    : null
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Quick Track Picker for User Playlists */}
      {playlist.isUserCreated && showAddSongs && (
        <section className="rounded-2xl beatify-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-white">Add Tracks</h3>
              <p className="text-xs text-[#8F96A3]">
                Add studio tracks directly or add any track from Search
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSongs(false)}
              className="text-xs font-semibold text-[#A855F7] hover:underline cursor-pointer"
            >
              Done
            </button>
          </div>

          {availableToAdd.length === 0 ? (
            <p className="text-xs text-[#8F96A3]">All studio tracks are already in this playlist.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {availableToAdd.map((track) => (
                <div
                  key={track.id}
                  className="flex items-center justify-between gap-3 py-2.5 px-2 hover:bg-white/[0.04] rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={track.cover}
                      alt={track.title}
                      className="w-9 h-9 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                      <p className="text-xs text-[#8F96A3] truncate">
                        {track.artistName} · {track.albumTitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono-num text-[#8F96A3] hidden sm:inline">
                      {formatDuration(track.duration)}
                    </span>
                    <button
                      type="button"
                      onClick={() => addTrackToPlaylist(playlist.id, track)}
                      className="px-3.5 py-1.5 rounded-full blue-teal-gradient text-white text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
