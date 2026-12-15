import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { useTheme } from '../../context/ThemeContext';
import { getInitials } from '../../utils/formatters';
import {
  VayuMark,
  LayoutDashboardIcon,
  UsersIcon,
  BarChartIcon,
  DatabaseIcon,
  ShieldCheckIcon,
  AwardIcon,
  HistoryIcon,
  FileTextIcon,
  LockIcon,
  SunIcon,
  MoonIcon
} from '../common/VayuIcons';

const ADMIN_NAV_ITEMS = [
  {
    path: '/admin',
    end: true,
    label: 'Overview',
    icon: <LayoutDashboardIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/users',
    label: 'Users',
    icon: <UsersIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/analytics',
    label: 'Analytics',
    icon: <BarChartIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/emission-factors',
    label: 'Emission Factors',
    icon: <DatabaseIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/community',
    label: 'Community',
    icon: <AwardIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/organizations',
    label: 'Organizations',
    icon: <ShieldCheckIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/support',
    label: 'Support',
    icon: <FileTextIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/audit-log',
    label: 'Audit Log',
    icon: <HistoryIcon size={16} className="sidebar-icon" />
  },
  {
    path: '/admin/account',
    label: 'Account',
    icon: <LockIcon size={16} className="sidebar-icon" />
  }
];

export default function AdminSidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const initials = user ? getInitials(user.name) : '?';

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
              <div className="sidebar-brand-tagline">Platform Governance</div>
            </div>
          </div>
          <span className="admin-role-badge">Administrator</span>
        </div>

        <nav className="sidebar-scroll" aria-label="Admin navigation">
          <div className="sidebar-group">
            <span className="sidebar-group-label">Administration</span>
            <ul className="sidebar-nav" role="list">
              {ADMIN_NAV_ITEMS.map((item) => (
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
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <span className="sidebar-theme-toggle-left">
              {isDark ? <SunIcon size={15} /> : <MoonIcon size={15} />}
              <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
            </span>
            <span className="sidebar-theme-state">{isDark ? 'Dark' : 'Light'}</span>
          </button>

          <Link to="/admin/account" className="sidebar-user-card" onClick={onClose}>
            <span className="sidebar-user-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="sidebar-user-meta">
              <span className="sidebar-user-name">{user?.name || 'Administrator'}</span>
              <span className="sidebar-user-email">{user?.email || 'Admin account'}</span>
            </span>
          </Link>
        </div>
      </aside>
    </>
  );
}
