import { Sword } from 'pixelarticons/react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  DRAGON_KO,
  FROST_FLAKE,
  FROST_FLAKE_OFF,
  GOBLIN_KO,
  GOLEM_KO,
  GUARD,
  KO_ANCHORS,
  KO_DUST,
  KO_FLAG,
  KO_STARS,
  KO_SWEAT,
  MYSTERY_BOSS,
  OGRE_KO,
  TOTEM_HEALING,
  TOTEM_SHIELD,
  TOTEM_WIND,
  TWIN_A_KO,
  TWIN_B_KO,
  WARD,
} from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { FROST_MAX, TWIN_HEAL_DAYS, type Totem } from '../../constants/bosses';
import { CHARACTER_IDS, recipientsOf, spouseOf } from '../../constants/characters';
import { useActiveAvatar } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import { getQuality, prefersReducedMotion } from '../../hooks/useQuality';
import type { BossId, CharacterId } from '../../types';
import { shownHp, type BossFight } from '../../utils/bossRaid';
import { formatGold, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { avatarFrames, CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';
import { AnimatedSprite, PixelRects } from '../ui/pixel/PixelSprite';
import { Tooltip } from '../ui/Tooltip';
import { BOSS_SPRITES, frostedOf, tintOf, TWIN_SPRITES } from './BossArt';
import { ARENA_H, ARENA_W, BossLair, Light } from './BossLair';
import type { ReplayFrame } from './useBossReplay';

// The Boss screen's arena (v1.11): the two heroes on the left, the boss towering on the right, its strength drawn around
// it (frost, the Dragon's shield, the twins' bubble and heal, totems, guards) with a short tooltip on tap or hover. A
// HUD on top: the party's damage this week and the boss's HP. Replayed hits make the hero lunge, the boss flash and
// shake, and the damage pop up; a beaten boss collapses.

const BOSS_FEET = 99;
/** Where each boss stands (its middle; feet on BOSS_FEET), far enough right that its totems or guards have room. */
const BOSS_CX: Record<Exclude<BossId, 'twins'>, number> = { golem: 90, dragon: 88, ogre: 93, goblin: 98 };
/** The heroes: the husband in the back row, the wife in front. */
const HEROES: Record<CharacterId, { x: number; feet: number }> = { husband: { x: 8, feet: 88 }, wife: { x: 23, feet: 101 } };
const TOTEMS: Record<Totem, Sprite> = { healing: TOTEM_HEALING, wind: TOTEM_WIND, shield: TOTEM_SHIELD };
const TOTEM_GLOW: Record<Totem, string> = { healing: '#a6c23a', wind: '#6fd6ff', shield: '#f7c548' };
const EPSILON = 1e-6;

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
/** The Goblin's guards: a row in front of it, a wall between it and the heroes. */
const guardBox = (index: number) => place(GUARD, 60 + index * 12, 103);
const heroBox = (id: CharacterId): Box => ({ x: HEROES[id].x, y: HEROES[id].feet - 17, w: 16, h: 17 });
/** The Dragon's shield, raised in front of it at the height of the hero it faces. */
const wardBox = (faces: CharacterId): Box => ({ x: 51, y: HEROES[faces].feet - 19, w: WARD[0].length, h: WARD.length });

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
function BossSprite({ sprite, box, offset = 0 }: { sprite: Sprite; box: Box; offset?: number }) {
  return (
    <g className="raid-fx raid-bob" style={offset ? { animationDelay: `-${offset * 0.5}s` } : undefined}>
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

/** A rounded pixel blob (three stacked bands), so a glow reads round. */
function Blob({ box, color, opacity }: { box: Box; color: string; opacity: number }) {
  const { x, y, w, h } = box;
  return (
    <g fill={color} opacity={opacity}>
      <rect x={x + 3} y={y} width={w - 6} height={h} />
      <rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} />
      <rect x={x} y={y + 3} width={w} height={h - 6} />
    </g>
  );
}

function Glow({ box, color, pad = 2, opacity = 0.3 }: { box: Box; color: string; pad?: number; opacity?: number }) {
  return (
    <g className="raid-fx raid-glow">
      <Blob box={{ x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 }} color={color} opacity={opacity} />
    </g>
  );
}

function Ring({ box, color }: { box: Box; color: string }) {
  const { x, y, w, h } = box;
  return (
    <g fill={color}>
      <rect x={x + 2} y={y} width={w - 4} height={1} />
      <rect x={x + 2} y={y + h - 1} width={w - 4} height={1} />
      <rect x={x} y={y + 2} width={1} height={h - 4} />
      <rect x={x + w - 1} y={y + 2} width={1} height={h - 4} />
      <rect x={x + 1} y={y + 1} width={1} height={1} />
      <rect x={x + w - 2} y={y + 1} width={1} height={1} />
      <rect x={x + 1} y={y + h - 2} width={1} height={1} />
      <rect x={x + w - 2} y={y + h - 2} width={1} height={1} />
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

function Plus({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g className="raid-fx raid-rise" style={{ animationDelay: `${delay}s` }}>
      <rect x={x} y={y - 2} width={1} height={5} fill="#5fa83a" />
      <rect x={x - 2} y={y} width={5} height={1} fill="#5fa83a" />
      <rect x={x} y={y} width={1} height={1} fill="#fff4d6" />
    </g>
  );
}

/** A small shield over a hero's head: the Dragon's shield faces them today. */
function ShieldMark({ id }: { id: CharacterId }) {
  const { x, y } = heroBox(id);
  const left = x + 5;
  const top = y - 9;
  return (
    <g className="raid-fx raid-float">
      <rect x={left} y={top} width={6} height={4} fill="#ff3b2f" />
      <rect x={left + 1} y={top + 4} width={4} height={2} fill="#ff3b2f" />
      <rect x={left + 2} y={top + 6} width={2} height={1} fill="#ff3b2f" />
      <rect x={left + 1} y={top + 1} width={1} height={2} fill="#ffe28a" />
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
  day,
  beaten,
  entrance,
  leaving,
  frame,
}: {
  boss: BossId;
  fight: BossFight;
  day: string;
  beaten: boolean;
  entrance: boolean;
  leaving: boolean;
  frame: ReplayFrame | null;
}) {
  const hitKey = frame?.hit && !frame.hit.missed ? `hit-${frame.step}` : 'still';
  const struck = hitKey !== 'still';
  const body = (sprite: Sprite, box: Box, offset = 0) => (
    <g key={hitKey} className={struck ? 'raid-fx raid-hit' : undefined}>
      <BossSprite sprite={sprite} box={box} offset={offset} />
      {struck && (
        <g className="raid-flash">
          <PixelRects sprite={tintOf(sprite, 'w')} x={box.x} y={box.y} />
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
    const healTonight = both && TWIN_HEAL_DAYS.includes(parseDateKey(day).getDay());
    const shielded = both && !!fight.twinShield;
    const twin = (key: KoKey, sprite: Sprite, box: Box, feet: number, hp: number, offset: number, enraged: boolean) =>
      hp <= EPSILON ? (
        // A twin that fell mid-fight: its puddle.
        <g opacity={0.7}>
          <PixelRects sprite={KO_SPRITES[key]} x={koBox(key, box, feet).x} y={koBox(key, box, feet).y} />
        </g>
      ) : (
        <>
          {enraged && <Glow box={box} color="#ff3b2f" pad={3} opacity={0.4} />}
          <g className={enraged ? 'raid-fx raid-shake' : undefined}>{body(sprite, box, offset)}</g>
        </>
      );
    return (
      <>
        {healTonight && <Glow box={bulan} color="#a6c23a" pad={3} opacity={0.35} />}
        {twin('twinB', TWIN_SPRITES[1], bulan, TWIN_FEET.bulan, b, 1, b > EPSILON && a <= EPSILON)}
        {twin('twinA', TWIN_SPRITES[0], sulan, TWIN_FEET.sulan, a, 0, a > EPSILON && b <= EPSILON)}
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
      {body(frostedOf(sprite, frost), box)}
      {boss === 'golem' && (
        // Five snowflakes over its head, one lit per frost layer.
        <g>
          {Array.from({ length: FROST_MAX }, (_, index) => (
            <PixelRects
              key={index}
              sprite={index < frost ? FROST_FLAKE : FROST_FLAKE_OFF}
              x={BOSS_CX.golem - Math.floor((FROST_MAX * 9 - 2) / 2) + index * 9}
              y={box.y - 9}
            />
          ))}
        </g>
      )}
      {boss === 'dragon' && fight.shieldFaces && (
        <>
          <Glow box={wardBox(fight.shieldFaces)} color="#ff3b2f" pad={2} opacity={0.35} />
          <g className="raid-fx raid-float">
            <PixelRects sprite={WARD} x={wardBox(fight.shieldFaces).x} y={wardBox(fight.shieldFaces).y} />
          </g>
          <ShieldMark id={fight.shieldFaces} />
        </>
      )}
      {boss === 'ogre' &&
        (fight.totems ?? []).map((totem, index) => {
          const at = totemBox(index);
          return (
            <g key={totem}>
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
                  <Ring box={{ x: at.x - 2, y: at.y - 2, w: at.w + 4, h: 16 }} color="#ffe28a" />
                </g>
              )}
            </g>
          );
        })}
      {boss === 'goblin' &&
        (fight.guards ?? []).map((guard, index) => {
          const at = guardBox(index);
          const filled = Math.max(1, Math.round((guard.hp / guard.max) * 9));
          const left = at.x + 4;
          return (
            <g key={index}>
              <g className="raid-fx raid-float" style={{ animationDelay: `${index * 0.3}s` }}>
                <PixelRects sprite={GUARD} x={at.x} y={at.y} />
              </g>
              {/* Each guard's own HP bar. */}
              <rect x={left} y={at.y - 5} width={11} height={4} fill="#140c16" />
              <rect x={left + 1} y={at.y - 4} width={9} height={2} fill="#4a1e10" />
              <rect x={left + 1} y={at.y - 4} width={filled} height={2} fill="#ff3b2f" />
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
      style={{ left: `${(box.x / ARENA_W) * 100}%`, top: `${(box.y / ARENA_H) * 100}%`, width: `${(box.w / ARENA_W) * 100}%`, height: `${(box.h / ARENA_H) * 100}%` }}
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

function StrengthTips({ boss, fight, day, weakness }: { boss: BossId; fight: BossFight; day: string; weakness: string }) {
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
          : TWIN_HEAL_DAYS.includes(parseDateKey(day).getDay())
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
    { id: 'sulan' as const, name: t('raid.twinA'), box: sulan, feet: TWIN_FEET.sulan, key: 'twinA' as const, hp: fight.twins?.a ?? 0, lift: fight.twinShield ? 5 : 2 },
    { id: 'bulan' as const, name: t('raid.twinB'), box: bulan, feet: TWIN_FEET.bulan, key: 'twinB' as const, hp: fight.twins?.b ?? 0, lift: 2 },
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
            style={{ left: `${((at.x + at.w / 2) / ARENA_W) * 100}%`, top: `${((at.y - lift) / ARENA_H) * 100}%`, color: TWIN_COLOR[id], boxShadow: `0 0 0 1px ${TWIN_COLOR[id]}` }}
          >
            {name}
          </span>
        );
      })}
    </>
  );
}

/** An HP bar for the HUD, red on black, with its numbers. */
function HudBar({ label, labelColor, hp, max }: { label?: string; labelColor?: string; hp: number; max: number }) {
  const shown = shownHp(hp);
  const total = shownHp(max);
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between gap-1 text-xs font-extrabold uppercase leading-tight text-[#fffbeb]">
        {label && (
          <span className="truncate" style={labelColor ? { color: labelColor } : undefined}>
            {label}
          </span>
        )}
        <span className="ml-auto shrink-0 font-arcade text-[11px]">
          {formatGold(shown)}/{formatGold(total)}
        </span>
      </div>
      <div className="mt-0.5 h-2 w-full bg-[#140c16] p-px shadow-[0_0_0_1px_#4a1e10]">
        <div className="h-full bg-gradient-to-b from-[#ff3b2f] to-[#a3121f] transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, (shown / total) * 100))}%` }} />
      </div>
    </div>
  );
}

/** A player's plate in the HUD: who they are and the damage they dealt this week. */
function PartyPlate({ id, damage }: { id: CharacterId; damage: number }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  return (
    <div className="flex items-center gap-1.5 bg-[#140c16]/80 px-1 py-0.5 shadow-[0_0_0_1px_#3a2208]">
      <CharacterAvatar id={id} scale={1} framed={false} />
      <p className="flex min-w-0 flex-1 items-center justify-between gap-1 text-xs font-extrabold uppercase leading-tight text-[#fffbeb]">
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

export interface ArenaProps {
  /** The boss fighting this week (null: an empty arena). */
  boss: BossId | null;
  /** Who comes next, shown as a shadow in an empty arena. */
  next?: BossId | null;
  fight?: BossFight | null;
  level?: number;
  day: string;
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
export function BossArena({ boss, next, fight, level, day, beaten, entrance = false, leaving = false, frame, weakness = '', children }: ArenaProps) {
  const { t } = useLanguage();
  const husbandAvatar = useActiveAvatar('husband');
  const wifeAvatar = useActiveAvatar('wife');
  const avatars = { husband: husbandAvatar, wife: wifeAvatar };
  const attackers = frame?.attacker ? recipientsOf(frame.attacker) : [];
  const damage = fight?.damageBy ?? { husband: 0, wife: 0 };
  const box = boss ? bossBox(boss) : null;

  return (
    <div className="relative w-full overflow-hidden">
      <svg viewBox={`0 0 ${ARENA_W} ${ARENA_H}`} className="pixelated block h-auto w-full" shapeRendering="crispEdges" role="img" aria-label={boss ? t(`boss.${boss}` as TranslationKey) : t('raid.title')}>
        <BossLair lair={boss ?? 'empty'} />
        {/* Shadows on the floor */}
        {CHARACTER_IDS.map((id) => (
          <rect key={id} x={HEROES[id].x + 1} y={HEROES[id].feet - 1} width={14} height={2} fill="#000" opacity={0.35} />
        ))}
        {box && !leaving && <rect x={box.x + 6} y={BOSS_FEET - 2} width={box.w - 12} height={4} fill="#000" opacity={0.35} />}
        {!boss && next && (
          // Who comes next, still unknown: the same hooded shape with burning eyes for every boss.
          <g opacity={0.95}>
            <BossSprite sprite={MYSTERY_BOSS} box={place(MYSTERY_BOSS, 92)} />
          </g>
        )}
        {boss && fight && <BossFigure boss={boss} fight={fight} day={day} beaten={beaten} entrance={entrance} leaving={leaving} frame={frame} />}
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
        {/* A slash across the boss on a hit. */}
        {box && frame?.hit && !frame.hit.missed && (
          <g key={`slash-${frame.step}`} className="raid-flash">
            {Array.from({ length: 16 }, (_, index) => (
              <rect key={index} x={box.x + box.w / 2 - 8 + index} y={box.y + box.h / 3 + index} width={2} height={1} fill="#fffbeb" />
            ))}
          </g>
        )}
      </svg>

      {/* HUD: the party's damage this week, the boss's HP */}
      {boss && fight && (
        <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-start justify-between gap-2">
          <div className="w-[44%] space-y-1">
            {CHARACTER_IDS.map((id) => (
              <PartyPlate key={id} id={id} damage={damage[id]} />
            ))}
          </div>
          <div className="w-[50%] bg-[#140c16]/80 px-1.5 py-1 shadow-[0_0_0_1px_#4a1e10]">
            <p className="flex items-center justify-between gap-1 text-xs font-extrabold uppercase leading-tight text-[#ffd700]">
              <span className="truncate">{t(`boss.${boss}` as TranslationKey)}</span>
              {level && <span className="shrink-0 bg-[#a3121f] px-1 text-xs text-[#fffbeb]">{t('raid.level', { level })}</span>}
            </p>
            <div className="mt-1 space-y-1">
              {fight.twins ? (
                <>
                  <HudBar label={t('raid.twinA')} labelColor={TWIN_COLOR.sulan} hp={fight.twins.a} max={fight.twins.max} />
                  <HudBar label={t('raid.twinB')} labelColor={TWIN_COLOR.bulan} hp={fight.twins.b} max={fight.twins.max} />
                </>
              ) : (
                <HudBar hp={fight.hp} max={fight.maxHp} />
              )}
            </div>
          </div>
        </div>
      )}

      {boss === 'twins' && fight && !beaten && <TwinNames fight={fight} />}

      {/* The replayed hit's damage, popping over the boss */}
      {box && frame?.hit && (
        <span
          key={`dmg-${frame.step}`}
          // Numbers in the pixel font; "Missed!" in the regular one (the pixel font has no Vietnamese letters).
          className={`raid-dmg pointer-events-none absolute leading-none [text-shadow:0_2px_0_#140c16,2px_0_0_#140c16,-2px_0_0_#140c16,0_-2px_0_#140c16] ${frame.hit.missed ? 'text-xl font-extrabold uppercase text-[#a0a8b0]' : 'font-arcade text-base text-[#ffd700]'}`}
          style={{ left: `${((box.x + box.w / 2) / ARENA_W) * 100}%`, top: `${((box.y + 6) / ARENA_H) * 100}%` }}
        >
          {frame.hit.missed ? t('raid.miss') : `-${formatGold(frame.hit.damage)}`}
        </span>
      )}

      {boss && fight && !beaten && !frame && (
        <div className="absolute inset-0">
          <StrengthTips boss={boss} fight={fight} day={day} weakness={weakness} />
        </div>
      )}
      {children}
    </div>
  );
}
