/**
 * Playlist Service
 * Formats local playlist drafts and FastAPI Supabase request payloads.
 */
export const playlistService = {
  createPlaylistPayload({ title, description, language = 'all', isPublic = true }) {
    return {
      id: `pl-${Date.now().toString(36)}`,
      title: title.trim(),
      description: description?.trim() || 'Curated personal collection on BEATIFY.',
      cover: '/covers/playlist-custom.jpg',
      owner: 'You',
      language,
      isPublic,
      isUserCreated: true,
      createdAt: new Date().toISOString(),
      trackIds: [],
    };
  },
};
