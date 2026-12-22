import { Moon, Sun, Sword } from 'pixelarticons/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  DRAGON_KO,
  FROST_FLAKE,
  FROST_FLAKE_OFF,
  GOBLIN_KO,
  GOLEM_KO,
  GUARD_BUCKET,
  GUARD_POT,
  KO_ANCHORS,
  KO_DUST,
  KO_FLAG,
  KO_STARS,
  KO_SWEAT,
  MYSTERY_BOSS,
  OGRE_KO,
  RAGE_FLAMES,
  RAGE_PAD,
  TOTEM_HEALING,
  TOTEM_SHIELD,
  TOTEM_WIND,
  TWIN_A_KO,
  TWIN_A_RAGE,
  TWIN_B_KO,
  TWIN_B_RAGE,
  WARD,
} from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { FROST_MAX, type Totem } from '../../constants/bosses';
import { CHARACTER_IDS, recipientsOf, spouseOf } from '../../constants/characters';
import { useActiveAvatar } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import type { BossId, CharacterId } from '../../types';
import { isToday, nightChanges, type NightChange } from '../../utils/bossNight';
import { shownHp, type BossFight } from '../../utils/bossRaid';
import { formatGold } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { avatarFrames, CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';
import { AnimatedSprite, PixelRects } from '../ui/pixel/PixelSprite';
import { Tooltip } from '../ui/Tooltip';
import { BOSS_SPRITES, BossFace, frostedOf, tintOf, TWIN_SPRITES } from './BossArt';
import { ARENA_H, ARENA_W, BossLair, Light } from './BossLair';
import type { ReplayFrame } from './useBossReplay';

// The Boss screen's arena (v1.11): the two heroes on the left, the boss towering on the right, its strength drawn around
// it (frost, the Dragon's shield, the twins' bubble and heal, totems, guards) with a short tooltip on tap or hover. A
// HUD above it (never over the scene): the boss's HP and the party's damage this week. Replayed hits make the hero lunge, the arena shake, sparks
// fly and the damage pop up; a night passing is played too (dusk, what it did to the boss, morning); a beaten boss collapses.

const BOSS_FEET = 99;
/** With a boss here, the stage starts this far down: the wall above its head is left out, so the HUD's height costs little. */
const STAGE_TOP = 16;
/** Where a height in the arena is on the stage with a boss, for what's laid over it. */
const stageY = (y: number) => `${((y - STAGE_TOP) / (ARENA_H - STAGE_TOP)) * 100}%`;
/** Where each boss stands (its middle; feet on BOSS_FEET), far enough right that its totems or guards have room. */
const BOSS_CX: Record<Exclude<BossId, 'twins'>, number> = { golem: 90, dragon: 88, ogre: 93, goblin: 98 };
/** The heroes: the husband in the back row, the wife in front. */
const HEROES: Record<CharacterId, { x: number; feet: number }> = { husband: { x: 8, feet: 88 }, wife: { x: 23, feet: 101 } };
const TOTEMS: Record<Totem, Sprite> = { healing: TOTEM_HEALING, wind: TOTEM_WIND, shield: TOTEM_SHIELD };
const guardSprite = (index: number): Sprite => (index % 2 ? GUARD_BUCKET : GUARD_POT);
const TOTEM_GLOW: Record<Totem, string> = { healing: '#a6c23a', wind: '#6fd6ff', shield: '#f7c548' };
const EPSILON = 1e-6;
/** A light inside a boss, on its sprite. */
const LIFE: Partial<Record<BossId, { x: number; y: number; r: number; color: string }>> = {
  golem: { x: 32, y: 43, r: 12, color: '#6fd6ff' },
  dragon: { x: 37, y: 25, r: 13, color: '#ff9a3c' },
};

type Box = { x: number; y: number; w: number; h: number };

function place(sprite: Sprite, cx: number, feet = BOSS_FEET): Box {
  const w = sprite[0].length;
  const h = sprite.length;
  return { x: Math.round(cx - w / 2), y: feet - h, w, h };
}
const bossPlace = (boss: Exclude<BossId, 'twins'>) => place(BOSS_SPRITES[boss], BOSS_CX[boss]);
const TWIN_FEET = { sulan: 101, bulan: 94 };
/** Each twin's colour, for its name tag and its HUD label (light enough to read on the dark HUD). */
const TWIN_COLOR = { sulan: '#a6c23a', bulan: '#c39bf0' };
const twinBoxes = () => ({ sulan: place(TWIN_SPRITES[0], 70, TWIN_FEET.sulan), bulan: place(TWIN_SPRITES[1], 107, TWIN_FEET.bulan) });
/** The Ogre's totems: a row in front of it, well clear of the heroes. */
const totemBox = (index: number) => place(TOTEM_HEALING, 60 + index * 13, 102);
/** The Goblin's guards: a wall in front of it in two ranks, every other one a step back, so four stand without crowding. */
const guardBox = (index: number) => place(guardSprite(index), 66 + index * 15, index % 2 ? 100 : 103);
const heroBox = (id: CharacterId): Box => ({ x: HEROES[id].x, y: HEROES[id].feet - 17, w: 16, h: 17 });
/** The Dragon's shield, raised in front of it at the height of the hero it faces. */
const wardBox = (faces: CharacterId): Box => ({ x: 48, y: HEROES[faces].feet - 21, w: WARD[0].length, h: WARD.length });

/** Where a boss stands (the twins: both). */
export function bossBox(boss: BossId): Box {
  if (boss === 'twins') {
    const { sulan, bulan } = twinBoxes();
    return { x: sulan.x, y: bulan.y, w: bulan.x + bulan.w - sulan.x, h: sulan.y + sulan.h - bulan.y };
  }
  return bossPlace(boss);
}

/**
 * A standing boss with its idle bob. The bob is a CSS step animation on one drawing (not two sprite frames swapped by
 * React), so the hundreds of rects in a boss never re-render while it idles. Still with reduced motion or low graphics.
 */
function BossSprite({ sprite, box, offset = 0, fast = false }: { sprite: Sprite; box: Box; offset?: number; fast?: boolean }) {
  return (
    <g className="raid-fx raid-bob" style={{ animationDelay: offset ? `-${offset * 0.5}s` : undefined, animationDuration: fast ? '0.5s' : undefined }}>
      <PixelRects sprite={sprite} x={box.x} y={box.y} />
    </g>
  );
}

// --- The victory: a beaten boss, knocked out ------------------------------------------------------------------------

type KoKey = keyof typeof KO_ANCHORS;
const KO_SPRITES: Record<KoKey, Sprite> = { golem: GOLEM_KO, dragon: DRAGON_KO, twinA: TWIN_A_KO, twinB: TWIN_B_KO, ogre: OGRE_KO, goblin: GOBLIN_KO };
/** The knockback, then the dust settling before the white flag comes up. */
export const KO_KNOCK_MS = 600;
export const KO_FLAG_DELAY_MS = 400;
/** How long the whole entrance takes (knockback, landing, the flag popping up). */
export const KO_ENTRANCE_MS = KO_KNOCK_MS + KO_FLAG_DELAY_MS + 400;
/** A beaten boss crawling away once every reward card is turned over. */
export const KO_LEAVE_MS = 1600;

const stillMotion = () => prefersReducedMotion() || getQuality() === 'low';

/** Where a knocked-out pose lies: a few pixels back from where the boss stood, on the same floor, inside the arena. */
function koBox(key: KoKey, standing: Box, feet: number): Box {
  const sprite = KO_SPRITES[key];
  const w = sprite[0].length;
  const h = sprite.length;
  return { x: Math.max(0, Math.min(ARENA_W - w, Math.round(standing.x + standing.w / 2 + 3 - w / 2))), y: feet - h, w, h };
}

/** A small dust puff where the boss hits the ground (played once). */
function DustPuff({ x, y }: { x: number; y: number }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (frame >= KO_DUST.length) return;
    const id = window.setTimeout(() => setFrame((current) => current + 1), 110);
    return () => window.clearTimeout(id);
  }, [frame]);
  return frame < KO_DUST.length ? <PixelRects sprite={KO_DUST[frame]} x={x} y={y} /> : null;
}

