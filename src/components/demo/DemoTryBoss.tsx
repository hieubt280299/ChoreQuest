import { DoorClosed, Moon, Skull, Sword } from 'pixelarticons/react';
import { useState, type ReactNode } from 'react';
import { BOSS_ORDER, FROST_MAX, GUARDS_MAX, MAX_BOSS_LEVEL, TOTEMS, type Totem } from '../../constants/bosses';
import { useGame, type ActionResult } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { CHARACTER_IDS } from '../../constants/characters';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { BossId, BossLevel, DemoStrength } from '../../types';
import { shownHp, type BossFight } from '../../utils/bossRaid';
import { formatGold } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

const LEVELS = Array.from({ length: MAX_BOSS_LEVEL }, (_, index) => (index + 1) as BossLevel);
const upTo = (max: number) => Array.from({ length: max + 1 }, (_, count) => count);
const FROST_LAYERS = upTo(FROST_MAX);
const GUARD_COUNTS = upTo(GUARDS_MAX);
const TWIN_DAYS = ['heal', 'shield', 'enraged'] as const;
const TWINS_LEFT = ['sulan', 'bulan'] as const;

/** One setting: its name beside its choices on wide screens, above them on phones. */
function Row({ label, short, children }: { label: string; short?: boolean; children: ReactNode }) {
  return (
    <div className={`space-y-1.5 sm:grid sm:items-center sm:gap-x-3 sm:space-y-0 ${short ? 'sm:grid-cols-[3.5rem_minmax(0,1fr)]' : 'sm:grid-cols-[8.5rem_minmax(0,1fr)]'}`}>
      <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-wood-700">{label}</p>
      {children}
    </div>
  );
}

function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
  text,
  short,
  children,
}: {
  label: string;
  /** A narrow label column, for a one-word label. */
  short?: boolean;
  /** After the choices, on the same line where there's room. */
  children?: ReactNode;
  options: readonly T[];
  /** Null: none of them (the twins on a Sunday). */
  value: T | null;
  onChange: (value: T) => void;
  text: (value: T) => string;
}) {
  return (
    <Row label={label} short={short}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          {options.map((option) => (
            <Button
              key={option}
              role="radio"
              aria-checked={option === value}
              variant={option === value ? 'primary' : 'secondary'}
              className="min-h-11 !px-2.5 !text-base"
              onClick={() => onChange(option)}
            >
              {text(option)}
            </Button>
          ))}
        </div>
        {children}
      </div>
    </Row>
  );
}

type Pick = (strength: Omit<DemoStrength, 'at' | 'date'>) => void;

/** The strength of the boss that's here, as it is now, each value one tap away. */
function StrengthChoices({ fight, onPick }: { fight: BossFight; onPick: Pick }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  if (fight.boss === 'golem') {
    return <Choices label={t('settings.demoFrost')} options={FROST_LAYERS} value={fight.frost ?? 0} onChange={(frost) => onPick({ frost })} text={String} />;
  }
  if (fight.boss === 'dragon') {
    return <Choices label={t('settings.demoFaces')} options={CHARACTER_IDS} value={fight.shieldFaces ?? null} onChange={(faces) => onPick({ faces })} text={name} />;
  }
  if (fight.boss === 'goblin') {
    return <Choices label={t('raid.guards')} options={GUARD_COUNTS} value={fight.guards?.length ?? 0} onChange={(guards) => onPick({ guards })} text={String} />;
  }
  if (fight.boss === 'twins') {
    const left = shownHp(fight.twins?.b ?? 0) === 0 ? 'sulan' : shownHp(fight.twins?.a ?? 0) === 0 ? 'bulan' : null;
    return (
      <>
        <Choices
          label={t('settings.demoTwins')}
          options={TWIN_DAYS}
          value={left ? 'enraged' : fight.twinHeal ? 'heal' : fight.twinShield ? 'shield' : null}
          onChange={(day) => onPick({ twins: day === 'enraged' ? (left ?? 'sulan') : day })}
          text={(day) => t(`settings.demoTwins.${day}` as TranslationKey)}
        />
        {left && (
          <Choices
            label={t('settings.demoTwinLeft')}
            options={TWINS_LEFT}
            value={left}
            onChange={(twins) => onPick({ twins })}
            text={(twin) => t(twin === 'sulan' ? 'raid.twinA' : 'raid.twinB')}
          />
        )}
      </>
    );
  }
  // The Ogre: any set of totems, numbered from the oldest (the next to break); one turned on is the newest.
  const standing = fight.totems ?? [];
  const toggle = (totem: Totem) => onPick({ totems: standing.includes(totem) ? standing.filter((item) => item !== totem) : [...standing, totem] });
  return (
    <Row label={t('settings.demoTotems')}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('settings.demoTotems')}>
        {TOTEMS.map((totem) => {
          const order = standing.indexOf(totem) + 1;
          return (
            <Button
              key={totem}
              aria-pressed={order > 0}
              variant={order > 0 ? 'primary' : 'secondary'}
              className="min-h-11 !px-3 !text-base"
              onClick={() => toggle(totem)}
            >
              {order > 0 ? `${order}. ` : ''}
              {t(`raid.totem.${totem}` as TranslationKey)}
            </Button>
          );
        })}
        {standing.length > 1 && <span className="text-sm text-wood-600">{t('settings.demoTotemsHint')}</span>}
      </div>
    </Row>
  );
}

