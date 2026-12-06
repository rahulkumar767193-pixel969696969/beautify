import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/covers');
fs.mkdirSync(OUT_DIR, { recursive: true });

const covers = {
  // Vibrant colourful artwork (cobalt blue, teal, cyan, amber, coral-red, sunset orange — zero purple-pink or green)
  'album-obsidian.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="ao" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="55%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#ao)"/>
    <circle cx="200" cy="200" r="130" fill="none" stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="2"/>
    <circle cx="200" cy="200" r="88" fill="#FFFFFF" fill-opacity="0.14"/>
    <circle cx="200" cy="200" r="24" fill="#FFFFFF"/>
    <text x="32" y="365" fill="#FFFFFF" font-family="sans-serif" font-size="12" font-weight="700" letter-spacing="4">NOCTURNE STUDIES</text>
  </svg>`,

  'album-chrome.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="ac" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14B8A6"/><stop offset="55%" stop-color="#2563EB"/><stop offset="100%" stop-color="#0B1120"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#ac)"/>
    <polygon points="200,82 308,296 92,296" fill="none" stroke="#FFFFFF" stroke-width="3"/>
    <circle cx="200" cy="204" r="32" fill="#FFFFFF" fill-opacity="0.92"/>
    <text x="32" y="42" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="700" letter-spacing="4">CHROME HORIZON</text>
  </svg>`,

  'album-velvet.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="55%" stop-color="#EF4444"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#av)"/>
    <path d="M36 250 Q120 130 200 215 T364 165" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-opacity="0.85"/>
    <path d="M36 280 Q120 160 200 245 T364 195" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-opacity="0.45"/>
    <text x="36" y="356" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="5">VELVET STATIC</text>
  </svg>`,

  'album-monolith.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="am1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1D4ED8"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#am1)"/>
    <rect x="148" y="62" width="104" height="270" rx="12" fill="#FFFFFF" fill-opacity="0.92"/>
    <rect x="148" y="62" width="52" height="270" rx="12" fill="#14B8A6" fill-opacity="0.28"/>
    <text x="58" y="370" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="700" letter-spacing="5">MONOLITH DUB</text>
  </svg>`,

  'album-ash.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="aa" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="55%" stop-color="#EA580C"/><stop offset="100%" stop-color="#B91C1C"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#aa)"/>
    <circle cx="200" cy="185" r="105" fill="#FFFFFF" fill-opacity="0.9"/>
    <rect x="0" y="218" width="400" height="182" fill="#0F172A" fill-opacity="0.24"/>
    <text x="56" y="352" fill="#FFFFFF" font-family="sans-serif" font-size="12" font-weight="700" letter-spacing="5">ASH &amp; IVORY</text>
  </svg>`,

  'album-silverpulse.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="asp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#asp)"/>
    <g fill="#FFFFFF">
      <rect x="76" y="160" width="14" height="80" rx="7" fill-opacity="0.55"/>
      <rect x="112" y="120" width="14" height="160" rx="7" fill-opacity="0.8"/>
      <rect x="148" y="88" width="14" height="224" rx="7"/>
      <rect x="184" y="138" width="14" height="124" rx="7" fill-opacity="0.85"/>
      <rect x="220" y="72" width="14" height="256" rx="7"/>
      <rect x="256" y="132" width="14" height="136" rx="7" fill-opacity="0.75"/>
      <rect x="292" y="106" width="14" height="188" rx="7" fill-opacity="0.9"/>
      <rect x="328" y="168" width="14" height="64" rx="7" fill-opacity="0.5"/>
    </g>
    <text x="76" y="362" fill="#FFFFFF" font-family="sans-serif" font-size="11" font-weight="700" letter-spacing="5">SILVER PULSE</text>
  </svg>`,

  // Artists
  'artist-kaelen.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="ak1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#ak1)"/>
    <circle cx="200" cy="150" r="56" fill="#FFFFFF" fill-opacity="0.92"/>
    <path d="M96 365 C96 268 304 268 304 365 Z" fill="#FFFFFF" fill-opacity="0.65"/>
  </svg>`,

  'artist-solen.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="as1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="100%" stop-color="#DC2626"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#as1)"/>
    <circle cx="200" cy="148" r="54" fill="#FFFFFF" fill-opacity="0.92"/>
    <path d="M100 365 C100 264 300 264 300 365 Z" fill="#FFFFFF" fill-opacity="0.68"/>
  </svg>`,

  'artist-mireille.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="ami" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#ami)"/>
    <circle cx="200" cy="152" r="54" fill="#FFFFFF"/>
    <path d="M98 370 C110 264 290 264 302 370 Z" fill="#FFFFFF" fill-opacity="0.72"/>
  </svg>`,

  'artist-henrik.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="ah1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1D4ED8"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#ah1)"/>
    <circle cx="200" cy="150" r="54" fill="#FFFFFF" fill-opacity="0.9"/>
    <path d="M100 370 C115 268 285 268 300 370 Z" fill="#FFFFFF" fill-opacity="0.65"/>
  </svg>`,

  'artist-noctis.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="an1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EF4444"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#an1)"/>
    <circle cx="200" cy="148" r="56" fill="#FFFFFF" fill-opacity="0.92"/>
    <path d="M106 368 C106 270 294 270 294 368 Z" fill="#FFFFFF" fill-opacity="0.65"/>
  </svg>`,

  // Playlists
  'playlist-midnight.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="pm1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#pm1)"/>
    <circle cx="280" cy="112" r="52" fill="#FFFFFF" fill-opacity="0.22"/>
    <text x="34" y="330" fill="#FFFFFF" font-family="sans-serif" font-size="24" font-weight="800">MIDNIGHT</text>
    <text x="34" y="362" fill="#DBEAFE" font-family="sans-serif" font-size="12" font-weight="600" letter-spacing="4">OBSIDIAN MIX</text>
  </svg>`,

  'playlist-focus.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="pf1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#pf1)"/>
    <circle cx="200" cy="185" r="95" fill="none" stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="3"/>
    <circle cx="200" cy="185" r="40" fill="#FFFFFF"/>
    <text x="34" y="360" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="4">DEEP FOCUS</text>
  </svg>`,

  'playlist-atelier.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="pa1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="100%" stop-color="#DC2626"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#pa1)"/>
    <rect x="135" y="115" width="130" height="130" rx="22" fill="#FFFFFF" fill-opacity="0.9"/>
    <text x="34" y="360" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="800" letter-spacing="5">ATELIER LOUNGE</text>
  </svg>`,

  'playlist-afterdark.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="pad1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0F766E"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#pad1)"/>
    <path d="M64 270 L156 126 L242 224 L334 94" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
    <circle cx="334" cy="94" r="10" fill="#FFFFFF"/>
    <text x="34" y="360" fill="#FFFFFF" font-family="sans-serif" font-size="13" font-weight="800" letter-spacing="4">AFTER DARK PULSE</text>
  </svg>`,

  'playlist-custom.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="pc1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#pc1)"/>
    <rect x="172" y="176" width="8" height="48" rx="4" fill="#FFFFFF"/>
    <rect x="188" y="152" width="8" height="96" rx="4" fill="#FFFFFF"/>
    <rect x="204" y="166" width="8" height="68" rx="4" fill="#FFFFFF"/>
    <rect x="220" y="142" width="8" height="116" rx="4" fill="#FFFFFF"/>
  </svg>`,

  'wrapped-cover.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="wc1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14B8A6"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#wc1)"/>
    <circle cx="200" cy="180" r="110" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="18"/>
    <text x="34" y="316" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">WRAPPED</text>
    <text x="34" y="352" fill="#CCFBF1" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="4">2026 RECAP</text>
  </svg>`,

  // All 8 Language Hub Covers
  'lang-hindi.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F97316"/><stop offset="55%" stop-color="#EF4444"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lh)"/>
    <circle cx="300" cy="100" r="85" fill="#FFFFFF" fill-opacity="0.16"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">BOLLYWOOD</text>
    <text x="34" y="346" fill="#FEF3C7" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">HINDI HITS</text>
  </svg>`,

  'lang-telugu.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lt" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F59E0B"/><stop offset="55%" stop-color="#EA580C"/><stop offset="100%" stop-color="#0284C7"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lt)"/>
    <circle cx="295" cy="110" r="78" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">TOLLYWOOD</text>
    <text x="34" y="346" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">TELUGU BEATS</text>
  </svg>`,

  'lang-english.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="le" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3B82F6"/><stop offset="55%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#14B8A6"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#le)"/>
    <circle cx="295" cy="110" r="82" fill="#FFFFFF" fill-opacity="0.16"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">ENGLISH</text>
    <text x="34" y="346" fill="#DBEAFE" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">INTERNATIONAL</text>
  </svg>`,

  'lang-punjabi.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#DC2626"/><stop offset="55%" stop-color="#F97316"/><stop offset="100%" stop-color="#FACC15"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lp)"/>
    <circle cx="295" cy="110" r="80" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">PUNJABI</text>
    <text x="34" y="346" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">POP &amp; BHANGRA</text>
  </svg>`,

  'lang-bhojpuri.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EA580C"/><stop offset="55%" stop-color="#DC2626"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lb)"/>
    <circle cx="295" cy="110" r="80" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">BHOJPURI</text>
    <text x="34" y="346" fill="#FFFFFF" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">FOLK &amp; DANCE</text>
  </svg>`,

  'lang-tamil.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lta" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0284C7"/><stop offset="55%" stop-color="#2563EB"/><stop offset="100%" stop-color="#0D9488"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lta)"/>
    <circle cx="295" cy="110" r="80" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">TAMIL</text>
    <text x="34" y="346" fill="#E0F2FE" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">KOLLYWOOD</text>
  </svg>`,

  'lang-malayalam.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lma" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0D9488"/><stop offset="55%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#1E40AF"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lma)"/>
    <circle cx="295" cy="110" r="80" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="800">MALAYALAM</text>
    <text x="34" y="346" fill="#CCFBF1" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">MELODY &amp; INDIE</text>
  </svg>`,

  'lang-kannada.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs><linearGradient id="lka" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#B91C1C"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#lka)"/>
    <circle cx="295" cy="110" r="80" fill="#FFFFFF" fill-opacity="0.18"/>
    <text x="34" y="310" fill="#FFFFFF" font-family="sans-serif" font-size="30" font-weight="800">KANNADA</text>
    <text x="34" y="346" fill="#FEF3C7" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="4">SANDALWOOD</text>
  </svg>`,
};

for (const [name, svg] of Object.entries(covers)) {
  fs.writeFileSync(path.join(OUT_DIR, name), svg, 'utf8');
}

console.log(`Generated ${Object.keys(covers).length} covers in public/covers/`);
