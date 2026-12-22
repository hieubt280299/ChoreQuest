import { useEffect, useRef, useState } from 'react';
import { CARD_CREST, CARD_FILIGREE, ITEM_GOLDEN_TICKET, ITEM_SHIELD, ITEM_TICKET, ITEM_XP } from '../../assets/bossSprites';
import { COIN, type Sprite } from '../../assets/sprites';
import type { BossCard, BossCardKind, CardReward } from '../../constants/gameRules';
import { useLanguage } from '../../context/LanguageContext';
import type { CardFlip } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { CharacterName } from '../ui/CharacterName';
import { CARD_FLIP_MS } from '../ui/MatchCard';
import { PixelSprite } from '../ui/pixel/PixelSprite';

/** How rare each card is: its name and box colour, its pips, and a crimson frame for the top two. */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const CARD_RARITY: Record<BossCardKind, Rarity> = {
  top: 'legendary',
  golden: 'epic',
  bigGold: 'epic',
  tickets: 'rare',
  gold: 'rare',
  shield: 'rare',
  ticket: 'common',
  xp: 'common',
  small: 'common',
};
/** At least 4.5:1 on the parchment front, and on a card nobody took. */
const RARITY_COLOR: Record<Rarity, string> = { common: '#2f6b2b', rare: '#2f5aa8', epic: '#8a3fb0', legendary: '#9a3412' };
/** Rarity pips, 1 (common) to 4 (legendary), so rarity never rests on colour alone. */
export const RARITY_PIPS: Record<Rarity, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };
/** Epic and legendary cards get the crimson frame (and a warm aura) once turned over. */
export const highTier = (kind: BossCardKind) => CARD_RARITY[kind] === 'epic' || CARD_RARITY[kind] === 'legendary';

/** The item a card shows in its box (the biggest part of its reward), and any gold that comes with it. */
function mainItem(reward: CardReward): { frames: Sprite[]; count: number; name: TranslationKey; extraGold: number } {
  const gold = reward.gold ?? 0;
  if (reward.goldenTickets) return { frames: [ITEM_GOLDEN_TICKET], count: reward.goldenTickets, name: 'raid.item.goldenTicket', extraGold: gold };
  if (reward.tickets) return { frames: [ITEM_TICKET], count: reward.tickets, name: 'raid.item.ticket', extraGold: gold };
  if (reward.shields) return { frames: [ITEM_SHIELD], count: reward.shields, name: 'raid.item.shield', extraGold: gold };
  if (reward.xp) return { frames: [ITEM_XP], count: reward.xp, name: 'raid.item.xp', extraGold: gold };
  // The coin's full face (its spin frames would catch it edge-on).
  return { frames: [COIN[0]], count: gold, name: 'raid.item.gold', extraGold: 0 };
}

/**
 * The item box's size and the item's pixel scale, from the room the card leaves it: the item fills about two thirds of
 * the box at a whole-number scale (crisp pixels), so it grows with the card instead of shrinking into a dot.
 */
function useItemBox(sprite: Sprite) {
  const ref = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    const room = ref.current;
    if (!room || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize(Math.max(0, Math.floor(Math.min(width * 0.8, height))));
    });
    observer.observe(room);
    return () => observer.disconnect();
  }, []);
  const longest = Math.max(sprite[0].length, sprite.length);
  return { ref, size, scale: size ? Math.max(2, Math.floor((size * 0.68) / longest)) : 3 };
}

/** The four flourishes in a card back's corners (one sprite, mirrored). */
function Corners() {
  const corner = (className: string) => (
    <span className={`absolute ${className}`} aria-hidden>
      <PixelSprite frames={[CARD_FILIGREE]} scale={2} />
    </span>
  );
  return (
    <>
      {corner('left-0.5 top-0.5')}
      {corner('right-0.5 top-0.5 -scale-x-100')}
      {corner('bottom-0.5 left-0.5 -scale-y-100')}
      {corner('bottom-0.5 right-0.5 -scale-100')}
    </>
  );
}

/**
 * One boss reward card. Face down it's an ornate collectible: a bronze-gold metal frame, a sunburst and a winged crest
 * (every back the same, so a back never gives away what's under it). Face up it's a clean parchment card, top to bottom:
 * rarity pips, the item's name in its rarity's colour, its sprite in a box sized to the card, the amount in words
 * ("60 gold", "×3"), any extra gold, and a ribbon with who took it ("Not taken" on a card nobody took, which is greyed
 * out but stays readable). High rewards (epic, legendary) get a crimson frame with a warm aura.
 *
 * A card that can't be flipped stays focusable (aria-disabled, not disabled), so the results can be read with a keyboard.
 */
