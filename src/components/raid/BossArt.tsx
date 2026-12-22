import { DRAGON, DRAGON_KO, GOBLIN, GOBLIN_KO, GOLEM, GOLEM_KO, ICON_DRAGON, ICON_GOBLIN, ICON_GOLEM, ICON_OGRE, ICON_TWINS, MYSTERY_BOSS, OGRE, OGRE_KO, TWIN_A, TWIN_A_KO, TWIN_B, TWIN_B_KO } from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { PixelSprite } from '../ui/pixel/PixelSprite';

/** Each boss's sprite (the twins are two: Sulan and Bulan). */
export const BOSS_SPRITES: Record<Exclude<BossId, 'twins'>, Sprite> = { golem: GOLEM, dragon: DRAGON, ogre: OGRE, goblin: GOBLIN };
export const TWIN_SPRITES: [Sprite, Sprite] = [TWIN_A, TWIN_B];

/** Each boss knocked out (the victory; the twins: both puddles). */
export const BOSS_KO_SPRITES: Record<Exclude<BossId, 'twins'>, Sprite> = { golem: GOLEM_KO, dragon: DRAGON_KO, ogre: OGRE_KO, goblin: GOBLIN_KO };
export const TWIN_KO_SPRITES: [Sprite, Sprite] = [TWIN_A_KO, TWIN_B_KO];

/** Each boss's face, small enough for a line of text (the twins share one). */
const BOSS_FACES: Record<BossId, Sprite> = { golem: ICON_GOLEM, dragon: ICON_DRAGON, twins: ICON_TWINS, ogre: ICON_OGRE, goblin: ICON_GOBLIN };

/** A boss's face as an icon, named for screen readers. */
export function BossFace({ boss, scale = 2 }: { boss: BossId; scale?: number }) {
  const { t } = useLanguage();
  return <PixelSprite frames={[BOSS_FACES[boss]]} scale={scale} className="shrink-0" title={t(`boss.${boss}` as TranslationKey)} />;
}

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

/** Rock colours and the ice each turns into as frost creeps up the Snow Golem. */
const ICE: Record<string, string> = { V: '!', '@': '?', Z: ')', j: 'j', '?': 'j' };

/**
 * The Snow Golem encased in ice up to its frost layers: from the feet up, a fifth of its body per layer (5: all of it),
 * with a jagged white frost line at the edge, so the layers can be counted at a glance.
 */
export function frostedOf(rows: Sprite, layers: number): Sprite {
  if (layers <= 0) return rows;
  return cached(`frost${layers}`, rows, () => {
    const height = rows.length;
    const top = 8;
    return rows.map((row, y) =>
      [...row]
        .map((pixel, x) => {
          const edge = height - ((height - top) * layers) / 5 + ((x * 7) % 3);
          if (!(pixel in ICE) || y < edge) return pixel;
          return y < edge + 1 ? 'j' : ICE[pixel];
        })
        .join(''),
    );
  });
}

/** The sprite in one colour (a white flash when it's hit). */
export function tintOf(rows: Sprite, color: string): Sprite {
  return cached(`tint${color}`, rows, () => rows.map((row) => row.replace(/[^.]/g, color)));
}

function pictureOf(boss: BossId, shadow: boolean, beaten: boolean): Sprite[] {
  if (shadow) return [MYSTERY_BOSS];
  if (boss === 'twins') return beaten ? TWIN_KO_SPRITES : TWIN_SPRITES;
  return [beaten ? BOSS_KO_SPRITES[boss] : BOSS_SPRITES[boss]];
}

/**
 * A small picture of a boss (the Home banner): its sprite with an idle bob (a CSS step, still with reduced motion or low
 * graphics), the twins side by side. `shadow`: who comes next, still unknown: the same hooded shape with burning eyes
 * for every boss. `beaten`: knocked out, slumped with dizzy eyes.
 */
export function BossArt({ boss, scale = 1, shadow = false, beaten = false }: { boss: BossId; scale?: number; shadow?: boolean; beaten?: boolean }) {
  const { t } = useLanguage();
  const sprites = pictureOf(boss, shadow, beaten);
  return (
    // A shadow keeps its name to itself: who comes next is a surprise.
    <span role="img" aria-label={shadow ? t('raid.nextBoss') : t(`boss.${boss}` as TranslationKey)} className="inline-flex items-end gap-0.5">
      {sprites.map((sprite, index) => (
        <PixelSprite
          key={index}
          frames={[sprite]}
          scale={scale}
          // The twins bob out of step.
          className={beaten ? '' : index ? 'raid-bob raid-bob-late' : 'raid-bob'}
        />
      ))}
    </span>
  );
}
