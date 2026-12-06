import { Crown, Home, Library, Plus, Search } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useLibrary } from '../../context/LibraryContext';

export function MobileNav() {
  const { openCreatePlaylistModal } = useLibrary();

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden mx-2 mb-2 rounded-2xl liquid-glass-player flex items-center justify-around py-2 px-1 shrink-0 text-white z-40"
    >
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `flex flex-col items-center gap-1 text-[10px] font-medium px-2.5 py-1 rounded-xl transition-colors ${
            isActive ? 'text-white bg-white/[0.1]' : 'text-[#94A3B8]'
          }`
        }
      >
        <Home className="w-4 h-4" />
        <span>Home</span>
      </NavLink>

      <NavLink
        to="/search"
        className={({ isActive }) =>
          `flex flex-col items-center gap-1 text-[10px] font-medium px-2.5 py-1 rounded-xl transition-colors ${
            isActive ? 'text-white bg-white/[0.1]' : 'text-[#94A3B8]'
          }`
        }
      >
        <Search className="w-4 h-4" />
        <span>Search</span>
      </NavLink>

      <NavLink
        to="/library"
        className={({ isActive }) =>
          `flex flex-col items-center gap-1 text-[10px] font-medium px-2.5 py-1 rounded-xl transition-colors ${
            isActive ? 'text-white bg-white/[0.1]' : 'text-[#94A3B8]'
          }`
        }
      >
        <Library className="w-4 h-4" />
        <span>Your Library</span>
      </NavLink>

      <NavLink
        to="/premium"
        className={({ isActive }) =>
          `flex flex-col items-center gap-1 text-[10px] font-medium px-2.5 py-1 rounded-xl transition-colors ${
            isActive ? 'text-[#A855F7] bg-white/[0.1] border border-[#A855F7]/30' : 'text-[#94A3B8]'
          }`
        }
      >
        <Crown className="w-4 h-4" />
        <span>Premium</span>
      </NavLink>

      <button
        type="button"
        onClick={() => openCreatePlaylistModal(null)}
        className="flex flex-col items-center gap-1 text-[10px] font-medium px-2.5 py-1 text-[#CBD5E1] hover:text-white cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Create</span>
      </button>
    </nav>
  );
}
