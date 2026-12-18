import { useAudio } from '../../context/AudioContext';
import { COSMETIC_TRIALS } from '../../constants/cosmetics';
import { useLanguage } from '../../context/LanguageContext';
import { PixelSwitch } from '../ui/PixelSwitch';

/** The Christmas trial's songs. */
const CHRISTMAS_MUSIC = COSMETIC_TRIALS.find((trial) => trial.theme === 'christmas')?.music ?? [];

/** Demo only (v1.10): hear the Christmas songs any time. Turning it on also turns sound and music on, to be heard. */
export function ChristmasMusicPreview() {
  const { t } = useLanguage();
  const audio = useAudio();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-lg font-bold">{t('settings.previewChristmasMusic')}</span>
        <PixelSwitch
          checked={audio.songPreview !== null}
          onChange={(on) => {
            audio.setSongPreview(on ? CHRISTMAS_MUSIC : null);
            // A preview should be heard: turn sound and music on with it.
            if (on) {
              if (audio.isMuted) audio.setMuted(false);
              if (!audio.bgmEnabled) audio.setBgmEnabled(true);
            }
          }}
          label={t('settings.previewChristmasMusic')}
        />
      </div>
      <p className="text-sm text-wood-600">{t('settings.previewChristmasMusicHint')}</p>
    </div>
  );
}
