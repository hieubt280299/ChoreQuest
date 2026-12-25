import { Hourglass, Logout, Music, Shield, Shirt, Skull } from 'pixelarticons/react';
import type { ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { PageHeader } from '../ui/PageHeader';
import { ChristmasMusicPreview } from './ChristmasMusicPreview';
import { DemoBreak, DemoShield, DemoWardrobe, FinishDemoChronicle } from './DemoTools';
import { DemoTryBoss } from './DemoTryBoss';

/** One group of demo tools; the first tool in it loses its top divider (it sits right under the title). */
function ToolCard({ icon, title, children }: { icon: typeof Hourglass; title: string; children: ReactNode }) {
  return (
    <Card className="[&>div:first-of-type]:mt-0 [&>div:first-of-type]:border-t-0 [&>div:first-of-type]:pt-0">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold uppercase tracking-wide text-brick-600">
        <Icon as={icon} size={24} />
        {title}
      </h2>
      {children}
    </Card>
  );
}

/**
 * The Demo mode tab (demo mode only): every demo tool in one place, grouped. The Chronicle (finish it with a sample month,
 * try a break), the Boss Raid (try any boss and level, set its strength, skip a night, beat it or let it escape), the Streak Shield (get one),
 * the Wardrobe (unlock everything, and back), and music (preview the Christmas songs). Exiting the demo is here too.
 * `onWatchBoss`: opens the Boss screen, to watch the night skipped to.
 */
export function DemoView({ onWatchBoss }: { onWatchBoss: () => void }) {
  const { t } = useLanguage();
  const { user, exitDemo } = useAuth();
  return (
    <section className="space-y-4">
      <PageHeader title={t('demo.title')} subtitle={t('demo.subtitle')} />
      <ToolCard icon={Hourglass} title={t('demo.chronicle')}>
        <FinishDemoChronicle />
        <DemoBreak />
      </ToolCard>
      <ToolCard icon={Skull} title={t('demo.boss')}>
        <DemoTryBoss onWatch={onWatchBoss} />
      </ToolCard>
      <ToolCard icon={Shield} title={t('demo.shield')}>
        <DemoShield />
      </ToolCard>
      <ToolCard icon={Shirt} title={t('cosmetics.title')}>
        <DemoWardrobe />
      </ToolCard>
      <ToolCard icon={Music} title={t('demo.music')}>
        <ChristmasMusicPreview />
      </ToolCard>
      {!user && (
        <Button variant="secondary" className="w-full sm:w-auto" onClick={exitDemo}>
          <Icon as={Logout} size={24} />
          {t('auth.exitDemo')}
        </Button>
      )}
    </section>
  );
}
