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
  UsersIcon,
  FileTextIcon,
  SettingsIcon,
  SunIcon,
  MoonIcon
} from '../common/VayuIcons';

export default function OrgSidebar({ isOpen, onClose }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const initials = user ? getInitials(user.name) : '?';

  const workspaceItems = [
    {
      path: '/org',
      end: true,
      label: t('orgPortal.navDashboard'),
      icon: <LayoutDashboardIcon size={16} className="sidebar-icon" />
    },
    {
      path: '/org/members',
      label: t('orgPortal.navMembers'),
      icon: <UsersIcon size={16} className="sidebar-icon" />
    }
  ];

  const accountItems = [
    {
      path: '/org/support',
      label: t('orgPortal.navSupport'),
      icon: <FileTextIcon size={16} className="sidebar-icon" />
    },
    {
      path: '/org/account',
      label: t('orgPortal.navAccount'),
      icon: <SettingsIcon size={16} className="sidebar-icon" />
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
              <div className="sidebar-brand-tagline">{t('orgPortal.tagline')}</div>
            </div>
          </div>

          <Link
            to="/org/members"
            className="sidebar-cta-btn"
            onClick={onClose}
          >
            <PlusIcon size={15} />
            <span>{t('orgPortal.inviteMembersBtn')}</span>
          </Link>
        </div>

        <nav className="sidebar-scroll" aria-label={t('orgPortal.navAria')}>
          <div className="sidebar-group">
            <span className="sidebar-group-label">{t('orgPortal.workspaceGroup')}</span>
            <ul className="sidebar-nav" role="list">
              {workspaceItems.map((item) => (
                <li key={item.path} role="listitem">
                  <NavLink
                    to={item.path}
                    end={item.end}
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
              ))}
            </ul>
          </div>

          <div className="sidebar-group">
            <span className="sidebar-group-label">{t('nav.account')}</span>
            <ul className="sidebar-nav" role="list">
              {accountItems.map((item) => (
                <li key={item.path} role="listitem">
                  <NavLink
                    to={item.path}
                    end={item.end}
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
              ))}
            </ul>
          </div>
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

          <Link to="/org/account" className="sidebar-user-card" onClick={onClose}>
            <span className="sidebar-user-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="sidebar-user-meta">
              <span className="sidebar-user-name">{user?.name || 'Organization'}</span>
              <span className="sidebar-user-email">{user?.email || 'Organization portal'}</span>
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
}
