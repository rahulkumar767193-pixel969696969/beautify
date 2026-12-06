import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/audio');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SAMPLE_RATE = 22050;

// Convert MIDI note to Hz
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Write stereo 16-bit PCM WAV
function writeWav(filePath, left, right, sampleRate = SAMPLE_RATE) {
  const numSamples = left.length;
  const buffer = Buffer.alloc(44 + numSamples * 4);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 4, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // Linear PCM
  buffer.writeUInt16LE(2, 22); // Stereo
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 4, 28); // Byte rate
  buffer.writeUInt16LE(4, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 4, 40);

  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-0.98, Math.min(0.98, left[i]));
    const r = Math.max(-0.98, Math.min(0.98, right[i]));
    buffer.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buffer.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
  }

  fs.writeFileSync(filePath, buffer);
}

// Warm Rhodes / felt piano partial voice
function warmVoice(t, freq, decay = 1.6) {
  if (t < 0) return 0;
  const attack = Math.min(1, t / 0.018);
  const env = attack * Math.exp(-t * decay);
  const h1 = Math.sin(2 * Math.PI * freq * t);
  const h2 = 0.28 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 2.4);
  const h3 = 0.09 * Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 4.5);
  return (h1 + h2 + h3) * env;
}

// Soft kick drum
function kickSample(t) {
  if (t < 0 || t > 0.35) return 0;
  const freq = 46 + 95 * Math.exp(-t * 26);
  const env = Math.exp(-t * 11) * Math.min(1, t / 0.004);
  return Math.sin(2 * Math.PI * freq * t) * env * 0.52;
}

// Crisp soft hat
function hatSample(t, seed) {
  if (t < 0 || t > 0.09) return 0;
  const noise = Math.sin(seed * 12.9898 + t * 94312.3) * 43758.5453;
  const white = (noise - Math.floor(noise)) * 2 - 1;
  return white * Math.exp(-t * 58) * 0.1;
}

function generateTrack({
  filename,
  durationSec = 24,
  bpm = 84,
  chords,
  bassNotes,
  arpPattern = [0, 1, 2, 3],
  style = 'rhodes',
  hasBeat = true,
  hasVinyl = false,
}) {
  const totalSamples = Math.floor(durationSec * SAMPLE_RATE);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const eighthDur = beatDur / 2;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const barIdx = Math.floor(t / barDur) % chords.length;
    const barTime = t % barDur;
    const beatIdx = Math.floor(barTime / beatDur);
    const beatTime = barTime % beatDur;
    const eighthIdx = Math.floor(barTime / eighthDur);
    const eighthTime = barTime % eighthDur;

    const chord = chords[barIdx];
    const bassMidi = bassNotes[barIdx];

    let sampleL = 0;
    let sampleR = 0;

    // 1. Warm sustained pad + chord hits
    const padEnv = Math.sin(Math.min(1, barTime / 0.45) * (Math.PI / 2)) * (1 - 0.15 * (barTime / barDur));
    for (let c = 0; c < chord.length; c++) {
      const freq = midiToHz(chord[c]);
      const detune = (c % 2 === 0 ? 1.0018 : 0.9982);
      const padL = Math.sin(2 * Math.PI * freq * t) * 0.08 * padEnv;
      const padR = Math.sin(2 * Math.PI * freq * detune * t) * 0.08 * padEnv;
      sampleL += padL;
      sampleR += padR;

      // Chord strike at beat 0 and beat 2.5 (or style-dependent)
      const hit1 = warmVoice(barTime, freq, style === 'ambient' ? 0.55 : 1.1) * 0.11;
      const hit2Time = barTime - beatDur * 2.5;
      const hit2 = style !== 'ambient' ? warmVoice(hit2Time, freq, 1.35) * 0.075 : 0;

      const pan = 0.35 + (c / Math.max(1, chord.length - 1)) * 0.3;
      sampleL += (hit1 + hit2) * (1 - pan * 0.5);
      sampleR += (hit1 + hit2) * (0.5 + pan * 0.5);
    }

    // 2. Melodic arpeggio / pluck
    const arpDegree = arpPattern[eighthIdx % arpPattern.length] % chord.length;
    const arpMidi = chord[arpDegree] + 12;
    const arpFreq = midiToHz(arpMidi);
    const arpDecay = style === 'pulse' ? 3.8 : 2.1;
    const arpVal = warmVoice(eighthTime, arpFreq, arpDecay) * (style === 'ambient' ? 0.07 : 0.11);
    const arpPan = eighthIdx % 2 === 0 ? 0.35 : 0.65;
    sampleL += arpVal * (1 - arpPan * 0.4);
    sampleR += arpVal * (0.6 + arpPan * 0.4);

    // 3. Deep sub-bass
    const bassFreq = midiToHz(bassMidi);
    const bassNoteTime = style === 'pulse' ? eighthTime : barTime % (beatDur * 2);
    const bassDecay = style === 'pulse' ? 2.8 : 0.9;
    const bassEnv = Math.min(1, bassNoteTime / 0.015) * Math.exp(-bassNoteTime * bassDecay);
    const bass =
      (Math.sin(2 * Math.PI * bassFreq * t) + 0.18 * Math.sin(2 * Math.PI * bassFreq * 2 * t)) *
      bassEnv *
      0.24;
    sampleL += bass;
    sampleR += bass;

    // 4. Subtle minimalist groove
    if (hasBeat) {
      if (beatIdx === 0 || beatIdx === 2 || (style === 'pulse' && (beatIdx === 1 || beatIdx === 3))) {
        const k = kickSample(beatTime);
        sampleL += k;
        sampleR += k;
      }
      if (eighthIdx % 2 === 1) {
        const h = hatSample(eighthTime, i * 0.013);
        sampleL += h * 0.85;
        sampleR += h * 1.15;
      }
    }

    // 5. Optional subtle warm vinyl ambiance
    if (hasVinyl) {
      const crackleSeed = Math.sin(i * 0.713) * 43758.5453;
      const frac = crackleSeed - Math.floor(crackleSeed);
      const hiss = (frac - 0.5) * 0.012;
      sampleL += hiss;
      sampleR += hiss * 0.9;
    }

    // Master fade in / fade out (1.2s)
    const fadeIn = Math.min(1, t / 1.2);
    const fadeOut = Math.min(1, (durationSec - t) / 1.5);
    const masterEnv = fadeIn * fadeOut;

    left[i] = Math.tanh(sampleL * masterEnv * 1.15);
    right[i] = Math.tanh(sampleR * masterEnv * 1.15);
  }

  writeWav(path.join(OUT_DIR, filename), left, right);
}

