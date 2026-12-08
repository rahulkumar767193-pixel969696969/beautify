import { BarChart3, Clock, Disc3, Globe2, Heart, Play, Share2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

export function WrappedPage() {
  const { wrappedStats, likedTrackIds, resolveTrack, showToast } = useLibrary();
  const { playCollection, playTrack } = usePlayer();

  const { totalPlays, totalMinutes, topSongs, topArtists, topLanguages } = wrappedStats;

  const topTracksResolved = topSongs
    .map((s) => resolveTrack(s.trackId))
    .filter(Boolean);

  const handleShareWrapped = async () => {
    const summary = `My BEATIFY Wrapped 2026: ${totalPlays} plays, ${totalMinutes} mins listened! Top track: ${
      topSongs[0]?.title || 'BEATIFY Mix'
    }`;
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Wrapped summary copied to clipboard');
    } catch {
      showToast(summary);
    }
  };

  return (
    <div className="space-y-8">
      {/* Wrapped Hero */}
      <section className="relative overflow-hidden rounded-3xl liquid-glass border border-[#A855F7]/35 p-6 sm:p-9 text-white shadow-2xl">
        <img
          src="/covers/wrapped-hero.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-45 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060711]/90 via-[#060711]/70 to-[#A855F7]/25" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-center gap-5">
            <img
              src="/covers/wrapped-hero.jpg"
              alt="BEATIFY Wrapped"
              className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl object-cover shadow-2xl border border-white/20 shrink-0"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#F97316]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>BEATIFY Wrapped · 2026</span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight">
                Your Sound in Numbers
              </h1>
              <p className="text-xs sm:text-sm text-white/85 max-w-xl">
                Calculated dynamically from your actual listening history across languages, studio
                demos, and Audius open audio tracks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {topTracksResolved.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  playCollection(topTracksResolved, {
                    context: { type: 'wrapped', id: 'wrapped-2026', name: 'Your Top Songs 2026' },
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0B0C0F] text-xs font-bold shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Top Songs</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShareWrapped}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/30 hover:bg-black/45 border border-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Recap</span>
            </button>
          </div>
        </div>
      </section>

      {/* Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl beatify-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#8F96A3]">
            <span className="text-xs font-medium">Total Plays</span>
            <BarChart3 className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white font-mono-num">
            {totalPlays}
          </p>
        </div>

        <div className="rounded-2xl beatify-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#8F96A3]">
            <span className="text-xs font-medium">Listening Time</span>
            <Clock className="w-4 h-4 text-[#A855F7]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white font-mono-num">
            {totalMinutes} <span className="text-base font-normal text-[#9CA3AF]">min</span>
          </p>
        </div>

        <div className="rounded-2xl beatify-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#8F96A3]">
            <span className="text-xs font-medium">Top Language</span>
            <Globe2 className="w-4 h-4 text-[#3B82F6]" />
          </div>
          <p className="font-display text-2xl font-extrabold text-white capitalize truncate">
            {topLanguages[0]?.language || '—'}
          </p>
        </div>

        <div className="rounded-2xl beatify-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#8F96A3]">
            <span className="text-xs font-medium">Liked Tracks</span>
            <Heart className="w-4 h-4 text-[#F97316]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-white font-mono-num">
            {likedTrackIds.length}
          </p>
        </div>
      </section>

      {totalPlays === 0 ? (
        <div className="rounded-2xl beatify-card p-12 text-center space-y-4">
          <Disc3 className="w-10 h-10 text-[#8F96A3] mx-auto" />
          <h2 className="text-lg font-bold text-white">No listening data yet</h2>
          <p className="text-xs text-[#8F96A3]">
            Play tracks across BEATIFY to unlock your personalized Wrapped insights.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold"
          >
            Start Listening
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Top Songs */}
          <section className="rounded-2xl beatify-card p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Top Songs</h2>
            <div className="space-y-2.5">
              {topSongs.map((song, idx) => {
                const track = resolveTrack(song.trackId);
                return (
                  <div
                    key={song.trackId}
                    onClick={() => track && playTrack(track, topTracksResolved)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && track) playTrack(track, topTracksResolved);
                    }}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.05] cursor-pointer transition-colors"
                  >
                    <span className="w-5 text-xs font-mono-num font-bold text-[#F97316]">
                      #{idx + 1}
                    </span>
                    <img
                      src={song.cover}
                      alt={song.title}
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{song.title}</p>
                      <p className="text-xs text-[#9CA3AF] truncate">{song.artistName}</p>
                    </div>
                    <span className="text-xs font-mono-num text-[#C0C0C0]">{song.count}x</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Artists */}
          <section className="rounded-2xl beatify-card p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Top Artists</h2>
            <div className="space-y-3">
              {topArtists.map((artist, idx) => (
                <div key={artist.name} className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.03]">
                  <span className="w-5 text-xs font-mono-num font-bold text-[#3B82F6]">
                    #{idx + 1}
                  </span>
                  <img
                    src={artist.cover}
                    alt={artist.name}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{artist.name}</p>
                    <p className="text-xs text-[#8F96A3]">{artist.count} plays</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Top Languages */}
          <section className="rounded-2xl beatify-card p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">Language Breakdown</h2>
            <div className="space-y-4">
              {topLanguages.map((lang) => (
                <div key={lang.language} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <Link
                      to={`/languages/${lang.language}`}
                      className="font-semibold text-white capitalize hover:text-[#A855F7]"
                    >
                      {lang.language}
                    </Link>
                    <span className="font-mono-num text-[#C0C0C0]">
                      {lang.percent}% ({lang.count})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full blue-teal-gradient rounded-full"
                      style={{ width: `${lang.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