/**
 * A beaten boss, humbled until both players have flipped their reward cards: slumped on the ground with dizzy eyes,
 * stars circling its head, a sweat drop and a little white flag of surrender. `entrance`: the win just happened, so it
 * flashes white and bounces back onto the ground (0–600 ms), lands in a puff of dust, and the flag pops up 400 ms later.
 * `leaving`: it crawls away. Loops stand still with reduced motion or low graphics.
 */
function KnockedOut({
  koKey,
  sprite,
  standing,
  feet,
  entrance,
  leaving,
  knockback = true,
  stars = true,
  sweat = true,
  flag = true,
}: {
  koKey: KoKey;
  /** The standing sprite (knocked back first). */
  sprite: Sprite;
  standing: Box;
  feet: number;
  entrance: boolean;
  leaving: boolean;
  knockback?: boolean;
  stars?: boolean;
  sweat?: boolean;
  flag?: boolean;
}) {
  // Fixed when it appears: the entrance plays once, even if the parent's flag clears halfway through.
  const [animated] = useState(() => entrance && !stillMotion());
  const [phase, setPhase] = useState<'knock' | 'down' | 'flag'>(() => (animated ? (knockback ? 'knock' : 'down') : 'flag'));
  useEffect(() => {
    if (!animated) return;
    const down = knockback ? KO_KNOCK_MS : 0;
    const ids = [window.setTimeout(() => setPhase('down'), down), window.setTimeout(() => setPhase('flag'), down + KO_FLAG_DELAY_MS)];
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === 'knock') {
    return (
      <g className="raid-fx raid-knockback">
        <PixelRects sprite={sprite} x={standing.x} y={standing.y} />
        <g className="raid-flash">
          <PixelRects sprite={tintOf(sprite, 'w')} x={standing.x} y={standing.y} />
        </g>
      </g>
    );
  }
  const box = koBox(koKey, standing, feet);
  const at = KO_ANCHORS[koKey];
  return (
    <g className={leaving ? 'raid-fx raid-crawl' : undefined}>
      <g className={animated && phase === 'down' ? 'raid-fx raid-settle' : undefined}>
        <PixelRects sprite={KO_SPRITES[koKey]} x={box.x} y={box.y} />
      </g>
      {/* The white flag, weakly raised in a hand (or stuck in the sack, in a puddle). */}
      {flag && phase === 'flag' && (
        <g className={animated ? 'raid-fx raid-flag-pop' : undefined}>
          <AnimatedSprite frames={KO_FLAG} fps={4} x={box.x + at.flag[0] - 1} y={box.y + at.flag[1] - (KO_FLAG[0].length - 1)} />
        </g>
      )}
      {animated && phase === 'down' && (
        <>
          <DustPuff x={box.x - 4} y={feet - KO_DUST[0].length + 1} />
          {box.w > 40 && <DustPuff x={box.x + box.w - 12} y={feet - KO_DUST[0].length + 1} />}
        </>
      )}
      {sweat && <AnimatedSprite frames={KO_SWEAT} fps={2} x={box.x + at.sweat[0]} y={box.y + at.sweat[1]} />}
      {stars && (
        <AnimatedSprite
          frames={KO_STARS}
          fps={6}
          x={box.x + at.head[0] - Math.floor(KO_STARS[0][0].length / 2)}
          y={box.y + at.head[1] - Math.floor(KO_STARS[0].length / 2)}
        />
      )}
    </g>
  );
}

/** A soft shadow on the floor, round like whoever stands on it. */
function Shadow({ cx, y, rx }: { cx: number; y: number; rx: number }) {
  return (
    <g fill="#000" opacity={0.38}>
      <rect x={cx - rx + 4} y={y - 2} width={rx * 2 - 8} height={1} />
      <rect x={cx - rx + 1} y={y - 1} width={rx * 2 - 2} height={1} />
      <rect x={cx - rx} y={y} width={rx * 2} height={1} />
      <rect x={cx - rx + 2} y={y + 1} width={rx * 2 - 4} height={1} />
      <rect x={cx - rx + 6} y={y + 2} width={rx * 2 - 12} height={1} />
    </g>
  );
}

/** Where a hit lands: a burst of light and sparks thrown off it (once). */
const SPARKS: [number, number][] = [[-15, -9], [-9, -16], [3, -18], [13, -11], [16, 2], [-17, 3], [8, 9], [-8, 10]];
function Impact({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="raid-fx raid-burst">
        <path d="M-1-13h2v9h-2zM-1 4h2v9h-2zM-13-1h9v2h-9zM4-1h9v2h-9zM-8-8h2v2h-2zM-6-6h2v2h-2zM6-8h2v2h-2zM4-6h2v2h-2zM-8 6h2v2h-2zM-6 4h2v2h-2zM6 6h2v2h-2zM4 4h2v2h-2z" fill="#ffd166" />
        <path d="M-4-4h8v8h-8zM-5-2h10v4h-10zM-2-5h4v10h-4z" fill="#fffbeb" />
      </g>
      {SPARKS.map(([dx, dy], index) => (
        <rect key={index} className="raid-spark" x={-1} y={-1} width={index % 2 ? 1 : 2} height={index % 2 ? 1 : 2} fill={index % 3 ? '#ffd166' : '#ff9a3c'} style={{ '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties} />
      ))}
    </g>
  );
}

/** A round pixel bubble (an ellipse's outline, and a pale fill), so it never reads as a selection box. */
function Bubble({ cx, cy, rx, ry, line, fill }: { cx: number; cy: number; rx: number; ry: number; line: string; fill: string }) {
  const rows: ReactNode[] = [];
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    const dy = (y + 0.5 - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const half = rx * Math.sqrt(1 - dy * dy);
    const x0 = Math.round(cx - half);
    const x1 = Math.round(cx + half);
    rows.push(<rect key={`f${y}`} x={x0} y={y} width={Math.max(1, x1 - x0)} height={1} fill={fill} opacity={0.22} />);
    rows.push(<rect key={`l${y}`} x={x0} y={y} width={1} height={1} fill={line} />);
    rows.push(<rect key={`r${y}`} x={x1 - 1} y={y} width={1} height={1} fill={line} />);
  }
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
    const dx = (x + 0.5 - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = ry * Math.sqrt(1 - dx * dx);
    rows.push(<rect key={`t${x}`} x={x} y={Math.round(cy - half)} width={1} height={1} fill={line} />);
    rows.push(<rect key={`b${x}`} x={x} y={Math.round(cy + half) - 1} width={1} height={1} fill={line} />);
  }
  return <g>{rows}</g>;
}

/** The two twins enraged: the last one standing. */
const RAGE_SPRITES = { twinA: TWIN_A_RAGE, twinB: TWIN_B_RAGE };

/**
 * The fire around an enraged twin, behind it: its light on the lair, then 4 frames of flames, each drawn once and shown in
 * turn by CSS (`.raid-flame`), so nothing re-renders while it burns. One still frame with reduced motion or low graphics.
 */
function RageFire({ box }: { box: Box }) {
  const cx = box.x + box.w / 2;
  return (
    <>
      <Light id="rage-light" cx={cx} cy={box.y + box.h / 2 - 4} rx={box.w * 0.95} ry={box.h * 0.95} color="#ff3b2f" opacity={0.45} flicker />
      <Light id="rage-floor" cx={cx} cy={box.y + box.h - 1} rx={box.w * 0.85} ry={6} color="#f39a3d" opacity={0.7} flicker />
      <g>
        {RAGE_FLAMES.map((flames, index) => (
          <g key={index} className="raid-flame" style={{ animationDelay: `${index * 0.14 - 0.56}s` }}>
            <PixelRects sprite={flames} x={box.x - RAGE_PAD.x} y={box.y - RAGE_PAD.top} />
          </g>
        ))}
      </g>
    </>
  );
}

function Plus({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g className="raid-fx raid-rise" style={{ animationDelay: `${delay}s` }}>
      <rect x={x} y={y - 2} width={1} height={5} fill="#5fa83a" />
      <rect x={x - 2} y={y} width={5} height={1} fill="#5fa83a" />
      <rect x={x} y={y} width={1} height={1} fill="#fff4d6" />
    </g>
  );
}

/** A small steel shield over a hero's head: the Dragon's shield faces them today. */
function ShieldMark({ id }: { id: CharacterId }) {
  const { x, y } = heroBox(id);
  const left = x + 4;
  const top = y - 11;
  return (
    <g className="raid-fx raid-float">
      <path d={`M${left} ${top}h9v5h-1v2h-1v1h-1v1h-3v-1h-1v-1h-1v-2h-1z`} fill="#140c16" />
      <path d={`M${left + 1} ${top + 1}h7v4h-1v2h-1v1h-3v-1h-1v-2h-1z`} fill="#bfc4cc" />
      <path d={`M${left + 2} ${top + 2}h5v3h-1v1h-1v1h-1v-1h-1v-1h-1z`} fill="#d8382f" />
      <rect x={left + 1} y={top + 1} width={3} height={1} fill="#f7f7f2" />
    </g>
  );
}

/**
 * The boss with its strength drawn around it; once beaten, knocked out (`entrance`: the win just happened; `leaving`:
 * it crawls away once every reward card is turned over).
 */
function BossFigure({
  boss,
  fight,
  beaten,
  entrance,
  leaving,
  frame,
}: {
  boss: BossId;
  fight: BossFight;
  beaten: boolean;
  entrance: boolean;
  leaving: boolean;
  frame: ReplayFrame | null;
}) {
  const hitKey = frame?.hit && !frame.hit.missed ? `hit-${frame.step}` : 'still';
  const struck = hitKey !== 'still';
  // The morning after a night: what's new drops in, a healed boss glows green, a frosted one blue.
  const dawn = frame?.night?.phase === 'dawn' ? frame.night.before : null;
  const healed = (from: number | undefined, to: number | undefined) => !!dawn && shownHp(to ?? 0) > shownHp(from ?? 0);
  const body = (sprite: Sprite, box: Box, offset = 0, fast = false, glow: string | null = null) => (
    <g key={hitKey} className={struck ? 'raid-fx raid-hit' : undefined}>
      <BossSprite sprite={sprite} box={box} offset={offset} fast={fast} />
      {struck && (
        <g className="raid-flash">
          <PixelRects sprite={tintOf(sprite, 'w')} x={box.x} y={box.y} />
        </g>
      )}
      {glow && (
        <g className="raid-nightglow">
          <PixelRects sprite={tintOf(sprite, glow)} x={box.x} y={box.y} />
        </g>
      )}
    </g>
  );

  if (boss === 'twins') {
    const { sulan, bulan } = twinBoxes();
    if (beaten) {
      // Both melt into puddles, dizzy; one flag between them.
      return (
        <>
          <KnockedOut koKey="twinB" sprite={TWIN_SPRITES[1]} standing={bulan} feet={TWIN_FEET.bulan} entrance={entrance} leaving={leaving} knockback={false} sweat={false} />
          <KnockedOut koKey="twinA" sprite={TWIN_SPRITES[0]} standing={sulan} feet={TWIN_FEET.sulan} entrance={entrance} leaving={leaving} knockback={false} flag={false} />
        </>
      );
    }
    const a = fight.twins?.a ?? 0;
    const b = fight.twins?.b ?? 0;
    const both = a > EPSILON && b > EPSILON;
    const healTonight = both && !!fight.twinHeal;
    const shielded = both && !!fight.twinShield;
    const twin = (key: 'twinA' | 'twinB', sprite: Sprite, box: Box, feet: number, hp: number, offset: number, enraged: boolean, glow: string | null) =>
      hp <= EPSILON ? (
        // A twin that fell mid-fight: its puddle.
        <g opacity={0.7}>
          <PixelRects sprite={KO_SPRITES[key]} x={koBox(key, box, feet).x} y={koBox(key, box, feet).y} />
        </g>
      ) : (
        <>
          {enraged && <RageFire box={box} />}
          {body(enraged ? RAGE_SPRITES[key] : sprite, box, offset, enraged, glow)}
        </>
      );
    return (
      <>
        {healTonight && <Light id="twin-heal" cx={bulan.x + bulan.w / 2} cy={bulan.y + bulan.h / 2} rx={bulan.w * 0.85} ry={bulan.h * 0.85} color="#a6c23a" opacity={0.6} />}
        {twin('twinB', TWIN_SPRITES[1], bulan, TWIN_FEET.bulan, b, 1, b > EPSILON && a <= EPSILON, healed(dawn?.twins?.b, b) ? 'q' : null)}
        {twin('twinA', TWIN_SPRITES[0], sulan, TWIN_FEET.sulan, a, 0, a > EPSILON && b <= EPSILON, healed(dawn?.twins?.a, a) ? 'q' : null)}
        {shielded && (
          // Bulan's shield: a bubble around Sulan.
          <>
            <g className="raid-fx raid-glow">
              <Bubble cx={sulan.x + sulan.w / 2} cy={sulan.y + sulan.h / 2} rx={sulan.w / 2 + 5} ry={sulan.h / 2 + 4} line="#4a90b8" fill="#9fd3ea" />
            </g>
            <Bubble cx={sulan.x + sulan.w / 2} cy={sulan.y + sulan.h / 2} rx={sulan.w / 2 + 4} ry={sulan.h / 2 + 3} line="#d6f1fb" fill="#9fd3ea" />
          </>
        )}
        {healTonight && (
          <>
            <g className="raid-fx raid-glow">
              <Bubble cx={bulan.x + bulan.w / 2} cy={bulan.y + bulan.h / 2} rx={bulan.w / 2 + 4} ry={bulan.h / 2 + 3} line="#5fa83a" fill="#a6c23a" />
            </g>
            {[0, 1, 2, 3].map((index) => (
              <Plus key={index} x={bulan.x + 6 + index * 8} y={bulan.y - 2} delay={index * 0.4} />
            ))}
          </>
        )}
      </>
    );
  }

  const sprite = BOSS_SPRITES[boss];
  const box = bossPlace(boss);
  if (beaten) return <KnockedOut koKey={boss} sprite={sprite} standing={box} feet={BOSS_FEET} entrance={entrance} leaving={leaving} />;
  const frost = boss === 'golem' ? (fight.frost ?? 0) : 0;
  return (
    <>
      {boss === 'golem' && frost > 0 && (
        // Its frost aura, colder with each layer.
        <Light id="golem-frost" cx={box.x + box.w / 2} cy={box.y + box.h / 2} rx={box.w / 2 + 8} ry={box.h / 2 + 6} color="#6fd6ff" opacity={0.1 + 0.07 * frost} />
      )}
      {/* The Golem is encased in ice from the feet up, a fifth of it per frost layer. */}
      {body(frostedOf(sprite, frost), box, 0, false, dawn && (dawn.frost ?? 0) < frost ? '(' : healed(dawn?.hp, fight.hp) ? 'q' : null)}
      {/* What burns inside it: the Golem's heart, the Dragon's throat. */}
      {LIFE[boss] && (
        <g className="raid-fx raid-glow">
          <Light id="boss-life" cx={box.x + LIFE[boss]!.x} cy={box.y + LIFE[boss]!.y} rx={LIFE[boss]!.r} ry={LIFE[boss]!.r} color={LIFE[boss]!.color} opacity={0.7} />
        </g>
      )}
      {boss === 'golem' && (
        // Five snowflakes over its head, one lit per frost layer, on a dark strip (the moon is behind them).
        <g>
          <path d={`M${BOSS_CX.golem - 23} ${box.y - 11}h${FROST_MAX * 9 + 2}v11h-${FROST_MAX * 9 + 2}z`} fill="#0b1430" opacity={0.72} />
          {Array.from({ length: FROST_MAX }, (_, index) => (
            <PixelRects
              key={index}
              sprite={index < frost ? FROST_FLAKE : tintOf(FROST_FLAKE_OFF, 'δ')}
              x={BOSS_CX.golem - Math.floor((FROST_MAX * 9 - 2) / 2) + index * 9}
              y={box.y - 9}
            />
          ))}
        </g>
      )}
      {boss === 'dragon' && fight.shieldFaces && (
        <>
          <Light id="ward-light" cx={wardBox(fight.shieldFaces).x + 10} cy={wardBox(fight.shieldFaces).y + 11} rx={17} ry={18} color="#ff7a3c" opacity={0.5} />
          <g key={fight.shieldFaces} className={dawn ? 'raid-fx raid-drop' : undefined}>
            <g className="raid-fx raid-float">
              <PixelRects sprite={WARD} x={wardBox(fight.shieldFaces).x} y={wardBox(fight.shieldFaces).y} />
            </g>
          </g>
          <ShieldMark id={fight.shieldFaces} />
        </>
      )}
      {boss === 'ogre' &&
        (fight.totems ?? []).map((totem, index) => {
          const at = totemBox(index);
          return (
            <g key={totem} className={dawn && !dawn.totems?.includes(totem) ? 'raid-fx raid-sprout' : undefined}>
              <Shadow cx={at.x + at.w / 2} y={at.y + at.h - 1} rx={7} />
              <g className="raid-fx raid-glow" style={{ animationDelay: `${index * 0.4}s` }}>
                <Light id={`totem-${index}`} cx={at.x + at.w / 2} cy={at.y + 6} rx={11} ry={10} color={TOTEM_GLOW[totem]} opacity={0.7} />
              </g>
              <g className="raid-fx raid-float" style={{ animationDelay: `${index * 0.5}s` }}>
                <PixelRects sprite={TOTEMS[totem]} x={at.x} y={at.y} />
                {/* The oldest totem, the next to break, is cracked. */}
                {index === 0 && (
                  <>
                    <rect x={at.x + 6} y={at.y + 2} width={1} height={3} fill="#140c16" />
                    <rect x={at.x + 7} y={at.y + 5} width={1} height={3} fill="#140c16" />
                    <rect x={at.x + 6} y={at.y + 14} width={1} height={4} fill="#140c16" />
                  </>
                )}
              </g>
              {totem === 'healing' && [0, 1].map((spark) => <Plus key={spark} x={at.x + 3 + spark * 8} y={at.y - 2} delay={spark * 0.7 + index * 0.2} />)}
              {totem === 'wind' && (
                <g className="raid-fx raid-spin">
                  {[
                    [0, -9],
                    [7, -4],
                    [7, 4],
                    [0, 9],
                    [-7, 4],
                    [-7, -4],
                  ].map(([dx, dy], spot) => (
                    <rect key={spot} x={at.x + 7 + dx} y={at.y + 6 + dy} width={spot % 2 ? 1 : 2} height={1} fill="#d6f1fb" />
                  ))}
                </g>
              )}
              {totem === 'shield' && (
                <g className="raid-fx raid-glow" style={{ animationDelay: '0.3s' }}>
                  <Bubble cx={at.x + at.w / 2} cy={at.y + at.h / 2 - 2} rx={at.w / 2 + 2} ry={at.h / 2 + 1} line="#ffe28a" fill="#f7c548" />
                </g>
              )}
            </g>
          );
        })}
      {boss === 'goblin' &&
        // The back rank first, so the front one stands before it.
        (fight.guards ?? [])
          .map((guard, index) => ({ guard, index }))
          .sort((one, other) => (other.index % 2) - (one.index % 2))
          .map(({ guard, index }) => {
            const at = guardBox(index);
            const filled = Math.max(1, Math.round((guard.hp / guard.max) * 10));
            const left = at.x + 1;
            return (
              <g key={index} className={dawn && index >= (dawn.guards?.length ?? 0) ? 'raid-fx raid-drop' : undefined}>
                <Shadow cx={at.x + at.w / 2 - 1} y={at.y + at.h - 1} rx={8} />
                <g className="raid-fx raid-float" style={{ animationDelay: `${index * 0.3}s` }}>
                  <PixelRects sprite={guardSprite(index)} x={at.x} y={at.y} />
                </g>
                {/* Each guard's own HP bar. */}
                <rect x={left} y={at.y - 4} width={12} height={4} fill="#140c16" />
                <rect x={left + 1} y={at.y - 3} width={10} height={2} fill="#4a1e10" />
                <rect x={left + 1} y={at.y - 3} width={filled} height={1} fill="#ff3b2f" />
                <rect x={left + 1} y={at.y - 2} width={filled} height={1} fill="#a3121f" />
              </g>
            );
          })}
    </>
  );
}

/** An invisible tap/hover spot over the arena, explaining what's drawn there in a line. */
function Tip({ box, label, children }: { box: Box; label: string; children: ReactNode }) {
  return (
    <div
      className="absolute"
      style={{ left: `${(box.x / ARENA_W) * 100}%`, top: stageY(box.y), width: `${(box.w / ARENA_W) * 100}%`, height: `${(box.h / (ARENA_H - STAGE_TOP)) * 100}%` }}
    >
      <Tooltip
        wrapperClassName="block h-full w-full"
        triggerClassName="block h-full w-full"
        ariaLabel={label}
        align={box.x > ARENA_W / 2 ? 'right' : 'left'}
        label={<span className="sr-only">{label}</span>}
        content={children}
      />
    </div>
  );
}

function StrengthTips({ boss, fight, weakness }: { boss: BossId; fight: BossFight; weakness: string }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  if (boss === 'golem') {
    const box = bossPlace('golem');
    const frost = fight.frost ?? 0;
    return (
      <Tip box={{ ...box, y: box.y - 7, h: box.h + 7 }} label={t('boss.golem')}>
        {frost > 0 ? t('raid.tip.frost', { n: frost }) : t('raid.tip.frostClear')}
      </Tip>
    );
  }
  if (boss === 'dragon' && fight.shieldFaces) {
    const faces = fight.shieldFaces;
    return (
      <Tip box={wardBox(faces)} label={t('boss.dragon')}>
        {t('raid.tip.ward', { shielded: name(faces), exposed: name(spouseOf(faces)) })}
      </Tip>
    );
  }
  if (boss === 'twins') {
    const a = fight.twins?.a ?? 0;
    const b = fight.twins?.b ?? 0;
    const text =
      a <= EPSILON || b <= EPSILON
        ? t('raid.tip.twinsEnraged', { twin: t(a > EPSILON ? 'raid.twinA' : 'raid.twinB') })
        : fight.twinShield
          ? t('raid.tip.twinsShield')
          : fight.twinHeal
            ? t('raid.tip.twinsHeal')
            : t('raid.tip.twinsSplit');
    return (
      <Tip box={bossBox('twins')} label={t('boss.twins')}>
        {text}
      </Tip>
    );
  }
  if (boss === 'ogre') {
    return (
      <>
        {(fight.totems ?? []).map((totem, index) => (
          <Tip key={totem} box={totemBox(index)} label={t(`raid.totem.${totem}` as TranslationKey)}>
            <span className="block font-extrabold">{t(`raid.tip.totem${totem[0].toUpperCase()}${totem.slice(1)}` as TranslationKey)}</span>
            <span className="mt-1 block text-wood-700">{t('raid.tip.totemBreak')}</span>
          </Tip>
        ))}
      </>
    );
  }
  if (boss === 'goblin' && (fight.guards?.length ?? 0) > 0) {
    const boxes = (fight.guards ?? []).map((_, index) => guardBox(index));
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y)) - 5;
    const right = Math.max(...boxes.map((box) => box.x + box.w));
    const bottom = Math.max(...boxes.map((box) => box.y + box.h));
    return (
      <Tip box={{ x, y, w: right - x, h: bottom - y }} label={t('raid.guards')}>
        {t('raid.tip.guards', { weakness })}
      </Tip>
    );
  }
  return null;
}

/**
 * Sulan's and Bulan's names over their heads (over the puddle of one that has fallen), in each twin's colour, so they
 * can be told apart at a glance; the same colours name their HP bars in the HUD.
 */
function TwinNames({ fight }: { fight: BossFight }) {
  const { t } = useLanguage();
  const { sulan, bulan } = twinBoxes();
  const tags = [
    { id: 'sulan' as const, name: t('raid.twinA'), box: sulan, feet: TWIN_FEET.sulan, key: 'twinA' as const, hp: fight.twins?.a ?? 0, lift: fight.twinShield ? 5 : (fight.twins?.b ?? 0) <= EPSILON ? RAGE_PAD.top : 2 },
    { id: 'bulan' as const, name: t('raid.twinB'), box: bulan, feet: TWIN_FEET.bulan, key: 'twinB' as const, hp: fight.twins?.b ?? 0, lift: (fight.twins?.a ?? 0) <= EPSILON ? RAGE_PAD.top : 2 },
  ];
  return (
    <>
      {tags.map(({ id, name, box, feet, key, hp, lift }) => {
        const at = hp <= EPSILON ? koBox(key, box, feet) : box;
        return (
          <span
            key={id}
            aria-hidden
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full bg-[#140c16]/85 px-1 py-px text-xs font-extrabold uppercase leading-tight"
            style={{ left: `${((at.x + at.w / 2) / ARENA_W) * 100}%`, top: stageY(at.y - lift), color: TWIN_COLOR[id], boxShadow: `0 0 0 1px ${TWIN_COLOR[id]}` }}
          >
            {name}
          </span>
        );
      })}
    </>
  );
}

/**
 * An HP bar in tenths, red on black. A hit takes the red at once and leaves a pale trail that drains after it, so its size
 * can be read; a heal just fills it.
 */
function HpBar({ hp, max }: { hp: number; max: number }) {
  const width = `${Math.max(0, Math.min(100, (shownHp(hp) / shownHp(max)) * 100))}%`;
  return (
    <div className="relative h-3 w-full overflow-hidden bg-[#140c16] shadow-[0_0_0_1px_#140c16,0_0_0_2px_#8a6430]">
      <div className="absolute inset-y-px left-px bg-[#ffd98c] transition-[width] delay-300 duration-700" style={{ width }} />
      <div className="absolute inset-y-px left-px bg-[linear-gradient(#ff8a7a_0_20%,#e8352c_20%_60%,#a3121f_60%)] transition-[width] duration-200" style={{ width }} />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_calc(10%-1px),rgb(20_12_22/0.55)_calc(10%-1px)_10%)]" />
    </div>
  );
}

