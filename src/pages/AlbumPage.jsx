import { useEffect, useState } from 'react';
import { Bookmark, Check, Clock, Disc3, Pause, Play, Share2, Shuffle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { TrackRow } from '../components/music/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { musicService } from '../services/musicService';
import { extractArtworkAccent } from '../utils/colorExtractor';
import { formatTotalDuration, pluralize } from '../utils/formatters';

export function AlbumPage() {
  const { id } = useParams();
  const { isAlbumSaved, toggleSaveAlbum, showToast } = useLibrary();
  const { activeContext, isPlaying, playCollection, togglePlayPause } = usePlayer();

  const [album, setAlbum] = useState(null);
  const [accentRgb, setAccentRgb] = useState('rgb(37, 99, 235)');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    musicService.getAlbumById(id).then((data) => {
      if (!mounted) return;
      setAlbum(data);
      setLoading(false);
      if (data?.cover) extractArtworkAccent(data.cover).then(setAccentRgb);
    });
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) return <div className="h-64 rounded-2xl bg-[#16181E] animate-pulse" />;

  if (!album) {
    return (
      <div className="rounded-2xl beatify-card p-12 text-center space-y-4">
        <Disc3 className="w-10 h-10 text-[#8F96A3] mx-auto" />
        <h1 className="font-display text-xl font-bold text-white">Album not found</h1>
        <Link
          to="/"
          className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold"
        >
          Back Home
        </Link>
      </div>
    );
  }

  const saved = isAlbumSaved(album.id);
  const isCurrentAlbum = activeContext?.type === 'album' && activeContext?.id === album.id;
  const isAlbumPlaying = isCurrentAlbum && isPlaying;
  const tracks = album.tracks || [];

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Album link copied');
    } catch {
      showToast('Share ready');
    }
  };

  return (
    <div className="space-y-7">
      <section
        className="relative overflow-hidden rounded-3xl border border-white/[0.14] p-6 sm:p-8 shadow-2xl"
        style={{
          background: `linear-gradient(155deg, ${accentRgb}48 0%, rgba(15, 18, 26, 0.85) 75%)`,
        }}
      >
        <img
          src={album.cover}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-3xl scale-125 opacity-35 pointer-events-none select-none"
        />
        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-end gap-6">
          <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-2xl overflow-hidden bg-white/[0.06] shadow-2xl border border-white/20 shrink-0">
            <img src={album.cover} alt={album.title} className="w-full h-full object-cover" />
          </div>

          <div className="flex-1 min-w-0 text-center md:text-left space-y-3 rounded-2xl liquid-glass p-5 sm:p-6 w-full">
            <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-[#CBD5E1] px-3 py-1 rounded-full liquid-glass-pill">
              Album · {album.genre}
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
              {album.title}
            </h1>
            <p className="text-sm text-[#E2E8F0] max-w-2xl">{album.description}</p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-[#CBD5E1] pt-1">
              <Link to={`/artist/${album.artistId}`} className="font-bold text-white hover:underline">
                {album.artistName}
              </Link>
              <span>·</span>
              <span>{album.year}</span>
              <span>·</span>
              <span>{pluralize(tracks.length, 'track')}</span>
              <span>·</span>
              <span className="font-mono-num">{formatTotalDuration(tracks)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (isCurrentAlbum) togglePlayPause();
            else playCollection(tracks, { context: { type: 'album', id: album.id, name: album.title } });
          }}
          className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full blue-teal-gradient text-white text-xs font-semibold liquid-control-active hover:scale-[1.02] transition-transform cursor-pointer"
        >
          {isAlbumPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Play Album</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            playCollection(tracks, {
              shuffle: true,
              context: { type: 'album', id: album.id, name: album.title },
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#181A20] hover:bg-[#22252E] border border-white/[0.1] text-xs font-semibold text-white cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5 text-[#A855F7]" />
          <span>Shuffle</span>
        </button>

        <button
          type="button"
          onClick={() => toggleSaveAlbum(album)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
            saved
              ? 'bg-[#F97316]/15 border-[#F97316]/45 text-[#F97316]'
              : 'liquid-glass-pill text-[#C0C0C0] hover:text-white'
          }`}
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          <span>{saved ? 'Saved' : 'Save Album'}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Share album"
          className="p-2.5 rounded-full bg-[#181A20] border border-white/[0.1] text-[#C0C0C0] hover:text-white cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </section>

      <section className="rounded-2xl beatify-card p-2 sm:p-4">
        <div className="grid grid-cols-[28px_1fr_auto] sm:grid-cols-[32px_1fr_auto] items-center gap-3 px-3 pb-2.5 mb-1 border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8F96A3]">
          <span className="text-center">#</span>
          <span>Title</span>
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
              showAlbum={false}
              context={{ type: 'album', id: album.id, name: album.title }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
