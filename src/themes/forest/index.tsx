import { phaseFor, SCENE_FULL_W as FULL_W, SCENE_H as H, SCENE_LEFT as LEFT, type DayPhase, type SceneProps } from '../scene';
import './theme.css';

// Enchanted Forest: a clearing between ancient trunks, with a glowing rune stone, bioluminescent mushrooms and
// wandering fireflies, in deep emeralds and earthy browns. Moonlit at night, misty green with sunbeams by day.
const GROUND_Y = 42;
const R = ({ x, y, w, h, f, className, opacity }: { x: number; y: number; w: number; h: number; f: string; className?: string; opacity?: number }) => (
  <rect x={x} y={y} width={w} height={h} fill={f} className={className} opacity={opacity} />
);

interface Light {
  air: string;
  /** Distant trees: trunks and crowns. */
  far: string;
  crown: string;
  leaves: string;
  /** The moon or sun behind the leaves, and its glow. */
  orb: string;
  glow: string;
  ground: string;
  grass: string;
  path: string;
  /** Sunbeams through the canopy (not at night). */
  beams?: string;
  /** What drifts in the air: fireflies, or golden pollen by day. */
  mote: string;
  moteGlow: string;
}

const LIGHTS: Record<DayPhase, Light> = {
  night: { air: '#10241b', far: '#162b22', crown: '#1f3d2e', leaves: '#0b1712', orb: '#dcffbe', glow: '#6fe0d0', ground: '#1f3d2e', grass: '#3f7a36', path: '#2b553f', mote: '#ecffbe', moteGlow: '#dcff8a' },
  dawn: { air: '#6f8f78', far: '#4d7060', crown: '#5a8168', leaves: '#26463a', orb: '#ffe6b0', glow: '#ffd9a0', ground: '#3d6b48', grass: '#6aa456', path: '#5c8a62', beams: '#ffe2b0', mote: '#fff6c8', moteGlow: '#ffe89a' },
  day: { air: '#8fbf8a', far: '#5f9468', crown: '#70a874', leaves: '#2f6a40', orb: '#fff8d0', glow: '#fff3b0', ground: '#4a8a4c', grass: '#7cc05e', path: '#74ab70', beams: '#fff6c0', mote: '#fffbe0', moteGlow: '#fff0a8' },
  dusk: { air: '#6b5a50', far: '#4a4a40', crown: '#4f5f48', leaves: '#1f3028', orb: '#ffc27a', glow: '#ff9d5c', ground: '#2f5238', grass: '#5a8a42', path: '#446848', beams: '#ffb070', mote: '#fff0b0', moteGlow: '#ffd870' },
};

function Canopy({ light }: { light: Light }) {
  return (
    <g>
      <R x={LEFT} y={0} w={FULL_W} h={H} f={light.air} />
      {/* The moon or the sun through the leaves */}
      <R x={56} y={4} w={8} h={8} f={light.orb} opacity={0.85} />
      <R x={55} y={5} w={10} h={6} f={light.orb} opacity={0.85} />
      <R x={50} y={0} w={20} h={18} f={light.glow} opacity={light.beams ? 0.2 : 0.08} />
      {/* Distant tree silhouettes */}
      {[8, 22, 38, 74, 90, 104, 121, -13].map((x, index) => (
        <g key={x}>
          <R x={x} y={12 + (index % 3) * 3} w={10} h={GROUND_Y} f={light.far} />
          <R x={x - 3} y={8 + (index % 3) * 3} w={16} h={8} f={light.crown} />
        </g>
      ))}
      {/* Leafy top band */}
      <R x={LEFT} y={0} w={FULL_W} h={5} f={light.leaves} />
      {[-18, 0, 14, 30, 46, 70, 86, 102, 120].map((x) => (
        <R key={x} x={x} y={4} w={12} h={3} f={light.leaves} />
      ))}
      {/* Sunbeams, slanting down in pixel steps */}
      {light.beams &&
        [30, 66, 92].map((x, beam) =>
          [0, 1, 2, 3, 4].map((step) => (
            <R key={`${beam}-${step}`} x={x - step * 3} y={7 + step * 7} w={5 + beam} h={7} f={light.beams!} opacity={0.2 - step * 0.025} />
          )),
        )}
    </g>
  );
}

