import { SCENE_FULL_W as FULL_W, SCENE_H as H, SCENE_LEFT as LEFT, skyFor, type SceneProps, type Sky } from '../scene';
import './theme.css';

// Christmas Eve: a snowed-in log cabin with glowing windows and a wreath, string lights along the roof, a snowman and a
// decorated pine with a gold star and presents, under falling snow.
const GROUND_Y = 42;
const R = ({ x, y, w, h, f, className, opacity }: { x: number; y: number; w: number; h: number; f: string; className?: string; opacity?: number }) => (
  <rect x={x} y={y} width={w} height={h} fill={f} className={className} opacity={opacity} />
);

const SNOW = '#f4f8fd';
const SNOW_SHADE = '#c9d8ea';
const PINE = '#1f5a3a';
const PINE_DARK = '#143d27';
const LIGHTS = ['#e84a4a', '#ffd166', '#4fb3e8', '#7ad06a'];

function SkyAndHills({ sky }: { sky: Sky }) {
  return (
    <g>
      <R x={LEFT} y={0} w={FULL_W} h={GROUND_Y} f={sky.sky} />
      <R x={LEFT} y={0} w={FULL_W} h={8} f={sky.glow} opacity={0.35} />
      {sky.night &&
        [
          [-15, 7],
          [-5, 3],
          [6, 4],
          [20, 9],
          [33, 3],
          [52, 6],
          [86, 4],
          [99, 10],
          [112, 5],
          [125, 8],
          [134, 3],
        ].map(([x, y]) => <R key={`${x}-${y}`} className="twinkle" x={x} y={y} w={1} h={1} f="#fff4d6" />)}
      {/* A round moon at night */}
      {sky.night && (
        <g>
          <R x={93} y={4} w={3} h={1} f="#fff4d6" />
          <R x={92} y={5} w={5} h={3} f="#fff4d6" />
          <R x={93} y={8} w={3} h={1} f="#fff4d6" />
          <R x={93} y={6} w={1} h={1} f="#e8dcb8" />
        </g>
      )}
      {/* Snowy hills */}
      <R x={LEFT} y={30} w={50} h={GROUND_Y - 30} f={SNOW_SHADE} />
      <R x={4} y={28} w={20} h={2} f={SNOW_SHADE} />
      <R x={84} y={31} w={56} h={GROUND_Y - 31} f={SNOW_SHADE} />
      <R x={90} y={29} w={24} h={2} f={SNOW_SHADE} />
    </g>
  );
}

function Cabin({ night }: { night: boolean }) {
  const glass = night ? '#ffd166' : '#ffe08a';
  const logs = [26, 29, 32, 35, 38];
  return (
    <g>
      {/* Chimney with a snow cap and smoke */}
      <R x={70} y={11} w={5} h={10} f="#7d6f5d" />
      <R x={69} y={10} w={7} h={2} f={SNOW} />
      <R className="twinkle" x={72} y={6} w={2} h={2} f="#dde3ea" opacity={0.7} />
      <R className="twinkle" x={74} y={3} w={2} h={2} f="#dde3ea" opacity={0.5} />
      {/* Log walls */}
      <R x={42} y={24} w={36} h={GROUND_Y - 24} f="#6e4429" />
      {logs.map((y) => (
        <R key={y} x={42} y={y} w={36} h={1} f="#4a2c1a" />
      ))}
      <R x={41} y={24} w={2} h={GROUND_Y - 24} f="#5a3621" />
      <R x={77} y={24} w={2} h={GROUND_Y - 24} f="#5a3621" />
      {/* Stepped roof under a thick blanket of snow */}
      <R x={38} y={21} w={44} h={4} f="#3d2518" />
      <R x={42} y={18} w={36} h={3} f="#3d2518" />
      <R x={47} y={15} w={26} h={3} f="#3d2518" />
      <R x={53} y={12} w={14} h={3} f="#3d2518" />
      <R x={37} y={20} w={46} h={2} f={SNOW} />
      <R x={41} y={17} w={38} h={2} f={SNOW} />
      <R x={46} y={14} w={28} h={2} f={SNOW} />
      <R x={52} y={11} w={16} h={2} f={SNOW} />
      <R x={39} y={22} w={2} h={2} f={SNOW} />
      <R x={80} y={22} w={2} h={1} f={SNOW} />
      {/* String lights along the eaves */}
      {Array.from({ length: 11 }, (_, index) => (
        <R key={index} className="twinkle" x={39 + index * 4} y={23} w={1} h={1} f={LIGHTS[index % LIGHTS.length]} />
      ))}
      {/* Windows glowing from inside */}
      {[44, 69].map((x) => (
        <g key={x}>
          <R x={x - 1} y={27} w={9} h={8} f="#2b1a12" />
          <R x={x} y={28} w={7} h={6} f={glass} />
          <R x={x + 3} y={28} w={1} h={6} f="#9c6337" />
          <R x={x} y={30} w={7} h={1} f="#9c6337" />
          <R x={x - 1} y={35} w={9} h={1} f={SNOW} />
          {night && <R x={x - 3} y={26} w={13} h={11} f="#ffd166" opacity={0.15} />}
        </g>
      ))}
      {/* Door with a wreath */}
      <R x={56} y={29} w={8} h={GROUND_Y - 29} f="#2b1a12" />
      <R x={57} y={30} w={6} h={GROUND_Y - 30} f="#8f3a2c" />
      <R x={62} y={36} w={1} h={1} f="#f2b233" />
      <R x={58} y={31} w={4} h={1} f="#2f7a3a" />
      <R x={57} y={32} w={1} h={3} f="#2f7a3a" />
      <R x={62} y={32} w={1} h={3} f="#2f7a3a" />
      <R x={58} y={35} w={4} h={1} f="#2f7a3a" />
      <R x={59} y={35} w={2} h={2} f="#e84a4a" />
    </g>
  );
}

