import { Bug, Chart, Shield, Shirt, Skull, Sparkles, TreePine, Zap } from 'pixelarticons/react';
import { BALANCE_PARTS, PATCH_HEADINGS, PATCH_NOTES, type PatchHighlight, type PatchSection, type VersionConfig } from '../../constants/patchNotes';
import { SKILL_POOL } from '../../constants/gameRules';
import { useLanguage } from '../../context/LanguageContext';
import { formatDay } from '../../utils/calculations';
import type { TranslationKey } from '../../utils/i18n';
import { SkillDescription, SkillLevels } from '../skills/SkillDescription';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { Tooltip } from '../ui/Tooltip';

const SECTION_ICONS: Partial<Record<PatchSection, typeof Sparkles>> = {
  features: Sparkles,
  balance: Chart,
  fixes: Bug,
  performance: Zap,
};

/** The tab's own icon where a feature has one, so players know where to look for it. */
const HIGHLIGHT_ICONS: Record<PatchHighlight['icon'], typeof Sparkles> = {
  boss: Skull,
  shield: Shield,
  skills: TreePine,
  themes: Shirt,
};

/** New skills by name; hovering or tapping one explains it, with its values at every level. */
function SkillNames({ ids }: { ids: string[] }) {
  const { t } = useLanguage();
  return (
    <ul className="mt-1.5 space-y-1.5">
      {SKILL_POOL.filter((skill) => ids.includes(skill.id)).map((skill) => (
        <li key={skill.id} className="text-base leading-snug">
          <Tooltip
            label={t(skill.nameKey as TranslationKey)}
            triggerClassName="px-hit font-extrabold text-moss-700 underline decoration-dotted decoration-2 underline-offset-2"
            content={
              <span className="block space-y-1.5">
                <SkillDescription skill={skill} level={0} interactive={false} />
                <SkillLevels skill={skill} level={0} />
              </span>
            }
          />
        </li>
      ))}
    </ul>
  );
}

/** The new features, each on its own card, so they stand out from the rest of the notes at a glance. */
function Highlights({ items }: { items: PatchHighlight[] }) {
  const { t, language } = useLanguage();
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.icon} className="px-slot flex items-start gap-3 p-3">
          <span className="px-slot-dark flex h-11 w-11 shrink-0 items-center justify-center text-flame-300">
            <Icon as={HIGHLIGHT_ICONS[item.icon]} size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-extrabold leading-tight">
              {item.title[language]}
              {/* "New skills" already says it. */}
              {!item.skills && <span className="bg-ink px-1.5 py-0.5 text-sm uppercase leading-none text-parchment-50">{t('patch.new')}</span>}
            </p>
            {item.text && <p className="mt-1 text-base leading-snug text-wood-700">{item.text[language]}</p>}
            {item.skills && <SkillNames ids={item.skills} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

function NoteList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-base leading-snug">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 bg-ember-600" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "What's New": the current version's notes in plain language, grouped into Major features (the new ones as cards), Balance adjustments
 * (general notes, then Skills and Quests), Bug fixes and Performance (empty sections are left out).
 */
export function PatchNotesModal({ open, onClose, release = PATCH_NOTES[0] }: { open: boolean; onClose: () => void; release?: VersionConfig }) {
  const { t, language, locale } = useLanguage();
  return (
    <Modal open={open} onClose={onClose} title={t('patch.title')}>
      <div className="space-y-5">
        <p className="text-base font-bold text-wood-600">
          {t('patch.version', { version: release.version, date: formatDay(release.date, locale) })}
        </p>
        {PATCH_HEADINGS.map((section) => {
          const notes = (key: PatchSection) => release.notes[key]?.[language] ?? [];
          const items = notes(section);
          const parts = section === 'balance' ? BALANCE_PARTS.filter((part) => notes(part).length > 0) : [];
          const highlights = section === 'features' ? (release.highlights ?? []) : [];
          if (highlights.length === 0 && items.length === 0 && parts.length === 0) return null;
          return (
            <section key={section}>
              <h3 className="mb-2 flex items-center gap-2 text-lg font-extrabold uppercase text-brick-600">
                <Icon as={SECTION_ICONS[section]!} size={24} />
                {t(`patch.section.${section}` as TranslationKey)}
              </h3>
              <div className="space-y-3">
                {highlights.length > 0 && <Highlights items={highlights} />}
                {items.length > 0 && <NoteList items={items} />}
                {parts.map((part) => (
                  <div key={part}>
                    <h4 className="mb-1.5 text-base font-extrabold uppercase text-wood-600">{t(`patch.section.${part}` as TranslationKey)}</h4>
                    <NoteList items={notes(part)} />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        <Button className="w-full" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
    </Modal>
  );
}
