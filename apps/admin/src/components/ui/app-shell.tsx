'use client';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Inbox,
  Map,
  House,
  Images,
  Languages,
  Globe,
  Users,
  History,
  ChevronRight,
  SearchCheck,
  BookOpen,
  ClipboardCheck,
  Radar,
  Package,
  Layers3,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react';
import { can, type Permission } from '@stella/shared/admin';
import { useSearchParams } from 'next/navigation';
import { useAdmin, useData } from '../../lib/admin-context';
import { useGuard } from '../../lib/guard';
import { adminLocales, adminLanguageNames } from '../../lib/admin-locales';
import { AppLink } from './link';
import { Menu } from './menu';

export type NavItem = {
  id: string;
  href: string;
  icon: LucideIcon;
  label: string;
  permission: Permission | null;
};
export const navGroups: {
  label: string | null;
  items: Omit<NavItem, 'label'>[];
}[] = [
  {
    label: 'navBusiness',
    items: [
      { id: 'overview', href: '/', icon: LayoutDashboard, permission: null },
      {
        id: 'requests',
        href: '/requests',
        icon: Inbox,
        permission: 'requests',
      },
      {
        id: 'navTripsPrices',
        href: '/trips',
        icon: Map,
        permission: 'content',
      },
      {
        id: 'navTourPackages',
        href: '/trips?tab=packages',
        icon: Package,
        permission: 'content',
      },
      {
        id: 'navTripCategories',
        href: '/trips?tab=collections',
        icon: Layers3,
        permission: 'content',
      },
    ],
  },
  {
    label: 'navYourWebsite',
    items: [
      {
        id: 'navPhotosVideos',
        href: '/media',
        icon: Images,
        permission: 'content',
      },
      { id: 'website', href: '/website', icon: House, permission: 'content' },
      {
        id: 'translations',
        href: '/translations',
        icon: Languages,
        permission: 'translations',
      },
    ],
  },
  {
    label: 'navDeveloper',
    items: [
      {
        id: 'seoSearch',
        href: '/seo',
        icon: SearchCheck,
        permission: 'advanced',
      },
      {
        id: 'travelContent',
        href: '/content',
        icon: BookOpen,
        permission: 'advanced',
      },
      {
        id: 'verificationCenter',
        href: '/verification',
        icon: ClipboardCheck,
        permission: 'advanced',
      },
      {
        id: 'aiVisibility',
        href: '/visibility',
        icon: Radar,
        permission: 'advanced',
      },
      {
        id: 'languageSettings',
        href: '/settings/languages',
        icon: Globe,
        permission: 'advanced',
      },
      {
        id: 'activity',
        href: '/activity',
        icon: History,
        permission: 'advanced',
      },
    ],
  },
];

export function useNav() {
  const { me } = useAdmin();
  return navGroups
    .map((group) => ({
      label: group.label,
      items: group.items.filter(
        (item) => !item.permission || (me && can(me.role, item.permission)),
      ),
    }))
    .filter((group) => group.items.length);
}

export function activeNav(path: string, tab?: string | null) {
  if (path === '/' || path === '') return 'overview';
  if (path.startsWith('/settings/languages')) return 'languageSettings';
  const first = path.split('/')[1] ?? '';
  if (first === 'trips' && !path.split('/')[2]) {
    if (tab === 'packages') return 'navTourPackages';
    if (tab === 'collections') return 'navTripCategories';
  }
  return (
    (
      {
        trips: 'navTripsPrices',
        packages: 'navTourPackages',
        collections: 'navTripCategories',
        prices: 'navTripsPrices',
        media: 'navPhotosVideos',
        hero: 'website',
        homepage: 'website',
        pages: 'website',
        queue: 'translations',
        languages: 'languageSettings',
        users: 'team',
        seo: 'seoSearch',
        content: 'travelContent',
        verification: 'verificationCenter',
        visibility: 'aiVisibility',
      } as Record<string, string>
    )[first] ?? first
  );
}

export function NewRequestsBadge({
  className = 'nav-badge',
}: {
  className?: string;
}) {
  const { me, t } = useAdmin();
  const counts = useData<Record<string, number>>(
    '/v1/admin/requests/counts',
    !!me && can(me.role, 'requests'),
    30000,
  );
  const n = counts.data?.new ?? 0;
  return n ? (
    <span className={className} aria-label={t('newCount', { n })}>
      {n > 99 ? '99+' : n}
    </span>
  ) : null;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { me, t, uiLocale, setLocale, request, clear, report } = useAdmin(),
    { navigate } = useGuard(),
    groups = useNav();
  if (!me) return null;
  return (
    <Menu
      align={compact ? 'end' : 'start'}
      label={t('accountMenu')}
      triggerClass={compact ? 'avatar-btn' : 'account-trigger'}
      guide="account-menu"
      trigger={
        <>
          <span className="avatar" aria-hidden>
            {initials(me.name)}
          </span>
          {!compact && (
            <span className="account-text">
              <span className="account-name">{me.name}</span>
              <span className="account-role">{t(me.role)}</span>
            </span>
          )}
          <span className="sr-only">{t('accountMenu')}</span>
        </>
      }
      items={[
        { label: t('account'), onSelect: () => void navigate('/account') },
        ...(can(me.role, 'settings')
          ? [
              {
                label: t('settings'),
                onSelect: () => void navigate('/settings'),
              },
            ]
          : []),
        ...(can(me.role, 'users')
          ? [{ label: t('team'), onSelect: () => void navigate('/team') }]
          : []),
        ...(compact
          ? groups.flatMap((group) =>
              group.items
                .filter((item) => !mobileNav.has(item.id))
                .map((item) => ({
                  label: t(item.id === 'seoSearch' ? 'navSeo' : item.id),
                  onSelect: () => void navigate(item.href),
                })),
            )
          : []),
        'separator',
        ...adminLocales.map((code) => ({
          label: adminLanguageNames[code],
          checked: uiLocale === code,
          guide: 'interface-language-option',
          onSelect: () => setLocale(code),
        })),
        'separator',
        {
          label: t('logout'),
          onSelect: async () => {
            try {
              await request('/v1/admin/auth/logout', 'POST', {});
              clear();
            } catch (error) {
              report(error);
            }
          },
        },
      ]}
    />
  );
}

