import type { ReactNode } from 'react';
import type { BossId } from '../../types';

// The Boss screen's arena (v1.11): one 128×104 pixel stage, the heroes on the left, the boss on the right. Each boss fights
// in its own lair; a quiet week (or no boss yet) shows an empty arena. Pure pixel rects, a little motion (snow, dust,
// spores, firelight) that stops with reduced motion or low graphics.

export const ARENA_W = 128;
export const ARENA_H = 104;
/** Where the floor starts (the back wall ends). */
export const FLOOR_Y = 70;

type Lair = BossId | 'empty';

/**
 * A soft round light (torchlight, firelight, a frost aura): a radial gradient, so it never reads as a box. `flicker`
 * makes it flicker like fire (`.hearth-flicker`, still with reduced motion or low graphics).
 */
export function Light({ id, cx, cy, rx, ry, color, opacity, flicker = false }: { id: string; cx: number; cy: number; rx: number; ry: number; color: string; opacity: number; flicker?: boolean }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={color} stopOpacity={opacity} />
          <stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
          <stop offset="1" stopColor={color} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse className={flicker ? 'hearth-flicker' : undefined} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

/** Rows of a vertical gradient as bands of colour, top to bottom. */
function Bands({ colors, y0 = 0, y1 = FLOOR_Y }: { colors: string[]; y0?: number; y1?: number }) {
  const band = (y1 - y0) / colors.length;
  return (
    <>
      {colors.map((color, index) => (
        <rect key={index} x={0} y={Math.round(y0 + index * band)} width={ARENA_W} height={Math.ceil(band) + 1} fill={color} />
      ))}
    </>
  );
}

/** A floor seen in perspective: bands getting lighter towards the front, with a few seams. */
function Floor({ colors, seam }: { colors: string[]; seam: string }) {
  const rows: ReactNode[] = [];
  const band = (ARENA_H - FLOOR_Y) / colors.length;
  colors.forEach((color, index) => rows.push(<rect key={`b${index}`} x={0} y={Math.round(FLOOR_Y + index * band)} width={ARENA_W} height={Math.ceil(band) + 1} fill={color} />));
  // Converging seams.
  for (let index = -6; index <= 6; index += 1) {
    const top = 64 + index * 9;
    const bottom = 64 + index * 22;
    for (let y = FLOOR_Y; y < ARENA_H; y += 2) {
      const t = (y - FLOOR_Y) / (ARENA_H - FLOOR_Y);
      rows.push(<rect key={`s${index}-${y}`} x={Math.round(top + (bottom - top) * t)} y={y} width={1} height={1} fill={seam} />);
    }
  }
  for (const y of [76, 84, 95]) rows.push(<rect key={`h${y}`} x={0} y={y} width={ARENA_W} height={1} fill={seam} />);
  return <>{rows}</>;
}

/** Stone blocks on a wall. */
function Blocks({ y0, y1, w, h, line }: { y0: number; y1: number; w: number; h: number; line: string }) {
  const rects: ReactNode[] = [];
  for (let y = y0, row = 0; y < y1; y += h, row += 1) {
    rects.push(<rect key={`r${y}`} x={0} y={y} width={ARENA_W} height={1} fill={line} />);
    for (let x = row % 2 ? w / 2 : 0; x < ARENA_W; x += w) rects.push(<rect key={`c${y}-${x}`} x={x} y={y} width={1} height={h} fill={line} />);
  }
  return <>{rects}</>;
}

/** Floating motes (dust, spores, embers), rising slowly (`.raid-rise`). */
function Motes({ color, spots }: { color: string; spots: [number, number][] }) {
  return (
    <>
      {spots.map(([x, y], index) => (
        <rect key={index} className="raid-fx raid-rise" style={{ animationDelay: `${-index * 0.37}s`, animationDuration: `${2.4 + (index % 3) * 0.6}s` }} x={x} y={y} width={1} height={1} fill={color} />
      ))}
    </>
  );
}

function FrozenRuins() {
  const stars: [number, number][] = [[8, 6], [21, 14], [37, 4], [52, 11], [70, 5], [88, 13], [101, 7], [119, 15], [60, 22], [14, 26]];
  return (
    <>
      <Bands colors={['#070d18', '#0b1424', '#0f1b30', '#14243c', '#1a2f4a', '#20395a']} />
      {stars.map(([x, y]) => (
        <rect key={`${x}-${y}`} className="twinkle" x={x} y={y} width={1} height={1} fill="#d6f1fb" />
      ))}
      {/* An aurora */}
      {[0, 1, 2].map((row) => (
        <g key={row} className="raid-fx raid-glow" style={{ animationDelay: `${row * 0.6}s` }} opacity={0.5}>
          {Array.from({ length: 16 }, (_, index) => (
            <rect key={index} x={index * 8} y={18 + row * 3 + Math.round(Math.sin(index * 0.8 + row) * 3)} width={8} height={2} fill={row === 1 ? '#6fd6ff' : '#4fb3a6'} opacity={0.35} />
          ))}
        </g>
      ))}
      <polygon points="0,70 0,48 14,40 26,50 40,36 56,52 70,42 86,54 100,38 114,48 128,40 128,70" fill="#16263a" />
      <polygon points="0,70 0,58 20,52 34,60 52,54 72,62 92,55 110,61 128,56 128,70" fill="#1f3550" />
      {/* Broken pillars */}
      {[4, 112].map((x) => (
        <g key={x}>
          <rect x={x} y={34} width={12} height={38} fill="#5a6b80" />
          <rect x={x + 1} y={34} width={3} height={38} fill="#7d8ea3" />
          <rect x={x + 9} y={34} width={3} height={38} fill="#3c4a5c" />
          <polygon points={`${x},34 ${x + 4},28 ${x + 7},33 ${x + 12},30 ${x + 12},34`} fill="#5a6b80" />
          <rect x={x - 1} y={33} width={14} height={2} fill="#d6f1fb" />
          <rect x={x - 2} y={70} width={16} height={3} fill="#3c4a5c" />
        </g>
      ))}
      <Floor colors={['#6f8ea6', '#86a5bb', '#9fbccd', '#b5cfdc', '#c9e0ea']} seam="#5f7d94" />
      {[[30, 80, 16], [70, 90, 22], [96, 78, 12]].map(([x, y, w]) => (
        <rect key={`${x}`} x={x} y={y} width={w} height={1} fill="#e8f6fb" opacity={0.7} />
      ))}
      {/* Falling snow */}
      {[[6, 4], [19, 20], [33, 9], [47, 30], [61, 14], [75, 26], [89, 6], [103, 22], [117, 11], [24, 40], [68, 44], [110, 36]].map(([x, y], index) => (
        <rect key={`f${index}`} className="raid-fx raid-snow" style={{ animationDelay: `${-index * 0.45}s` }} x={x} y={y} width={1} height={1} fill="#ffffff" opacity={0.9} />
      ))}
    </>
  );
}

function DustCrypt() {
  return (
    <>
      <Bands colors={['#140f0c', '#1c1612', '#231c16', '#2a221c']} />
      <Blocks y0={0} y1={FLOOR_Y} w={16} h={8} line="#120d0a" />
      {/* Two dark arches */}
      {[14, 84].map((x) => (
        <g key={x}>
          <rect x={x} y={26} width={30} height={44} fill="#0a0706" />
          <polygon points={`${x},26 ${x + 15},12 ${x + 30},26`} fill="#0a0706" />
          <rect x={x - 2} y={24} width={2} height={46} fill="#3a2f26" />
          <rect x={x + 30} y={24} width={2} height={46} fill="#3a2f26" />
        </g>
      ))}
      {/* Torches on the arch pillars, with flickering light */}
      {[11, 47, 81, 117].map((x) => (
        <g key={x}>
          <Light id={`torch-${x}`} cx={x + 1} cy={36} rx={9} ry={9} color="#f39a3d" opacity={0.5} flicker />
          <rect x={x} y={36} width={2} height={6} fill="#4d4236" />
          <rect className="hearth-flicker" x={x} y={33} width={2} height={3} fill="#ffd166" />
          <rect x={x} y={32} width={2} height={1} fill="#ff9a3c" />
        </g>
      ))}
      {/* Cobwebs */}
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <g key={index}>
          <rect x={index} y={index * 2} width={8 - index} height={1} fill="#c8b89a" opacity={0.5} />
          <rect x={ARENA_W - 8} y={index * 2} width={8 - index} height={1} fill="#c8b89a" opacity={0.5} />
        </g>
      ))}
      <Floor colors={['#2f271f', '#3a3027', '#453a2f', '#4d4236', '#57493c']} seam="#241d17" />
      {/* Bones on the floor */}
      {[[18, 92], [100, 98], [60, 86]].map(([x, y]) => (
        <g key={`${x}`}>
          <rect x={x} y={y} width={6} height={1} fill="#e9dfc4" />
          <rect x={x - 1} y={y - 1} width={2} height={3} fill="#e9dfc4" />
          <rect x={x + 5} y={y - 1} width={2} height={3} fill="#e9dfc4" />
        </g>
      ))}
      <Motes color="#c8b89a" spots={[[10, 60], [26, 44], [44, 66], [62, 50], [78, 62], [94, 40], [108, 58], [120, 46], [34, 30], [86, 28]]} />
    </>
  );
}

