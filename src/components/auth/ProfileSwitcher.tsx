import { Crown, Shirt } from 'pixelarticons/react';
import { useGame } from '../../context/GameContext';
import { useHeldPortrait } from '../../hooks/useHeldPortrait';
import { useWheelBusy } from '../../hooks/useWheelBusy';
import { useHousehold } from '../../context/HouseholdContext';
import { useLanguage } from '../../context/LanguageContext';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { Icon } from '../ui/Icon';
import { CHARACTER_IDS } from '../../constants/characters';
import type { CharacterId } from '../../types';

/** A character's face in the header, where a newly unlocked avatar flies to (it changes as the avatar lands). */
function Portrait({ id }: { id: CharacterId }) {
  return (
    <span data-header-portrait={id} className="inline-flex shrink-0">
      <CharacterAvatar id={id} avatar={useHeldPortrait(id)} scale={2} framed={false} />
    </span>
  );
}

/**
 * Your character in the header; tapping it opens the wardrobe (themes and avatars). In the demo both characters share
 * one compact switch: tapping the other one switches to it, tapping the active one opens the wardrobe.
 */
export function ProfileSwitcher({ onOpenWardrobe }: { onOpenWardrobe: () => void }) {
  const { t } = useLanguage();
  const { activeCharacter, setActiveCharacter, canSwitchCharacter } = useGame();
  const locked = useWheelBusy();
  const { status, isModerator } = useHousehold();

  if (!canSwitchCharacter) {
    return (
      <button
        type="button"
        onClick={onOpenWardrobe}
        className="px-btn px-btn-primary shrink-0 gap-1 py-1 pl-1 pr-2.5 text-lg"
        aria-label={`${t('household.youAre')} ${t(`character.${activeCharacter}`)} · ${t('cosmetics.title')}`}
      >
        <Portrait id={activeCharacter} />
        <span className="hidden min-[360px]:inline">{t(`character.${activeCharacter}`)}</span>
        {status === 'ready' && isModerator && (
          <span title={t('household.moderator')}>
            <Icon as={Crown} size={24} className="text-brick-700" />
          </span>
        )}
        <Icon as={Shirt} size={12} className="text-ink/70" />
      </button>
    );
  }

  return (
    <div className="px-slot-dark flex shrink-0 items-center gap-1 p-1" role="group" aria-label={t('profile.playingAs')}>
      {CHARACTER_IDS.map((id) => {
        const active = activeCharacter === id;
        return (
          <button
            key={id}
            type="button"
            disabled={locked && !active}
            onClick={() => (active ? onOpenWardrobe() : setActiveCharacter(id))}
            aria-pressed={active}
            aria-label={active ? `${t(`character.${id}`)} · ${t('cosmetics.title')}` : t(`character.${id}`)}
            className={`px-btn h-9 min-w-9 gap-1 px-1 py-0.5 text-lg ${active ? 'px-btn-primary' : 'opacity-60 hover:opacity-100'}`}
          >
            <Portrait id={id} />
            <span className="hidden sm:inline">{t(`character.${id}`)}</span>
            {active && <Icon as={Shirt} size={12} className="hidden text-ink/70 sm:inline" />}
          </button>
        );
      })}
    </div>
  );
}
