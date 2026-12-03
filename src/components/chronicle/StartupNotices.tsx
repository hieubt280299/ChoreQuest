import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { Gift } from 'pixelarticons/react';
import { useLanguage } from '../../context/LanguageContext';
import { trialSeenKey, useThemeScope } from '../../hooks/useTheme';
import { addDays, getLevelFromXp, skillPointsAvailable } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { lastEndedTrial } from '../../utils/trials';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { chronicleSummaryDue } from '../../utils/chronicleRewards';
import { markPatchNotesSeen, patchNotesPending } from '../../utils/seenVersion';
import { PatchNotesModal } from '../settings/PatchNotesModal';
import { RefundNoticeModal } from '../skills/RefundNoticeModal';
import { ChronicleSummaryModal } from './ChronicleSummaryModal';

const summaryKey = (scope: string) => `chorequest.summarySeen.${scope}`;

/** A cosmetic trial's end is told once per device, for two weeks after it, to players who saw it. */
const TRIAL_OVER_NOTICE_DAYS = 14;
const trialOverKey = (trialId: string, scope: string) => `chorequest.trialOver.${trialId}.${scope}`;

function readFlag(key: string | null): boolean {
  if (!key) return false;
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function readSummarySeen(scope: string | null): number | null {
  if (!scope) return null;
  try {
    const value = Number(localStorage.getItem(summaryKey(scope)));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Notices shown when the app opens, one at a time: "What's New" once after each update, then (once per player) that
 * a rebalance refunded their skill points, then the last chronicle's summary the first time the app opens during
 * the new one, whichever day that is (once per household on this device), then that a cosmetic trial this device took
 * part in has ended.
 */
export function StartupNotices({ onOpenRewards, onOpenSkills }: { onOpenRewards: () => void; onOpenSkills: () => void }) {
  const { t } = useLanguage();
  const { state, today, activeCharacter, canActAs, dismissRefundNotice } = useGame();
  const scope = useThemeScope();
  const [patchOpen, setPatchOpen] = useState(patchNotesPending);
  const [summarySeen, setSummarySeen] = useState(() => readSummarySeen(scope));

  const character = state.characters[activeCharacter];
  const showRefund = !patchOpen && !!character.refundNotice && canActAs(activeCharacter);
  const due = chronicleSummaryDue(state);
  // After the notices above are closed, and only for a chronicle not shown on this device yet.
  const showSummary = !patchOpen && !showRefund && !!due && (summarySeen === null || summarySeen < due.chronicleId);

  const ended = lastEndedTrial(today);
  const overKey = ended && scope ? trialOverKey(ended.id, scope) : null;
  const [overSeen, setOverSeen] = useState(() => readFlag(overKey));
  const sawTrial = !!ended && !!scope && readFlag(trialSeenKey(ended.id, scope));
  const showTrialOver =
    !patchOpen && !showRefund && !showSummary && !!ended && sawTrial && !overSeen && today <= addDays(ended.to, TRIAL_OVER_NOTICE_DAYS);
  const dismissTrialOver = () => {
    setOverSeen(true);
    try {
      if (overKey) localStorage.setItem(overKey, '1');
    } catch {
      // Storage unavailable: it may show again on the next launch.
    }
  };

  const dismissSummary = () => {
    if (!due || !scope) return;
    setSummarySeen(due.chronicleId);
    try {
      localStorage.setItem(summaryKey(scope), String(due.chronicleId));
    } catch {
      // Storage unavailable: it may show again on the next launch today.
    }
  };

  return (
    <>
      <PatchNotesModal
        open={patchOpen}
        onClose={() => {
          markPatchNotesSeen();
          setPatchOpen(false);
        }}
      />
      <RefundNoticeModal
        open={showRefund}
        points={skillPointsAvailable(getLevelFromXp(character.xp), character.skills)}
        onClose={() => dismissRefundNotice(activeCharacter)}
        onOpenSkills={() => {
          dismissRefundNotice(activeCharacter);
          onOpenSkills();
        }}
      />
      <Modal
        open={showTrialOver}
        onClose={dismissTrialOver}
        title={ended ? t(`trial.${ended.theme}.overTitle` as TranslationKey) : ''}
      >
        <div className="space-y-4">
          <p className="flex items-start gap-3 text-lg leading-snug">
            <Icon as={Gift} size={24} className="mt-0.5 shrink-0 text-brick-600" />
            {ended ? t(`trial.${ended.theme}.over` as TranslationKey) : ''}
          </p>
          <Button className="w-full" onClick={dismissTrialOver}>
            {t('common.close')}
          </Button>
        </div>
      </Modal>
      <ChronicleSummaryModal
        result={showSummary ? due : null}
        onClose={dismissSummary}
        onOpenRewards={() => {
          dismissSummary();
          onOpenRewards();
        }}
      />
    </>
  );
}
