/**
 * Extracts a harmonious dark accent RGB color from cover artwork
 * to build dynamic Spotify-style playlist & album header gradients.
 */

const COVER_COLOR_MAP = {
  'album-obsidian': [37, 99, 235],
  'album-chrome': [20, 184, 166],
  'album-velvet': [234, 88, 12],
  'album-monolith': [29, 78, 216],
  'album-ash': [217, 119, 6],
  'album-silverpulse': [14, 165, 233],
  'playlist-midnight': [37, 99, 235],
  'playlist-focus': [13, 148, 136],
  'playlist-atelier': [234, 88, 12],
  'playlist-afterdark': [15, 118, 110],
  'playlist-custom': [59, 130, 246],
  'lang-hindi': [234, 88, 12],
  'lang-telugu': [217, 119, 6],
  'lang-english': [37, 99, 235],
  'lang-punjabi': [220, 38, 38],
  'lang-bhojpuri': [194, 65, 12],
  'lang-tamil': [2, 132, 199],
  'lang-malayalam': [13, 148, 136],
  'lang-kannada': [185, 28, 28],
};

export function extractArtworkAccent(imageUrl) {
  return new Promise((resolve) => {
    const fallback = 'rgb(37, 99, 235)';
    if (!imageUrl) {
      resolve(fallback);
      return;
    }

    for (const [key, rgb] of Object.entries(COVER_COLOR_MAP)) {
      if (imageUrl.includes(key)) {
        resolve(`rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
        return;
      }
    }

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 16;
          canvas.height = 16;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, 16, 16);
          const data = ctx.getImageData(0, 0, 16, 16).data;
          let r = 0;
          let g = 0;
          let b = 0;
          let count = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
          if (count > 0) {
            resolve(`rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})`);
          } else {
            resolve(fallback);
          }
        } catch {
          resolve(fallback);
        }
      };
      img.onerror = () => resolve(fallback);
      img.src = imageUrl;
    } catch {
      resolve(fallback);
    }
  });
}
