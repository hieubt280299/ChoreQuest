import { motion } from 'framer-motion';
import { Check, Crown, Pencil, Shield, Trophy } from 'pixelarticons/react';
import { useState, type ReactNode } from 'react';
import { MAX_LEVEL, SKILL_POOL } from '../../constants/gameRules';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { Character } from '../../types';
import { characterXpProgress, formatGold } from '../../utils/calculations';
import { reigningChampions } from '../../utils/chronicleRewards';
import type { TranslationKey } from '../../utils/i18n';
import { CharacterName } from '../ui/CharacterName';
import { Button } from '../ui/Button';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { Glint, RiseGlint, useRise, type GlintTone } from '../ui/Glint';
import { GoldCounter } from '../ui/GoldCounter';
import { Icon } from '../ui/Icon';
import { LevelBadge } from '../ui/LevelBadge';
import { pixelEase } from '../ui/Modal';
import { Snowflake } from '../ui/pixel/SnowflakeIcon';
import { Ticket } from '../ui/pixel/TicketIcon';
import { ProgressBar } from '../ui/ProgressBar';
import { Tooltip } from '../ui/Tooltip';
import { HeartButton } from './HeartButton';
import { ReceivedHearts } from './ReceivedHearts';
import { RenameCharacterModal } from './RenameCharacterModal';
import { SkillChip } from './SkillChip';

/**
 * One inventory slot (gold, a ticket count, Streak Freezes or Shields): a small sunken slot of its own, so the slots
 * wrap onto a second row on a narrow card instead of running off it. Its meaning is in a tooltip. When its amount goes up,
 * it glints and pops once.
 */
function InventoryItem({ label, amount, tone = 'gold', children }: { label: string; amount: number; tone?: GlintTone; children: ReactNode }) {
  const rises = useRise(amount);
  return (
    <Tooltip
      wrapperClassName="px-slot inline-flex h-10"
      label={
        <>
          <Glint tone={tone} play={rises} />
          <span key={rises} aria-hidden className={`inline-flex items-center gap-1.5 ${rises > 0 ? 'fx-pop' : ''}`}>
            {children}
          </span>
          <span className="sr-only">{label}</span>
        </>
      }
      content={label}
      triggerClassName="px-hit isolate inline-flex h-full rounded-[inherit] items-center gap-1.5 px-2.5 text-base font-extrabold leading-none"
    />
  );
}

/**
 * A character's status card. Fills its grid cell (h-full) with the daily-ticket action pinned to the
 * bottom, so both cards line up whatever the name length or number of skills.
 */
