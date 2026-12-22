import { COIN } from '../../assets/sprites';
import { AnimatedSprite } from '../../components/ui/pixel/PixelSprite';
import { phaseFor, SCENE_FULL_W as FULL_W, SCENE_H as H, SCENE_LEFT as LEFT, SCENE_SIDE, SCENE_W as W, type DayPhase, type SceneProps } from '../scene';
import './theme.css';

// Mushroom Kingdom: a side-scrolling level under a #5C94FC sky, with brick ground (#C84C0C), green hills
// and a warp pipe (#00A800), floating brick and question blocks and a spinning coin (#F8B800).
const GROUND_Y = 48;
const SKY = '#5c94fc';
const GREEN = '#00a800';
const DARK_GREEN = '#005800';
const LIGHT_GREEN = '#58d854';
const BRICK = '#c84c0c';
const GOLD = '#f8b800';
const INK = '#000000';

const R = ({ x, y, w, h, f }: { x: number; y: number; w: number; h: number; f: string }) => (
  <rect x={x} y={y} width={w} height={h} fill={f} />
);

function Cloud({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <R x={x + 3} y={y} w={6} h={1} f={INK} />
      <R x={x + 1} y={y + 1} w={10} h={1} f={INK} />
      <R x={x} y={y + 2} w={14} h={4} f={INK} />
      <R x={x + 3} y={y + 1} w={6} h={1} f="#fcfcfc" />
      <R x={x + 1} y={y + 2} w={12} h={3} f="#fcfcfc" />
      <R x={x + 1} y={y + 4} w={12} h={1} f="#a4e4fc" />
    </g>
  );
}

function Hill({ x, width, height }: { x: number; width: number; height: number }) {
  // Stepped dome of green with a dark outline and two spots.
  const steps = [];
  for (let row = 0; row < height; row += 1) {
    const inset = Math.max(0, Math.round((height - row) * (width / (2.6 * height))) - 1);
    steps.push(<R key={row} x={x + inset} y={GROUND_Y - height + row} w={width - inset * 2} h={1} f={row === 0 ? DARK_GREEN : GREEN} />);
  }
  return (
    <g>
      {steps}
      <R x={x + width / 2 - 4} y={GROUND_Y - height + 4} w={2} h={3} f={DARK_GREEN} />
      <R x={x + width / 2 + 3} y={GROUND_Y - height + 6} w={2} h={3} f={DARK_GREEN} />
    </g>
  );
}

function BrickBlock({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <R x={x} y={y} w={8} h={8} f={BRICK} />
      <R x={x} y={y} w={8} h={1} f="#fcbcb0" />
      <R x={x} y={y + 3} w={8} h={1} f={INK} />
      <R x={x} y={y + 7} w={8} h={1} f={INK} />
      <R x={x + 3} y={y + 1} w={1} h={2} f={INK} />
      <R x={x + 6} y={y + 4} w={1} h={3} f={INK} />
      <R x={x + 1} y={y + 4} w={1} h={3} f={INK} />
    </g>
  );
}

function QuestionBlock({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <R x={x} y={y} w={8} h={8} f={INK} />
      <R x={x + 1} y={y + 1} w={6} h={6} f={GOLD} />
      <R x={x + 1} y={y + 1} w={6} h={1} f="#fcd87c" />
      {/* "?" */}
      <R x={x + 3} y={y + 2} w={2} h={1} f="#a85000" />
      <R x={x + 5} y={y + 3} w={1} h={1} f="#a85000" />
      <R x={x + 4} y={y + 4} w={1} h={1} f="#a85000" />
      <R x={x + 4} y={y + 6} w={1} h={1} f="#a85000" />
    </g>
  );
}

