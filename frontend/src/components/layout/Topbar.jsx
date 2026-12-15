import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import { getInitials, currentMonthLabel } from '../../utils/formatters';
import { countPendingActivities } from '../../offline/queue';
import NotificationMenu from './NotificationMenu';
import LanguageToggle from './LanguageToggle';
import LanguageSelect from '../common/LanguageSelect';
import InstallPrompt from '../common/InstallPrompt';
import Modal from '../common/Modal';
import Button from '../common/Button';
import {
  VayuMark,
  PlusIcon,
  CalendarIcon,
  HomeIcon,
  UserIcon,
  SettingsIcon,
  LogOutIcon
} from '../common/VayuIcons';

export default function Topbar({ onMenuToggle, sidebarOpen = false }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pendingLogoutCount, setPendingLogoutCount] = useState(0);
  const dropdownRef = useRef(null);

  const routeTitles = {
    '/dashboard': t('nav.dashboard'),
    '/log-activity': t('nav.activityLogging'),
    '/my-activities': t('nav.myActivities'),
    '/routines': t('nav.routines'),
    '/planner': t('nav.planner'),
    '/goals': t('nav.goals'),
    '/badges': t('nav.badges'),
    '/analytics': t('nav.analytics'),
    '/insights': t('nav.analytics'),
    '/recommendations': t('nav.recommendations'),
    '/leaderboard': t('nav.leaderboard'),
    '/trophies': t('nav.trophies'),
    '/profile': t('nav.profile'),
    '/settings': t('nav.settings'),
    '/support': t('nav.support')
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') setDropdownOpen(false);
    }
    if (dropdownOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [dropdownOpen]);

  async function handleSignOutClick() {
    setDropdownOpen(false);
    if (user?.id) {
      const pending = await countPendingActivities(user.id).catch(() => 0);
      if (pending > 0) {
        setPendingLogoutCount(pending);
        return;
      }
    }
    performSignOut();
  }

  function performSignOut() {
    setPendingLogoutCount(0);
    logout();
    navigate('/login');
  }

  const initials = user ? getInitials(user.name) : '?';
  const monthLabel = currentMonthLabel();
  const currentSection = routeTitles[location.pathname] || 'Workspace';

  return (
    <>
      <header className="topbar" role="banner">
        <div className="topbar-left">
          <button
            type="button"
            className="menu-toggle-button"
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
            onClick={onMenuToggle}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              width="20"
              height="20"
              aria-hidden="true"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <Link to="/dashboard" className="topbar-wordmark" aria-label="Vayu home">
            <VayuMark size={20} />
            <span>Vayu</span>
          </Link>
          <span className="topbar-breadcrumb">{currentSection}</span>
          <span className="topbar-date" aria-label={`Current period: ${monthLabel}`}>
            <CalendarIcon size={14} />
            <span>{monthLabel}</span>
          </span>
        </div>

        <div className="topbar-right" ref={dropdownRef}>
          <Link to="/" className="topbar-icon-link" aria-label="Home landing page" title="Home landing page">
            <HomeIcon size={16} />
          </Link>

          <Link to="/log-activity" className="topbar-quick-action">
            <PlusIcon size={14} />
            <span>{t('nav.quickLog')}</span>
          </Link>

          <LanguageSelect />
          <LanguageToggle />
          <NotificationMenu />

          <button
            type="button"
            className="user-menu-button"
            aria-label={`User menu for ${user ? user.name : 'user'}`}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            onClick={() => setDropdownOpen((prev) => !prev)}
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className="user-menu-dropdown" role="menu" aria-label="User actions">
              {user && (
                <div className="user-menu-header" role="none">
                  <div className="user-menu-name">{user.name}</div>
                  {user.email && <div className="user-menu-email">{user.email}</div>}
                </div>
              )}
              <Link
                to="/"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <HomeIcon size={14} />
                <span>{t('nav.homePage')}</span>
              </Link>
              <Link
                to="/profile"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <UserIcon size={14} />
                <span>{t('nav.profile')}</span>
              </Link>
              <Link
                to="/settings"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <SettingsIcon size={14} />
                <span>{t('nav.settings')}</span>
              </Link>
              <InstallPrompt variant="menu-item" onComplete={() => setDropdownOpen(false)} />
              <button
                type="button"
                className="user-menu-item user-menu-signout"
                role="menuitem"
                onClick={handleSignOutClick}
              >
                <LogOutIcon size={14} />
                <span>{t('auth.signOut')}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {pendingLogoutCount > 0 && (
        <Modal
          title={t('pwa.logoutPendingTitle')}
          isOpen={pendingLogoutCount > 0}
          onClose={() => setPendingLogoutCount(0)}
        >
          <p style={{ margin: '0 0 18px 0', fontSize: '14px', color: 'var(--color-text)' }}>
            {t('pwa.logoutPendingMessage', { count: pendingLogoutCount })}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button variant="secondary" onClick={() => setPendingLogoutCount(0)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={performSignOut}>
              {t('pwa.confirmSignOut')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
