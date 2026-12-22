import type { ReactNode } from 'react';
import dragonLair from '../../assets/lairs/dragon.png';
import emptyLair from '../../assets/lairs/empty.png';
import goblinLair from '../../assets/lairs/goblin.png';
import golemLair from '../../assets/lairs/golem.png';
import ogreLair from '../../assets/lairs/ogre.png';
import twinsLair from '../../assets/lairs/twins.png';
import type { BossId } from '../../types';

// The Boss screen's arena (v1.11): one 128×104 pixel stage, the heroes on the left, the boss on the right. Each boss fights
// in its own lair; a quiet week (or no boss yet) shows an empty arena. A lair is one painted picture (128×104, stored 6×
// so every browser keeps its pixels sharp) with a little motion on top: snow, dust in the light, bubbles, firelight. The
// motion stops with reduced motion or low graphics.

export const ARENA_W = 128;
export const ARENA_H = 104;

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

/** The painted lair itself. */
function Painting({ src }: { src: string }) {
  return <image href={src} x={0} y={0} width={ARENA_W} height={ARENA_H} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />;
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

/** Wall torches: a flame and its light. The painting has their brackets. */
function Torches({ id, at, y }: { id: string; at: number[]; y: number }) {
  return (
    <>
      {at.map((x) => (
        <g key={x}>
          <Light id={`${id}-${x}`} cx={x + 1} cy={y} rx={12} ry={12} color="#f39a3d" opacity={0.5} flicker />
          <rect x={x - 1} y={y} width={4} height={3} fill="#d9502f" />
          <rect x={x} y={y - 2} width={2} height={4} fill="#f39a3d" />
          <rect className="hearth-flicker" x={x} y={y - 3} width={1} height={2} fill="#ffd166" />
          <rect x={x} y={y + 1} width={2} height={1} fill="#fff0b8" />
        </g>
      ))}
    </>
  );
}

function FrozenRuins() {
  const stars: [number, number][] = [[8, 30], [31, 27], [57, 29], [70, 32], [75, 24], [48, 24]];
  return (
    <>
      <Painting src={golemLair} />
      {stars.map(([x, y], index) => (
        <rect key={`${x}-${y}`} className="twinkle" style={{ animationDelay: `${index * -0.6}s` }} x={x} y={y} width={1} height={1} fill="#ffffff" />
      ))}
      {/* Falling snow, nearer flakes bigger */}
      {[[6, 4], [19, 20], [33, 9], [47, 30], [61, 14], [75, 26], [89, 6], [103, 22], [117, 11], [24, 40], [68, 44], [110, 36]].map(([x, y], index) => (
        <rect key={`f${index}`} className="raid-fx raid-snow" style={{ animationDelay: `${-index * 0.45}s` }} x={x} y={y} width={index % 4 ? 1 : 2} height={index % 4 ? 1 : 2} fill="#ffffff" opacity={0.9} />
      ))}
    </>
  );
}

function DustCrypt() {
  return (
    <>
      <Painting src={dragonLair} />
      <Torches id="torch" at={[8, 48, 59, 120]} y={33} />
      {/* Dust drifting through the light from the window */}
      <Motes color="#f6dfa9" spots={[[74, 60], [80, 44], [86, 34], [96, 40], [104, 58], [68, 78], [110, 72], [90, 52], [62, 88], [116, 86]]} />
      <Motes color="#a8957a" spots={[[10, 62], [30, 66], [44, 60]]} />
    </>
  );
}

function MoldCellar() {
  return (
    <>
      <Painting src={twinsLair} />
      {/* The slime running from the drain, the pool it feeds */}
      {[0, 1, 2].map((index) => (
        <rect key={index} className="raid-fx raid-drip" style={{ animationDelay: `${index * -0.55}s` }} x={51 + index * 3} y={49} width={1} height={3} fill="#e3f58a" />
      ))}
      <Light id="slime-pool" cx={66} cy={92} rx={50} ry={10} color="#a6c23a" opacity={0.35} />
      {[[30, 90], [48, 96], [90, 98], [104, 91], [40, 88]].map(([x, y], index) => (
        <rect key={x} className="raid-fx raid-rise" style={{ animationDelay: `${index * -0.5}s` }} x={x} y={y} width={2} height={2} fill="#d4e86a" />
      ))}
      <Motes color="#a6c23a" spots={[[12, 62], [28, 50], [46, 66], [80, 58], [96, 48], [116, 62], [38, 36], [90, 34]]} />
    </>
  );
}

function OgreDen() {
  return (
    <>
      <Painting src={ogreLair} />
      <Light id="ogre-fire" cx={92} cy={54} rx={46} ry={34} color="#f39a3d" opacity={0.5} flicker />
      <Light id="ogre-embers" cx={92} cy={80} rx={50} ry={16} color="#d9502f" opacity={0.4} flicker />
      {/* Steam from the cauldron, embers from the hearth */}
      <Motes color="#c4dc58" spots={[[42, 56], [47, 54], [52, 56]]} />
      <Motes color="#ffb648" spots={[[70, 60], [76, 40], [110, 40], [117, 58], [122, 66], [66, 70], [104, 34]]} />
    </>
  );
}

function JunkCave() {
  return (
    <>
      <Painting src={goblinLair} />
      <Light id="junk-lantern" cx={52.5} cy={32} rx={24} ry={22} color="#ffd166" opacity={0.5} flicker />
      {/* Glints on the hoard */}
      {[[15, 84], [53, 97], [111, 88], [29, 46], [118, 99], [72, 60]].map(([x, y], index) => (
        <rect key={x} className="twinkle" style={{ animationDelay: `${index * -0.7}s` }} x={x} y={y} width={1} height={1} fill="#fff0b8" />
      ))}
      <Motes color="#ffd166" spots={[[46, 40], [57, 44], [50, 50]]} />
    </>
  );
}

function EmptyArena() {
  return (
    <>
      <Painting src={emptyLair} />
      <Torches id="gate-torch" at={[30, 57, 125]} y={35} />
      {/* Low fog, thickest at the gate */}
      {[0, 1, 2].map((row) => (
        <g key={row} className="raid-fx raid-glow" style={{ animationDelay: `${row * 0.7}s` }}>
          <Light id={`fog-${row}`} cx={[92, 60, 104][row]} cy={72 + row * 9} rx={52} ry={7} color="#9fb4d8" opacity={0.3} />
        </g>
      ))}
    </>
  );
}

/** The lair behind a boss fight (or the empty arena). */
export function BossLair({ lair }: { lair: Lair }): ReactNode {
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
