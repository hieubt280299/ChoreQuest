import { ChevronUp, Plus } from 'pixelarticons/react';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { HALL_OF_FAME_EVERY, MAX_SKILL_LEVEL, MAX_SKILLS_PER_CHARACTER, SKILL_POOL } from '../../constants/gameRules';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCharacterName } from '../../hooks/useCharacterName';
import type { Character, CharacterId, SkillDefinition } from '../../types';
import { getLevelFromXp, skillPointsAvailable } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { availableSkillFilters, matchesSkillFilter, type SkillFilter } from '../../utils/skillFilters';
import { CharacterName, NAME_SLOT, spliceName } from '../ui/CharacterName';
import { Card } from '../ui/Card';
import { CharacterAvatar } from '../ui/CharacterAvatar';
import { Glint } from '../ui/Glint';
import { IconButton } from '../ui/IconButton';
import { LevelBadge } from '../ui/LevelBadge';
import { PageHeader } from '../ui/PageHeader';
import { SkillIcon } from '../ui/SkillIcon';
import { Tooltip } from '../ui/Tooltip';
import { UpgradePreview, useNextLevelPreview } from './NextLevelPreview';
import { SkillConfirm, type SkillChoice } from './SkillConfirm';
import { SkillDescription, skillLevelTable, skillLevelValues } from './SkillDescription';
import { spouseOf } from '../../constants/characters';
import { useCardFlight } from '../../hooks/useCardFlight';
import { useLater } from '../../hooks/useLater';

/**
 * Four chunky tier pips. Given the skill, hovering or tapping them shows its values at all 4 levels, the current
 * one highlighted ("XP gain: 10% / 20% / 30% / 40%"). `fresh` pops the newest pip in. `onPreview`:
 * the description above also shows its next level meanwhile, so the bubble opens below to leave it in view.
 */
export function TierPips({
  level,
  skill,
  fresh = false,
  onPreview,
}: {
  level: number;
  skill?: SkillDefinition;
  fresh?: boolean;
  onPreview?: (show: boolean) => void;
}) {
  const { t } = useLanguage();
  const pips = (
    <span className="flex gap-1.5" aria-hidden>
      {[1, 2, 3, 4].map((tier) => (
        <span
          key={tier}
          className={`h-3 w-6 ${fresh && level === tier ? 'fx-pop fx-pop-late' : ''} ${level >= tier ? 'bg-ember-500 shadow-[inset_0_-3px_0_0_#a44a14,0_0_0_2px_#2b1a12]' : 'bg-parchment-300 shadow-[0_0_0_2px_#2b1a12]'}`}
        />
      ))}
    </span>
  );
  if (!skill) return <span className="flex" aria-label={`${level}/4`}>{pips}</span>;
  return (
    <Tooltip
      label={pips}
      ariaLabel={t('skills.table.label', { level })}
      triggerClassName="px-hit inline-flex items-center py-1"
      prefer={onPreview ? 'below' : 'above'}
      onOpenChange={onPreview}
      content={
        <span className="block space-y-0.5">
          <span className="block font-extrabold">{t('skills.table.title')}</span>
          {skillLevelTable(skill).map((row) => {
            const values = skillLevelValues(skill, row.field);
            // The same at every level (Fortune's Favor's 2 tickets): shown once, not "2 / 2 / 2 / 2".
            const same = values.every((value) => value === values[0]);
            return (
              <span key={row.label} className="block">
                <span className="text-wood-700">{t(row.label)}: </span>
                {same
                  ? level > 0
                    ? <strong className="font-extrabold text-brick-600">{values[0]}</strong>
                    : values[0]
                  : values.map((value, index) => (
                      <Fragment key={index}>
                        {index > 0 && ' / '}
                        {index + 1 === level ? <strong className="font-extrabold text-brick-600">{value}</strong> : value}
                      </Fragment>
                    ))}
              </span>
            );
          })}
        </span>
      }
    />
  );
}

function CharacterSkillHeader({ character, viewOnly }: { character: Character; viewOnly?: boolean }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  const level = getLevelFromXp(character.xp);
  const points = skillPointsAvailable(level, character.skills);
  return (
    <Card tone="wood" className="flex items-center gap-3 p-3">
      <CharacterAvatar id={character.id} scale={2} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-2xl font-extrabold uppercase leading-none text-parchment-50" title={name(character.id)}>
          <CharacterName id={character.id} />
        </h2>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold text-parchment-300">
          {t('skills.owned', { count: character.skills.length, max: MAX_SKILLS_PER_CHARACTER })}
          {viewOnly && (
            <span className="whitespace-nowrap bg-ink/60 px-1.5 uppercase text-parchment-100">{t('household.viewOnly')}</span>
          )}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <LevelBadge level={level} />
        {!viewOnly && (
          <span className={`text-base font-extrabold uppercase ${points > 0 ? 'text-flame-300' : 'text-parchment-300'}`}>
            {t('character.skillPoints', { count: points })}
          </span>
        )}
      </div>
    </Card>
  );
}

