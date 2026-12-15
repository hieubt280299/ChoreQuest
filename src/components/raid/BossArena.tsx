import { Sword } from 'pixelarticons/react';
import type { ReactNode } from 'react';
import { bob, FROST_PIP, GUARD, TOTEM_HEALING, TOTEM_SHIELD, TOTEM_WIND, WARD } from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { FROST_MAX, TWIN_HEAL_DAYS, type Totem } from '../../constants/bosses';
import { CHARACTER_IDS, recipientsOf, spouseOf } from '../../constants/characters';
import { useActiveAvatar } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { BossId, CharacterId } from '../../types';
import { shownHp, type BossFight } from '../../utils/bossRaid';
import { formatGold, parseDateKey } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { avatarFrames, CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';
import { AnimatedSprite, PixelRects } from '../ui/pixel/PixelSprite';
import { Tooltip } from '../ui/Tooltip';
import { BOSS_SPRITES, shadowOf, tintOf, TWIN_SPRITES } from './BossArt';
import { ARENA_H, ARENA_W, BossLair, Light } from './BossLair';
import type { ReplayFrame } from './useBossReplay';

// The Boss screen's arena (v1.11): the two heroes on the left, the boss towering on the right, its strength drawn around
// it (frost, the Dragon's shield, the twins' bubble and heal, totems, guards) with a short tooltip on tap or hover. A
// HUD on top: the party's damage this week and the boss's HP. Replayed hits make the hero lunge, the boss flash and
// shake, and the damage pop up; a beaten boss collapses.

const BOSS_FEET = 99;
const BOSS_CX = 88;
/** The heroes: the husband in the back row, the wife in front. */
const HEROES: Record<CharacterId, { x: number; feet: number }> = { husband: { x: 8, feet: 88 }, wife: { x: 26, feet: 101 } };
const TOTEMS: Record<Totem, Sprite> = { healing: TOTEM_HEALING, wind: TOTEM_WIND, shield: TOTEM_SHIELD };
const TOTEM_GLOW: Record<Totem, string> = { healing: '#a6c23a', wind: '#6fd6ff', shield: '#f7c548' };
const EPSILON = 1e-6;

type Box = { x: number; y: number; w: number; h: number };

function place(sprite: Sprite, cx = BOSS_CX, feet = BOSS_FEET): Box {
  const w = sprite[0].length;
  const h = sprite.length;
  return { x: Math.round(cx - w / 2), y: feet - h, w, h };
}
const twinBoxes = () => ({ sulan: place(TWIN_SPRITES[0], 66, 101), bulan: place(TWIN_SPRITES[1], 104, 94) });
const totemBox = (index: number) => place(TOTEM_HEALING, 51 + index * 14, 102);
/** Guards: a row in front of the goblin, between it and the heroes. */
const guardBox = (index: number) => place(GUARD, 50 + index * 12, 103);
const heroBox = (id: CharacterId): Box => ({ x: HEROES[id].x, y: HEROES[id].feet - 17, w: 16, h: 17 });
/** The Dragon's shield, raised in front of it at the height of the hero it faces. */
const wardBox = (faces: CharacterId): Box => ({ x: 47, y: HEROES[faces].feet - 19, w: WARD[0].length, h: WARD.length });

/** Where a boss stands (the twins: both). */
export function bossBox(boss: BossId): Box {
  if (boss === 'twins') {
    const { sulan, bulan } = twinBoxes();
    return { x: sulan.x, y: bulan.y, w: bulan.x + bulan.w - sulan.x, h: sulan.y + sulan.h - bulan.y };
  }
  return place(BOSS_SPRITES[boss]);
}

function BossSprite({ sprite, box, still = false, offset = 0 }: { sprite: Sprite; box: Box; still?: boolean; offset?: number }) {
  return still ? <PixelRects sprite={sprite} x={box.x} y={box.y} /> : <AnimatedSprite frames={bob(sprite)} fps={2} offset={offset} x={box.x} y={box.y} />;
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

/** The boss, standing (or collapsing), with its strength drawn around it. */
function BossFigure({
  boss,
  fight,
  day,
  beaten,
  collapsing,
  frame,
}: {
  boss: BossId;
  fight: BossFight;
  day: string;
  beaten: boolean;
  collapsing: boolean;
  frame: ReplayFrame | null;
}) {
  const hitKey = frame?.hit && !frame.hit.missed ? `hit-${frame.step}` : 'still';
  const struck = hitKey !== 'still';
  // A beaten boss lies squashed flat (after collapsing once on the victory).
  const knocked = (sprite: Sprite, box: Box) => (
    <g transform={`translate(${box.x} ${box.y + box.h / 2}) scale(1 0.5)`} opacity={0.85}>
      <PixelRects sprite={sprite} />
    </g>
  );
  const body = (sprite: Sprite, box: Box, offset = 0) => {
    if (beaten && !collapsing) return knocked(sprite, box);
    return (
      <g key={hitKey} className={collapsing ? 'boss-collapse' : struck ? 'raid-fx raid-hit' : undefined}>
        <BossSprite sprite={sprite} box={box} still={collapsing} offset={offset} />
        {struck && (
          <g className="raid-flash">
            <PixelRects sprite={tintOf(sprite, 'w')} x={box.x} y={box.y} />
          </g>
        )}
      </g>
    );
  };

  if (boss === 'twins') {
    const { sulan, bulan } = twinBoxes();
    const a = fight.twins?.a ?? 0;
    const b = fight.twins?.b ?? 0;
    const both = a > EPSILON && b > EPSILON;
    const healTonight = both && !beaten && TWIN_HEAL_DAYS.includes(parseDateKey(day).getDay());
    const shielded = both && !beaten && !!fight.twinShield;
    const twin = (sprite: Sprite, box: Box, hp: number, offset: number, enraged: boolean) =>
      hp <= EPSILON && !beaten ? (
        <g opacity={0.35}>{knocked(sprite, box)}</g>
      ) : (
        <>
          {enraged && !beaten && <Glow box={box} color="#ff3b2f" pad={3} opacity={0.4} />}
          <g className={enraged && !beaten ? 'raid-fx raid-shake' : undefined}>{body(sprite, box, offset)}</g>
        </>
      );
    return (
      <>
        {healTonight && <Glow box={bulan} color="#a6c23a" pad={3} opacity={0.35} />}
        {twin(TWIN_SPRITES[1], bulan, b, 1, b > EPSILON && a <= EPSILON)}
        {twin(TWIN_SPRITES[0], sulan, a, 0, a > EPSILON && b <= EPSILON)}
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
  const box = place(sprite);
  const frost = fight.frost ?? 0;
  return (
    <>
      {boss === 'golem' && frost > 0 && !beaten && (
        // Its frost aura, colder with each layer.
        <Light id="golem-frost" cx={box.x + box.w / 2} cy={box.y + box.h / 2} rx={box.w / 2 + 8} ry={box.h / 2 + 6} color="#6fd6ff" opacity={0.1 + 0.07 * frost} />
      )}
      {body(sprite, box)}
      {boss === 'golem' && !beaten && (
        // One pip per frost layer over its head, lit up to the current count.
        <g>
          {Array.from({ length: FROST_MAX }, (_, index) => (
            <g key={index} opacity={index < frost ? 1 : 0.25}>
              <PixelRects sprite={FROST_PIP} x={BOSS_CX - 14 + index * 6} y={box.y - 6} />
            </g>
          ))}
        </g>
      )}
      {boss === 'dragon' && !beaten && fight.shieldFaces && (
        <>
          <Glow box={wardBox(fight.shieldFaces)} color="#ff3b2f" pad={2} opacity={0.35} />
          <g className="raid-fx raid-float">
            <PixelRects sprite={WARD} x={wardBox(fight.shieldFaces).x} y={wardBox(fight.shieldFaces).y} />
          </g>
          <ShieldMark id={fight.shieldFaces} />
        </>
      )}
      {boss === 'ogre' &&
        !beaten &&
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
        !beaten &&
        (fight.guards ?? []).map((guard, index) => {
          const at = guardBox(index);
          const filled = Math.max(1, Math.round((guard.hp / guard.max) * 9));
          const left = at.x + 4;
          return (
            <g key={index}>
              <g className="raid-fx raid-float" style={{ animationDelay: `${index * 0.3}s` }}>
                <AnimatedSprite frames={bob(GUARD)} fps={2} offset={index} x={at.x} y={at.y} />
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
    const box = place(BOSS_SPRITES.golem);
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

/** An HP bar for the HUD, red on black, with its numbers. */
function HudBar({ label, hp, max }: { label?: string; hp: number; max: number }) {
  const shown = shownHp(hp);
  const total = shownHp(max);
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between gap-1 text-xs font-extrabold uppercase leading-tight text-[#fffbeb]">
        {label && <span className="truncate">{label}</span>}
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
  /** The victory: the boss collapses (once). */
  collapsing: boolean;
  frame: ReplayFrame | null;
  weakness?: string;
  /** Overlaid on the arena (an empty arena's caption, or the victory banner). */
  children?: ReactNode;
}

/**
 * The arena: lair, heroes and boss in one pixel stage (scaled to the width, mobile first), with the HUD, the replay's
 * damage numbers and the strength tooltips laid over it.
 */
export function BossArena({ boss, next, fight, level, day, beaten, collapsing, frame, weakness = '', children }: ArenaProps) {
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
        {box && <rect x={box.x + 6} y={BOSS_FEET - 2} width={box.w - 12} height={4} fill="#000" opacity={0.35} />}
        {!boss && next && (
          // Who comes next, still in the dark: only its eyes burn.
          <g opacity={0.9}>
            {(next === 'twins' ? [TWIN_SPRITES[1], TWIN_SPRITES[0]] : [BOSS_SPRITES[next]]).map((sprite, index) => {
              const at = next === 'twins' ? (index === 0 ? twinBoxes().bulan : twinBoxes().sulan) : place(sprite);
              return <AnimatedSprite key={index} frames={bob(shadowOf(sprite))} fps={2} offset={index} x={at.x} y={at.y} />;
            })}
          </g>
        )}
        {boss && fight && <BossFigure boss={boss} fight={fight} day={day} beaten={beaten} collapsing={collapsing} frame={frame} />}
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
                  <HudBar label={t('raid.twinA')} hp={fight.twins.a} max={fight.twins.max} />
                  <HudBar label={t('raid.twinB')} hp={fight.twins.b} max={fight.twins.max} />
                </>
              ) : (
                <HudBar hp={fight.hp} max={fight.maxHp} />
              )}
            </div>
          </div>
        </div>
      )}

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
