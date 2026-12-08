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
 * the edge, and a gold hub. Pure, so it can be turned into an image (`wheelFaceUrl`) or a preview anywhere.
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

// ---------------------------------------------------------------------------------------------------------------------
// The face as an image. It used to be painted on a <canvas>, but phone browsers may throw a canvas's pixels away (memory
// pressure, the app going to the background) without repainting it, which left a blank wheel with only its labels. An
// <img> is never lost that way, so the face is encoded once per skin as a small PNG (no canvas needed) and cached.
// ---------------------------------------------------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];

function chunk(type: string, data: Uint8Array): number[] {
  const typed = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i += 1) typed[i] = type.charCodeAt(i);
  typed.set(data, 4);
  return [...u32(data.length), ...typed, ...u32(crc32(typed))];
}

/**
 * A minimal RGBA PNG: unfiltered scanlines in uncompressed ("stored") deflate blocks. About 21 KB for the 72x72 face,
 * which is fine for a one-off, cached data URL, and needs no zlib.
 */
export function encodePng(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  const stride = width * 4;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y += 1) raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const zlib: number[] = [0x78, 0x01];
  for (let offset = 0; offset < raw.length || offset === 0; offset += 0xffff) {
    const block = raw.subarray(offset, offset + 0xffff);
    const last = offset + 0xffff >= raw.length ? 1 : 0;
    zlib.push(last, block.length & 0xff, block.length >>> 8, ~block.length & 0xff, (~block.length >>> 8) & 0xff);
    // A loop, not `push(...block)`: a full block is 65535 arguments, past Safari's limit for one call.
    for (const byte of block) zlib.push(byte);
  }
  zlib.push(...u32(adler32(raw)));
  const header = new Uint8Array([...u32(width), ...u32(height), 8, 6, 0, 0, 0]);
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk('IHDR', header),
    ...chunk('IDAT', new Uint8Array(zlib)),
    ...chunk('IEND', new Uint8Array(0)),
  ]);
}

function base64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const faceUrls = new Map<WheelSkinId, string>();

/** The face as a PNG data URL, built once per skin and cached (at most one per skin). */
export function wheelFaceUrl(skinId: WheelSkinId): string {
  let url = faceUrls.get(skinId);
  if (!url) {
    url = `data:image/png;base64,${base64(encodePng(paintWheelFace(skinId), FACE_SIZE, FACE_SIZE))}`;
    faceUrls.set(skinId, url);
  }
  return url;
}
