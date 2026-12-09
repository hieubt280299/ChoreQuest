import { Coins, Shield, Sparkles, Trophy } from 'pixelarticons/react';
import { useEffect, useState, type ReactNode } from 'react';
import { spouseOf } from '../../constants/characters';
import type { CardReward } from '../../constants/gameRules';
import { useSfx } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { CardFlip } from '../../types';
import { cardDeck, flipsLeft, gridRevealed } from '../../utils/bossCards';
import { formatDay } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { CharacterName } from '../ui/CharacterName';
import { Icon } from '../ui/Icon';
import { MatchCard } from '../ui/MatchCard';
import { Modal } from '../ui/Modal';
import { Ticket } from '../ui/pixel/TicketIcon';
import { BossArt } from './BossArt';

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** A card's reward as text, e.g. "1 Golden Ticket, 20 gold" (also the card's name for screen readers). */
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

/** One line of a card's face: an icon and an amount. */
function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center justify-center gap-1 font-arcade text-[9px] leading-none text-ink">
      {icon}
      {children}
    </span>
  );
}

/** A turned-over card: what it pays, and who took it ("Random" for a card flipped when the next boss arrived). */
function CardFace({ reward, flip }: { reward: CardReward; flip?: CardFlip }) {
  const { t } = useLanguage();
  return (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-1 text-center">
      {!!reward.goldenTickets && (
        <Line icon={<Icon as={Ticket} size={24} className="text-ember-600" />}>×{reward.goldenTickets}</Line>
      )}
      {!!reward.tickets && <Line icon={<Icon as={Ticket} size={24} className="text-plum-600" />}>×{reward.tickets}</Line>}
      {!!reward.shields && <Line icon={<Icon as={Shield} size={24} className="text-brick-600" />}>×{reward.shields}</Line>}
      {!!reward.xp && <Line icon={<Icon as={Sparkles} size={24} className="text-moss-700" />}>{reward.xp}XP</Line>}
      {!!reward.gold && <Line icon={<Icon as={Coins} size={24} className="text-ember-600" />}>{reward.gold}</Line>}
      {flip && (
        <span className="max-w-full truncate text-xs font-extrabold uppercase leading-tight text-wood-700">
          <CharacterName id={flip.by} />
          {flip.auto && <span className="block text-[10px] text-wood-600">{t('raid.cards.random')}</span>}
        </span>
      )}
    </span>
  );
}

/**
 * The victory screen and the shared reward card grid in one dialog. It never closes by itself; the Boss card reopens it
 * any time until the next boss arrives. `celebrate`: the first time this player sees the win, with the fanfare and the
 * boss toppling over (still with reduced motion or low graphics).
 */
export function RewardCardsModal({ open, onClose, celebrate = false }: { open: boolean; onClose: () => void; celebrate?: boolean }) {
  const { t, locale } = useLanguage();
  const { state, rewardGrid, activeCharacter, canActAs, flipCard, onBreak } = useGame();
  const { name } = useCharacterName();
  const { playBossVictorySFX, playClickSFX } = useSfx();
  const [error, setError] = useState<TranslationKey | null>(null);

  useEffect(() => {
    if (open && celebrate) playBossVictorySFX();
  }, [open, celebrate, playBossVictorySFX]);
  useEffect(() => {
    if (!open) setError(null);
  }, [open]);

  const grid = rewardGrid;
  if (!grid?.boss) return null;

  const boss = t(`boss.${grid.boss}` as TranslationKey);
  const deck = cardDeck(grid);
  const flips = grid.flips ?? [];
  const revealed = gridRevealed(grid);
  const mine = flipsLeft(grid, activeCharacter);
  const partner = spouseOf(activeCharacter);
  const lastHit = grid.result?.lastHit ?? [];
  const canFlip = canActAs(activeCharacter) && !onBreak && mine > 0;

  const status = onBreak
    ? t('raid.cards.onBreak', { date: formatDay(state.chronicle.startDate, locale, false) })
    : revealed
      ? t('raid.cards.revealed')
      : mine > 0
        ? mine === 1
          ? t('raid.cards.hintOne')
          : t('raid.cards.hint', { count: mine })
        : t('raid.cards.waiting', { partner: name(partner) });

  const flip = (index: number) => {
    playClickSFX();
    const result = flipCard(index);
    setError(result.ok ? null : result.error);
  };

  return (
    <Modal open={open} onClose={onClose} title={t('raid.victory.title')}>
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2 text-center">
          <BossArt boss={grid.boss} scale={3} fallen={celebrate} beaten={!celebrate} />
          <p className="text-xl font-extrabold uppercase leading-tight text-brick-600">{t('raid.victory.beaten', { boss })}</p>
          {lastHit.length > 0 && (
            <p className="flex items-center gap-1.5 text-base font-bold">
              <Icon as={Trophy} size={24} className="text-ember-600" />
              {t('raid.victory.lastHit', { who: lastHit.length > 1 ? t('tasks.both') : name(lastHit[0]) })}
            </p>
          )}
        </div>

        <div>
          <h3 className="mb-1 text-lg font-extrabold uppercase text-brick-600">{t('raid.cards.title')}</h3>
          <p className="text-base font-bold leading-snug" role="status">
            {status}
          </p>
        </div>

        {/* 3 × 4 on phones, 4 × 3 on wider screens. */}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label={t('raid.cards.title')}>
          {deck.map((card, index) => {
            const taken = flips.find((item) => item.index === index);
            const up = !!taken || revealed;
            const reward = rewardText(card.reward, t);
            return (
              // Once every card is turned over, the ones nobody took are dimmed.
              <div key={index} className={revealed && !taken ? 'opacity-50' : ''}>
                <MatchCard
                  faceUp={up}
                  disabled={up || !canFlip}
                  label={up ? t('raid.cards.cardUp', { n: index + 1, reward }) : t('raid.cards.cardDown', { n: index + 1 })}
                  onClick={() => flip(index)}
                >
                  <CardFace reward={card.reward} flip={taken} />
                </MatchCard>
              </div>
            );
          })}
        </div>

        {error && (
          <p className="text-base font-bold text-brick-600" role="alert">
            {t(error)}
          </p>
        )}
        <p className="text-sm font-bold text-wood-600">{t('raid.cards.until')}</p>
        <Button className="w-full" variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
    </Modal>
  );
}
