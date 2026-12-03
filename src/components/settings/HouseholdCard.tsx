import { Castle, Crown, Logout } from 'pixelarticons/react';
import { useState } from 'react';
import { useHousehold } from '../../context/HouseholdContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { HouseholdMember } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { CharacterName } from '../ui/CharacterName';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { HouseholdCode } from '../ui/HouseholdCode';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { Modal } from '../ui/Modal';
import { TEXT_ACTION } from '../ui/textAction';
import { CHARACTER_IDS } from '../../constants/characters';

/** Join code, members and roles, and leaving. Only shown for online households. */
export function HouseholdCard() {
  const { t } = useLanguage();
  const { role, hasCustomName } = useCharacterName();
  const { status, household, me, isCreator, grantModerator, revokeModerator, leaveHousehold } = useHousehold();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  if (status !== 'ready' || !household || !me) return null;

  const members = household.data.memberIds
    .map((id) => household.data.members[id])
    .filter((member): member is HouseholdMember => !!member);
  const isLast = members.length <= 1;
  const missing = CHARACTER_IDS.filter((id) => !members.some((member) => member.characterId === id));

  const run = async (action: () => Promise<{ ok: boolean; error?: TranslationKey }>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    if (!result.ok && result.error) setError(result.error);
    setBusy(false);
    return result.ok;
  };

  return (
    <Card>
      <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold uppercase tracking-wide text-brick-600">
        <Icon as={Castle} size={24} />
        {t('household.title')}
      </h2>
      {/* The join code only matters while a slot is free. */}
      {members.length < 2 && (
        <div className="mb-5">
          <p className="mb-2 text-base font-extrabold uppercase text-wood-700">{t('household.code')}</p>
          <HouseholdCode code={household.data.code} />
        </div>
      )}

      <p className="mb-3 text-base font-extrabold uppercase text-wood-700">{t('household.members')}</p>
      <ul className="space-y-3">
        {members.map((member) => {
          const isMe = member.uid === me.uid;
          return (
            <li key={member.uid} className="px-slot flex items-start gap-3 p-3">
              <CharacterAvatar id={member.characterId} scale={2} framed={false} className="shrink-0" />
              {/* Name, then details on their own lines, then the role badge and action: nothing overlaps on narrow screens. */}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words text-lg font-extrabold leading-tight">
                  <CharacterName id={member.characterId} />
                </p>
                <p className="flex flex-wrap gap-x-2 text-sm font-bold uppercase leading-tight text-wood-600">
                  {hasCustomName(member.characterId) && <span>{role(member.characterId)}</span>}
                  {isMe && <span>({t('household.you')})</span>}
                  {member.uid === household.data.createdBy && <span className="text-brick-600">{t('household.creator')}</span>}
                </p>
                {member.email && <p className="truncate text-sm text-wood-600">{member.email}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {member.role === 'moderator' ? (
                    <span className="px-level font-sans text-sm font-extrabold uppercase">
                      <Icon as={Crown} size={12} />
                      {t('household.moderator')}
                    </span>
                  ) : (
                    <span className="text-sm font-extrabold uppercase text-wood-600">{t('household.member')}</span>
                  )}
                  {isCreator && !isMe && (
                    <IconButton
                      icon={Crown}
                      align="right"
                      className="ml-auto"
                      variant={member.role === 'moderator' ? 'secondary' : 'primary'}
                      label={member.role === 'moderator' ? t('household.revokeModerator') : t('household.makeModerator')}
                      disabled={busy}
                      onClick={() =>
                        void run(() => (member.role === 'moderator' ? revokeModerator(member.uid) : grantModerator(member.uid)))
                      }
                    />
                  )}
                </div>
              </div>
            </li>
          );
        })}
        {missing.map((id) => (
          <li key={id} className="px-slot flex items-center gap-3 p-3 opacity-60">
            <CharacterAvatar id={id} scale={2} framed={false} />
            <p className="flex-1 text-lg font-extrabold">{t(`character.${id}`)}</p>
            <span className="text-sm font-bold uppercase text-wood-600">{t('household.emptySlot')}</span>
          </li>
        ))}
      </ul>

      {error && !confirmLeave && (
        <p className="mt-4 bg-brick-600 px-3 py-2 text-base font-bold text-parchment-50 shadow-[0_0_0_3px_#2b1a12]" role="alert">
          {t(error)}
        </p>
      )}
      {/* Rarely used: a quiet text action (it still asks to confirm). */}
      <div className="mt-4 flex justify-end border-t-[3px] border-ink/15 pt-2">
        <button type="button" className={`${TEXT_ACTION} text-brick-600`} onClick={() => setConfirmLeave(true)}>
          <Icon as={Logout} size={12} />
          {t('household.leave')}
        </button>
      </div>

      <Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} title={t('household.leaveConfirmTitle')}>
        <p className="mb-3 text-base">{t('household.leaveConfirm')}</p>
        {isLast && <p className="mb-3 text-base font-extrabold text-brick-600">{t('household.leaveLast')}</p>}
        {error && (
          <p className="mb-3 bg-brick-600 px-3 py-2 text-base font-bold text-parchment-50" role="alert">
            {t(error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            {t('tasks.cancel')}
          </Button>
          <Button
            variant="brick"
            disabled={busy}
            onClick={() => void run(leaveHousehold).then((ok) => ok && setConfirmLeave(false))}
          >
            <Icon as={Logout} size={24} />
            {t('household.leave')}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
