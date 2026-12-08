import { useEffect, useState } from 'react';
import { Check, Crown, Radio, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { musicService } from '../services/musicService';

export function PremiumPage() {
  const { showToast } = useLibrary();
  const { audioQuality, updateProfile } = useAuth();
  const [providers, setProviders] = useState([]);
  const [quality, setQuality] = useState(audioQuality || 'lossless');

  useEffect(() => {
    setQuality(audioQuality || 'high');
  }, [audioQuality]);

  useEffect(() => {
    musicService.getProviders().then((res) => setProviders(res.providers || []));
  }, []);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-[#1D4ED8] via-[#0F172A] to-[#0D9488] border border-white/[0.12] p-6 sm:p-9 text-white shadow-2xl">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#99F6E4]">
            <Crown className="w-4 h-4" />
            <span>BEATIFY Studio & Premium Tier</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight">
            Feel Every Beat in Studio Clarity
          </h1>
          <p className="text-sm text-white/85 leading-relaxed">
            Seamless multi-language audio streaming across Hindi, Telugu, English, Punjabi, Bhojpuri,
            Tamil, Malayalam, and Kannada with studio demos, Audius open audio, and licensed adapter
            support.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => showToast('BEATIFY Studio Audio preference saved')}
              className="px-6 py-2.5 rounded-full bg-white text-[#0B0C0F] text-xs font-bold shadow-lg cursor-pointer"
            >
              Activate Studio Profile
            </button>
            <Link
              to="/wrapped"
              className="px-5 py-2.5 rounded-full bg-black/30 border border-white/20 text-xs font-semibold text-white"
            >
              View Your Wrapped
            </Link>
          </div>
        </div>
      </section>

      {/* Audio Quality Selector */}
      <section className="rounded-2xl beatify-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#A855F7]" />
          <h2 className="font-display text-lg font-bold text-white">Streaming Audio Quality</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { id: 'standard', title: 'Standard · 160 kbps', desc: 'Balanced data usage on mobile' },
            { id: 'high', title: 'High · 320 kbps', desc: 'Crisp studio dynamic range' },
            { id: 'lossless', title: 'Lossless · 24-Bit', desc: 'Master clarity for licensed streams' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setQuality(opt.id);
                updateProfile({ audioQuality: opt.id }).catch(() => {});
                showToast(`Audio quality set to ${opt.title}`);
              }}
              className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                quality === opt.id
                  ? 'bg-[#A855F7]/18 border-[#A855F7] text-white shadow-[0_0_20px_rgba(168,85,247,0.2)]'
                  : 'bg-[#0A0D1D] border-white/[0.08] text-[#C0C0C0] hover:text-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{opt.title}</span>
                {quality === opt.id && <Check className="w-4 h-4 text-[#F97316]" />}
              </div>
              <p className="text-xs text-[#8F96A3] mt-1">{opt.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Modular Provider Status */}
      <section className="rounded-2xl beatify-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-[#3B82F6]" />
          <h2 className="font-display text-lg font-bold text-white">
            Modular Music Provider Architecture
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-[#101216] border border-white/[0.08] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{p.name}</h3>
                <span
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${
                    p.configured
                      ? 'bg-[#F97316]/20 text-[#FDBA74]'
                      : 'bg-[#3B82F6]/20 text-[#93C5FD]'
                  }`}
                >
                  {p.configured ? 'Active' : 'Key Required'}
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Playback mode: <span className="text-white">{p.playbackMode}</span>
              </p>
              <p className="text-[11px] text-[#8F96A3] font-mono-num">Env: {p.requiresKey}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-[#0A0D1D] border border-white/[0.08] p-4 space-y-2 md:col-span-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-[#A855F7]" />
              <span>Authorized BEATIFY Studio Catalog</span>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              14 built-in royalty-free full-length studio tracks active immediately with zero external
              preview truncation.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
