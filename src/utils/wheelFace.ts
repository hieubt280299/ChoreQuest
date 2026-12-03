import { WHEEL_SEGMENTS } from '../constants/gameRules';
import type { ThemeId, WheelPrize } from '../types';

/** The wheel face's pixel size: drawn at 72x72 and scaled up with crisp pixels. */
export const FACE_SIZE = 72;

// Slice angles (degrees, clockwise from the top) from the relative sizes.
const TOTAL_SIZE = WHEEL_SEGMENTS.reduce((sum, segment) => sum + segment.size, 0);
export const SLICES = WHEEL_SEGMENTS.reduce<{ prize: WheelPrize; start: number; end: number }[]>((list, segment) => {
  const start = list.length ? list[list.length - 1].end : 0;
  return [...list, { prize: segment.prize, start, end: start + (segment.size / TOTAL_SIZE) * 360 }];
}, []);

/** Index of the slice under an angle of the face. */
export const sliceAt = (angle: number) => {
  const a = ((angle % 360) + 360) % 360;
  return Math.max(0, SLICES.findIndex((slice) => a < slice.end));
};

export interface SliceStyle {
  fill: string;
  shade: string;
  /** Tailwind text colour of the slice's label. */
  text: string;
}

/**
 * How the wheel looks. The classic wheel has a wooden rim; the Christmas one (v1.10, with the Christmas Eve theme) has
 * snow, pine, gold and berry slices, a night slice with falling snow for a miss, and a candy-cane rim.
 */
export interface WheelSkin {
  slices: Record<WheelPrize, SliceStyle>;
  rim: 'wood' | 'candyCane';
  /** Snowflakes sprinkled on the "miss" slices. */
  snow: boolean;
}

export const WHEEL_SKINS = {
  classic: {
    slices: {
      small: { fill: '#ecd6a4', shade: '#dcbc80', text: 'text-ink' },
      normal: { fill: '#86b049', shade: '#638c3c', text: 'text-ink' },
      big: { fill: '#f39a3d', shade: '#c85f1f', text: 'text-ink' },
      jackpot: { fill: '#b04a34', shade: '#8f3a2c', text: 'text-flame-300' },
      none: { fill: '#5a3621', shade: '#3d2518', text: 'text-parchment-300' },
    },
    rim: 'wood',
    snow: false,
  },
  christmas: {
    slices: {
      small: { fill: '#f4f8fd', shade: '#c9d8ea', text: 'text-ink' },
      normal: { fill: '#2f7a3a', shade: '#1f5a3a', text: 'text-parchment-50' },
      big: { fill: '#f2c040', shade: '#c8901f', text: 'text-ink' },
      jackpot: { fill: '#c0392b', shade: '#8f1f1a', text: 'text-flame-300' },
      none: { fill: '#1c2d4f', shade: '#121c33', text: 'text-parchment-300' },
    },
    rim: 'candyCane',
    snow: true,
  },
} satisfies Record<string, WheelSkin>;

export type WheelSkinId = keyof typeof WHEEL_SKINS;

/** The wheel that goes with a theme: the Christmas wheel with Christmas Eve, the classic one otherwise. */
export const wheelSkinFor = (theme: ThemeId): WheelSkinId => (theme === 'christmas' ? 'christmas' : 'classic');

const INK = '#2b1a12';
const GOLD = '#ffd166';
const rgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

/**
 * The wheel face's pixels (RGBA, `FACE_SIZE` square): rim with gold studs at the slice borders, dithered shading towards
 * the edge, and a gold hub. Pure, so the canvas only paints it, and a preview can render it anywhere.
 */
export function paintWheelFace(skinId: WheelSkinId = 'classic'): Uint8ClampedArray {
  const skin: WheelSkin = WHEEL_SKINS[skinId];
  const data = new Uint8ClampedArray(FACE_SIZE * FACE_SIZE * 4);
  const center = FACE_SIZE / 2;
  for (let y = 0; y < FACE_SIZE; y += 1) {
    for (let x = 0; x < FACE_SIZE; x += 1) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const r = Math.hypot(dx, dy);
      if (r > 35.5) continue;
      const angle = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
      const slice = SLICES[sliceAt(angle)];
      const fromBorder = Math.min(angle - slice.start, slice.end - angle) * (Math.PI / 180) * r;
      let color: string;
      if (r > 34.5 || (r > 31 && r <= 32)) color = INK;
      else if (r > 32) {
        if (fromBorder < 1.3) color = GOLD;
        // Candy cane: red and white stripes around the rim. Wood: a two-tone plank.
        else if (skin.rim === 'candyCane') color = Math.floor(angle / 7.5) % 2 === 0 ? '#d8382f' : '#f4f8fd';
        else color = r > 33.5 ? '#9c6337' : '#7a4a2a';
      } else if (r < 3.5) color = GOLD;
      else if (r < 5) color = INK;
      else if (fromBorder < 0.6) color = INK;
      else {
        const style = skin.slices[slice.prize];
        // Solid shade near the rim, a one-pixel dither band, then the flat slice colour.
        color = r > 28 || (r > 26.5 && (x + y) % 2 === 0) ? style.shade : style.fill;
        // Snowflakes on the night-sky "miss" slices.
        if (skin.snow && slice.prize === 'none' && r < 26 && (x * 37 + y * 61) % 29 === 0) color = '#f4f8fd';
      }
      const [red, green, blue] = rgb(color);
      const index = (y * FACE_SIZE + x) * 4;
      data[index] = red;
      data[index + 1] = green;
      data[index + 2] = blue;
      data[index + 3] = 255;
    }
  }
  return data;
}
