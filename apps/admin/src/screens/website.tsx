'use client';
import { can } from '@stella/shared/admin';
import { useSearchParams } from 'next/navigation';
import { AppLink } from '../components/ui/link';
import { useAdmin } from '../lib/admin-context';
import { HeroList } from './hero';
import { Homepage } from './homepage';
import { PagesIndex, staticPages, useStaticPageBlocks } from './pages';
import { SettingsScreen } from './settings';
import { EmptyState } from '../components/ui/states';
import { WebsiteSetup } from './website-setup';

const panels = [
  { id: 'slides', label: 'websiteSlides', Screen: HeroList },
  { id: 'sections', label: 'websiteSections', Screen: Homepage },
  { id: 'pages', label: 'websitePages', Screen: PagesIndex },
  { id: 'contact', label: 'websiteContact', Screen: ContactPanel },
  { id: 'setup', label: 'websiteSetup', Screen: WebsiteSetup },
];

export function Website() {
  const { t, me } = useAdmin();
  const blocks = useStaticPageBlocks();
  const empty = blocks.filter(
    (query, index) =>
      staticPages[index] !== 'contact' && query.data?.length === 0,
  ).length;
  const tab = useSearchParams().get('tab');
  const visible = panels.filter(
    (panel) => panel.id !== 'contact' || can(me!.role, 'settings'),
  );
  const selected = panels.find((panel) => panel.id === tab) ?? panels[0]!;
  const { Screen } = selected;
  return (
    <>
      <nav className="regroup-links" aria-label={t('website')}>
        {visible.map(({ id, label }) => (
          <AppLink
            key={id}
            className="btn"
            data-guide={'website-' + id}
            href={'/website?tab=' + id}
            aria-current={id === selected.id ? 'page' : undefined}
          >
            {t(label)}
            {id === 'pages' && empty > 0 && (
              <span className="warn-chip">
                {t('emptyPolicies', { n: empty })}
              </span>
            )}
          </AppLink>
        ))}
      </nav>
      <Screen key={selected.id} />
    </>
  );
}

function ContactPanel() {
  const { me, t } = useAdmin();
  return can(me!.role, 'settings') ? (
    <SettingsScreen contactOnly />
  ) : (
    <div className="page">
      <EmptyState
        variant="error"
        title={t('noAccessTitle')}
        body={t('forbidden')}
      />
    </div>
  );
}