function Pipe({ x, top }: { x: number; top: number }) {
  return (
    <g>
      <R x={x} y={top} w={14} h={5} f={INK} />
      <R x={x + 1} y={top + 1} w={12} h={3} f={GREEN} />
      <R x={x + 2} y={top + 1} w={2} h={3} f={LIGHT_GREEN} />
      <R x={x + 1} y={top + 5} w={12} h={GROUND_Y - top - 5} f={INK} />
      <R x={x + 2} y={top + 5} w={10} h={GROUND_Y - top - 5} f={GREEN} />
      <R x={x + 3} y={top + 5} w={2} h={GROUND_Y - top - 5} f={LIGHT_GREEN} />
      <R x={x + 10} y={top + 5} w={1} h={GROUND_Y - top - 5} f={DARK_GREEN} />
    </g>
  );
}

function Ground() {
  const blocks = [];
  for (let x = -24; x < W + SCENE_SIDE; x += 8) {
    blocks.push(
      <g key={x}>
        <R x={x} y={GROUND_Y} w={8} h={H - GROUND_Y} f={BRICK} />
        <R x={x} y={GROUND_Y} w={8} h={1} f="#fcbcb0" />
        <R x={x + 7} y={GROUND_Y} w={1} h={H - GROUND_Y} f={INK} />
        <R x={x} y={GROUND_Y + 3} w={8} h={1} f={INK} />
      </g>,
    );
  }
  return <g>{blocks}</g>;
}

/** The sky through the day; `shade` is laid over the whole level, so blocks and hills dim with it. */
const SKIES: Record<DayPhase, { sky: string; low: string; shade?: string }> = {
  day: { sky: SKY, low: SKY },
  dawn: { sky: '#f4a88c', low: '#fcd8a8', shade: 'rgb(252 152 104 / 0.12)' },
  dusk: { sky: '#c4608c', low: '#f8a070', shade: 'rgb(120 32 96 / 0.2)' },
  night: { sky: '#1c2464', low: '#303c8c', shade: 'rgb(12 16 72 / 0.45)' },
};

const STARS: [number, number][] = [[-15, 5], [-7, 17], [4, 14], [20, 3], [31, 16], [42, 6], [57, 3], [69, 13], [92, 14], [114, 17], [122, 19], [135, 9]];

export function SceneBack({ hour }: SceneProps) {
  const phase = phaseFor(hour);
  const { sky, low, shade } = SKIES[phase];
  const night = phase === 'night';
  return (
    <>
      <R x={LEFT} y={0} w={FULL_W} h={H} f={sky} />
      <R x={LEFT} y={24} w={FULL_W} h={H - 24} f={low} />
      {night &&
        STARS.map(([x, y]) => (
          <g key={x} className="twinkle" style={{ animationDelay: `${-x * 0.13}s` }}>
            <R x={x} y={y} w={1} h={1} f="#fcfcfc" />
          </g>
        ))}
      <g className="cloud-drift">
        <Cloud x={6} y={5} />
        <Cloud x={-17} y={11} />
      </g>
      <g className="cloud-drift cloud-drift-slow">
        <Cloud x={74} y={3} />
        <Cloud x={122} y={14} />
      </g>
      <Hill x={26} width={30} height={12} />
      <Hill x={62} width={18} height={7} />
      {/* Wide screens: the hills roll on. */}
      <Hill x={-20} width={19} height={9} />
      <Hill x={119} width={22} height={11} />
      {/* Bushes */}
      <R x={4} y={GROUND_Y - 3} w={10} h={3} f={GREEN} />
      <R x={6} y={GROUND_Y - 4} w={6} h={1} f={GREEN} />
      <BrickBlock x={44} y={18} />
      <QuestionBlock x={52} y={18} />
      <BrickBlock x={60} y={18} />
      <AnimatedSprite frames={COIN} fps={6} x={52} y={8} />
      <Pipe x={102} top={30} />
      <Ground />
      {shade && <rect x={LEFT} y={0} width={FULL_W} height={H} fill={shade} />}
      {/* The moon stays bright above the shade. */}
      {night && (
        <>
          <R x={107} y={5} w={6} h={8} f="#fcf4c8" />
          <R x={106} y={6} w={8} h={6} f="#fcf4c8" />
          <R x={109} y={7} w={2} h={2} f="#e4d490" />
        </>
      )}
    </>
  );
}

export const sceneLabel = 'The two heroes on a Mushroom Kingdom level';
