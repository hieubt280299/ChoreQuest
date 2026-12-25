import { CAT } from '../../assets/sprites';
import { AnimatedSprite } from '../../components/ui/pixel/PixelSprite';
import { phaseFor, SCENE_FULL_W as FULL_W, SCENE_H as H, SCENE_LEFT as LEFT, type DayPhase, type SceneProps } from '../scene';
import './theme.css';

// Whimsical Cottage: a soft painted meadow with a thatched cottage, a big tree, wildflowers and drifting
// chimney smoke, in pastel greens, sunlight yellow and floral pinks. Lamps light up in the windows at night.
const GROUND_Y = 42;
const R = ({ x, y, w, h, f, className }: { x: number; y: number; w: number; h: number; f: string; className?: string }) => (
  <rect x={x} y={y} width={w} height={h} fill={f} className={className} />
);

/** The sky through the day; `shade` dims the whole picture at night. */
const SKIES: Record<DayPhase, { top: string; mid: string; cloud: string; sunY?: number; shade?: string }> = {
  day: { top: '#a9d8ec', mid: '#cbe8f2', cloud: '#ffffff', sunY: 5 },
  dawn: { top: '#f0bcc4', mid: '#fbe3c4', cloud: '#fff4ee', sunY: 14 },
  dusk: { top: '#e7a7a0', mid: '#f4cfa8', cloud: '#ffe9dc', sunY: 16 },
  night: { top: '#2c3560', mid: '#414c7c', cloud: '#6b76a4', shade: 'rgb(24 28 72 / 0.42)' },
};

const STARS: [number, number][] = [[-14, 6], [-5, 13], [4, 3], [27, 5], [34, 12], [45, 4], [80, 5], [88, 14], [111, 4], [115, 18], [124, 8], [134, 13]];

function Sky({ phase }: { phase: DayPhase }) {
  const { top, mid, cloud, sunY } = SKIES[phase];
  return (
    <g>
      <R x={LEFT} y={0} w={FULL_W} h={H} f={mid} />
      <R x={LEFT} y={0} w={FULL_W} h={10} f={top} />
      <R x={LEFT} y={10} w={FULL_W} h={2} f={top} className="opacity-60" />
      {/* The sun, lower at dawn and dusk */}
      {sunY !== undefined && (
        <>
          <R x={96} y={sunY} w={8} h={8} f="#fff0a8" />
          <R x={95} y={sunY + 1} w={10} h={6} f="#fff0a8" />
          <R x={98} y={sunY + 2} w={4} h={4} f="#ffe27a" />
        </>
      )}
      {/* Soft clouds */}
      <R x={10} y={6} w={14} h={3} f={cloud} className="opacity-80" />
      <R x={13} y={4} w={8} h={2} f={cloud} className="opacity-80" />
      <R x={56} y={9} w={12} h={2} f={cloud} className="opacity-70" />
      <R x={-17} y={14} w={11} h={2} f={cloud} className="opacity-70" />
      <R x={121} y={8} w={13} h={3} f={cloud} className="opacity-80" />
      <R x={124} y={6} w={7} h={2} f={cloud} className="opacity-80" />
    </g>
  );
}

function Hills() {
  return (
    <g>
      <R x={LEFT} y={30} w={60} h={12} f="#b3cf8c" />
      <R x={4} y={28} w={30} h={2} f="#b3cf8c" />
      <R x={70} y={32} w={70} h={10} f="#a3c47c" />
      <R x={78} y={30} w={36} h={2} f="#a3c47c" />
    </g>
  );
}

function Tree() {
  return (
    <g>
      <R x={8} y={24} w={4} h={GROUND_Y - 24} f="#7a5a3a" />
      <R x={9} y={24} w={1} h={GROUND_Y - 24} f="#9c7a52" />
      <R x={1} y={10} w={18} h={14} f="#6a8a4c" />
      <R x={3} y={7} w={14} h={3} f="#6a8a4c" />
      <R x={4} y={11} w={6} h={4} f="#8bab66" />
      <R x={12} y={15} w={5} h={3} f="#8bab66" />
      <R x={5} y={19} w={2} h={2} f="#eaa6bb" />
      <R x={14} y={11} w={2} h={2} f="#eaa6bb" />
    </g>
  );
}