/** The HP of the boss that's here (the twins: each one's), so a night's heal shows right here. */
function LiveHp({ fight }: { fight: BossFight }) {
  const { t } = useLanguage();
  const bars = fight.twins
    ? [
        { name: t('raid.twinA'), hp: fight.twins.a, max: fight.twins.max },
        { name: t('raid.twinB'), hp: fight.twins.b, max: fight.twins.max },
      ]
    : [{ name: t('settings.demoHp'), hp: fight.hp, max: fight.maxHp }];
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-base font-extrabold uppercase text-wood-700" role="status">
      {bars.map(({ name, hp, max }) => (
        <span key={name} className="inline-flex items-baseline gap-1.5">
          {name}
          <span className="font-arcade text-xs">
            {formatGold(shownHp(hp))}/{formatGold(shownHp(max))}
          </span>
        </span>
      ))}
    </p>
  );
}

/**
 * Demo only ("Try a boss", v1.11), one compact block: bring any boss at any level this week, at full HP; set the strength of
 * the one that's here by hand (frost layers, the shield's side, the twins' day, totems, guards); then skip to the next night
 * (the Boss screen opens and plays it),
 * beat it (the victory screen and the reward cards) or let it escape (the quiet week after). Every case can be checked
 * without waiting for the rotation or the days.
 */
export function DemoTryBoss({ onWatch }: { onWatch: () => void }) {
  const { t } = useLanguage();
  const { bossNow, tryDemoBoss, setDemoStrength, skipDemoNight, beatDemoBoss, escapeDemoBoss } = useGame();
  // Start from this week's boss, so coming back here shows what's on.
  const [boss, setBoss] = useState<BossId>(bossNow?.raid.boss ?? BOSS_ORDER[0]);
  const [level, setLevel] = useState<BossLevel>(bossNow?.raid.level ?? 1);
  const [error, setError] = useState<TranslationKey | null>(null);
  const show = (result: ActionResult) => setError(result.ok ? null : result.error);
  // The night plays on the Boss screen: dusk, what it did to the boss, morning.
  const skipNight = () => {
    const result = skipDemoNight();
    show(result);
    if (result.ok) onWatch();
  };
  // The boss that's here, while it can still be fought.
  const live = bossNow && !bossNow.fight.over && !bossNow.raid.result ? bossNow.fight : null;
  const action = 'min-h-11 flex-auto !px-3 !text-base sm:flex-none';

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <Choices short label={t('settings.demoBossPick')} options={BOSS_ORDER} value={boss} onChange={setBoss} text={(id) => t(`boss.${id}` as TranslationKey)} />
        <Choices short label={t('settings.demoLevelPick')} options={LEVELS} value={level} onChange={setLevel} text={String}>
          <Button variant="secondary" className={action} onClick={() => show(tryDemoBoss(boss, level))}>
            <Icon as={Skull} size={24} />
            {t('settings.demoTryBossStart')}
          </Button>
        </Choices>
      </div>

      <div className="space-y-3 border-t-2 border-ink/10 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-lg font-extrabold uppercase leading-tight text-brick-600">
            {live ? t('settings.demoStrengthOf', { boss: t(`boss.${live.boss}` as TranslationKey) }) : t('settings.demoStrength')}
          </p>
          {live && <LiveHp fight={live} />}
        </div>
        {live ? (
          <StrengthChoices fight={live} onPick={(strength) => show(setDemoStrength(strength))} />
        ) : (
          <p className="text-sm text-wood-600">{t('settings.demoStrengthNone')}</p>
        )}
      </div>

      <div className="space-y-2 border-t-2 border-ink/10 pt-4">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className={action} disabled={!live} onClick={skipNight}>
            <Icon as={Moon} size={24} />
            {t('settings.demoNight')}
          </Button>
          <Button variant="secondary" className={action} onClick={() => show(beatDemoBoss())}>
            <Icon as={Sword} size={24} />
            {t('settings.demoBoss')}
          </Button>
          <Button variant="secondary" className={action} onClick={() => show(escapeDemoBoss())}>
            <Icon as={DoorClosed} size={24} />
            {t('settings.demoEscape')}
          </Button>
        </div>
        <p className="text-sm text-wood-600">{t('settings.demoNightHint')}</p>
        {error && (
          <p className="text-base font-bold text-brick-600" role="alert">
            {t(error)}
          </p>
        )}
      </div>
    </div>
  );
}
