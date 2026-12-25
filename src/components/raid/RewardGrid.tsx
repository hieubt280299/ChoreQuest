import { Clock } from 'pixelarticons/react';
import { useEffect, useRef, useState } from 'react';
import { spouseOf } from '../../constants/characters';
import type { CardReward } from '../../constants/gameRules';
import { useSfx } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import { useLater } from '../../hooks/useLater';
import type { RaidWeek } from '../../types';
import { cardDeck, flipsLeft, gridRevealed } from '../../utils/bossCards';
import { isBreakDay, weekStart } from '../../utils/bossRaid';
import { addDays, formatCountdown, formatDay, parseDateKey } from '../../utils/calculations';
import { flyTo, shownOf } from '../../utils/flyTo';
import type { TranslationKey } from '../../utils/i18n';
import { Icon } from '../ui/Icon';
import { CARD_RARITY, RewardCard } from './RewardCard';

/** After the last flip: the card turns over and can be read before its prize flies off, in ms. */
const PRIZES_FLY_AFTER_MS = 1100;

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** A card's reward as text, e.g. "1 Golden Ticket, 20 gold" (the card's name for screen readers). */
export function rewardText(reward: CardReward, t: Translate): string {
  const parts: string[] = [];
  const count = (amount: number | undefined, one: TranslationKey, many: TranslationKey) => {
    if (amount) parts.push(amount === 1 ? t(one) : t(many, { count: amount }));
  };
  count(reward.goldenTickets, 'raid.reward.goldenTicket', 'raid.reward.goldenTickets');
  count(reward.tickets, 'raid.reward.ticket', 'raid.reward.tickets');
  count(reward.shields, 'raid.reward.shield', 'raid.reward.shields');
  if (reward.xp) parts.push(t('raid.reward.xp', { count: reward.xp }));
  if (reward.gold) parts.push(t('raid.reward.gold', { count: reward.gold }));
  return parts.join(', ');
}

function timeLeft(at: number, now: number, t: Translate): string {
  const { days, hours, minutes } = formatCountdown(Math.max(0, at - now));
  return days > 0 ? t('raid.time.days', { d: days, h: hours }) : t('raid.time.hours', { h: hours, m: minutes });
}

/**
 * The shared reward card grid of a beaten boss, on the Boss screen: whose turn it is, a countdown to the automatic flips,
 * and the 12 cards (3 × 4 on phones, 4 × 3 wider, never wider than a phone-sized card). A flip pays at once and is read
 * out to screen readers; once neither player has flips left, every card turns over and the ones nobody took are greyed.
 * After a player's last flip (never between flips), everything they won flies to the Home tab once: that's where it is.
 * Each turned-over card's label says what it holds, how rare it is and who took it.
 */
export function RewardGrid({ grid }: { grid: RaidWeek }) {
  const { t, locale } = useLanguage();
  const { state, today, activeCharacter, canActAs, flipCard, onBreak } = useGame();
  const { name } = useCharacterName();
  const { playClickSFX } = useSfx();
  const [error, setError] = useState<TranslationKey | null>(null);
  // What the last flip gave, for screen readers (the card itself turns over on screen).
  const [announce, setAnnounce] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const cards = useRef<HTMLDivElement>(null);
  const later = useLater();

  const deck = cardDeck(grid);
  const flips = grid.flips ?? [];
  const revealed = gridRevealed(grid);
  const mine = flipsLeft(grid, activeCharacter);
  const canFlip = canActAs(activeCharacter) && !onBreak && mine > 0;
  // Cards left turn over when next Monday's boss arrives (unless that Monday is a break day: they wait longer).
  const nextBoss = addDays(weekStart(today), 7);
  const countdown = !revealed && !onBreak && grid.week === weekStart(today) && !isBreakDay(state, nextBoss);
  const status = onBreak
    ? t('raid.cards.onBreak', { date: formatDay(state.chronicle.startDate, locale, false) })
    : revealed
      ? t('raid.cards.revealed')
      : mine > 0
        ? mine === 1
          ? t('raid.cards.hintOne')
          : t('raid.cards.hint', { count: mine })
        : t('raid.cards.waiting', { partner: name(spouseOf(activeCharacter)) });

  /** The prizes on this player's cards, once the last one is flipped. */
  const sendHome = (indexes: number[]) =>
    later(() => {
      const prizes = indexes.map((index) => cards.current?.children[index]?.querySelector('[data-prize] svg'));
      flyTo(prizes, () => shownOf('[data-nav="dashboard"]'));
    }, PRIZES_FLY_AFTER_MS);

  return (
    <section className="raid-panel space-y-3 p-4" aria-labelledby="reward-cards">
      <div className="space-y-1.5">
        <h3 id="reward-cards" className="text-xl font-extrabold uppercase leading-none text-[#f59e0b]">
          {t('raid.cards.title')}
        </h3>
        <p className="text-base font-bold leading-snug text-[#fffbeb]" role="status">
          {status}
        </p>
        {countdown && (
          <p className="inline-flex items-center gap-1.5 bg-[#c2410c] px-2 py-0.5 text-sm font-extrabold uppercase leading-tight text-[#fffbeb] shadow-[0_0_0_2px_#1a1008]">
            <Icon as={Clock} size={12} />
            {t('raid.cards.countdown', { time: timeLeft(parseDateKey(nextBoss).getTime(), now, t) })}
          </p>
        )}
      </div>
      <div ref={cards} className="mx-auto grid w-full max-w-[35rem] grid-cols-3 gap-3 p-1 sm:grid-cols-4" role="group" aria-label={t('raid.cards.title')}>
        {deck.map((card, index) => {
          const taken = flips.find((item) => item.index === index);
          const up = !!taken || revealed;
          const owner = taken
            ? t(taken.auto ? 'raid.cards.takenRandom' : 'raid.cards.takenBy', { who: name(taken.by) })
            : t('raid.cards.notTaken');
          const reward = rewardText(card.reward, t);
          return (
            <RewardCard
              key={index}
              card={card}
              faceUp={up}
              flip={taken}
              dim={revealed && !taken}
              disabled={up || !canFlip}
              label={
                up
                  ? t('raid.cards.cardUp', { n: index + 1, reward, rarity: t(`raid.rarity.${CARD_RARITY[card.kind]}`), owner })
                  : t('raid.cards.cardDown', { n: index + 1 })
              }
              onClick={() => {
                playClickSFX();
                const result = flipCard(index);
                setError(result.ok ? null : result.error);
                setAnnounce(result.ok ? t('raid.cards.youGot', { reward }) : '');
                if (result.ok && mine === 1) sendHome([...flips.filter((item) => item.by === activeCharacter).map((item) => item.index), index]);
              }}
            />
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {error && (
        <p className="text-base font-bold text-[#fca5a5]" role="alert">
          {t(error)}
        </p>
      )}
      <p className="text-sm font-bold text-[#fffbeb]/70">{t('raid.cards.until')}</p>
    </section>
  );
}
