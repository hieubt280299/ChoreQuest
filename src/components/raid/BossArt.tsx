import { DRAGON, DRAGON_KO, GOBLIN, GOBLIN_KO, GOLEM, GOLEM_KO, OGRE, OGRE_KO, TWIN_A, TWIN_A_KO, TWIN_B, TWIN_B_KO } from '../../assets/bossSprites';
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

/** Each boss knocked out (the victory; the twins: both puddles). */
export const BOSS_KO_SPRITES: Record<Exclude<BossId, 'twins'>, Sprite> = { golem: GOLEM_KO, dragon: DRAGON_KO, ogre: OGRE_KO, goblin: GOBLIN_KO };
export const TWIN_KO_SPRITES: [Sprite, Sprite] = [TWIN_A_KO, TWIN_B_KO];

/**
 * Derived sprites are made once per sprite and kept: the same rows every render, so the memoised pixel drawing
 * (`PixelRects`) never redraws a boss's hundreds of rects for nothing.
 */
const derived = new Map<string, WeakMap<Sprite, Sprite>>();
function cached(kind: string, rows: Sprite, make: () => Sprite): Sprite {
  let byRows = derived.get(kind);
  if (!byRows) derived.set(kind, (byRows = new WeakMap()));
  let made = byRows.get(rows);
  if (!made) byRows.set(rows, (made = make()));
  return made;
}

/** The sprite as a dark shadow with only its glowing eyes left (the next boss, still in the dark). */
export function shadowOf(rows: Sprite): Sprite {
  return cached('shadow', rows, () => rows.map((row) => row.replace(/[^.]/g, (pixel) => (GLOW.has(pixel) ? pixel : 'D'))));
}

/** The sprite in one colour (a white flash when it's hit). */
export function tintOf(rows: Sprite, color: string): Sprite {
  return cached(`tint${color}`, rows, () => rows.map((row) => row.replace(/[^.]/g, color)));
}

/**
 * A small picture of a boss (the Home banner): its sprite with an idle bob (a CSS step, still with reduced motion or low
 * graphics), the twins side by side. `shadow`: only its outline and glowing eyes (who comes next). `beaten`: knocked
 * out, slumped with dizzy eyes.
 */
export function BossArt({ boss, scale = 1, shadow = false, beaten = false }: { boss: BossId; scale?: number; shadow?: boolean; beaten?: boolean }) {
  const { t } = useLanguage();
  const sprites = beaten
    ? boss === 'twins'
      ? TWIN_KO_SPRITES
      : [BOSS_KO_SPRITES[boss]]
    : boss === 'twins'
      ? TWIN_SPRITES
      : [BOSS_SPRITES[boss]];
  return (
    // A shadow keeps its name to itself: who comes next is a surprise.
    <span role="img" aria-label={shadow ? t('raid.nextBoss') : t(`boss.${boss}` as TranslationKey)} className="inline-flex items-end gap-0.5">
      {sprites.map((sprite, index) => (
        <PixelSprite
          key={index}
          frames={[shadow ? shadowOf(sprite) : sprite]}
          scale={scale}
          // The twins bob out of step.
          className={beaten ? '' : index ? 'raid-bob raid-bob-late' : 'raid-bob'}
        />
      ))}
    </span>
  );
}