function Cottage() {
  return (
    <g>
      {/* Chimney and smoke */}
      <R x={68} y={10} w={4} h={8} f="#b5607a" />
      <R x={67} y={9} w={6} h={2} f="#8e4a5e" />
      <R x={69} y={5} w={3} h={2} f="#ffffff" className="twinkle opacity-70" />
      <R x={71} y={2} w={3} h={2} f="#ffffff" className="twinkle opacity-60" />
      {/* Thatched roof */}
      <R x={40} y={16} w={40} h={2} f="#8a6a3a" />
      <R x={42} y={14} w={36} h={2} f="#c9a46a" />
      <R x={45} y={12} w={30} h={2} f="#d8b77c" />
      <R x={49} y={10} w={22} h={2} f="#c9a46a" />
      <R x={53} y={8} w={14} h={2} f="#d8b77c" />
      {/* Walls with timber frame */}
      <R x={44} y={18} w={32} h={GROUND_Y - 18} f="#fbf6e6" />
      <R x={44} y={18} w={32} h={1} f="#8c775a" />
      <R x={44} y={18} w={1} h={GROUND_Y - 18} f="#8c775a" />
      <R x={75} y={18} w={1} h={GROUND_Y - 18} f="#8c775a" />
      <R x={59} y={18} w={2} h={GROUND_Y - 18} f="#8c775a" />
      {/* Round-topped door */}
      <R x={56} y={30} w={8} h={GROUND_Y - 30} f="#8c5a3a" />
      <R x={57} y={29} w={6} h={1} f="#8c5a3a" />
      <R x={62} y={36} w={1} h={1} f="#ffe27a" />
      {/* Windows with flower boxes */}
      {[47, 66].map((x) => (
        <g key={x}>
          <R x={x} y={23} w={7} h={6} f="#8c775a" />
          <R x={x + 1} y={24} w={5} h={4} f="#cbe8f2" />
          <R x={x + 3} y={24} w={1} h={4} f="#8c775a" />
          <R x={x} y={29} w={7} h={2} f="#8c5a3a" />
          <R x={x + 1} y={28} w={1} h={1} f="#d4809a" />
          <R x={x + 3} y={28} w={1} h={1} f="#ffe27a" />
          <R x={x + 5} y={28} w={1} h={1} f="#d4809a" />
        </g>
      ))}
    </g>
  );
}

function Meadow() {
  const flowers: [number, number, string][] = [
    [-16, 49, '#ffffff'], [-10, 47, '#ffe27a'], [-4, 50, '#d4809a'], [6, 46, '#d4809a'], [18, 49, '#ffe27a'], [28, 45, '#ffffff'], [36, 50, '#d4809a'], [52, 47, '#ffe27a'],
    [70, 49, '#d4809a'], [80, 45, '#ffffff'], [90, 48, '#ffe27a'], [104, 46, '#d4809a'], [114, 50, '#ffffff'], [122, 48, '#ffe27a'], [134, 49, '#d4809a'],
  ];
  return (
    <g>
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={H - GROUND_Y} f="#8bab66" />
      <R x={LEFT} y={GROUND_Y} w={FULL_W} h={1} f="#6a8a4c" />
      {/* Stone path to the door */}
      <R x={56} y={GROUND_Y + 1} w={8} h={2} f="#d8ccb0" />
      <R x={54} y={GROUND_Y + 4} w={10} h={2} f="#d8ccb0" />
      <R x={52} y={GROUND_Y + 8} w={12} h={2} f="#d8ccb0" />
      {flowers.map(([x, y, color]) => (
        <g key={`${x}-${y}`}>
          <R x={x} y={y + 1} w={1} h={2} f="#4f6b3a" />
          <R x={x - 1} y={y} w={3} h={1} f={color} />
        </g>
      ))}
    </g>
  );
}