/** A layered pine with snow on its tips, twinkling lights and (big) a gold star. */
function Pine({ x, big }: { x: number; big?: boolean }) {
  const top = big ? 8 : 20;
  const tiers = big ? [[5, 0], [8, 7], [11, 14], [13, 21]] : [[3, 0], [5, 6], [7, 12]];
  const step = big ? 7 : 6;
  const center = x + (big ? 13 : 7);
  return (
    <g>
      {tiers.map(([half, offset]) => (
        <g key={offset}>
          <R x={center - half} y={top + offset + 2} w={half * 2} h={step - 1} f={PINE} />
          <R x={center - half + 1} y={top + offset} w={half * 2 - 2} h={2} f={PINE} />
          <R x={center - half} y={top + offset + step} w={half * 2} h={1} f={PINE_DARK} />
          <R x={center - half} y={top + offset + 2} w={2} h={1} f={SNOW} />
          <R x={center + half - 2} y={top + offset + 2} w={2} h={1} f={SNOW} />
        </g>
      ))}
      <R x={center - 1} y={top + tiers[tiers.length - 1][1] + step} w={3} h={GROUND_Y - (top + tiers[tiers.length - 1][1] + step)} f="#5a3621" />
      {big && (
        <g>
          {[
            [-3, 12],
            [3, 15],
            [-6, 19],
            [5, 22],
            [-2, 25],
            [8, 28],
            [-9, 30],
            [1, 31],
          ].map(([dx, y], index) => (
            <R key={`${dx}-${y}`} className="twinkle" x={center + dx} y={y} w={1} h={1} f={LIGHTS[index % LIGHTS.length]} />
          ))}
          {/* Gold star */}
          <R x={center - 1} y={top - 4} w={3} h={3} f="#ffd166" />
          <R x={center} y={top - 5} w={1} h={5} f="#ffd166" />
          <R x={center - 2} y={top - 3} w={5} h={1} f="#ffd166" />
        </g>
      )}
    </g>
  );
}

function Presents() {
  return (
    <g>
      <R x={106} y={37} w={6} h={5} f="#c0412f" />
      <R x={108} y={37} w={2} h={5} f="#ffd166" />
      <R x={106} y={38} w={6} h={1} f="#ffd166" />
      <R x={113} y={38} w={5} h={4} f="#2f5aa8" />
      <R x={115} y={38} w={1} h={4} f="#f4f8fd" />
      <R x={113} y={39} w={5} h={1} f="#f4f8fd" />
    </g>
  );
}

