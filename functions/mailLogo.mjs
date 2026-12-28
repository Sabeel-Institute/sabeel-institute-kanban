import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/**
 * The logo for the app's email, base64 PNG: the brand's logo on a rounded
 * ivory tile. The tile is part of the picture because a mail app in dark mode
 * repaints the page behind it and never the picture, and raspberry on black
 * cannot be read. Drawn from the one logo in the repository, so there is no
 * second copy to keep.
 */
const TILE = { width: 336, height: 272, radius: 40, color: [0xf6, 0xeb, 0xdd] };
/** Twice the 126 px it is shown at, for a sharp screen. */
const LOGO = { width: 264, height: 212 };

export function mailLogo() {
  const logo = PNG.sync.read(readFileSync(new URL('../app/assets/logo.png', import.meta.url)));
  const tile = new PNG({ width: TILE.width, height: TILE.height });
  const left = (TILE.width - LOGO.width) / 2;
  const top = (TILE.height - LOGO.height) / 2;

  for (let y = 0; y < TILE.height; y++) {
    for (let x = 0; x < TILE.width; x++) {
      const [r, g, b, a] = average(logo, x - left, y - top);
      const at = (y * TILE.width + x) * 4;
      [r, g, b].forEach((ink, i) => {
        tile.data[at + i] = Math.round(ink * a + TILE.color[i] * (1 - a));
      });
      tile.data[at + 3] = Math.round(255 * cornerCover(x + 0.5, y + 0.5));
    }
  }
  return PNG.sync.write(tile).toString('base64');
}

/** The logo's pixels under one pixel of the smaller picture: colour weighted by alpha, and alpha 0 to 1. */
function average(logo, x, y) {
  if (x < 0 || y < 0 || x >= LOGO.width || y >= LOGO.height) return [0, 0, 0, 0];
  const sum = [0, 0, 0, 0];
  let n = 0;
  for (let sy = Math.floor((y * logo.height) / LOGO.height); sy < ((y + 1) * logo.height) / LOGO.height && sy < logo.height; sy++) {
    for (let sx = Math.floor((x * logo.width) / LOGO.width); sx < ((x + 1) * logo.width) / LOGO.width && sx < logo.width; sx++) {
      const at = (sy * logo.width + sx) * 4;
      const a = logo.data[at + 3] / 255;
      for (let i = 0; i < 3; i++) sum[i] += logo.data[at + i] * a;
      sum[3] += a;
      n++;
    }
  }
  return sum[3] ? [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3] / n] : [0, 0, 0, 0];
}

/** How much of a pixel lies inside the rounded corner, 0 to 1. */
function cornerCover(x, y) {
  const dx = Math.max(TILE.radius - x, x - (TILE.width - TILE.radius), 0);
  const dy = Math.max(TILE.radius - y, y - (TILE.height - TILE.radius), 0);
  return Math.min(1, Math.max(0, TILE.radius - Math.hypot(dx, dy) + 0.5));
}