export function RewardCard({
  card,
  faceUp,
  flip,
  dim,
  disabled,
  label,
  onClick,
}: {
  card: BossCard;
  faceUp: boolean;
  flip?: CardFlip;
  /** Turned over at the end and nobody took it. */
  dim: boolean;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  const rarity = CARD_RARITY[card.kind];
  const color = RARITY_COLOR[rarity];
  const item = mainItem(card.reward);
  const high = highTier(card.kind);
  const box = useItemBox(item.frames[0]);
  // Gold and XP show their amount; tickets and shields how many.
  const amount =
    item.name === 'raid.item.gold'
      ? t('raid.reward.gold', { count: item.count })
      : item.name === 'raid.item.xp'
        ? t('raid.reward.xp', { count: item.count })
        : `×${item.count}`;
  return (
    <button
      type="button"
      onClick={() => {
        if (!disabled) onClick();
      }}
      aria-disabled={disabled}
      aria-label={label}
      className="rc-card px-focus relative aspect-[2/3] w-full [perspective:500px] aria-disabled:cursor-default"
    >
      <span
        className={`absolute inset-0 transition-transform [transform-style:preserve-3d] motion-reduce:transition-none ${faceUp ? '[transform:rotateY(180deg)]' : ''}`}
        style={{ transitionDuration: `${CARD_FLIP_MS * 2}ms` }}
      >
        {/* Back */}
        <span className="rc-glow rc-frame-gold absolute inset-0 p-[5px] transition-shadow [backface-visibility:hidden]">
          <span className="rc-back relative flex h-full w-full items-center justify-center">
            <Corners />
            <PixelSprite frames={[CARD_CREST]} scale={3} />
          </span>
        </span>
        {/* Front */}
        <span
          className={`${high ? 'rc-frame-crimson' : 'rc-frame-gold'} ${high && faceUp && !dim ? 'rc-aura' : ''} absolute inset-0 p-[5px] [backface-visibility:hidden] [transform:rotateY(180deg)]`}
        >
          <span className={`rc-front ${dim ? 'rc-front-dim' : ''} relative flex h-full w-full flex-col overflow-hidden`}>
            <span className="flex min-h-0 w-full flex-1 flex-col items-center gap-1 px-1 pb-1.5 pt-1.5">
              <span className="flex items-center gap-[3px] py-px" title={t(`raid.rarity.${rarity}`)} aria-hidden>
                {Array.from({ length: RARITY_PIPS[rarity] }, (_, index) => (
                  <span key={index} className="h-1.5 w-1.5 rotate-45" style={{ background: color, boxShadow: '0 0 0 1px #1a1008' }} />
                ))}
              </span>
              <span className="line-clamp-2 w-full text-center text-xs font-extrabold leading-tight" style={{ color }}>
                {t(item.name)}
              </span>
              <span ref={box.ref} className="flex min-h-0 w-full flex-1 items-center justify-center">
                <span
                  className="flex aspect-square items-center justify-center bg-[#fffbeb] shadow-[inset_0_0_0_1px_#fff]"
                  style={{ width: box.size ?? '62%', border: `2px solid ${dim ? '#78716c' : color}` }}
                >
                  <span data-prize className={dim ? 'opacity-80 brightness-75 grayscale' : undefined}>
                    <PixelSprite frames={item.frames} scale={box.scale} />
                  </span>
                </span>
              </span>
              <span className="text-center text-base font-extrabold leading-tight text-[#2b1a12]">{amount}</span>
              {item.extraGold > 0 && (
                <span className="text-xs font-extrabold leading-none text-[#854d0e]">{t('raid.reward.gold', { count: `+${item.extraGold}` })}</span>
              )}
            </span>
            {/* Who took it, on a ribbon along the bottom edge ("Random" for a card flipped when the next boss arrived). */}
            {(flip || dim) && (
              <span
                className={`flex min-h-[22px] w-full shrink-0 flex-col items-center justify-center px-1 py-0.5 text-xs font-extrabold leading-tight text-[#fffbeb] ${flip ? 'bg-[#1a1410]' : 'bg-[#57534e]'}`}
              >
                {flip ? (
                  <>
                    <span className="max-w-full truncate">
                      <CharacterName id={flip.by} />
                    </span>
                    {flip.auto && <span className="text-[#fdba74]">{t('raid.cards.random')}</span>}
                  </>
                ) : (
                  t('raid.cards.notTaken')
                )}
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
