'use client';
import { Suspense, useEffect, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { can, type Permission } from '@stella/shared/admin';
import { useAdmin, useData } from '../lib/admin-context';
import type { Row } from '../lib/content';
import { GuardProvider } from '../lib/guard';
import { Auth } from './auth';
import { ConfirmProvider } from './ui/dialog';
import { AppShell, MorePage, activeNav } from './ui/app-shell';
import { EmptyState, Skeleton } from './ui/states';
import { AppLink } from './ui/link';

const Overview = dynamic(() =>
  import('../screens/overview').then((m) => m.Overview),
);
const Requests = dynamic(() =>
  import('../screens/requests').then((m) => m.Requests),
);
const TripsList = dynamic(() =>
  import('../screens/trips').then((m) => m.TripsList),
);
const TripEditor = dynamic(() =>
  import('../screens/trip-editor').then((m) => m.TripEditor),
);
const PackagesList = dynamic(() =>
  import('../screens/packages').then((m) => m.PackagesList),
);
const PackageEditor = dynamic(() =>
  import('../screens/packages').then((m) => m.PackageEditor),
);
const CollectionsList = dynamic(() =>
  import('../screens/collections').then((m) => m.CollectionsList),
);
const CollectionEditor = dynamic(() =>
  import('../screens/collections').then((m) => m.CollectionEditor),
);
const Prices = dynamic(() => import('../screens/prices').then((m) => m.Prices));
const MediaLibrary = dynamic(() =>
  import('../screens/media').then((m) => m.MediaLibrary),
);
const MediaDetail = dynamic(() =>
  import('../screens/media').then((m) => m.MediaDetail),
);
const HeroEditor = dynamic(() =>
  import('../screens/hero').then((m) => m.HeroEditor),
);
const FaqEditor = dynamic(() =>
  import('../screens/pages').then((m) => m.FaqEditor),
);
const StaticPageEditor = dynamic(() =>
  import('../screens/pages').then((m) => m.StaticPageEditor),
);
const Website = dynamic(() =>
  import('../screens/website').then((m) => m.Website),
);
const Translations = dynamic(() =>
  import('../screens/translations').then((m) => m.Translations),
);
const LanguageSettings = dynamic(() =>
  import('../screens/languages').then((m) => m.LanguageSettings),
);
const SettingsScreen = dynamic(() =>
  import('../screens/settings').then((m) => m.SettingsScreen),
);
const Team = dynamic(() => import('../screens/team').then((m) => m.Team));
const Member = dynamic(() => import('../screens/team').then((m) => m.Member));
const Seo = dynamic(() => import('../screens/seo').then((m) => m.Seo));
const ContentPages = dynamic(() =>
  import('../screens/content').then((m) => m.ContentPages),
);
const Verification = dynamic(() =>
  import('../screens/verification').then((m) => m.Verification),
);
const Visibility = dynamic(() =>
  import('../screens/visibility').then((m) => m.Visibility),
);
const Activity = dynamic(() =>
  import('../screens/activity').then((m) => m.Activity),
);
const Account = dynamic(() =>
  import('../screens/account').then((m) => m.Account),
);
const Guidance = dynamic(
  () => import('./guidance').then((module) => module.Guidance),
  { ssr: false },
);

export function AdminApp() {
  const { me, loading } = useAdmin();
  if (loading)
    return (
      <main className="boot">
        <Skeleton rows={3} />
      </main>
    );
  if (!me?.mfa_passed) return <Auth key={me?.id ?? 'signed-out'} />;
  return (
    <ConfirmProvider>
      <GuardProvider>
        <Routes />
      </GuardProvider>
    </ConfirmProvider>
  );
}

/** Old addresses keep working. */
const redirects: Record<string, string> = {
  '/queue': '/translations',
  '/languages': '/settings/languages',
  '/users': '/team',
  '/prices': '/trips',
  '/packages': '/trips?tab=packages',
  '/collections': '/trips?tab=collections',
  '/hero': '/website?tab=slides',
  '/homepage': '/website?tab=sections',
  '/pages': '/website?tab=pages',
};

function Routes() {
  const { me, t } = useAdmin(),
    path = usePathname() || '/',
    search = useSearchParams(),
    router = useRouter(),
    parts = path.split('/').filter(Boolean),
    [section, id, sub] = parts;
  useEffect(() => {
    const target = redirects[path];
    if (!target) return;
    const [destination, query] = target.split('?');
    const params = new URLSearchParams(search.toString());
    for (const [key, value] of new URLSearchParams(query))
      params.set(key, value);
    router.replace(destination + (params.size ? '?' + params : ''));
  }, [path, search, router]);
  const allowed = (permission: Permission | null) =>
    !permission || can(me!.role, permission);
  const guard = (permission: Permission | null, node: ReactNode) =>
    allowed(permission) ? node : <NoAccess />;
  let screen: ReactNode;
  switch (section) {
    case undefined:
      screen = <Overview />;
      break;
    case 'requests':
      screen = guard('requests', <Requests {...(id ? { id } : {})} />);
      break;
    case 'trips':
      screen = guard(
        'content',
        id ? <TripEditor key={id} id={id} /> : <TripsIndex />,
      );
      break;
    case 'packages':
      screen = guard('content', id ? <PackageEditor key={id} id={id} /> : null);
      break;
    case 'collections':
      screen = guard(
        'content',
        id ? <CollectionEditor key={id} id={id} /> : null,
      );
      break;
    case 'prices':
    case 'homepage':
      screen = null;
      break;
    case 'media':
      screen = guard(
        'content',
        id ? <MediaDetail key={id} id={id} /> : <MediaLibrary />,
      );
      break;
    case 'hero':
      screen = guard('heroDraft', id ? <HeroEditor key={id} id={id} /> : null);
      break;
    case 'website':
      screen = guard('content', <Website />);
      break;
    case 'pages':
      screen = guard(
        'content',
        !id ? null : id === 'faq' ? (
          <FaqEditor />
        ) : (
          <StaticPageEditor key={id} pageKey={id} />
        ),
      );
      break;
    case 'translations':
    case 'queue':
      screen = guard('translations', <Translations />);
      break;
    case 'settings':
      screen =
        id === 'languages'
          ? guard('advanced', <LanguageSettings />)
          : guard('settings', <SettingsScreen />);
      break;
    case 'languages':
      screen = guard('advanced', <LanguageSettings />);
      break;
    case 'team':
    case 'users':
      screen = guard('users', id ? <Member key={id} id={id} /> : <Team />);
      break;
    case 'seo':
      screen = guard(
        'advanced',
        <Seo {...(id ? { tab: id } : {})} {...(sub ? { id: sub } : {})} />,
      );
      break;
    case 'content':
      screen = guard('advanced', <ContentPages {...(id ? { id } : {})} />);
      break;
    case 'verification':
      screen = guard('advanced', <Verification />);
      break;
    case 'visibility':
      screen = guard('advanced', <Visibility />);
      break;
    case 'activity':
      screen = guard('advanced', <Activity />);
      break;
    case 'account':
      screen = <Account />;
      break;
    case 'more':
      screen = <MorePage />;
      break;
    default:
      screen = <NotFound />;
  }
  const current = activeNav(path, search.get('tab'));
  return (
    <AppShell path={path} title={t(current === 'more' ? 'more' : current)}>
      <Suspense key={path} fallback={<Skeleton rows={3} />}>
        {screen}
      </Suspense>
      <Guidance />
    </AppShell>
  );
}

function TripsIndex() {
  const { me, t } = useAdmin();
  const tab = useSearchParams().get('tab');
  const trips = useData<Row[]>('/v1/admin/trips');
  const packages = useData<Row[]>('/v1/admin/packages');
  const collections = useData<Row[]>('/v1/admin/collections');
  const selected = tab === 'packages' || tab === 'collections' ? tab : 'trips';
  if (tab === 'prices')
    return can(me!.role, 'prices') ? <Prices /> : <NoAccess />;
  const tabs = (
    <nav className="catalog-chips" aria-label={t('navTripsPrices')}>
      {[
        {
          id: 'trips',
          count: trips.data?.filter((row) => row.kind === 'trip').length,
        },
        { id: 'packages', count: packages.data?.length },
        { id: 'collections', count: collections.data?.length },
      ].map(({ id, count }) => (
        <AppLink
          className="btn"
          key={id}
          href={id === 'trips' ? '/trips' : '/trips?tab=' + id}
          aria-current={selected === id ? 'page' : undefined}
        >
          {t(id === 'collections' ? 'navTripCategories' : id)}
          {count === undefined ? '' : ' · ' + count}
        </AppLink>
      ))}
    </nav>
  );
  if (selected === 'packages') return <PackagesList tabs={tabs} />;
  if (selected === 'collections') return <CollectionsList tabs={tabs} />;
  return <TripsList tabs={tabs} />;
}

function NoAccess() {
  const { t } = useAdmin();
  return (
    <div className="page">
      <EmptyState
        variant="error"
        title={t('noAccessTitle')}
        body={t('forbidden')}
        action={
          <AppLink className="btn" href="/">
            {t('backToOverview')}
          </AppLink>
        }
      />
    </div>
  );
}

function NotFound() {
  const { t } = useAdmin();
  return (
    <div className="page">
      <EmptyState
        title={t('notFoundTitle')}
        body={t('notFoundBody')}
        action={
          <AppLink className="btn" href="/">
            {t('backToOverview')}
          </AppLink>
        }
      />
    </div>
  );
}
