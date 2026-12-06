import { Check } from 'lucide-react';
import { useLibrary } from '../../context/LibraryContext';

export function Toast() {
  const { toastMessage } = useLibrary();

  if (!toastMessage) return null;

  return (
    <div className="fixed bottom-36 md:bottom-28 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div className="flex items-center gap-2 px-4 py-2 rounded-full liquid-glass-player text-xs font-medium text-white">
        <span className="w-4 h-4 rounded-full blue-teal-gradient text-white flex items-center justify-center shrink-0">
          <Check className="w-2.5 h-2.5 stroke-[3]" />
        </span>
        <span>{toastMessage.text}</span>
      </div>
    </div>
  );
}