const tracks = [
  {
    filename: 'obsidian-nocturne.wav',
    durationSec: 26,
    bpm: 78,
    chords: [
      [50, 53, 57, 60, 64], // Dm9
      [48, 52, 55, 59, 62], // Cmaj9
      [46, 50, 53, 57, 60], // Bbmaj9
      [45, 48, 52, 55, 59], // Am9
    ],
    bassNotes: [38, 36, 34, 33],
    arpPattern: [0, 2, 3, 4, 2, 1, 3, 4],
    style: 'rhodes',
    hasBeat: true,
    hasVinyl: true,
  },
  {
    filename: 'chrome-horizon.wav',
    durationSec: 25,
    bpm: 112,
    chords: [
      [45, 48, 52, 55], // Am7
      [41, 45, 48, 52], // Fmaj7
      [48, 52, 55, 59], // Cmaj7
      [43, 47, 50, 55], // G6
    ],
    bassNotes: [33, 29, 36, 31],
    arpPattern: [0, 1, 2, 3, 2, 1, 0, 3],
    style: 'pulse',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'velvet-static.wav',
    durationSec: 24,
    bpm: 82,
    chords: [
      [41, 45, 48, 52, 55], // Fmaj9
      [43, 47, 50, 53, 57], // G9sus
      [45, 48, 52, 55, 59], // Am9
      [48, 52, 55, 59, 62], // Cmaj9
    ],
    bassNotes: [29, 31, 33, 36],
    arpPattern: [0, 2, 4, 3, 1, 3, 2, 4],
    style: 'rhodes',
    hasBeat: true,
    hasVinyl: true,
  },
  {
    filename: 'silver-echo.wav',
    durationSec: 28,
    bpm: 72,
    chords: [
      [52, 55, 59, 62, 66], // Em9
      [48, 52, 55, 59, 62], // Cmaj9
      [50, 54, 57, 61, 64], // Dmaj9
      [47, 50, 54, 57, 61], // Bm9
    ],
    bassNotes: [40, 36, 38, 35],
    arpPattern: [0, 1, 2, 3, 4, 3, 2, 1],
    style: 'ambient',
    hasBeat: false,
    hasVinyl: false,
  },
  {
    filename: 'monolith-dub.wav',
    durationSec: 24,
    bpm: 118,
    chords: [
      [48, 51, 55, 58], // Cm7
      [46, 50, 53, 58], // Bb6
      [44, 48, 51, 55], // Abmaj7
      [43, 46, 50, 55], // Gm7
    ],
    bassNotes: [36, 34, 32, 31],
    arpPattern: [0, 2, 1, 3, 0, 2, 3, 1],
    style: 'pulse',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'glass-rain.wav',
    durationSec: 26,
    bpm: 88,
    chords: [
      [43, 47, 50, 54, 57], // Gmaj9
      [40, 43, 47, 50, 54], // Em9
      [48, 52, 55, 59, 62], // Cmaj9
      [45, 48, 52, 55, 59], // Am9
    ],
    bassNotes: [31, 28, 36, 33],
    arpPattern: [0, 3, 1, 4, 2, 3, 1, 2],
    style: 'ambient',
    hasBeat: false,
    hasVinyl: true,
  },
  {
    filename: 'midnight-transit.wav',
    durationSec: 24,
    bpm: 108,
    chords: [
      [42, 45, 49, 52], // F#m7
      [38, 42, 45, 49], // Dmaj7
      [45, 49, 52, 56], // Amaj7
      [40, 44, 47, 52], // E6
    ],
    bassNotes: [30, 26, 33, 28],
    arpPattern: [0, 1, 2, 3, 0, 2, 1, 3],
    style: 'pulse',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'ash-and-ivory.wav',
    durationSec: 26,
    bpm: 76,
    chords: [
      [46, 50, 53, 57, 60], // Bbmaj9
      [43, 46, 50, 53, 57], // Gm9
      [39, 43, 46, 50, 53], // Ebmaj9
      [41, 45, 48, 53, 57], // F6/9
    ],
    bassNotes: [34, 31, 27, 29],
    arpPattern: [0, 2, 1, 4, 3, 2, 1, 0],
    style: 'rhodes',
    hasBeat: false,
    hasVinyl: true,
  },
  {
    filename: 'chrome-reverie.wav',
    durationSec: 27,
    bpm: 68,
    chords: [
      [48, 52, 55, 59, 62],
      [45, 48, 52, 55, 59],
      [41, 45, 48, 52, 55],
      [43, 47, 50, 55, 59],
    ],
    bassNotes: [36, 33, 29, 31],
    arpPattern: [0, 2, 4, 2, 1, 3, 4, 3],
    style: 'ambient',
    hasBeat: false,
    hasVinyl: false,
  },
  {
    filename: 'shadow-groove.wav',
    durationSec: 24,
    bpm: 92,
    chords: [
      [43, 46, 50, 53, 57], // Gm9
      [48, 51, 55, 58, 62], // Cm9
      [46, 50, 53, 57, 60], // Bbmaj9
      [45, 48, 51, 55, 58], // Am7b5 -> F
    ],
    bassNotes: [31, 36, 34, 33],
    arpPattern: [0, 1, 3, 2, 4, 2, 1, 3],
    style: 'rhodes',
    hasBeat: true,
    hasVinyl: true,
  },
  {
    filename: 'lunar-tide.wav',
    durationSec: 25,
    bpm: 100,
    chords: [
      [51, 55, 58, 62], // Ebmaj7
      [48, 51, 55, 58], // Cm7
      [44, 48, 51, 55], // Abmaj7
      [46, 50, 53, 58], // Bb6
    ],
    bassNotes: [39, 36, 32, 34],
    arpPattern: [0, 1, 2, 3, 2, 1, 3, 0],
    style: 'rhodes',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'graphite-sky.wav',
    durationSec: 26,
    bpm: 84,
    chords: [
      [50, 54, 57, 61], // Dmaj7
      [47, 50, 54, 57], // Bm7
      [43, 47, 50, 54], // Gmaj7
      [45, 49, 52, 57], // A6
    ],
    bassNotes: [38, 35, 31, 33],
    arpPattern: [0, 2, 1, 3, 2, 0, 3, 1],
    style: 'ambient',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'silver-pulse.wav',
    durationSec: 23,
    bpm: 122,
    chords: [
      [47, 50, 54, 57], // Bm7
      [43, 47, 50, 54], // Gmaj7
      [45, 49, 52, 57], // A6
      [42, 45, 49, 52], // F#m7
    ],
    bassNotes: [35, 31, 33, 30],
    arpPattern: [0, 1, 2, 3, 1, 2, 3, 0],
    style: 'pulse',
    hasBeat: true,
    hasVinyl: false,
  },
  {
    filename: 'after-hours.wav',
    durationSec: 27,
    bpm: 74,
    chords: [
      [44, 48, 51, 55, 58], // Abmaj9
      [41, 44, 48, 51, 55], // Fm9
      [49, 53, 56, 60, 63], // Dbmaj9
      [46, 50, 53, 56, 60], // Bbm9
    ],
    bassNotes: [32, 29, 37, 34],
    arpPattern: [0, 2, 3, 4, 2, 1, 3, 0],
    style: 'rhodes',
    hasBeat: true,
    hasVinyl: true,
  },
];

for (const track of tracks) {
  generateTrack(track);
}

console.log(`Generated ${tracks.length} Beatify demo audio files in public/audio/`);
