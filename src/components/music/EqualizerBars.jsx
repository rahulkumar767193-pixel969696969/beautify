export function EqualizerBars({ className = '' }) {
  return (
    <span className={`inline-flex items-end gap-[2px] h-3.5 w-3.5 ${className}`} aria-hidden="true">
      <span className="w-[2.5px] h-full rounded-full bg-[#A855F7] eq-bar-1" />
      <span className="w-[2.5px] h-full rounded-full bg-[#3B82F6] eq-bar-2" />
      <span className="w-[2.5px] h-full rounded-full bg-[#F97316] eq-bar-3" />
    </span>
  );
}
