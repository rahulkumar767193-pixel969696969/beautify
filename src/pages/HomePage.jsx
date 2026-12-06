import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Disc3,
  Globe2,
  Headphones,
  Heart,
  Pause,
  Play,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { EqualizerBars } from '../components/music/EqualizerBars';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { musicService } from '../services/musicService';
import { getGreeting } from '../utils/formatters';

const HOME_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'music', label: 'Music' },
  { id: 'podcasts', label: 'Podcasts' },
  { id: 'hindi', label: 'Bollywood' },
  { id: 'telugu', label: 'Tollywood' },
  { id: 'english', label: 'International' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { user, preferredLanguages } = useAuth();
  const { recentlyPlayedTracks, likedTracks, wrappedStats } = useLibrary();
  const { currentTrack, isPlaying, playTrack, playCollection, activeContext, togglePlayPause } =
    usePlayer();

  const [feed, setFeed] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  useEffect(() => {
    musicService.getHomeFeed().then(setFeed);
  }, []);

  const albumsFromLikedSongs = useMemo(() => {
    if (!feed) return [];
    const likedAlbumIds = new Set(likedTracks.map((t) => t.albumId).filter(Boolean));
    const matches = feed.popularAlbums.filter((a) => likedAlbumIds.has(a.id));
    return matches.length > 0 ? matches : feed.popularAlbums.slice(0, 4);
  }, [feed, likedTracks]);

  const personalisedRecommendations = useMemo(() => {
    if (!feed) return [];
    const langSet = new Set(preferredLanguages || ['hindi', 'telugu', 'english']);
    const matched = feed.allTracks.filter((t) => langSet.has(t.language));
    return matched.length > 0 ? matched.slice(0, 6) : feed.allTracks.slice(0, 6);
  }, [feed, preferredLanguages]);

  if (!feed) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-80 rounded-full bg-[#16181E]" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-[#16181E]" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-[#16181E]" />
      </div>
    );
  }

  const {
    trendingTracks,
    popularAlbums,
    recommendedArtists,
    curatedPlaylists,
    languageCategories,
    podcasts,
    allTracks,
  } = feed;

  const bollywoodTracks = allTracks.filter((t) => t.language === 'hindi');
  const bollywoodPlaylists = curatedPlaylists.filter(
    (p) => p.language === 'hindi' || p.id === 'atelier-lounge' || p.id === 'romantic-songs'
  );
  const featuredBannerPlaylist =
    curatedPlaylists.find((p) => p.id === 'midnight-obsidian') || curatedPlaylists[0];
  const featuredBannerTracks = (featuredBannerPlaylist?.trackIds || [])
    .map((id) => allTracks.find((t) => t.id === id))
    .filter(Boolean);
  const isBannerPlaying =
    isPlaying && activeContext?.id === featuredBannerPlaylist?.id;

  const quickAccessItems = [
    {
      id: 'liked',
      title: 'Liked Songs',
      subtitle: `${likedTracks.length} saved`,
      to: '/playlist/liked',
      isLiked: true,
      cover: '/covers/liked-songs.jpg',
      tracks: likedTracks,
      context: { type: 'playlist', id: 'liked', name: 'Liked Songs' },
    },
    ...curatedPlaylists.slice(0, 5).map((pl) => ({
      id: pl.id,
      title: pl.title,
      subtitle: 'Playlist',
      to: `/playlist/${pl.id}`,
      cover: pl.cover,
      tracks: pl.trackIds.map((id) => allTracks.find((t) => t.id === id)).filter(Boolean),
      context: { type: 'playlist', id: pl.id, name: pl.title },
    })),
  ];

  const showMusic = activeCategory === 'all' || activeCategory === 'music';
  const showPodcasts = activeCategory === 'all' || activeCategory === 'podcasts';
  const isLanguageFilter = ['hindi', 'telugu', 'english'].includes(activeCategory);

  const filteredLanguageTracks = isLanguageFilter
    ? allTracks.filter((t) => t.language === activeCategory)
    : [];

  return (
    <div className="space-y-9">
      {/* Reference Screen 1 Top Row: Profile Avatar + Horizontal Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 overflow-x-auto pb-1 max-w-full">
          <Link
            to="/auth"
            aria-label="Open profile"
            className="w-9 h-9 rounded-full blue-teal-gradient text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-md"
          >
            {user?.display_name ? user.display_name.slice(0, 1).toUpperCase() : 'B'}
          </Link>

          <div className="flex items-center gap-2">
            {HOME_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveCategory(f.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeCategory === f.id
                    ? 'blue-teal-gradient text-white shadow-[0_0_18px_rgba(168,85,247,0.45)] border border-[#A855F7]/50'
                    : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-[#C0C0C0]">
          <span>{getGreeting()},</span>
          <span className="font-semibold text-white">{user?.display_name || 'Listener'}</span>
        </div>
      </div>

      {/* Cinematic Featured Playlist Banner */}
      {showMusic && featuredBannerPlaylist && (
        <section className="group relative overflow-hidden rounded-3xl border border-[#A855F7]/30 shadow-[0_24px_60px_rgba(0,0,0,0.65)] min-h-[250px] sm:min-h-[300px] flex items-end">
          <img
            src="/covers/featured-concert.jpg"
            alt={featuredBannerPlaylist.title}
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060711]/95 via-[#060711]/75 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060711] via-[#060711]/35 to-transparent" />
          <div className="absolute -right-10 -bottom-10 w-64 h-64 rounded-full bg-[#A855F7]/25 blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 -top-12 w-56 h-56 rounded-full bg-[#3B82F6]/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-[#A855F7]/40 text-[11px] font-bold uppercase tracking-[0.16em] text-[#E9D5FF]">
                <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Featured Nightstage Collection</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white drop-shadow">
                {featuredBannerPlaylist.title}
              </h1>

              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {featuredBannerPlaylist.description} Experience full-length studio soundscapes,
                dynamic playlists, and crystal-clear stage energy.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (activeContext?.id === featuredBannerPlaylist.id) {
                      togglePlayPause();
                    } else {
                      playCollection(featuredBannerTracks, {
                        context: {
                          type: 'playlist',
                          id: featuredBannerPlaylist.id,
                          name: featuredBannerPlaylist.title,
                        },
                      });
                    }
                  }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full blue-teal-gradient text-white text-xs sm:text-sm font-bold shadow-[0_8px_24px_rgba(168,85,247,0.45)] hover:scale-[1.03] transition-transform cursor-pointer"
                >
                  {isBannerPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                  <span>{isBannerPlaying ? 'Pause Spotlight' : 'Play Featured Mix'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    playCollection(featuredBannerTracks, {
                      shuffle: true,
                      context: {
                        type: 'playlist',
                        id: featuredBannerPlaylist.id,
                        name: featuredBannerPlaylist.title,
                      },
                    })
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full liquid-glass-pill text-xs sm:text-sm font-semibold text-white cursor-pointer"
                >
                  <Shuffle className="w-4 h-4 text-[#F97316]" />
                  <span>Shuffle</span>
                </button>

                <Link
                  to={`/playlist/${featuredBannerPlaylist.id}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs sm:text-sm font-semibold text-[#E2E8F0] transition-colors"
                >
                  Open Playlist
                </Link>
              </div>
            </div>

            <div className="hidden xl:flex items-center gap-3 p-3 rounded-2xl bg-[#0A0D1D]/70 backdrop-blur-md border border-white/15 shrink-0">
              <img
                src={featuredBannerPlaylist.cover}
                alt={featuredBannerPlaylist.title}
                className="w-16 h-16 rounded-xl object-cover shadow-lg"
              />
              <div className="pr-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#3B82F6]">
                  Now Curating
                </p>
                <p className="text-sm font-bold text-white">{featuredBannerPlaylist.title}</p>
                <p className="text-xs text-[#94A3B8]">
                  {featuredBannerTracks.length} signature tracks
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Personalised Quick-Access Playlist Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
        {quickAccessItems.map((item) => {
          const isActiveCtx = activeContext?.id === item.id;
          const isItemPlaying = isPlaying && isActiveCtx;
          return (
            <div
              key={item.id}
              onClick={() => navigate(item.to)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') navigate(item.to);
              }}
              className="group flex items-center justify-between gap-2.5 h-14 sm:h-16 pr-2.5 rounded-2xl beatify-card overflow-hidden cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 h-full">
                <div className="relative w-14 sm:w-16 h-full overflow-hidden shrink-0">
                  <img
                    src={item.cover}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  {item.isLiked && (
                    <div className="absolute inset-0 bg-[#A855F7]/30 flex items-center justify-center">
                      <Heart className="w-4 h-4 text-white fill-current drop-shadow" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#94A3B8] truncate">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isActiveCtx) {
                    togglePlayPause();
                  } else if (item.tracks.length > 0) {
                    playCollection(item.tracks, { context: item.context });
                  } else {
                    navigate(item.to);
                  }
                }}
                aria-label={`Play ${item.title}`}
                className={`w-8 h-8 rounded-full blue-teal-gradient text-white flex items-center justify-center shadow-lg transition-all shrink-0 cursor-pointer ${
                  isItemPlaying
                    ? 'opacity-100 scale-100'
                    : 'opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100'
                }`}
              >
                {isItemPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
            </div>
          );
        })}
      </section>

      {/* Filtered Language Quick View when Bollywood/Tollywood/International tab clicked */}
      {isLanguageFilter && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white capitalize">
                {activeCategory} Spotlight
              </h2>
              <p className="text-xs text-[#8F96A3]">
                Jump to the full multi-section language hub for more
              </p>
            </div>
            <Link
              to={`/languages/${activeCategory}`}
              className="px-4 py-1.5 rounded-full blue-teal-gradient text-white text-xs font-semibold"
            >
              Open {activeCategory} Hub
            </Link>
          </div>
          <div className="rounded-2xl beatify-card p-2 sm:p-3">
            {filteredLanguageTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                trackList={filteredLanguageTracks}
                context={{ type: 'language', id: activeCategory, name: activeCategory }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Moods & Curated Playlists */}
      {showMusic && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Moods & Curated Mixes
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Romantic, Workout, Chill Vibes, Study, Deep Focus, Midnight & Trending collections
              </p>
            </div>
            <Link
              to="/search"
              className="text-xs font-semibold text-[#A855F7] hover:underline"
            >
              Browse All
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {curatedPlaylists.map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} />
            ))}
          </div>
        </section>
      )}

      {/* Yearly Listening Recap / Wrapped Spotlight */}
      {showMusic && (
        <section className="relative overflow-hidden rounded-3xl liquid-glass border border-[#A855F7]/30 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#A855F7]/20 blur-3xl pointer-events-none" />
          <div className="absolute left-1/2 -bottom-10 w-44 h-44 rounded-full bg-[#F97316]/15 blur-3xl pointer-events-none" />
          <div className="flex items-center gap-4 relative z-10">
            <img
              src="/covers/wrapped-hero.jpg"
              alt="BEATIFY Wrapped"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shadow-lg ring-1 ring-white/20 shrink-0"
            />
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F97316]">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Your Listening Recap</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
                BEATIFY Wrapped · 2026
              </h2>
              <p className="text-xs text-[#CBD5E1]">
                {wrappedStats.totalPlays} plays tracked · Top song:{' '}
                <span className="text-white font-semibold">
                  {wrappedStats.topSongs[0]?.title || 'Start playing to build your recap'}
                </span>
              </p>
            </div>
          </div>

          <Link
            to="/wrapped"
            className="relative z-10 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full blue-teal-gradient text-white text-xs font-bold shrink-0 shadow-[0_8px_22px_rgba(168,85,247,0.35)] hover:scale-[1.03] transition-transform"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Wrapped</span>
          </Link>
        </section>
      )}

      {/* 8 Music Languages Strip */}
      {showMusic && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe2 className="w-5 h-5 text-[#A855F7]" />
              <div>
                <h2 className="font-display text-xl font-bold text-white">Explore Languages</h2>
                <p className="text-xs text-[#94A3B8]">
                  8 independent hubs: Hindi, Telugu, English, Punjabi, Bhojpuri, Tamil, Malayalam &
                  Kannada
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {languageCategories.map((lang) => (
              <Link
                key={lang.id}
                to={`/languages/${lang.id}`}
                className="group relative rounded-2xl beatify-card overflow-hidden transition-all"
              >
                <div className="relative aspect-square overflow-hidden">
                  <img
                    src={lang.cover}
                    alt={lang.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060711] via-[#060711]/45 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-2.5">
                    <p className="text-xs font-bold text-white truncate drop-shadow">
                      {lang.shortName}
                    </p>
                    <p className="text-[10px] text-[#CBD5E1] truncate">{lang.name}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* New Bollywood Music + Trending Bollywood Playlists */}
      {showMusic && (
        <>
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-white">New Bollywood Music</h2>
                <p className="text-xs text-[#94A3B8]">Fresh Hindi releases & studio crossovers</p>
              </div>
              <Link
                to="/languages/hindi"
                className="text-xs font-semibold text-[#F97316] hover:underline"
              >
                See all Hindi
              </Link>
            </div>
            <div className="rounded-2xl beatify-card p-2 sm:p-3">
              {bollywoodTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  trackList={bollywoodTracks}
                  context={{ type: 'language', id: 'hindi', name: 'New Bollywood Music' }}
                />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Trending Bollywood Playlists
                </h2>
                <p className="text-xs text-[#8F96A3]">Curated Hindi & regional collections</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {bollywoodPlaylists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </div>
          </section>
        </>
      )}

      {/* Podcasts & Sound Stories */}
      {showPodcasts && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-[#3B82F6]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Podcasts & Sound Stories
              </h2>
              <p className="text-xs text-[#8F96A3]">
                Composer conversations & audio deep dives
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {podcasts.map((pod) => {
              const linkedTrack = allTracks.find((t) => t.id === pod.trackId) || allTracks[0];
              return (
                <div
                  key={pod.id}
                  onClick={() =>
                    playTrack(linkedTrack, allTracks, {
                      type: 'podcast',
                      id: pod.id,
                      name: pod.title,
                    })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') playTrack(linkedTrack, allTracks);
                  }}
                  className="group rounded-2xl beatify-card p-4 flex items-center gap-4 cursor-pointer transition-all"
                >
                  <img
                    src={pod.cover}
                    alt={pod.title}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F97316]">
                      {pod.host} · {pod.duration}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate mt-0.5">{pod.title}</h3>
                    <p className="text-xs text-[#9CA3AF] line-clamp-2 mt-0.5">{pod.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Played */}
      {showMusic && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Recently Played</h2>
              <p className="text-xs text-[#8F96A3]">Your live listening trail</p>
            </div>
            <Link
              to="/history"
              className="text-xs font-semibold text-[#A855F7] hover:underline"
            >
              Full History
            </Link>
          </div>

          {recentlyPlayedTracks.length === 0 ? (
            <div className="rounded-2xl beatify-card p-8 text-center">
              <Disc3 className="w-7 h-7 text-[#8F96A3] mx-auto mb-2" />
              <p className="text-sm font-semibold text-white">No playback history yet</p>
              <p className="text-xs text-[#8F96A3] mt-1">
                Play any track or YouTube video to build your history.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {recentlyPlayedTracks.slice(0, 6).map((track) => {
                const isCurrent = currentTrack?.id === track.id;
                const isTrackPlaying = isCurrent && isPlaying;
                return (
                  <div
                    key={track.id}
                    onClick={() =>
                      playTrack(track, recentlyPlayedTracks, {
                        type: 'history',
                        id: 'recently-played',
                        name: 'Recently Played',
                      })
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') playTrack(track, recentlyPlayedTracks);
                    }}
                    className={`group rounded-2xl beatify-card p-3 transition-all cursor-pointer ${
                      isCurrent ? 'ring-2 ring-[#A855F7]' : ''
                    }`}
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-[#0A0D1D] mb-3">
                      <img
                        src={track.cover}
                        alt={track.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ease-out"
                      />
                      <div
                        className={`absolute bottom-2 right-2 w-9 h-9 rounded-full blue-teal-gradient text-white flex items-center justify-center shadow-lg transition-all ${
                          isTrackPlaying
                            ? 'opacity-100'
                            : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
                        }`}
                      >
                        {isTrackPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                      {isTrackPlaying && <EqualizerBars className="shrink-0" />}
                    </div>
                    <p className="text-xs text-[#9CA3AF] truncate mt-0.5">{track.artistName}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Personalised Recommendations */}
      {showMusic && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Personalised Recommendations
              </h2>
              <p className="text-xs text-[#8F96A3]">
                Tailored to your language preferences ({preferredLanguages.join(', ')})
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                playCollection(personalisedRecommendations, {
                  shuffle: true,
                  context: { type: 'recommended', id: 'for-you', name: 'Recommended For You' },
                })
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Mix
            </button>
          </div>
          <div className="rounded-2xl beatify-card p-2 sm:p-3">
            {personalisedRecommendations.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                trackList={personalisedRecommendations}
                context={{ type: 'recommended', id: 'for-you', name: 'Recommended For You' }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Albums Featuring Songs You Like */}
      {showMusic && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Albums Featuring Songs You Like
            </h2>
            <p className="text-xs text-[#8F96A3]">Records connected to your Liked Songs</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {albumsFromLikedSongs.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Trending Songs */}
      {showMusic && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Trending Songs</h2>
              <p className="text-xs text-[#8F96A3]">Most played authorized tracks on BEATIFY</p>
            </div>
            <button
              type="button"
              onClick={() =>
                playCollection(trendingTracks, {
                  context: { type: 'trending', id: 'trending', name: 'Trending Songs' },
                })
              }
              className="text-xs font-semibold text-[#F97316] hover:underline cursor-pointer"
            >
              Play All
            </button>
          </div>
          <div className="rounded-2xl beatify-card p-2 sm:p-3">
            {trendingTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                trackList={trendingTracks}
                context={{ type: 'trending', id: 'trending', name: 'Trending Songs' }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Popular Artists */}
      {showMusic && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Popular Artists</h2>
            <p className="text-xs text-[#8F96A3]">Composers, vocalists & studio collectives</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {recommendedArtists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
