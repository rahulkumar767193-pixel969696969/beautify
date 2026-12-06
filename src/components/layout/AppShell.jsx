import { CreatePlaylistModal } from '../modals/CreatePlaylistModal';
import { Toast } from '../modals/Toast';
import { MusicPlayer } from '../player/MusicPlayer';
import { QueueDrawer } from '../player/QueueDrawer';
import { YouTubeVideoStage } from '../player/YouTubeVideoStage';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell({ children }) {
  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col liquid-canvas text-white">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <div className="px-3 sm:px-6 pt-3 shrink-0 z-30">
            <TopBar />
          </div>
          <main className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 scroll-smooth">
            <div className="max-w-[1440px] mx-auto pb-8">{children}</div>
          </main>
          <YouTubeVideoStage />
        </div>

        <QueueDrawer />
      </div>

      <MusicPlayer />
      <MobileNav />
      <CreatePlaylistModal />
      <Toast />
    </div>
  );
}