function Snowman() {
  return (
    <g>
      <R x={35} y={36} w={6} h={6} f={SNOW} />
      <R x={36} y={35} w={4} h={1} f={SNOW} />
      <R x={36} y={31} w={4} h={4} f={SNOW} />
      <R x={35} y={41} w={6} h={1} f={SNOW_SHADE} />
      <R x={37} y={32} w={1} h={1} f="#2b1a12" />
      <R x={39} y={32} w={1} h={1} f="#2b1a12" />
      <R x={38} y={33} w={2} h={1} f="#f39a3d" />
      <R x={36} y={35} w={4} h={1} f="#c0412f" />
      <R x={36} y={29} w={4} h={2} f="#2b1a12" />
      <R x={35} y={31} w={6} h={1} f="#2b1a12" />
      <R x={38} y={37} w={1} h={1} f="#2b1a12" />
      <R x={38} y={39} w={1} h={1} f="#2b1a12" />
    </g>
  );
}

function Ground() {
  return (
    <g>
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={H - GROUND_Y} f={SNOW} />
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={1} f={SNOW_SHADE} />
      {[-12, 8, 26, 44, 72, 94, 112, 128].map((x) => (
        <R key={x} x={x} y={GROUND_Y + 4} w={5} h={1} f={SNOW_SHADE} />
      ))}
      {/* Trodden path from the door */}
      <R x={56} y={GROUND_Y + 1} w={8} h={4} f="#dbe6f2" />
      <R x={53} y={GROUND_Y + 5} w={14} h={4} f="#dbe6f2" />
      <R x={50} y={GROUND_Y + 9} w={20} h={3} f="#dbe6f2" />
    </g>
  );
}

/** Wide screens: more pines, a stack of firewood under snow, and a lamp post that glows after dark. */
function SideScenery({ night }: { night: boolean }) {
  return (
    <g>
      {/* Firewood */}
      <R x={-8} y={37} w={7} h={5} f="#5a3621" />
      {[[-8, 38], [-5, 38], [-2, 38], [-7, 40], [-4, 40]].map(([x, y]) => (
        <R key={`${x}-${y}`} x={x} y={y} w={1} h={1} f="#c08a5a" />
      ))}
      <R x={-9} y={35} w={9} h={2} f={SNOW} />
      {/* Lamp post */}
      {night &&
        [[119, 22, 11, 5], [120, 20, 9, 9], [122, 19, 5, 11]].map(([x, y, w, h]) => (
          <R key={x} x={x} y={y} w={w} h={h} f="#ffd166" opacity={0.09} />
        ))}
      <R x={124} y={28} w={1} h={GROUND_Y - 28} f="#2b2430" />
      <R x={123} y={GROUND_Y - 1} w={3} h={1} f="#2b2430" />
      <R x={122} y={22} w={5} h={6} f="#2b2430" />
      <R x={123} y={23} w={3} h={4} f={night ? '#ffd166' : '#ffe9b0'} />
      <R x={122} y={21} w={5} h={1} f={SNOW} />
    </g>
  );
}

export function SceneBack({ hour }: SceneProps) {
  const sky = skyFor(hour);
  return (
    <>
      <SkyAndHills sky={sky} />
      <Pine x={-19} />
      <Pine x={128} />
      <Pine x={0} />
      <Cabin night={sky.night} />
      <Pine x={93} big />
      <Ground />
      <Snowman />
      <Presents />
      <SideScenery night={sky.night} />
    </>
  );
}

/** Snow falling in front of everything. */
export function SceneFront() {
  const flakes: [number, number][] = [[6, 10], [18, 30], [27, 6], [40, 44], [49, 20], [63, 36], [76, 8], [83, 28], [97, 46], [104, 16], [116, 34], [58, 50], [-14, 24], [-4, 12], [124, 34], [133, 14]];
  return (
    <g>
      {flakes.map(([x, y], index) => (
        <rect
          key={`${x}-${y}`}
          className="snowfall"
          style={{ animationDelay: `${-index * 0.5}s` }}
          x={x}
          y={y}
          width={1}
          height={1}
          fill="#ffffff"
          opacity={0.9}
        />
      ))}
    </g>
  );
}

export const sceneLabel = 'The two heroes outside a snowy cabin on Christmas Eve, by a decorated pine tree';
