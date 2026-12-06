import {
  AudioLines,
  BarChart3,
  Crown,
  Globe2,
  Heart,
  History,
  Home,
  Library,
  Plus,
  Search,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useLibrary } from '../../context/LibraryContext';
import { usePlayer } from '../../context/PlayerContext';
import { LANGUAGE_CATEGORIES } from '../../data/mockCatalog';

export function Sidebar() {
  const { userPlaylists, curatedPlaylists, likedTrackIds, openCreatePlaylistModal } = useLibrary();
  const { activeContext, isPlaying } = usePlayer();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/library', label: 'Your Library', icon: Library },
    { to: '/wrapped', label: 'Wrapped Recap', icon: BarChart3 },
    { to: '/history', label: 'Listening History', icon: History },
    { to: '/premium', label: 'Premium', icon: Crown },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 m-3 mr-0 rounded-3xl liquid-glass text-white overflow-hidden select-none">
      {/* Approved Metallic Silver BEATIFY Logo (Unchanged) */}
      <div
        onClick={() => navigate('/')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') navigate('/');
        }}
        className="px-5 pt-5 pb-4 flex items-center gap-3 cursor-pointer group"
      >
        <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-[#C0C0C0]/30 flex items-center justify-center shadow-lg shadow-black/40 group-hover:border-[#60A5FA]/50 transition-colors">
          <div className="flex items-end gap-[2.5px] h-4">
            <span className="w-[2.5px] h-2 rounded-full bg-[#C0C0C0]" />
            <span className="w-[2.5px] h-4 rounded-full bg-white" />
            <span className="w-[2.5px] h-3 rounded-full bg-[#C0C0C0]" />
            <span className="w-[2.5px] h-4 rounded-full chrome-gradient" />
          </div>
        </div>
        <div>
          <span className="block font-display text-base font-extrabold tracking-[0.16em] chrome-text leading-none">
            BEATIFY
          </span>
          <span className="block text-[10px] tracking-[0.14em] uppercase text-[#94A3B8] mt-1">
            Feel Every Beat.
          </span>
        </div>
      </div>

      {/* Main Navigation */}
      <nav className="px-3 space-y-0.5" aria-label="Primary">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-[#A855F7]/25 via-[#3B82F6]/20 to-[#F97316]/10 text-white border border-[#A855F7]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_0_16px_rgba(168,85,247,0.16)]'
                  : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.07] border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0 text-[#CBD5E1]" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto px-3 mt-4 pb-4 space-y-5">
        {/* 8 Languages Navigation */}
        <div>
          <div className="px-3.5 pb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
            <Globe2 className="w-3 h-3 text-[#A855F7]" />
            <span>Languages (8)</span>
          </div>
          <div className="space-y-0.5">
            {LANGUAGE_CATEGORIES.map((lang) => (
              <NavLink
                key={lang.id}
                to={`/languages/${lang.id}`}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-1.5 rounded-xl text-[13px] transition-all duration-150 ${
                    isActive
                      ? 'bg-white/[0.14] text-white font-semibold border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.06] border border-transparent'
                  }`
                }
              >
                <span className="truncate">{lang.name}</span>
              </NavLink>
            ))}
          </div>
        </div>

        {/* Collections */}
        <div className="space-y-1">
          <div className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
            Collections
          </div>

          <button
            type="button"
            onClick={() => openCreatePlaylistModal(null)}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium text-[#CBD5E1] hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer"
          >
            <span className="w-5 h-5 rounded-md bg-white/[0.12] border border-white/[0.15] flex items-center justify-center text-white">
              <Plus className="w-3.5 h-3.5" />
            </span>
            <span>Create Playlist</span>
          </button>

          <NavLink
            to="/playlist/liked"
            className={({ isActive }) =>
              `flex items-center justify-between px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all ${
                isActive
                  ? 'bg-white/[0.14] text-white border border-white/[0.16]'
                  : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.07] border border-transparent'
              }`
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-5 h-5 rounded-md blue-teal-gradient flex items-center justify-center text-white shrink-0 shadow-sm">
                <Heart className="w-3 h-3 fill-current" />
              </span>
              <span className="truncate">Liked Songs</span>
            </span>
            <span className="text-[11px] font-mono-num text-[#94A3B8]">{likedTrackIds.length}</span>
          </NavLink>
        </div>

        {/* User Playlists */}
        <div>
          <div className="px-3.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
            Your Playlists
          </div>
          {userPlaylists.length === 0 ? (
            <p className="px-3.5 py-1.5 text-xs text-[#64748B]">No playlists yet</p>
          ) : (
            <div className="space-y-0.5">
              {userPlaylists.map((pl) => {
                const isActiveRoute = location.pathname === `/playlist/${pl.id}`;
                const isPlayingHere =
                  isPlaying && activeContext?.type === 'playlist' && activeContext?.id === pl.id;
                return (
                  <NavLink
                    key={pl.id}
                    to={`/playlist/${pl.id}`}
                    className={`flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-xl text-[13px] transition-colors ${
                      isActiveRoute
                        ? 'bg-white/[0.14] text-white font-medium border border-white/[0.16]'
                        : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <span className="truncate">{pl.title}</span>
                    {isPlayingHere && <AudioLines className="w-3.5 h-3.5 text-[#F97316] shrink-0" />}
                  </NavLink>
                );
              })}
            </div>
          )}
        </div>

        {/* Curated Playlists */}
        <div>
          <div className="px-3.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
            Editorial Mixes
          </div>
          <div className="space-y-0.5">
            {curatedPlaylists.map((pl) => {
              const isActiveRoute = location.pathname === `/playlist/${pl.id}`;
              return (
                <NavLink
                  key={pl.id}
                  to={`/playlist/${pl.id}`}
                  className={`flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-xl text-[13px] transition-colors ${
                    isActiveRoute
                      ? 'bg-white/[0.14] text-white font-medium border border-white/[0.16]'
                      : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <span className="truncate">{pl.title}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-white/[0.09] flex items-center justify-between text-[10px] tracking-[0.12em] uppercase text-[#94A3B8]">
        <span>BEATIFY Glass</span>
        <span className="text-[#E2E8F0]">Spatial UI</span>
      </div>
    </aside>
  );
}
