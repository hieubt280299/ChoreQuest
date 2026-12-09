import {
  bob,
  DRAGON,
  FROST,
  GOBLIN,
  GOLEM,
  GUARD,
  OGRE,
  TOTEM_HEALING,
  TOTEM_SHIELD,
  TOTEM_WIND,
  TWIN_A,
  TWIN_B,
} from '../../assets/bossSprites';
import type { Sprite } from '../../assets/sprites';
import { FROST_MAX, type Totem } from '../../constants/bosses';
import { useLanguage } from '../../context/LanguageContext';
import type { BossId } from '../../types';
import type { BossFight } from '../../utils/bossRaid';
import type { TranslationKey } from '../../utils/i18n';
import { PixelSprite } from '../ui/pixel/PixelSprite';

const SPRITES: Record<Exclude<BossId, 'twins'>, Sprite> = { golem: GOLEM, dragon: DRAGON, ogre: OGRE, goblin: GOBLIN };
const TOTEM_SPRITES: Record<Totem, Sprite> = { healing: TOTEM_HEALING, wind: TOTEM_WIND, shield: TOTEM_SHIELD };
const EPSILON = 1e-6;

/**
 * A boss's pixel sprite with an idle bob (still with reduced motion or low graphics), and what its strength shows: the
 * Golem's frost, the Ogre's totems, the Goblin's guards, the two Twins (a fallen twin greyed out). `fallen`: the victory
 * screen's topple (`.boss-fall`); `beaten`: greyed out on the Boss card.
 */
export function BossArt({
  boss,
  fight,
  scale = 3,
  fallen = false,
  beaten = false,
}: {
  boss: BossId;
  fight?: Pick<BossFight, 'frost' | 'totems' | 'guards' | 'twins'> | null;
  scale?: number;
  fallen?: boolean;
  beaten?: boolean;
}) {
  const { t } = useLanguage();
  const name = t(`boss.${boss}` as TranslationKey);
  const tone = `${beaten ? 'opacity-60 grayscale' : ''} ${fallen ? 'boss-fall' : ''}`;

  if (boss === 'twins') {
    const down = (hp: number | undefined) => beaten || (hp !== undefined && hp <= EPSILON);
    return (
      <span role="img" aria-label={name} className={`inline-flex items-end gap-1 ${tone}`}>
        <span className={down(fight?.twins?.a) ? 'opacity-40 grayscale' : ''}>
          <PixelSprite frames={bob(TWIN_A)} fps={2} scale={scale + 1} />
        </span>
        <span className={down(fight?.twins?.b) ? 'opacity-40 grayscale' : ''}>
          <PixelSprite frames={bob(TWIN_B)} fps={2} offset={1} scale={scale + 1} />
        </span>
      </span>
    );
  }

  const frost = fight?.frost ?? 0;
  return (
    <span role="img" aria-label={name} className="inline-flex items-end gap-1.5">
      <span className={`relative inline-block ${tone}`}>
        <PixelSprite frames={bob(SPRITES[boss])} fps={2} scale={scale} />
        {boss === 'golem' && frost > 0 && !beaten && (
          // Frost layers: the ice gets thicker with each one.
          <span className="pointer-events-none absolute inset-0" style={{ opacity: 0.25 + (0.75 * frost) / FROST_MAX }}>
            <PixelSprite frames={bob(FROST)} fps={2} scale={scale} />
          </span>
        )}
      </span>
      {boss === 'ogre' && !beaten && (fight?.totems?.length ?? 0) > 0 && (
        <span className="flex items-end gap-0.5">
          {fight!.totems!.map((totem) => (
            <PixelSprite key={totem} frames={[TOTEM_SPRITES[totem]]} scale={scale} title={t(`raid.totem.${totem}` as TranslationKey)} />
          ))}
        </span>
      )}
      {boss === 'goblin' && !beaten && (fight?.guards?.length ?? 0) > 0 && (
        <span className="flex items-end gap-0.5">
          {fight!.guards!.map((_, index) => (
            <PixelSprite key={index} frames={bob(GUARD)} fps={2} offset={index} scale={scale} />
          ))}
        </span>
      )}
    </span>
  );
}