function MoldCellar() {
  return (
    <>
      <Bands colors={['#0b0f07', '#10160b', '#141c0e', '#182212']} />
      <Blocks y0={4} y1={FLOOR_Y} w={12} h={6} line="#0a0d06" />
      {/* Mould creeping down the wall */}
      {Array.from({ length: 22 }, (_, index) => {
        const x = index * 6 + (index % 3);
        const length = 6 + ((index * 7) % 13);
        return (
          <g key={index}>
            <rect x={x} y={0} width={4} height={length} fill="#2f3d1a" />
            <rect x={x + 1} y={length} width={2} height={3} fill="#56702a" />
            <rect x={x + 1} y={length + 3} width={1} height={2} fill="#a6c23a" />
          </g>
        );
      })}
      {/* Barrels */}
      {[2, 110].map((x) => (
        <g key={x}>
          <rect x={x} y={48} width={16} height={24} fill="#4a2c1a" />
          <rect x={x + 2} y={48} width={3} height={24} fill="#6b4226" />
          <rect x={x} y={53} width={16} height={2} fill="#2b1a12" />
          <rect x={x} y={64} width={16} height={2} fill="#2b1a12" />
          <rect x={x + 4} y={44} width={8} height={4} fill="#56702a" />
        </g>
      ))}
      <Floor colors={['#141a0e', '#1a2212', '#1f2a16', '#24311a', '#2a381e']} seam="#0f140a" />
      {/* Toxic puddles, glowing */}
      {[[20, 84, 18], [74, 96, 26], [100, 80, 14]].map(([x, y, w]) => (
        <g key={`${x}`}>
          <rect x={x} y={y} width={w} height={3} fill="#56702a" />
          <rect className="raid-fx raid-glow" x={x + 2} y={y + 1} width={w - 4} height={1} fill="#a6c23a" />
        </g>
      ))}
      <Motes color="#a6c23a" spots={[[12, 62], [28, 50], [46, 66], [60, 44], [80, 58], [96, 48], [116, 62], [38, 36], [90, 30], [108, 40]]} />
    </>
  );
}

