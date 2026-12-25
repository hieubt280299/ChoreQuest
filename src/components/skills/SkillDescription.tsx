import { Fragment } from 'react';
import { MAX_SKILL_LEVEL, skillCoversQuest } from '../../constants/gameRules';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { SkillDefinition } from '../../types';
import type { TranslationKey } from '../../utils/i18n';
import { taskName } from '../../utils/taskNames';
import { Tooltip } from '../ui/Tooltip';
import { FastLearnerTooltip, MvpTooltip, TicketTooltip } from './FastLearnerTooltip';

type ValueField = 'xp' | 'gold' | 'values' | 'caps' | 'xpPerCharacterLevel';

/** A fraction as a percentage with at most one decimal: 0.25 → "25%", 0.015 → "1.5%", 0.375 → "37.5%". */
export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 1000) / 10}%`;
}

/**
 * A skill's value at each level as display text: XP and gold bonuses and interest as percentages
 * (["8%", "16%", "24%", "32%"]), ticket counts and gold caps as plain numbers.
 */
export function skillLevelValues(skill: SkillDefinition, field: ValueField = 'values'): string[] {
  const list = skill.effect[field] ?? [];
  const asCount = field === 'caps' || (field === 'values' && skill.effect.kind === 'mvp_tickets');
  return list.map((value) => (asCount ? String(value) : formatPercent(value)));
}

/** The stats a skill's tier pips explain, each with its value at all 4 levels (the tier pip tooltip). */
export function skillLevelTable(skill: SkillDefinition): { label: TranslationKey; field: ValueField }[] {
  const { kind } = skill.effect;
  const rows: { label: TranslationKey; field: ValueField }[] = [];
  if (kind === 'gold_position') {
    // Seesaw pays one or the other: gold while behind, XP while leading.
    return [
      { label: 'skills.table.goldBehind', field: 'gold' },
      { label: 'skills.table.xpLeading', field: 'xp' },
    ];
  }
  if (kind === 'daily_interest') rows.push({ label: 'skills.table.interest', field: 'values' }, { label: 'skills.table.cap', field: 'caps' });
  if (kind === 'mvp_tickets') rows.push({ label: 'skills.table.goldenTickets', field: 'values' });
  if (skill.effect.xp) rows.push({ label: 'skills.table.xp', field: 'xp' });
  if (skill.effect.xpPerCharacterLevel) rows.push({ label: 'skills.table.perLevel', field: 'xpPerCharacterLevel' });
  if (skill.effect.gold) rows.push({ label: kind === 'spin_gold' ? 'skills.table.spinGold' : 'skills.table.gold', field: 'gold' });
  return rows;
}

/** A skill's values at all 4 levels, the current one highlighted (0 = not learned): "XP gain: 10% / 20% / 30% / 40%". */
export function SkillLevels({ skill, level }: { skill: SkillDefinition; level: number }) {
  const { t } = useLanguage();
  return (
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
  );
}

/** The description placeholders that show a skill's value at its level (and the next). */
const PLACEHOLDER_FIELDS: Record<string, ValueField | undefined> = {
  '{{xp}}': 'xp',
  '{{gold}}': 'gold',
  '{{values}}': 'values',
  '{{cap}}': 'caps',
};

/** Highlighted category/group name with a tooltip listing the active quests it covers. */
function SkillTarget({ skill, interactive }: { skill: SkillDefinition; interactive: boolean }) {
  const { t, language } = useLanguage();
  const { state } = useGame();
  const { categories, group } = skill.effect;
  const names = categories?.map((category) => t(`category.${category}` as TranslationKey)) ?? (group ? [t(`group.${group}` as TranslationKey)] : []);
  const label = names.length > 1 ? t('skills.targetBoth', { first: names[0], second: names[1] }) : (names[0] ?? '');
  const highlight = 'font-extrabold text-moss-700 underline decoration-dotted decoration-2 underline-offset-2';
  if (!interactive) return <span className={highlight}>{label}</span>;

  const quests = state.tasks.filter((task) => task.enabled && skillCoversQuest(skill, task));
  const summary =
    quests.length === 0
      ? t('skills.targetNone', { target: label })
      : quests.length === 1
        ? t('skills.targetCountOne', { target: label })
        : t('skills.targetCount', { target: label, count: quests.length });

  return (
    <Tooltip
      label={label}
      triggerClassName={highlight}
      content={
        <>
          <span className="block font-extrabold">{summary}</span>
          {quests.length > 0 && (
            <span className="mt-1 block text-wood-700">{quests.map((task) => taskName(task, language)).join(', ')}</span>
          )}
        </>
      }
    />
  );
}

/**
 * A skill's description with only the values that matter, and the category/group it applies to highlighted: level 1's
 * value before it's learned, then the current value: "Gain **24%** more XP and **30%** more gold from _Cleaning_ quests."
 * With `showNext`, the next level's too: "Gain **24%** → 32% more XP…".
 */
export function SkillDescription({
  skill,
  level,
  className = '',
  interactive = true,
  characterLevel,
  showNext,
}: {
  skill: SkillDefinition;
  /** Current skill level (0 = not learned). */
  level: number;
  className?: string;
  /** Set false where the description already sits inside a tooltip. */
  interactive?: boolean;
  /** The character's level, for bonuses that grow with it (Fast Learner's live total). */
  characterLevel?: number;
  /**
   * Where the skill can be upgraded: whether the next level's values show now (v1.11: only while its upgrade button or
   * tier pips are hovered or tapped). Their room is kept while hidden, so nothing moves under the pointer. Left out: this
   * level's values only.
   */
  showNext?: boolean;
}) {
  const { t } = useLanguage();
  const parts = t(skill.descriptionKey as TranslationKey).split(
    /(\{\{(?:values|xp|gold|cap|target|levelBonus|mvp|normalTickets|goldenTickets)\}\})/,
  );

  const canShowNext = showNext !== undefined && level > 0 && level < MAX_SKILL_LEVEL;
  const line = (withNext: boolean, cell = '') => (
    <p className={`${cell} ${className}`} aria-hidden={cell.includes('invisible') || undefined}>
      {parts.map((part, partIndex) => {
        if (part === '{{target}}') return <SkillTarget key={partIndex} skill={skill} interactive={interactive} />;
        if (part === '{{levelBonus}}') {
          return <FastLearnerTooltip key={partIndex} skill={skill} level={level} characterLevel={characterLevel} interactive={interactive} showNext={withNext} />;
        }
        if (part === '{{mvp}}') return <MvpTooltip key={partIndex} interactive={interactive} />;
        if (part === '{{normalTickets}}') return <TicketTooltip key={partIndex} kind="normal" interactive={interactive} />;
        if (part === '{{goldenTickets}}') return <TicketTooltip key={partIndex} kind="golden" interactive={interactive} />;
        const field = PLACEHOLDER_FIELDS[part];
        if (!field) return <Fragment key={partIndex}>{part}</Fragment>;
        const values = skillLevelValues(skill, field);
        const current = values[level - 1];
        // No "1 → 1" when the next level gives the same.
        const next = (level > 0 && !withNext) || values[level] === current ? undefined : values[level];
        return (
          <Fragment key={partIndex}>
            {current && <strong className="font-extrabold text-brick-600">{current}</strong>}
            {current && next && ' → '}
            {next}
          </Fragment>
        );
      })}
    </p>
  );

  if (!canShowNext) return line(false);
  return (
    <div className="grid grid-cols-1">
      {line(true, '[grid-area:1/1] invisible')}
      {line(showNext, '[grid-area:1/1]')}
    </div>
  );
}
