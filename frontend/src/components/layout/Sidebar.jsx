import React from 'react';
import { NavLink, Link } from 'react-router-dom';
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
  MoonIcon
} from '../common/VayuIcons';

export default function Sidebar({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const initials = user ? getInitials(user.name) : '?';

  const navGroups = [
    {
      title: t('nav.track'),
      items: [
        {
          path: '/dashboard',
          label: t('nav.dashboard'),
          icon: <LayoutDashboardIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/log-activity',
          label: t('nav.activityLogging'),
          icon: <PlusCircleIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/my-activities',
          label: t('nav.myActivities'),
          icon: <ListIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/routines',
          label: t('nav.routines'),
          icon: <CalendarIcon size={16} className="sidebar-icon" />
        }
      ]
    },
    {
      title: t('nav.plan'),
      items: [
        {
          path: '/analytics',
          label: t('nav.analytics'),
          icon: <BarChartIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/planner',
          label: t('nav.planner'),
          icon: <SlidersIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/recommendations',
          label: t('nav.recommendations'),
          icon: <AwardIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/goals',
          label: t('nav.goals'),
          icon: <TargetIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/badges',
          label: t('nav.badges'),
          icon: <ShieldCheckIcon size={16} className="sidebar-icon" />
        }
      ]
    },
    {
      title: t('nav.communityGroup'),
      items: [
        {
          path: '/leaderboard',
          label: t('nav.leaderboard'),
          icon: <AwardIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/organization',
          label: t('nav.organization'),
          icon: <UsersIcon size={16} className="sidebar-icon" />
        }
      ]
    },
    {
      title: t('nav.account'),
      items: [
        {
          path: '/profile',
          label: t('nav.profile'),
          icon: <UserIcon size={16} className="sidebar-icon" />
        },
        {
          path: '/settings',
          label: t('nav.settings'),
          icon: <SettingsIcon size={16} className="sidebar-icon" />
        }
      ]
    }
  ];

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
                {group.items.map((item) => (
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
                      {item.soon && <span className="sidebar-soon-tag">{t('nav.soon')}</span>}
                    </NavLink>
                  </li>
                ))}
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
