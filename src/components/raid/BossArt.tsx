import { bob, DRAGON, GOBLIN, GOLEM, OGRE, TWIN_A, TWIN_B } from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { PixelSprite } from '../ui/pixel/PixelSprite';

/** Each boss's sprite (the twins are two: Sulan and Bulan). */
export const BOSS_SPRITES: Record<Exclude<BossId, 'twins'>, Sprite> = { golem: GOLEM, dragon: DRAGON, ogre: OGRE, goblin: GOBLIN };
export const TWIN_SPRITES: [Sprite, Sprite] = [TWIN_A, TWIN_B];

/** Glowing colours a silhouette keeps: eyes and frost burning in the dark. */
const GLOW = new Set(['U', 'I', '(', 'Y', 'q']);

/** The sprite as a dark shadow with only its glowing eyes left (the next boss, still in the dark). */
export function shadowOf(rows: Sprite): Sprite {
  return rows.map((row) => row.replace(/[^.]/g, (pixel) => (GLOW.has(pixel) ? pixel : 'D')));
}

/** The sprite in one colour (a white flash when it's hit). */
export function tintOf(rows: Sprite, color: string): Sprite {
  return rows.map((row) => row.replace(/[^.]/g, color));
}

/**
 * A small picture of a boss (the Home banner): its sprite with an idle bob (still with reduced motion or low graphics),
 * the twins side by side. `shadow`: only its outline and glowing eyes (who comes next). `beaten`: greyed out.
 */
export function BossArt({ boss, scale = 1, shadow = false, beaten = false }: { boss: BossId; scale?: number; shadow?: boolean; beaten?: boolean }) {
  const { t } = useLanguage();
  const sprites = boss === 'twins' ? TWIN_SPRITES : [BOSS_SPRITES[boss]];
  return (
    <span role="img" aria-label={t(`boss.${boss}` as TranslationKey)} className={`inline-flex items-end gap-0.5 ${beaten ? 'opacity-60 grayscale' : ''}`}>
      {sprites.map((sprite, index) => (
        <PixelSprite key={index} frames={bob(shadow ? shadowOf(sprite) : sprite)} fps={2} offset={index} scale={scale} />
      ))}
    </span>
  );
}