const mobileNav = new Set([
  'overview',
  'requests',
  'navTripsPrices',
  'navPhotosVideos',
  'website',
]);

export function AppShell({
  path,
  title,
  children,
}: {
  path: string;
  title: string;
  children: ReactNode;
}) {
  const { t, webOrigin, locale } = useAdmin(),
    groups = useNav(),
    current = activeNav(path, useSearchParams().get('tab')),
    activeMobile =
      current === 'navTourPackages' || current === 'navTripCategories'
        ? 'navTripsPrices'
        : current,
    bottom = groups
      .flatMap((group) => group.items)
      .filter((item) => mobileNav.has(item.id));
  const mobileLabels: Record<string, string> = {
    overview: 'navHome',
    navTripsPrices: 'trips',
    navPhotosVideos: 'navPhotos',
  };
  return (
    <div className="shell">
      <a className="skip" href="#main">
        {t('skip')}
      </a>
      <aside className="sidebar" aria-label={t('mainNav')}>
        <AppLink href="/" className="sidebar-logo" aria-label={t('overview')}>
          <img
            className="brand-mark"
            src="/brand/mark.webp"
            alt=""
            width={171}
            height={168}
          />
          <img
            className="brand-word"
            src="/brand/wordmark.webp"
            alt="Stella Sharm Tours"
            width={738}
            height={120}
          />
        </AppLink>
        <nav className="sidebar-nav">
          {groups.map((group, index) => (
            <div key={index} className="nav-group">
              {group.label && (
                <p className="nav-group-label">{t(group.label)}</p>
              )}
              <ul>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <AppLink
                        href={item.href}
                        className="nav-link"
                        data-guide={'nav-' + item.id}
                        aria-current={current === item.id ? 'page' : undefined}
                        title={t(item.id === 'seoSearch' ? 'navSeo' : item.id)}
                      >
                        <Icon size={20} aria-hidden />
                        <span className="nav-text">
                          {t(item.id === 'seoSearch' ? 'navSeo' : item.id)}
                        </span>
                        {item.id === 'requests' && <NewRequestsBadge />}
                      </AppLink>
                    </li>
                  );
                })}
                {group.label === 'navYourWebsite' && (
                  <li>
                    <a
                      className="nav-link"
                      href={webOrigin + '/' + locale}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-guide="nav-live-website"
                      title={t('openWebsite')}
                    >
                      <ArrowUpRight size={20} aria-hidden />
                      <span className="nav-text">{t('openWebsite')}</span>
                    </a>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </nav>
        <div className="sidebar-account">
          <AccountMenu />
        </div>
      </aside>
      <div className="shell-main">
        <header className="topbar">
          <AppLink href="/" className="topbar-logo" aria-label={t('overview')}>
            <img src="/brand/mark.webp" alt="" width={171} height={168} />
          </AppLink>
          <p className="topbar-title" aria-hidden>
            {title}
          </p>
          <AccountMenu compact />
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label={t('mainNav')}>
        {bottom.map((item) => {
          const Icon = item.icon;
          return (
            <AppLink
              key={item.id}
              href={item.href}
              className="bottom-link"
              aria-current={activeMobile === item.id ? 'page' : undefined}
              data-guide={'nav-' + item.id}
            >
              <span className="bottom-icon">
                <Icon size={22} aria-hidden />
                {item.id === 'requests' && (
                  <NewRequestsBadge className="bottom-badge" />
                )}
              </span>
              <span>{t(mobileLabels[item.id] ?? item.id)}</span>
            </AppLink>
          );
        })}
      </nav>
    </div>
  );
}

/** Mobile "More": everything, grouped like the sidebar. */
export function MorePage() {
  const { t } = useAdmin(),
    groups = useNav();
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>{t('more')}</h1>
        </div>
      </header>
      {groups.map((group, index) => (
        <section key={index} className="more-group">
          {group.label && <h2 className="nav-group-label">{t(group.label)}</h2>}
          <ul className="more-list">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <AppLink href={item.href} className="more-link">
                    <Icon size={20} aria-hidden />
                    <span>
                      {t(item.id === 'seoSearch' ? 'navSeo' : item.id)}
                    </span>
                    {item.id === 'requests' && <NewRequestsBadge />}
                    <ChevronRight size={18} aria-hidden className="chev" />
                  </AppLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section className="more-group">
        <ul className="more-list">
          <li>
            <AppLink href="/account" className="more-link">
              <Users size={20} aria-hidden />
              <span>{t('account')}</span>
              <ChevronRight size={18} aria-hidden className="chev" />
            </AppLink>
          </li>
        </ul>
      </section>
    </div>
  );
}
