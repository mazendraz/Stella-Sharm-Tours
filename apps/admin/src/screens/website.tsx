'use client';
import { useSearchParams } from 'next/navigation';
import { AppLink } from '../components/ui/link';
import { useAdmin } from '../lib/admin-context';
import { HeroList } from './hero';
import { Homepage } from './homepage';
import { PagesIndex } from './pages';

const panels = [
  { id: 'slides', label: 'websiteSlides', Screen: HeroList },
  { id: 'sections', label: 'websiteSections', Screen: Homepage },
  { id: 'pages', label: 'websitePages', Screen: PagesIndex },
];

export function Website() {
  const { t } = useAdmin();
  const tab = useSearchParams().get('tab');
  const selected = panels.find((panel) => panel.id === tab) ?? panels[0]!;
  const { Screen } = selected;
  return (
    <>
      <nav className="regroup-links" aria-label={t('website')}>
        {panels.map(({ id, label }) => (
          <AppLink
            key={id}
            className="btn"
            href={'/website?tab=' + id}
            aria-current={id === selected.id ? 'page' : undefined}
          >
            {t(label)}
          </AppLink>
        ))}
      </nav>
      <Screen key={selected.id} />
    </>
  );
}