export function CharacterCard({ character, active }: { character: Character; active?: boolean }) {
  const { t } = useLanguage();
  const { state, today, activeCharacter, canRename, canActAs, claimDailyTicket, freezesLeft, shieldsOwned } = useGame();
  const { role, hasCustomName } = useCharacterName();
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  // XP owed after a fixed entry shows as negative XP in the text and an empty bar.
  const progress = characterXpProgress(character);
  const levelUps = useRise(progress.level);
  const id = character.id;
  const claimed = character.ticketClaimedOn === today;
  const ticketLabel = character.tickets === 1 ? t('wheel.ticketTooltipOne') : t('wheel.ticketTooltip', { count: character.tickets });
  const goldenLabel =
    character.goldenTickets === 1 ? t('wheel.goldenTooltipOne') : t('wheel.goldenTooltip', { count: character.goldenTickets });
  const freezes = freezesLeft(id);
  // Got a heart from the partner today: shown on this card to both players.
  const heart = state.hearts.find((item) => item.to === id && item.date === today);
  // A heart this player just sent shows on the portrait once it has flown there.
  const [heartFlying, setHeartFlying] = useState(false);
  const freezeLabel = freezes === 1 ? t('freeze.tooltipOne') : t('freeze.tooltip', { count: freezes });
  const shields = shieldsOwned(id);
  const shieldLabel = shields === 1 ? t('shield.tooltipOne') : t('shield.tooltip', { count: shields });
  // Won the last chronicle: a crown for the whole of this one. Wins are counted for good.
  const reigning = reigningChampions(state).includes(id);
  const wins = character.chronicleWins ?? 0;
  const chip = 'px-hit inline-flex items-center gap-1 px-1.5 text-sm font-extrabold uppercase leading-tight text-ink shadow-[0_0_0_2px_#2b1a12]';

  return (
    <motion.div className="h-full" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ease: pixelEase(4) }}>
      <div className={`px-panel flex h-full flex-col gap-3 p-4 transition-transform ${active ? 'px-panel-ember -translate-y-1' : ''}`}>
        <div className="flex items-start gap-3">
          <span data-portrait={id} className="relative shrink-0">
            <CharacterAvatar id={id} scale={3} />
            {heart && !heartFlying && <ReceivedHearts from={heart.from} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              {/* Long names wrap onto a second line instead of being cut off. */}
              <h3 className="min-w-0 text-xl font-extrabold uppercase leading-tight [overflow-wrap:anywhere] sm:text-2xl">
                <CharacterName id={id} />
                {canRename(id) && (
                  <button
                    type="button"
                    onClick={() => setRenaming(true)}
                    className="px-focus px-hit ml-1 inline-flex p-0.5 align-middle text-wood-600 hover:text-brick-600"
                    aria-label={t('character.rename')}
                    title={t('character.rename')}
                  >
                    <Icon as={Pencil} size={24} />
                  </button>
                )}
              </h3>
              <LevelBadge key={levelUps} level={progress.level} className={`shrink-0 ${levelUps > 0 ? 'fx-pop' : ''}`} />
            </div>
            {(hasCustomName(id) || progress.level >= MAX_LEVEL || reigning || wins > 0) && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {hasCustomName(id) && <span className="text-sm font-bold uppercase text-wood-600">{role(id)}</span>}
                {reigning && (
                  <Tooltip
                    label={
                      <>
                        <Icon as={Crown} size={12} className="text-brick-700" />
                        {t('champion.reigning')}
                      </>
                    }
                    content={t('champion.reigningHelp', { id: state.prizeHistory[0]?.chronicleId ?? 0 })}
                    triggerClassName={`${chip} bg-flame-300`}
                  />
                )}
                {wins > 0 && (
                  <Tooltip
                    label={
                      <>
                        <Icon as={Trophy} size={12} className="text-ember-700" />
                        <span className="font-arcade text-[9px]">{wins}</span>
                        <span className="sr-only">{t('champion.wins', { count: wins })}</span>
                      </>
                    }
                    content={t('champion.wins', { count: wins })}
                    triggerClassName={`${chip} bg-parchment-200`}
                  />
                )}
                {progress.level >= MAX_LEVEL && (
                  <span className="inline-flex items-center gap-1 bg-flame-300 px-1.5 text-sm font-extrabold uppercase leading-tight text-ink shadow-[0_0_0_2px_#2b1a12]">
                    <Icon as={Crown} size={12} className="text-brick-700" />
                    {t('mastery.badge')}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-bold uppercase text-wood-700">
            {progress.needed
              ? t('character.xp', { current: Math.round(progress.currentInLevel), needed: progress.needed })
              : t('character.maxLevel')}
          </p>
          <div className="relative">
            <ProgressBar percent={progress.percent} label="XP" />
            <RiseGlint value={character.xp} tone="gold" over />
          </div>
        </div>

        {/* Inventory slots: gold, Golden Tickets (when there are any), Normal Tickets, Streak Freezes and Streak Shields
            (when there are any). Counts only; each slot's tooltip spells it out. They wrap on a narrow card. */}
        <div className="flex flex-wrap gap-x-2.5 gap-y-3">
          <InventoryItem label={`${t('character.gold')}: ${formatGold(character.gold)}`} amount={character.gold}>
            <GoldCounter amount={character.gold} spin />
          </InventoryItem>
          {character.goldenTickets > 0 && (
            <InventoryItem label={goldenLabel} amount={character.goldenTickets}>
              <span className="inline-flex items-center gap-1.5 text-ember-700">
                <Icon as={Ticket} size={24} />
                <span className="font-arcade text-[10px]">{character.goldenTickets}</span>
              </span>
            </InventoryItem>
          )}
          <InventoryItem label={ticketLabel} amount={character.tickets} tone="arcane">
            <span className="inline-flex items-center gap-1.5 text-plum-600">
              <Icon as={Ticket} size={24} />
              <span className="font-arcade text-[10px]">{character.tickets}</span>
            </span>
          </InventoryItem>
          {/* Streak Freezes left this chronicle. */}
          <InventoryItem label={freezeLabel} amount={freezes} tone="azure">
            <span className="inline-flex items-center gap-1.5 text-wood-700">
              <Icon as={Snowflake} size={24} />
              <span className="font-arcade text-[10px]">{freezes}</span>
            </span>
          </InventoryItem>
          {/* Streak Shields won on boss reward cards, kept until used (v1.11). */}
          {shields > 0 && (
            <InventoryItem label={shieldLabel} amount={shields} tone="azure">
              <span className="inline-flex items-center gap-1.5 shield-ink">
                <Icon as={Shield} size={24} />
                <span className="font-arcade text-[10px]">{shields}</span>
              </span>
            </InventoryItem>
          )}
        </div>

        {/* Skills as a plain line ("Master Chef 1 · Fast Learner 1"); tap a name for its description. */}
        {character.skills.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm leading-tight">
            {character.skills.map((owned, index) => {
              const def = SKILL_POOL.find((skill) => skill.id === owned.skillId);
              if (!def) return null;
              return (
                <span key={owned.skillId} className="inline-flex items-center gap-1">
                  {index > 0 && (
                    <span aria-hidden className="text-wood-500">
                      ·
                    </span>
                  )}
                  <SkillChip skill={def} level={owned.level} />
                </span>
              );
            })}
          </p>
        )}

        {/* Daily ticket, pinned to the bottom so both cards align. */}
        <div className="mt-auto space-y-3 pt-1">
          {canActAs(id) ? (
            <>
              <Button
                variant={claimed ? 'secondary' : 'moss'}
                className="w-full"
                disabled={claimed}
                onClick={() => {
                  const result = claimDailyTicket(id);
                  setError(result.ok ? null : result.error);
                }}
              >
                <Icon as={claimed ? Check : Ticket} size={24} />
                {claimed ? t('wheel.claimed') : t('wheel.claim')}
              </Button>
              {error && (
                <p className="mt-2 text-sm font-bold text-brick-600" role="alert">
                  {t(error)}
                </p>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm font-bold uppercase text-wood-600">
              <Icon as={claimed ? Check : Ticket} size={24} />
              {claimed ? t('wheel.partnerClaimed') : t('wheel.partnerWaiting')}
            </p>
          )}
          {/* On the partner's card (the one that isn't the active player's): a heart to send them. */}
          {id !== activeCharacter && <HeartButton to={id} onFlying={setHeartFlying} />}
        </div>
      </div>
      {renaming && <RenameCharacterModal characterId={id} open onClose={() => setRenaming(false)} />}
    </motion.div>
  );
}
