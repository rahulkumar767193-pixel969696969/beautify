import { useEffect, useState } from 'react';
import { BadgeCheck, Pause, Play, Shuffle, UserRound } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { TrackRow } from '../components/music/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { musicService } from '../services/musicService';

export function ArtistPage() {
  const { id } = useParams();
  const { isArtistFollowed, toggleFollowArtist } = useLibrary();
  const { activeContext, isPlaying, playCollection, togglePlayPause } = usePlayer();

  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    musicService.getArtistById(id).then((data) => {
      if (!mounted) return;
      setArtist(data);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) return <div className="h-64 rounded-2xl bg-[#16181E] animate-pulse" />;

  if (!artist) {
    return (
      <div className="rounded-2xl beatify-card p-12 text-center space-y-4">
        <UserRound className="w-10 h-10 text-[#8F96A3] mx-auto" />
        <h1 className="font-display text-xl font-bold text-white">Artist not found</h1>
        <Link
          to="/"
          className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold"
        >
          Back Home
        </Link>
      </div>
    );
  }

  const followed = isArtistFollowed(artist.id);
  const isCurrentArtist = activeContext?.type === 'artist' && activeContext?.id === artist.id;
  const isArtistPlaying = isCurrentArtist && isPlaying;
  const tracks = artist.tracks || [];
  const albums = artist.albums || [];
  const relatedArtists = artist.relatedArtists || [];

  return (
    <div className="space-y-9">
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.14] p-6 sm:p-8 shadow-2xl">
        <img
          src={artist.image}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-3xl scale-125 opacity-35 pointer-events-none select-none"
        />
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-end gap-6">
          <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full overflow-hidden bg-white/[0.06] ring-2 ring-white/25 shadow-2xl shrink-0">
            <img src={artist.image} alt={artist.name} className="w-full h-full object-cover" />
          </div>

          <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5 rounded-2xl liquid-glass p-5 sm:p-6 w-full">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#A855F7]">
              <BadgeCheck className="w-4 h-4" />
              <span>Verified Artist · {artist.genre}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
              {artist.name}
            </h1>
            <p className="text-xs text-[#CBD5E1]">
              <span className="font-mono-num font-semibold text-white">
                {artist.monthlyListeners}
              </span>{' '}
              monthly listeners
            </p>
            <p className="text-sm text-[#E2E8F0] max-w-2xl leading-relaxed pt-1">{artist.bio}</p>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (isCurrentArtist) togglePlayPause();
            else playCollection(tracks, { context: { type: 'artist', id: artist.id, name: artist.name } });
          }}
          className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full blue-teal-gradient text-white text-xs font-semibold shadow-lg cursor-pointer"
        >
          {isArtistPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Play Popular</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            playCollection(tracks, {
              shuffle: true,
              context: { type: 'artist', id: artist.id, name: artist.name },
            })
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#181A20] hover:bg-[#22252E] border border-white/[0.1] text-xs font-semibold text-white cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Shuffle</span>
        </button>

        <button
          type="button"
          onClick={() => toggleFollowArtist(artist.id)}
          className={`px-5 py-2.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
            followed
              ? 'bg-[#A855F7]/20 border-[#A855F7]/50 text-[#E9D5FF]'
              : 'bg-transparent hover:bg-white/[0.06] border-white/[0.2] text-white'
          }`}
        >
          {followed ? 'Following' : 'Follow'}
        </button>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Popular Songs</h2>
        <div className="rounded-2xl beatify-card p-2 sm:p-3">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              trackList={tracks}
              context={{ type: 'artist', id: artist.id, name: artist.name }}
            />
          ))}
        </div>
      </section>

      {albums.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}

      {relatedArtists.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white">Related Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedArtists.map((rel) => (
              <ArtistCard key={rel.id} artist={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
