import React, { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import useAuth from '../hooks/useAuth';
import OrgSidebar from '../components/layout/OrgSidebar';
import LanguageToggle from '../components/layout/LanguageToggle';
import LanguageSelect from '../components/common/LanguageSelect';
import OfflineBanner from '../components/common/OfflineBanner';
import UpdateBanner from '../components/common/UpdateBanner';
import WelcomeCardModal from '../components/common/WelcomeCardModal';
import VayuChatbot from '../components/common/VayuChatbot';
import Footer from '../components/layout/Footer';
import { getInitials, currentMonthLabel } from '../utils/formatters';
import {
  VayuMark,
  CalendarIcon,
  HomeIcon,
  PlusIcon,
  UsersIcon,
  SettingsIcon,
  LogOutIcon
} from '../components/common/VayuIcons';

export default function OrgLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const routeTitles = {
    '/org': t('orgPortal.navDashboard'),
    '/org/members': t('orgPortal.navMembers'),
    '/org/support': t('orgPortal.navSupport'),
    '/org/account': t('orgPortal.navAccount')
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

  function handleSignOut() {
    setDropdownOpen(false);
    logout();
    navigate('/login');
  }

  const initials = user ? getInitials(user.name) : '?';
  const monthLabel = currentMonthLabel();
  const currentSection = routeTitles[location.pathname] || t('orgPortal.navDashboard');

  return (
    <div className="app-shell">
      <UpdateBanner />
      <OfflineBanner />
      <header className="topbar" role="banner">
        <div className="topbar-left">
          <button
            type="button"
            className="menu-toggle-button"
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((prev) => !prev)}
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

          <Link to="/org" className="topbar-wordmark" aria-label="Vayu organization home">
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

          <Link to="/org/members" className="topbar-quick-action">
            <PlusIcon size={14} />
            <span>{t('orgPortal.inviteMembersBtn')}</span>
          </Link>

          <LanguageSelect />
          <LanguageToggle />

          <button
            type="button"
            className="user-menu-button"
            aria-label={`Organization menu for ${user ? user.name : 'organization'}`}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            onClick={() => setDropdownOpen((prev) => !prev)}
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className="user-menu-dropdown" role="menu" aria-label="Organization actions">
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
                to="/org/members"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <UsersIcon size={14} />
                <span>{t('orgPortal.navMembers')}</span>
              </Link>
              <Link
                to="/org/account"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <SettingsIcon size={14} />
                <span>{t('orgPortal.navAccount')}</span>
              </Link>
              <button
                type="button"
                className="user-menu-item user-menu-signout"
                role="menuitem"
                onClick={handleSignOut}
              >
                <LogOutIcon size={14} />
                <span>{t('nav.signOut', 'Sign out')}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="app-body">
        <OrgSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="main-content" id="main-content">
          <Outlet />
        </main>
      </div>
      <Footer />
      <WelcomeCardModal />
      <VayuChatbot />
    </div>
  );
}