function Trunk({ x }: { x: number }) {
  return (
    <g>
      <R x={x} y={0} w={9} h={GROUND_Y + 2} f="#3e2616" />
      <R x={x + 1} y={0} w={2} h={GROUND_Y + 2} f="#5e3a22" />
      <R x={x + 6} y={10} w={1} h={8} f="#2a180c" />
      <R x={x - 2} y={GROUND_Y - 2} w={13} h={4} f="#3e2616" />
      {/* Moss */}
      <R x={x} y={18} w={3} h={4} f="#3f7a36" />
      <R x={x + 5} y={30} w={4} h={3} f="#3f7a36" />
    </g>
  );
}

function RuneStone() {
  return (
    <g>
      <R x={55} y={22} w={10} h={GROUND_Y - 22} f="#5f7a4e" />
      <R x={56} y={21} w={8} h={1} f="#5f7a4e" />
      <R x={56} y={22} w={2} h={GROUND_Y - 22} f="#8aa274" />
      {/* Glowing rune */}
      <g className="twinkle">
        <R x={59} y={26} w={2} h={8} f="#6fe0d0" />
        <R x={57} y={28} w={6} h={1} f="#6fe0d0" />
        <R x={58} y={32} w={4} h={1} f="#6fe0d0" />
        <R x={52} y={24} w={16} h={14} f="#2cc4b4" opacity={0.12} />
      </g>
    </g>
  );
}

function Mushroom({ x, y, big }: { x: number; y: number; big?: boolean }) {
  const w = big ? 6 : 4;
  return (
    <g>
      <R x={x - 2} y={y - 3} w={w + 4} h={6} f="#2cc4b4" opacity={0.18} />
      <R x={x + w / 2 - 1} y={y} w={2} h={3} f="#e2ecd6" />
      <R x={x} y={y - 2} w={w} h={2} f="#2cc4b4" />
      <R x={x + 1} y={y - 3} w={w - 2} h={1} f="#2cc4b4" />
      <R x={x + 1} y={y - 2} w={1} h={1} f="#a8f0e4" />
    </g>
  );
}

function Ground({ light }: { light: Light }) {
  return (
    <g>
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={H - GROUND_Y} f={light.ground} />
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={1} f={light.grass} />
      {[-14, -6, 6, 20, 34, 48, 66, 80, 96, 110, 124, 134].map((x) => (
        <R key={x} x={x} y={GROUND_Y + 1} w={3} h={1} f={light.grass} />
      ))}
      {/* Mossy path */}
      <R x={44} y={GROUND_Y + 5} w={32} h={2} f={light.path} />
      <R x={40} y={GROUND_Y + 9} w={40} h={2} f={light.path} />
    </g>
  );
}

export function SceneBack({ hour }: SceneProps) {
  const light = LIGHTS[phaseFor(hour)];
  return (
    <>
      <Canopy light={light} />
      <Trunk x={0} />
      <Trunk x={111} />
      {/* Wide screens: the clearing goes on past the two trunks. */}
      <Trunk x={-19} />
      <Trunk x={131} />
      <RuneStone />
      <Ground light={light} />
      <Mushroom x={30} y={GROUND_Y + 1} big />
      <Mushroom x={36} y={GROUND_Y + 2} />
      <Mushroom x={78} y={GROUND_Y + 1} />
      <Mushroom x={84} y={GROUND_Y + 2} big />
      <Mushroom x={-8} y={GROUND_Y + 2} />
      <Mushroom x={123} y={GROUND_Y + 3} big />
    </>
  );
}

/** Fireflies wander in front of everything (golden pollen by day). */
export function SceneFront({ hour }: SceneProps) {
  const { mote, moteGlow } = LIGHTS[phaseFor(hour)];
  const flies: [number, number][] = [[14, 20], [28, 12], [44, 30], [70, 16], [92, 26], [104, 12], [62, 8], [36, 38], [-5, 25], [126, 18]];
  return (
    <g>
      {flies.map(([x, y], index) => (
        <g key={`${x}-${y}`} className="firefly" style={{ animationDelay: `${-index * 1.7}s` }}>
          <g className="twinkle" style={{ animationDelay: `${-index * 0.4}s` }}>
            <R x={x - 1} y={y - 1} w={3} h={3} f={moteGlow} opacity={0.25} />
            <R x={x} y={y} w={1} h={1} f={mote} />
          </g>
        </g>
      ))}
    </g>
  );
}

export const sceneLabel = 'The two heroes in a glowing forest clearing by a rune stone';
