import { Heart } from 'pixelarticons/react';
import { useRef, useState } from 'react';
import { useAudio } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { CharacterId } from '../../types';
import { flyTo } from '../../utils/flyTo';
import type { TranslationKey } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { FilledHeart } from '../ui/pixel/FilledHeartIcon';

/**
 * Sends the partner a heart from the active player (once a day): no dialog, just hearts flying to the partner's portrait. It gives the
 * partner a Normal Ticket. Only on the partner's card, for a player who can act. `onFlying`: whether
 * they're still on their way.
 */
export function HeartButton({ to, onFlying }: { to: CharacterId; onFlying: (flying: boolean) => void }) {
  const { t } = useLanguage();
  const { activeCharacter, canActAs, canPlay, sendHeart, heartSentToday } = useGame();
  const { playWheelWinSFX } = useAudio();
  const hearts = useRef<HTMLSpanElement>(null);
  const [error, setError] = useState<TranslationKey | null>(null);
  if (!canPlay || to === activeCharacter || !canActAs(activeCharacter)) return null;
  const sent = heartSentToday(activeCharacter);

  const send = () => {
    const result = sendHeart(activeCharacter);
    setError(result.ok ? null : result.error);
    if (!result.ok) return;
    playWheelWinSFX(0);
    onFlying(true);
    flyTo([...(hearts.current?.querySelectorAll('svg') ?? [])], () => document.querySelector(`[data-portrait="${to}"]`), () => onFlying(false));
  };

  return (
    <div className="relative">
      <Button variant={sent ? 'secondary' : 'primary'} disabled={sent} onClick={send} className="w-full">
        <Icon as={Heart} size={24} className={sent ? 'text-brick-600' : ''} />
        {t(sent ? 'hearts.sent' : 'hearts.send')}
      </Button>
      {/* The hearts that fly: hidden here, over the button's own heart. */}
      <span ref={hearts} aria-hidden className="pointer-events-none invisible absolute inset-0 flex items-center justify-center text-brick-500">
        <Icon as={FilledHeart} size={24} />
        <Icon as={FilledHeart} size={12} />
        <Icon as={FilledHeart} size={12} />
      </span>
      {error && (
        <p className="mt-2 text-sm font-bold text-brick-600" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
