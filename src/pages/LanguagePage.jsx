import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  History,
  Music2,
  PartyPopper,
  Play,
  Shuffle,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { VideoCard } from '../components/music/VideoCard';
import { usePlayer } from '../context/PlayerContext';
import {
  ALBUMS,
  ARTISTS,
  CURATED_PLAYLISTS,
  LANGUAGE_CATEGORIES,
  TRACKS,
} from '../data/mockCatalog';
import { musicService } from '../services/musicService';

const LANGUAGE_SUB_TABS = [
  { id: 'trending', label: 'Trending Songs', icon: Flame },
  { id: 'latest', label: 'Latest Releases', icon: Sparkles },
  { id: 'romantic', label: 'Romantic', icon: Heart },
  { id: 'party', label: 'Party', icon: PartyPopper },
  { id: 'classics', label: 'Old Classics', icon: History },
  { id: 'newReleases', label: 'New Releases', icon: Music2 },
];

export function LanguagePage() {
  const { langId = 'hindi' } = useParams();
  const langConfig =
    LANGUAGE_CATEGORIES.find((l) => l.id === langId) || LANGUAGE_CATEGORIES[0];

  const { playCollection } = usePlayer();

  const [activeSection, setActiveSection] = useState('trending');
  const [ytData, setYtData] = useState(null);
  const [ytLoading, setYtLoading] = useState(true);
  const [pageToken, setPageToken] = useState(null);

  useEffect(() => {
    setPageToken(null);
    setActiveSection('trending');
  }, [langConfig.id]);

  useEffect(() => {
    let active = true;
    setYtLoading(true);

    musicService
      .getLanguageSection(langConfig.id, activeSection, pageToken)
      .then((res) => {
        if (!active) return;
        setYtData(res);
        setYtLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setYtData({
          youtube: {
            configured: null,
            items: [],
            error: err?.message || 'Backend music service unreachable.',
          },
        });
        setYtLoading(false);
      });

    return () => {
      active = false;
    };
  }, [langConfig.id, activeSection, pageToken]);

  // Resolve independent language catalog collections
  const langTracks = TRACKS.filter(
    (t) => t.language === langConfig.id || langConfig.trackIds.includes(t.id)
  );
  const trendingSongs = langTracks;
  const latestReleases = [...langTracks].reverse();
  const romanticSongs = langTracks.filter((t) => t.mood === 'romantic' || t.mood === 'trending');
  const partySongs = langTracks.filter((t) => t.mood === 'party' || t.mood === 'latest');
  const oldClassics = langTracks.filter((t) => t.mood === 'classics' || t.mood === 'romantic');
  const newReleases = langTracks.slice(0, 3);
  const recommendedSongs = [...langTracks].sort((a, b) => a.title.localeCompare(b.title));

  const popularPlaylists = CURATED_PLAYLISTS.filter(
    (p) => langConfig.featuredPlaylistIds.includes(p.id) || p.language === langConfig.id
  );
  const popularAlbums = ALBUMS.filter(
    (a) => langConfig.featuredAlbumIds.includes(a.id) || a.language === langConfig.id
  );
  const popularArtists = ARTISTS.filter(
    (ar) => langConfig.featuredArtistIds.includes(ar.id) || ar.language === langConfig.id
  );

  const yt = ytData?.youtube || {};
  const ytItems = yt.items || [];

  const activeSectionTracksMap = {
    trending: trendingSongs,
    latest: latestReleases,
    romantic: romanticSongs,
    party: partySongs,
    classics: oldClassics,
    newReleases,
  };
  const currentTabTracks = activeSectionTracksMap[activeSection] || trendingSongs;

  return (
    <div className="space-y-9">
      {/* 8-Language Switcher Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {LANGUAGE_CATEGORIES.map((lang) => {
          const active = lang.id === langConfig.id;
          return (
            <Link
              key={lang.id}
              to={`/languages/${lang.id}`}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                active
                  ? 'blue-teal-gradient text-white liquid-control-active'
                  : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
              }`}
            >
              {lang.name}
            </Link>
          );
        })}
      </div>

      {/* Hero Banner */}
      <section
        className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${langConfig.gradient} p-6 sm:p-9 text-white shadow-2xl`}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-center gap-5">
            <img
              src={langConfig.cover}
              alt={langConfig.name}
              className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl object-cover shadow-2xl border border-white/25 shrink-0"
            />
            <div className="space-y-1.5">
              <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-1 rounded-full bg-black/30">
                Language Hub
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                {langConfig.name}
              </h1>
              <p className="text-xs sm:text-sm text-white/90 max-w-xl">{langConfig.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                playCollection(trendingSongs, {
                  context: { type: 'language', id: langConfig.id, name: langConfig.name },
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0B0C0F] text-xs font-bold shadow-lg hover:scale-[1.02] transition-transform cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play {langConfig.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                playCollection(trendingSongs, {
                  shuffle: true,
                  context: { type: 'language', id: langConfig.id, name: langConfig.name },
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/30 hover:bg-black/45 border border-white/25 text-xs font-semibold text-white cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </section>

      {/* Independent Language Section Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {LANGUAGE_SUB_TABS.map(({ id: secId, label, icon: Icon }) => (
          <button
            key={secId}
            type="button"
            onClick={() => {
              setActiveSection(secId);
              setPageToken(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeSection === secId
                ? 'blue-teal-gradient text-white liquid-control-active'
                : 'liquid-glass-pill text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Live YouTube Official Music Videos for Selected Language & Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Youtube className="w-5 h-5 text-[#F87171]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {langConfig.shortName} {LANGUAGE_SUB_TABS.find((t) => t.id === activeSection)?.label}{' '}
                · Official Videos
              </h2>
              <p className="text-xs text-[#8F96A3]">
                Live YouTube Data API v3 results played through official YouTube IFrame embed (screen-on video)
              </p>
            </div>
          </div>

          {yt.configured && (yt.prevPageToken || yt.nextPageToken) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!yt.prevPageToken}
                onClick={() => setPageToken(yt.prevPageToken)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181A20] border border-white/10 text-xs text-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!yt.nextPageToken}
                onClick={() => setPageToken(yt.nextPageToken)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#181A20] border border-white/10 text-xs text-white disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {ytLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-48 rounded-2xl bg-[#16181E]" />
            ))}
          </div>
        ) : yt.configured === false || yt.error ? (
          <div className="rounded-2xl beatify-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">
                  {yt.error
                    ? 'YouTube Service Notice'
                    : 'YouTube Data API v3 Key Not Configured'}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  {yt.error ||
                    'Configure the YouTube Data API v3 key on your backend server to load live music videos.'}
                </p>
              </div>
            </div>
            <Link
              to={`/search?q=${encodeURIComponent(langConfig.shortName)}&lang=${langConfig.id}`}
              className="px-4 py-2 rounded-full blue-teal-gradient text-white text-xs font-semibold shrink-0 text-center"
            >
              Open Search
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ytItems.map((video) => (
              <VideoCard
                key={video.id}
                track={video}
                trackList={ytItems}
                context={{
                  type: 'youtube',
                  id: `yt-${langConfig.id}-${activeSection}`,
                  name: `${langConfig.name} Videos`,
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Selected Section Authorized Tracks */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {LANGUAGE_SUB_TABS.find((t) => t.id === activeSection)?.label} · Authorized Audio
            </h2>
            <p className="text-xs text-[#8F96A3]">
              Full-length Beatify studio & licensed audio for {langConfig.name} · Supports background playback
            </p>
          </div>
        </div>
        <div className="rounded-2xl beatify-card p-2 sm:p-3">
          {currentTabTracks.map((track, idx) => (
            <TrackRow
              key={`${activeSection}-${track.id}`}
              track={track}
              index={idx}
              trackList={currentTabTracks}
              context={{
                type: 'language',
                id: `${langConfig.id}-${activeSection}`,
                name: `${langConfig.name} ${activeSection}`,
              }}
            />
          ))}
        </div>
      </section>

      {/* Popular Playlists */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white">Popular Playlists</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {popularPlaylists.map((playlist) => (
            <PlaylistCard key={playlist.id} playlist={playlist} />
          ))}
        </div>
      </section>

      {/* Popular Albums & Popular Artists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">Popular Albums</h2>
          <div className="grid grid-cols-2 gap-4">
            {popularAlbums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">Popular Artists</h2>
          <div className="grid grid-cols-2 gap-4">
            {popularArtists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        </section>
      </div>

      {/* Personalised Recommendations for Language */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-white">
          Personalised Recommendations · {langConfig.shortName}
        </h2>
        <div className="rounded-2xl beatify-card p-2 sm:p-3">
          {recommendedSongs.map((track, idx) => (
            <TrackRow
              key={`rec-${track.id}`}
              track={track}
              index={idx}
              trackList={recommendedSongs}
              context={{
                type: 'language',
                id: `${langConfig.id}-rec`,
                name: `${langConfig.name} Recommendations`,
              }}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