/** One skill card with its unlock / upgrade action. */
function SkillCard({
  skill,
  level,
  editable,
  canUnlock,
  canUpgrade,
  onUnlock,
  onUpgrade,
  extra,
  fresh,
  arriving,
  characterLevel,
}: {
  skill: SkillDefinition;
  level: number;
  editable: boolean;
  canUnlock: boolean;
  canUpgrade: boolean;
  onUnlock: () => void;
  onUpgrade: () => void;
  extra?: ReactNode;
  /** Just learned or upgraded: a violet glint, and its icon and newest pip pop. */
  fresh: boolean;
  /** Just learned and still on its way: its place in the Learned list is kept, empty. */
  arriving: boolean;
  characterLevel: number;
}) {
  const { t } = useLanguage();
  const next = useNextLevelPreview();
  return (
    <Card
      className={`px-focus isolate !py-3 !pl-3 !pr-3 ${arriving ? 'opacity-0' : ''}`}
      // Takes the focus when it lands in the Learned list, so a screen reader says where it went.
      tabIndex={-1}
      role="group"
      aria-label={t(skill.nameKey as TranslationKey)}
      data-skill={skill.id}
    >
      {fresh && <span aria-hidden className="skill-ward pointer-events-none absolute inset-0 -z-10" />}
      <Glint tone="arcane" play={fresh} />
      <div className="flex items-center gap-3">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center ${level > 0 ? 'px-slot-dark text-flame-300' : 'px-slot text-wood-500'} ${fresh ? 'fx-pop' : ''}`}
        >
          <SkillIcon icon={skill.icon} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold leading-tight">{t(skill.nameKey as TranslationKey)}</p>
          <SkillDescription skill={skill} level={level} showNext={next.showNext} characterLevel={characterLevel} className="text-base leading-snug text-wood-600" />
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <TierPips level={level} skill={skill} fresh={fresh} onPreview={next.setPips} />
            {extra}
          </div>
        </div>
        {level === MAX_SKILL_LEVEL ? (
          <span className="text-base font-extrabold uppercase text-moss-700">{t('skills.maxed')}</span>
        ) : !editable ? null : level > 0 ? (
          <UpgradePreview onShow={next.setButton}>
            <IconButton icon={ChevronUp} variant="primary" align="right" prefer="below" label={t('skills.upgrade')} disabled={!canUpgrade} onClick={onUpgrade} />
          </UpgradePreview>
        ) : (
          <IconButton icon={Plus} align="right" label={t('skills.unlock')} disabled={!canUnlock} onClick={onUnlock} />
        )}
      </div>
    </Card>
  );
}

/**
 * Your character's skills, split into Learned and Unlearned (hidden once all 8 slots are used). Each list
 * keeps the fixed pool order. A learned skill flies to its place in the Learned list and lights up there; unlock buttons
 * pause until it lands, so a quick second tap can't hit the skill that slid into its place.
 */
function SkillTree({ characterId }: { characterId: CharacterId }) {
  const { t } = useLanguage();
  const { state, unlockSkill, upgradeSkill, canActAs } = useGame();
  const [cooling, setCooling] = useState(false);
  const later = useLater();
  // The skill just learned or upgraded, lit up for a moment (a learned one moves to the Learned list as it does).
  const [fresh, setFresh] = useState<string | null>(null);
  const freshLater = useLater();
  const lightUp = (skillId: string) => {
    setFresh(skillId);
    freshLater(() => setFresh(null), 2600);
  };
  // The skill flying up to the Learned list.
  const [arriving, setArriving] = useState<string | null>(null);
  const prepareFlight = useCardFlight();
  const tree = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState<SkillChoice | null>(null);
  const [filter, setFilter] = useState<SkillFilter>('all');
  const character = state.characters[characterId];
  const points = skillPointsAvailable(getLevelFromXp(character.xp), character.skills);
  const editable = canActAs(characterId);
  const levelOf = (skillId: string) => character.skills.find((item) => item.skillId === skillId)?.level ?? 0;
  const learned = SKILL_POOL.filter((skill) => levelOf(skill.id) > 0);
  const notLearned = SKILL_POOL.filter((skill) => levelOf(skill.id) === 0);
  // Chips only for filters that still have something to learn; one that just emptied falls back to All.
  const filters = availableSkillFilters(notLearned);
  const activeFilter = filters.includes(filter) ? filter : 'all';
  const unlearned = notLearned.filter((skill) => matchesSkillFilter(skill, activeFilter));
  const slotsFull = character.skills.length >= MAX_SKILLS_PER_CHARACTER;

  const cardOf = (skillId: string) => tree.current?.querySelector<HTMLElement>(`[data-skill="${skillId}"]`) ?? null;
  const unlock = (skillId: string) => {
    // The card as it looks now: learning it takes it off the Unlearned list.
    const flight = prepareFlight(cardOf(skillId));
    if (unlockSkill(characterId, skillId).ok) {
      setCooling(true);
      setArriving(skillId);
      flight.start(
        () => cardOf(skillId),
        () => {
          setArriving(null);
          lightUp(skillId);
          later(() => setCooling(false), 300);
          cardOf(skillId)?.focus({ preventScroll: true });
        },
      );
    }
  };
  const card = (skill: SkillDefinition) => {
    const level = levelOf(skill.id);
    return (
      <SkillCard
        key={skill.id}
        skill={skill}
        level={level}
        editable={editable}
        canUnlock={!cooling && level === 0 && points > 0 && !slotsFull}
        canUpgrade={level > 0 && level < MAX_SKILL_LEVEL && points > 0}
        onUnlock={() => setChoice({ skill, level })}
        onUpgrade={() => setChoice({ skill, level })}
        fresh={fresh === skill.id}
        arriving={arriving === skill.id}
        characterLevel={getLevelFromXp(character.xp)}
        extra={
          skill.effect.kind === 'mvp_tickets' && level > 0 ? (
            <span className="text-sm font-bold uppercase text-wood-600">
              {t('skills.mvpProgress', { count: character.mvpDays % HALL_OF_FAME_EVERY, every: HALL_OF_FAME_EVERY })}
            </span>
          ) : undefined
        }
      />
    );
  };

  return (
    <div ref={tree} className="space-y-5">
      <CharacterSkillHeader character={character} />
      <section className="space-y-4" aria-label={t('skills.learned')}>
        <h2 className="px-title text-2xl">
          {t('skills.learned')}
          <span className="ml-2 font-arcade text-[10px] text-parchment-300">
            {character.skills.length}/{MAX_SKILLS_PER_CHARACTER}
          </span>
        </h2>
        {learned.length === 0 ? (
          <Card className="p-4 text-base text-wood-600">{t('skills.noneLearned')}</Card>
        ) : (
          <div className="grid grid-cols-1 gap-3">{learned.map(card)}</div>
        )}
      </section>
      {!slotsFull && (
        <section className="space-y-4" aria-label={t('skills.unlearned')}>
          <h2 className="px-title text-2xl">{t('skills.unlearned')}</h2>
          {filters.length > 0 && (
            <div className="px-scroll -mx-1 flex gap-2 overflow-x-auto px-1 py-1.5" role="group" aria-label={t('skills.unlearned')}>
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={activeFilter === item}
                  onClick={() => setFilter(item)}
                  className={`px-btn shrink-0 px-2.5 text-lg ${activeFilter === item ? 'px-btn-primary' : ''}`}
                >
                  {t(`skills.filter.${item}` as TranslationKey)}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3">{unlearned.map(card)}</div>
        </section>
      )}
      <SkillConfirm
        choice={choice}
        characterLevel={getLevelFromXp(character.xp)}
        onCancel={() => setChoice(null)}
        onConfirm={() => {
          if (choice) {
            if (choice.level > 0) {
              if (upgradeSkill(characterId, choice.skill.id).ok) lightUp(choice.skill.id);
            } else unlock(choice.skill.id);
          }
          setChoice(null);
        }}
      />
    </div>
  );
}

/** The partner's learned skills only, read-only and compact. */
function PartnerLoadout({ characterId }: { characterId: CharacterId }) {
  const { t } = useLanguage();
  const { name } = useCharacterName();
  const { state } = useGame();
  const character = state.characters[characterId];
  const learned = character.skills
    .map((owned) => ({ owned, skill: SKILL_POOL.find((skill) => skill.id === owned.skillId) }))
    .filter((entry) => entry.skill)
    .sort((a, b) => b.owned.level - a.owned.level);

  return (
    <section className="space-y-4" aria-label={t('skills.partnerLoadout', { name: name(characterId) })}>
      <CharacterSkillHeader character={character} viewOnly />
      <Card className="p-4">
        <p className="mb-3 text-base font-extrabold uppercase text-brick-600">
          {spliceName(t('skills.partnerLoadout', { name: NAME_SLOT }), <CharacterName id={characterId} />)}
        </p>
        {learned.length === 0 ? (
          <p className="text-base text-wood-600">{t('skills.partnerNone')}</p>
        ) : (
          <ul className="space-y-4">
            {learned.map(({ owned, skill }) => (
              <li key={owned.skillId} className="flex items-start gap-3">
                <span className="px-slot-dark flex h-10 w-10 shrink-0 items-center justify-center text-flame-300">
                  <SkillIcon icon={skill!.icon} size={24} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-extrabold leading-tight">{t(skill!.nameKey as TranslationKey)}</p>
                  <div className="my-1">
                    <TierPips level={owned.level} skill={skill!} />
                  </div>
                  {/* View only: just the current values, no next level. */}
                  <SkillDescription
                    skill={skill!}
                    level={owned.level}
                    characterLevel={getLevelFromXp(character.xp)}
                    className="text-sm leading-snug text-wood-600"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

export function SkillsView() {
  const { t } = useLanguage();
  const { activeCharacter } = useGame();
  const partner: CharacterId = spouseOf(activeCharacter);

  return (
    <section className="space-y-6">
      <PageHeader title={t('skills.title')} subtitle={t('skills.subtitle')} />
      {/* Your full tree takes the main column; the partner's learned skills sit in a slim side panel. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <SkillTree characterId={activeCharacter} />
        <aside className="lg:sticky lg:top-6">
          <PartnerLoadout characterId={partner} />
        </aside>
      </div>
    </section>
  );
}