/** Wide screens: a picket fence with a rose bush on the left, a stone well on the right. */
function SideGarden() {
  return (
    <g>
      <R x={-20} y={37} w={19} h={1} f="#e6dcc6" />
      <R x={-20} y={40} w={19} h={1} f="#e6dcc6" />
      {[-19, -15, -11, -7, -3].map((x) => (
        <g key={x}>
          <R x={x} y={35} w={2} h={9} f="#fbf6e6" />
          <R x={x + 1} y={36} w={1} h={8} f="#e6dcc6" />
        </g>
      ))}
      <R x={-16} y={39} w={9} h={5} f="#6a8a4c" />
      <R x={-14} y={37} w={5} h={2} f="#6a8a4c" />
      {[[-14, 38], [-11, 40], [-15, 42], [-9, 42]].map(([x, y]) => (
        <R key={`${x}-${y}`} x={x} y={y} w={2} h={1} f="#eaa6bb" />
      ))}
      {/* The well: thatched roof, posts, bucket, stone ring */}
      <R x={123} y={28} w={12} h={2} f="#c9a46a" />
      <R x={125} y={26} w={8} h={2} f="#d8b77c" />
      <R x={122} y={30} w={14} h={1} f="#8a6a3a" />
      <R x={124} y={31} w={1} h={7} f="#8c775a" />
      <R x={133} y={31} w={1} h={7} f="#8c775a" />
      <R x={129} y={31} w={1} h={3} f="#8c775a" />
      <R x={128} y={34} w={3} h={3} f="#8c5a3a" />
      <R x={123} y={38} w={12} h={6} f="#b8ae9c" />
      <R x={123} y={38} w={12} h={1} f="#d8ccb0" />
      {[[125, 40], [130, 40], [127, 42], [132, 42]].map(([x, y]) => (
        <R key={`${x}-${y}`} x={x} y={y} w={2} h={1} f="#96897a" />
      ))}
    </g>
  );
}

/** What shines at night, over the shade: the stars, the moon and the lamps in the two windows. */
function NightLights() {
  return (
    <g>
      {STARS.map(([x, y]) => (
        <g key={x} className="twinkle" style={{ animationDelay: `${-x * 0.13}s` }}>
          <R x={x} y={y} w={1} h={1} f="#fff7cf" />
        </g>
      ))}
      <R x={96} y={5} w={8} h={8} f="#f4f0dc" />
      <R x={95} y={6} w={10} h={6} f="#f4f0dc" />
      <R x={98} y={7} w={2} h={2} f="#d6d0b8" />
      {[47, 66].map((x) => (
        <g key={x}>
          <R x={x + 1} y={24} w={2} h={4} f="#ffdf80" />
          <R x={x + 4} y={24} w={2} h={4} f="#ffdf80" />
        </g>
      ))}
    </g>
  );
}

export function SceneBack({ hour }: SceneProps) {
  const phase = phaseFor(hour);
  const { shade } = SKIES[phase];
  return (
    <>
      <Sky phase={phase} />
      <Hills />
      <Tree />
      <Cottage />
      <Meadow />
      <SideGarden />
      {shade && (
        <>
          <rect x={LEFT} y={0} width={FULL_W} height={H} fill={shade} />
          <NightLights />
        </>
      )}
    </>
  );
}

/** The cat naps on the path while petals drift by; a butterfly visits by day. */
export function SceneFront({ hour }: SceneProps) {
  const petals: [number, number][] = [[-12, 40], [20, 34], [34, 44], [48, 38], [72, 46], [94, 40], [110, 47], [128, 36]];
  return (
    <g>
      <AnimatedSprite frames={CAT} fps={2} sequence={[0, 0, 0, 0, 0, 1, 0, 1]} x={66} y={44} />
      {petals.map(([x, y], index) => (
        <g key={x} className="petal" style={{ animationDelay: `${-index * 1.6}s` }}>
          <R x={x} y={y} w={2} h={1} f={index % 2 ? '#f7cdd8' : '#eaa6bb'} />
        </g>
      ))}
      {phaseFor(hour) !== 'night' && (
        <g className="butterfly">
          <g className="butterfly-wings">
            <R x={80} y={34} w={2} h={2} f="#8a6fd0" />
            <R x={83} y={34} w={2} h={2} f="#8a6fd0" />
            <R x={81} y={36} w={1} h={1} f="#c3b2ee" />
            <R x={83} y={36} w={1} h={1} f="#c3b2ee" />
          </g>
          <R x={82} y={34} w={1} h={3} f="#3b2f2a" />
        </g>
      )}
    </g>
  );
}

export const sceneLabel = 'The two heroes outside a cosy cottage in a flowery meadow';
