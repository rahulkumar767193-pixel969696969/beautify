import { useEffect, useState } from 'react';
import { Disc3, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLibrary } from '../../context/LibraryContext';

export function CreatePlaylistModal() {
  const { isCreateModalOpen, closeCreatePlaylistModal, createPlaylist } = useLibrary();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isCreateModalOpen) {
      setTitle('');
      setDescription('');
      setError('');
      setSubmitting(false);
    }
  }, [isCreateModalOpen]);

  if (!isCreateModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || submitting) {
      if (!title.trim()) setError('Please enter a playlist title.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createPlaylist({ title, description });
      if (created?.id) navigate(`/playlist/${created.id}`);
    } catch (err) {
      setError(err.message || 'Could not create playlist.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={closeCreatePlaylistModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl liquid-glass p-6 text-white"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/20 text-[#3B82F6] flex items-center justify-center">
              <Disc3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Create Playlist</h2>
              <p className="text-xs text-[#9CA3AF]">Curate your personal sound collection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCreatePlaylistModal}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[#9CA3AF] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="playlist-title" className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">
              Playlist Name
            </label>
            <input
              id="playlist-title"
              type="text"
              autoFocus
              maxLength={60}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Late Night Bollywood"
              className="w-full rounded-xl bg-[#0B0C0F] border border-white/[0.12] focus:border-[#3B82F6] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] outline-none transition-colors"
            />
            {error && <p className="text-xs text-[#F87171] mt-1.5">{error}</p>}
          </div>

          <div>
            <label htmlFor="playlist-desc" className="block text-xs font-semibold text-[#C0C0C0] mb-1.5">
              Description <span className="text-[#6B7280] font-normal">(optional)</span>
            </label>
            <textarea
              id="playlist-desc"
              rows={3}
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the mood, language, or artists..."
              className="w-full rounded-xl bg-[#0B0C0F] border border-white/[0.12] focus:border-[#3B82F6] px-3.5 py-2.5 text-sm text-white placeholder-[#6B7280] outline-none transition-colors resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeCreatePlaylistModal}
              className="px-4 py-2 rounded-full text-xs font-medium text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-full text-xs font-semibold blue-teal-gradient text-white hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Playlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