function HpNumbers({ hp, max }: { hp: number; max: number }) {
  return (
    <span className="ml-auto shrink-0 font-arcade text-[11px] text-[#fffbeb]">
      {formatGold(shownHp(hp))}/{formatGold(shownHp(max))}
    </span>
  );
}

/** A player's plate in the HUD: who they are and the damage they dealt this week. */
function PartyPlate({ id, damage }: { id: CharacterId; damage: number }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  return (
    <div className="flex min-w-0 items-center gap-1.5 bg-[#140c16]/85 px-1.5 py-0.5 shadow-[0_0_0_1px_#4a3218]">
      <CharacterAvatar id={id} scale={1} framed={false} />
      <p className="flex min-w-0 flex-1 items-center justify-between gap-1.5 text-sm font-extrabold uppercase leading-tight text-[#fffbeb]">
        <span className="truncate">{name(id)}</span>
        <span className="flex shrink-0 items-center gap-0.5 text-[#ffd700]">
          <Icon as={Sword} size={12} />
          <span className="sr-only">{t('raid.damageDealt')}:</span>
          <span className="font-arcade text-[11px]">{formatGold(damage)}</span>
        </span>
      </p>
    </div>
  );
}

/** The HUD: the boss across the top (its face, name, level and HP; the twins one bar each), then both players' damage. */
function Hud({ boss, fight, level }: { boss: BossId; fight: BossFight; level?: number }) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5 px-1 pb-2 pt-1">
      <div className="flex items-center gap-2.5 bg-[#140c16]/85 py-1.5 pl-1.5 pr-2.5 shadow-[0_0_0_1px_#140c16,0_0_0_2px_#8a6430]">
        {/* Its portrait. */}
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center bg-[radial-gradient(circle,#5a2418,#1c0f14)] shadow-[inset_0_0_0_1px_#8a6430] sm:h-12 sm:w-12">
          <BossFace boss={boss} />
        </span>
        <div className="min-w-0 flex-1 space-y-1 pb-0.5">
          <div className="flex items-center gap-1.5 text-base font-extrabold uppercase leading-tight">
            <span className="truncate text-[#ffd700]">{t(`boss.${boss}` as TranslationKey)}</span>
            {level && <span className="shrink-0 bg-[#a3121f] px-1 text-sm leading-tight text-[#fffbeb]">{t('raid.level', { level })}</span>}
            {!fight.twins && <HpNumbers hp={fight.hp} max={fight.maxHp} />}
          </div>
          {fight.twins ? (
            <div className="grid grid-cols-2 gap-3">
              {(['sulan', 'bulan'] as const).map((id) => (
                <div key={id} className="min-w-0 space-y-1">
                  <p className="flex items-baseline gap-1 text-sm font-extrabold uppercase leading-none" style={{ color: TWIN_COLOR[id] }}>
                    <span className="truncate">{t(id === 'sulan' ? 'raid.twinA' : 'raid.twinB')}</span>
                    <HpNumbers hp={fight.twins![id === 'sulan' ? 'a' : 'b']} max={fight.twins!.max} />
                  </p>
                  <HpBar hp={fight.twins![id === 'sulan' ? 'a' : 'b']} max={fight.twins!.max} />
                </div>
              ))}
            </div>
          ) : (
            <HpBar hp={fight.hp} max={fight.maxHp} />
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {CHARACTER_IDS.map((id) => (
          <PartyPlate key={id} id={id} damage={fight.damageBy[id]} />
        ))}
      </div>
    </div>
  );
}

/** What a night did to the boss, a line each, then what the twins do today, over the darkened arena. */
function NightCaption({ boss, before, after }: { boss: BossId; before: BossFight; after: BossFight }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  const all = nightChanges(before, after);
  const changes = all.filter((change) => !isToday(change));
  const today = all.filter(isToday);
  const line = (change: NightChange): string => {
    switch (change.kind) {
      case 'heal':
        return t('raid.night.heal', { who: t((change.who === 'boss' ? `boss.${boss}` : change.who === 'sulan' ? 'raid.twinA' : 'raid.twinB') as TranslationKey), hp: change.hp });
      case 'shield':
        return t('raid.night.shield', { name: name(change.faces) });
      case 'totem':
        return t('raid.night.totem', { totem: t(`raid.totem.${change.totem}` as TranslationKey) });
      case 'guards':
        return t('raid.night.guards', { count: change.count });
      default:
        return t(`raid.night.${change.kind}` as TranslationKey);
    }
  };
  return (
    <div className="raid-banner-in pointer-events-none absolute left-2 top-2 max-w-[48%] space-y-1 bg-[#0a1024]/90 px-2.5 py-1.5 shadow-[0_0_0_1px_#0a1024,0_0_0_2px_#6f8fd0]" style={{ animationDelay: '0.1s' }} role="status">
      {(changes.length > 0 || today.length === 0) && (
        <p className="flex items-center gap-1 text-base font-extrabold uppercase leading-tight text-[#cfe0ff]">
          <Icon as={Moon} size={12} />
          {t('raid.night.title')}
        </p>
      )}
      {changes.map((change, index) => (
        <p key={index} className={`text-base font-bold leading-tight ${change.kind === 'heal' ? 'text-[#c4e05a]' : 'text-[#fffbeb]'}`}>
          {line(change)}
        </p>
      ))}
      {all.length === 0 && <p className="text-base font-bold leading-tight text-[#fffbeb]">{t('raid.night.nothing')}</p>}
      {today.length > 0 && (
        <p className={`flex items-center gap-1 text-base font-extrabold uppercase leading-tight text-[#ffd98c] ${changes.length > 0 ? 'pt-1' : ''}`}>
          <Icon as={Sun} size={12} />
          {t('raid.night.today')}
        </p>
      )}
      {today.map((change) => (
        <p key={change.kind} className="text-base font-bold leading-tight text-[#fffbeb]">
          {line(change)}
        </p>
      ))}
    </div>
  );
}

export interface ArenaProps {
  /** The boss fighting this week (null: an empty arena). */
  boss: BossId | null;
  /** Who comes next, shown as a shadow in an empty arena. */
  next?: BossId | null;
  fight?: BossFight | null;
  level?: number;
  beaten: boolean;
  /** The win just happened: the boss is knocked back onto the ground (once). */
  entrance?: boolean;
  /** Every reward card is turned over: the beaten boss crawls away. */
  leaving?: boolean;
  frame: ReplayFrame | null;
  weakness?: string;
  /** Overlaid on the arena (an empty arena's caption, or the victory banner). */
  children?: ReactNode;
}

/**
 * The arena: lair, heroes and boss in one pixel stage (scaled to the width, mobile first), with the HUD, the replay's
 * damage numbers and the strength tooltips laid over it.
 */
export function BossArena({ boss, next, fight, level, beaten, entrance = false, leaving = false, frame, weakness = '', children }: ArenaProps) {
  const { t } = useLanguage();
  const husbandAvatar = useActiveAvatar('husband');
  const wifeAvatar = useActiveAvatar('wife');
  const avatars = { husband: husbandAvatar, wife: wifeAvatar };
  const attackers = frame?.attacker ? recipientsOf(frame.attacker) : [];
  const box = boss ? bossBox(boss) : null;
  const night = frame?.night;
  // A hit that lands shakes the whole arena, once. Frames only come when motion is on.
  const stage = useRef<SVGSVGElement>(null);
  const landed = frame?.hit && !frame.hit.missed ? frame.step : null;
  useEffect(() => {
    if (landed === null) return;
    stage.current?.animate?.(
      [[0, 0], [-4, 2], [4, -2], [-3, -1], [2, 1], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px) scale(1.02)` })),
      { duration: 280, delay: 90, easing: 'steps(6)' },
    );
  }, [landed]);

  return (
    <>
      {boss && fight && <Hud boss={boss} fight={fight} level={level} />}
      <div className="relative w-full overflow-hidden">
        <svg ref={stage} viewBox={boss ? `0 ${STAGE_TOP} ${ARENA_W} ${ARENA_H - STAGE_TOP}` : `0 0 ${ARENA_W} ${ARENA_H}`} className="pixelated block h-auto w-full" shapeRendering="crispEdges" role="img" aria-label={boss ? t(`boss.${boss}` as TranslationKey) : t('raid.title')}>
          <BossLair lair={boss ?? 'empty'} />
          {/* Shadows on the floor */}
          {CHARACTER_IDS.map((id) => (
            <Shadow key={id} cx={HEROES[id].x + 8} y={HEROES[id].feet - 1} rx={8} />
          ))}
          {boss === 'twins' && !leaving
            ? Object.entries(twinBoxes()).map(([id, twin]) => <Shadow key={id} cx={twin.x + twin.w / 2} y={twin.y + twin.h - 1} rx={twin.w / 2 + 1} />)
            : box && !leaving && <Shadow cx={box.x + box.w / 2} y={BOSS_FEET - 1} rx={Math.round(box.w / 2) - 2} />}
          {!boss && next && (
            // Who comes next, still unknown: the same hooded shape with burning eyes for every boss.
            <g opacity={0.95}>
              <BossSprite sprite={MYSTERY_BOSS} box={place(MYSTERY_BOSS, 92)} />
            </g>
          )}
          {boss && fight && <BossFigure boss={boss} fight={fight} beaten={beaten} entrance={entrance} leaving={leaving} frame={frame} />}
          {/* The heroes, back row first; the one who struck lunges at the boss. */}
          {CHARACTER_IDS.map((id) => {
            const hero = heroBox(id);
            const lunging = attackers.includes(id) && frame?.hit;
            return (
              <g key={`${id}-${lunging ? frame?.step : 'idle'}`} className={lunging ? 'raid-fx raid-lunge' : undefined}>
                <AnimatedSprite frames={avatarFrames(id, avatars[id])} fps={4} sequence={id === 'husband' ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 1] : [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]} x={hero.x} y={hero.y} />
              </g>
            );
          })}
          {/* The blow: a slash across the boss, a burst where it lands. */}
          {box && frame?.hit && !frame.hit.missed && (
            <g key={`slash-${frame.step}`}>
              <g className="raid-flash">
                {Array.from({ length: 24 }, (_, index) => (
                  <rect key={index} x={box.x + box.w / 2 - 14 + index} y={box.y + box.h / 3 - 4 + index} width={index > 5 && index < 18 ? 4 : 2} height={1} fill={index % 6 === 5 ? '#ffd166' : '#fffbeb'} />
                ))}
              </g>
              <Impact x={box.x + box.w / 2 - 2} y={box.y + box.h / 3 + 8} />
            </g>
          )}
        </svg>

        {/* A night passing: the dark comes down, a moon crosses it, morning. */}
        {night && (
          <div key={`night-${frame.step}`} aria-hidden className="raid-night pointer-events-none absolute inset-0 overflow-hidden">
            <span className="raid-moon absolute left-0 top-[8%]">
              <svg viewBox="0 0 14 14" width={42} height={42} shapeRendering="crispEdges" className="pixelated">
                <path d="M4 0h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1h-6v-1h-2v-1h-1v-2h-1v-6h1v-2h1v-1h2z" fill="#f3fbff" />
                <path d="M8 3h2v2h-2zM4 6h3v3h-3zM9 9h2v1h-2z" fill="#c3d8ea" />
              </svg>
            </span>
          </div>
        )}

        {boss === 'twins' && fight && !beaten && <TwinNames fight={fight} />}

        {/* The replayed hit's damage, popping over the boss */}
        {box && frame?.hit && (
          <span
            key={`dmg-${frame.step}`}
            // Numbers in the pixel font; "Missed!" in the regular one (the pixel font has no Vietnamese letters).
            className={`raid-dmg pointer-events-none absolute leading-none [text-shadow:0_2px_0_#140c16,2px_0_0_#140c16,-2px_0_0_#140c16,0_-2px_0_#140c16] ${frame.hit.missed ? 'text-xl font-extrabold uppercase text-[#a0a8b0]' : 'font-arcade text-xl text-[#ffd700]'}`}
            style={{ left: `${((box.x + box.w / 2) / ARENA_W) * 100}%`, top: stageY(box.y + 4) }}
          >
            {frame.hit.missed ? t('raid.miss') : `-${formatGold(frame.hit.damage)}`}
          </span>
        )}

        {boss && fight && night?.phase === 'dawn' && <NightCaption boss={boss} before={night.before} after={fight} />}

        {boss && fight && !beaten && !frame && (
          <div className="absolute inset-0">
            <StrengthTips boss={boss} fight={fight} weakness={weakness} />
          </div>
        )}
        {children}
      </div>
    </>
  );
}
