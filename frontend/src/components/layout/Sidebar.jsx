import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { getInitials } from '../../utils/formatters';
import {
  VayuMark,
  PlusIcon,
  LayoutDashboardIcon,
  PlusCircleIcon,
  ListIcon,
  TargetIcon,
  BarChartIcon,
  AwardIcon,
  ShieldCheckIcon,
  CalendarIcon,
  SlidersIcon,
  UserIcon,
  UsersIcon,
  SettingsIcon,
  SunIcon,
  MoonIcon,
  ChevronDownIcon,
  FileTextIcon
} from '../common/VayuIcons';

function matchesSubItem(pathname, item) {
  if (!pathname || !item) return false;
  if (pathname === item.path) return true;
  if (Array.isArray(item.matchPrefixes)) {
    return item.matchPrefixes.some((prefix) => pathname.startsWith(prefix));
  }
  return false;
}

export default function Sidebar({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const initials = user ? getInitials(user.name) : '?';

  const navGroups = useMemo(() => [
    {
      title: t('nav.track'),
      items: [
        {
          type: 'link',
          path: '/dashboard',
          label: t('nav.dashboard'),
          icon: <LayoutDashboardIcon size={16} className="sidebar-icon" />
        },
        {
          type: 'sublist',
          id: 'activities',
          label: t('nav.activitySublist'),
          icon: <ListIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/log-activity',
              label: t('nav.activityLogging'),
              icon: <PlusCircleIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/my-activities',
              label: t('nav.myActivities'),
              icon: <ListIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/routines',
              label: t('nav.routines'),
              icon: <CalendarIcon size={14} className="sidebar-icon" />
            }
          ]
        }
      ]
    },
    {
      title: t('nav.plan'),
      items: [
        {
          type: 'sublist',
          id: 'insights',
          label: t('nav.insightsSublist'),
          icon: <BarChartIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/analytics',
              matchPrefixes: ['/analytics', '/insights'],
              label: t('nav.analytics'),
              icon: <BarChartIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/explore',
              label: t('nav.explore'),
              icon: <CalendarIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/wrapped',
              label: t('nav.wrapped'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/listen-week',
              label: t('nav.listenWeek', 'Listen to Week'),
              icon: <BarChartIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/future-you',
              label: t('nav.futureYou', 'Future You 2035'),
              icon: <TargetIcon size={14} className="sidebar-icon" />
            }
          ]
        },
        {
          type: 'sublist',
          id: 'planning',
          label: t('nav.planningSublist'),
          icon: <SlidersIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/planner',
              label: t('nav.planner'),
              icon: <SlidersIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/goals',
              label: t('nav.goals'),
              icon: <TargetIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/recommendations',
              label: t('nav.recommendations'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            }
          ]
        },
        {
          type: 'sublist',
          id: 'milestones',
          label: t('nav.milestonesSublist'),
          icon: <ShieldCheckIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/badges',
              label: t('nav.badges'),
              icon: <ShieldCheckIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/trophies',
              label: t('nav.trophies'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/eco-world',
              label: t('nav.ecoWorld', '3D Eco-World'),
              icon: <TargetIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/vayu-city',
              label: t('nav.vayuCity', 'Vayu City 3D'),
              icon: <TargetIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/levels',
              label: t('nav.levels', 'Level-Up & Quests'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/offsets',
              label: t('nav.offsets', 'Tree Offsets'),
              icon: <ShieldCheckIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/challenges',
              label: t('nav.challenges'),
              icon: <TargetIcon size={14} className="sidebar-icon" />
            }
          ]
        }
      ]
    },
    {
      title: t('nav.communityGroup'),
      items: [
        {
          type: 'sublist',
          id: 'community',
          defaultOpen: true,
          label: t('nav.communitySublist'),
          icon: <UsersIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/leaderboard',
              matchPrefixes: ['/leaderboard', '/community/'],
              label: t('nav.leaderboard'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/organization',
              matchPrefixes: ['/organization'],
              label: t('nav.organization'),
              icon: <UsersIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/crews',
              label: t('nav.crews'),
              icon: <UsersIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/duels',
              label: t('nav.duels', 'Carbon Duels'),
              icon: <AwardIcon size={14} className="sidebar-icon" />
            }
          ]
        }
      ]
    },
    {
      title: t('nav.account'),
      items: [
        {
          type: 'sublist',
          id: 'account',
          label: t('nav.accountSublist'),
          icon: <SettingsIcon size={16} className="sidebar-icon" />,
          children: [
            {
              path: '/profile',
              matchPrefixes: ['/profile', '/baseline'],
              label: t('nav.profile'),
              icon: <UserIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/settings',
              label: t('nav.settings'),
              icon: <SettingsIcon size={14} className="sidebar-icon" />
            },
            {
              path: '/support',
              label: t('nav.support'),
              icon: <FileTextIcon size={14} className="sidebar-icon" />
            }
          ]
        }
      ]
    }
  ], [t]);

  const [openSublists, setOpenSublists] = useState(() => {
    const initial = { community: true };
    navGroups.forEach((grp) => {
      grp.items.forEach((item) => {
        if (item.type === 'sublist') {
          if (item.defaultOpen) initial[item.id] = true;
          if (item.children.some((c) => matchesSubItem(pathname, c))) {
            initial[item.id] = true;
          }
        }
      });
    });
    return initial;
  });

  useEffect(() => {
    setOpenSublists((prev) => {
      let next = null;
      navGroups.forEach((grp) => {
        grp.items.forEach((item) => {
          if (item.type === 'sublist' && !prev[item.id]) {
            if (item.children.some((c) => matchesSubItem(pathname, c))) {
              if (!next) next = { ...prev };
              next[item.id] = true;
            }
          }
        });
      });
      return next || prev;
    });
  }, [pathname, navGroups]);

  function toggleSublist(id) {
    setOpenSublists((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand-block">
          <div className="sidebar-logo-row">
            <span className="sidebar-brand-emblem" aria-hidden="true">
              <VayuMark size={20} />
            </span>
            <div>
              <div className="sidebar-brand-title">
                Vayu <span className="sidebar-brand-devanagari" lang="sa">वायु</span>
              </div>
              <div className="sidebar-brand-tagline">Carbon Ledger</div>
            </div>
          </div>

          <Link
            to="/log-activity"
            className="sidebar-cta-btn"
            onClick={onClose}
          >
            <PlusIcon size={15} />
            <span>{t('nav.logActivity')}</span>
          </Link>
        </div>

        <nav className="sidebar-scroll" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div key={group.title} className="sidebar-group">
              <span className="sidebar-group-label">{group.title}</span>
              <ul className="sidebar-nav" role="list">
                {group.items.map((item) => {
                  if (item.type !== 'sublist') {
                    return (
                      <li key={item.path} role="listitem">
                        <NavLink
                          to={item.path}
                          className={({ isActive }) =>
                            `sidebar-link ${isActive ? 'active' : ''}`
                          }
                          onClick={onClose}
                        >
                          <span className="sidebar-icon-wrap" aria-hidden="true">
                            {item.icon}
                          </span>
                          <span className="sidebar-link-label">{item.label}</span>
                        </NavLink>
                      </li>
                    );
                  }

                  const isExpanded = Boolean(openSublists[item.id]);
                  const hasActiveChild = item.children.some((c) => matchesSubItem(pathname, c));
                  const sublistId = `sidebar-sublist-${item.id}`;

                  return (
                    <li key={item.id} role="listitem">
                      <button
                        type="button"
                        className={`sidebar-link sidebar-subtoggle ${hasActiveChild ? 'has-active' : ''}`}
                        aria-expanded={isExpanded}
                        aria-controls={sublistId}
                        onClick={() => toggleSublist(item.id)}
                      >
                        <span className="sidebar-icon-wrap" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="sidebar-link-label">{item.label}</span>
                        <span className="sidebar-chevron" aria-hidden="true">
                          <ChevronDownIcon size={14} />
                        </span>
                      </button>

                      {isExpanded && (
                        <ul id={sublistId} className="sidebar-sublist" role="list">
                          {item.children.map((child) => (
                            <li key={child.path} role="listitem">
                              <NavLink
                                to={child.path}
                                className={({ isActive }) =>
                                  `sidebar-link sidebar-sublink ${
                                    isActive || matchesSubItem(pathname, child) ? 'active' : ''
                                  }`
                                }
                                onClick={onClose}
                              >
                                <span className="sidebar-icon-wrap" aria-hidden="true">
                                  {child.icon}
                                </span>
                                <span className="sidebar-link-label">{child.label}</span>
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-theme-toggle"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
          >
            <span className="sidebar-theme-toggle-left">
              {isDark ? <SunIcon size={15} /> : <MoonIcon size={15} />}
              <span>{isDark ? t('common.lightMode') : t('common.darkMode')}</span>
            </span>
            <span className="sidebar-theme-state">{isDark ? 'Dark' : 'Light'}</span>
          </button>

          <Link to="/profile" className="sidebar-user-card" onClick={onClose}>
            <span className="sidebar-user-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="sidebar-user-meta">
              <span className="sidebar-user-name">{user?.name || 'Member'}</span>
              <span className="sidebar-user-email">{user?.email || 'Account profile'}</span>
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
}