function OgreDen() {
  return (
    <>
      <Bands colors={['#140806', '#1c0b08', '#240f0a', '#2c130c']} />
      <Blocks y0={0} y1={FLOOR_Y} w={14} h={9} line="#100604" />
      {/* Firelight behind the ogre */}
      <Light id="ogre-fire" cx={92} cy={56} rx={42} ry={30} color="#f39a3d" opacity={0.55} flicker />
      <Light id="ogre-embers" cx={92} cy={66} rx={26} ry={12} color="#d9502f" opacity={0.6} flicker />
      {/* Chains and hooks, a slab of meat */}
      {[[10, 30], [24, 22], [40, 34]].map(([x, length]) => (
        <g key={x}>
          {Array.from({ length: Math.floor(length / 3) }, (_, index) => (
            <rect key={index} x={x + (index % 2)} y={index * 3} width={1} height={2} fill="#5b5f66" />
          ))}
          <rect x={x - 1} y={length} width={3} height={1} fill="#a0a8b0" />
          <rect x={x + 1} y={length + 1} width={1} height={2} fill="#a0a8b0" />
        </g>
      ))}
      <rect x={21} y={24} width={8} height={12} fill="#a3121f" />
      <rect x={22} y={25} width={2} height={10} fill="#d8382f" />
      <rect x={24} y={34} width={2} height={4} fill="#e9dfc4" />
      <Floor colors={['#2a1710', '#331c13', '#3c2116', '#44261a', '#4d2b1d']} seam="#1e100b" />
      {/* Bones and old blood */}
      {[[14, 90], [44, 98], [112, 92]].map(([x, y]) => (
        <g key={`${x}`}>
          <rect x={x} y={y} width={5} height={1} fill="#e9dfc4" />
          <rect x={x - 1} y={y - 1} width={2} height={3} fill="#e9dfc4" />
        </g>
      ))}
      {[[30, 82, 12], [88, 100, 18]].map(([x, y, w]) => (
        <rect key={`${x}`} x={x} y={y} width={w} height={2} fill="#4a1e10" />
      ))}
      <Motes color="#ff9a3c" spots={[[70, 64], [82, 58], [96, 66], [110, 54], [120, 62], [88, 46], [104, 40]]} />
    </>
  );
}

function JunkCave() {
  return (
    <>
      <Bands colors={['#0e0a12', '#140f19', '#1a1420', '#201826']} />
      {/* Stalactites */}
      {Array.from({ length: 12 }, (_, index) => {
        const x = index * 11 + 2;
        const length = 6 + ((index * 5) % 9);
        return <polygon key={index} points={`${x},0 ${x + 6},0 ${x + 3},${length}`} fill="#2a2033" />;
      })}
      {/* Heaps of junk at the back */}
      <polygon points="0,70 0,44 10,38 22,46 30,40 40,52 46,70" fill="#2a1f22" />
      <polygon points="80,70 86,50 98,42 108,48 118,40 128,46 128,70" fill="#2a1f22" />
      {[[6, 52, 10, 8], [24, 56, 8, 6], [96, 50, 12, 9], [114, 54, 8, 8]].map(([x, y, w, h]) => (
        <g key={`${x}`}>
          <rect x={x} y={y} width={w} height={h} fill="#4a2c1a" />
          <rect x={x} y={y} width={w} height={1} fill="#6b4226" />
          <rect x={x + Math.floor(w / 2)} y={y} width={1} height={h} fill="#2b1a12" />
        </g>
      ))}
      {/* A wheel */}
      <rect x={86} y={56} width={8} height={8} fill="#3b2a1e" />
      <rect x={88} y={58} width={4} height={4} fill="#201826" />
      {/* A hanging lantern, below the HUD */}
      <rect x={52} y={0} width={1} height={30} fill="#5b5f66" />
      <Light id="junk-lantern" cx={52} cy={33} rx={16} ry={14} color="#ffd166" opacity={0.45} flicker />
      <rect x={50} y={30} width={5} height={6} fill="#2b1a12" />
      <rect className="hearth-flicker" x={51} y={31} width={3} height={4} fill="#ffd166" />
      <Floor colors={['#1c1520', '#221a26', '#28202c', '#2e2532', '#342a38']} seam="#140f18" />
      {[[16, 86], [52, 98], [104, 90], [34, 78]].map(([x, y], index) => (
        <rect key={index} x={x} y={y} width={3} height={2} fill={['#6b4226', '#5b5f66', '#4a90b8', '#c0412f'][index]} />
      ))}
      <Motes color="#ffd166" spots={[[46, 40], [56, 44], [50, 48]]} />
    </>
  );
}

function EmptyArena() {
  return (
    <>
      <Bands colors={['#0c0909', '#120d0c', '#18120f', '#1e1712']} />
      <Blocks y0={0} y1={FLOOR_Y} w={16} h={8} line="#0a0706" />
      {[8, 108].map((x) => (
        <g key={x}>
          <rect x={x} y={20} width={12} height={50} fill="#2b2118" />
          <rect x={x + 1} y={20} width={3} height={50} fill="#3a2d22" />
          <rect x={x - 2} y={18} width={16} height={3} fill="#3a2d22" />
        </g>
      ))}
      <Floor colors={['#1e1712', '#251c16', '#2b2118', '#31261c', '#382c20']} seam="#140f0b" />
      {/* Low fog */}
      {[0, 1].map((row) => (
        <rect key={row} className="raid-fx raid-glow" style={{ animationDelay: `${row * 0.7}s` }} x={0} y={66 + row * 6} width={ARENA_W} height={4} fill="#c8b89a" opacity={0.08} />
      ))}
    </>
  );
}

/** The lair behind a boss fight (or the empty arena). */
export function BossLair({ lair }: { lair: Lair }) {
  switch (lair) {
    case 'golem':
      return <FrozenRuins />;
    case 'dragon':
      return <DustCrypt />;
    case 'twins':
      return <MoldCellar />;
    case 'ogre':
      return <OgreDen />;
    case 'goblin':
      return <JunkCave />;
    default:
      return <EmptyArena />;
  }
}

export const LAIR_LABEL: Record<Lair, string> = {
  golem: 'Frozen ruins',
  dragon: 'A dusty crypt',
  twins: 'A mouldy cellar',
  ogre: "The ogre's den",
  goblin: 'A junk cave',
  empty: 'An empty arena',
};
