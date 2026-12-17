import React, { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import AdminSidebar from '../components/layout/AdminSidebar';
import LanguageToggle from '../components/layout/LanguageToggle';
import LanguageSelect from '../components/common/LanguageSelect';
import OfflineBanner from '../components/common/OfflineBanner';
import UpdateBanner from '../components/common/UpdateBanner';
import Footer from '../components/layout/Footer';
import { getInitials, currentMonthLabel } from '../utils/formatters';
import {
  VayuMark,
  CalendarIcon,
  LockIcon,
  LogOutIcon
} from '../components/common/VayuIcons';

const ADMIN_ROUTE_TITLES = {
  '/admin': 'Overview',
  '/admin/users': 'Users',
  '/admin/analytics': 'Analytics',
  '/admin/emission-factors': 'Emission Factors',
  '/admin/audit-log': 'Audit Log',
  '/admin/account': 'Account'
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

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
  const currentSection = location.pathname.startsWith('/admin/analytics')
    ? 'Analytics'
    : (ADMIN_ROUTE_TITLES[location.pathname] || 'Admin');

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

          <Link to="/admin" className="topbar-wordmark admin-topbar-wordmark" aria-label="Vayu admin home">
            <VayuMark size={20} />
            <span>Vayu</span>
          </Link>

          <span className="admin-role-badge">Administrator</span>
          <span className="topbar-breadcrumb">{currentSection}</span>
          <span className="topbar-date" aria-label={`Current period: ${monthLabel}`}>
            <CalendarIcon size={14} />
            <span>{monthLabel}</span>
          </span>
        </div>

        <div className="topbar-right" ref={dropdownRef}>
          <LanguageSelect />
          <LanguageToggle />

          <button
            type="button"
            className="user-menu-button"
            aria-label={`Admin menu for ${user ? user.name : 'administrator'}`}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            onClick={() => setDropdownOpen((prev) => !prev)}
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className="user-menu-dropdown" role="menu" aria-label="Admin actions">
              {user && (
                <div className="user-menu-header" role="none">
                  <div className="user-menu-name">{user.name}</div>
                  {user.email && <div className="user-menu-email">{user.email}</div>}
                </div>
              )}
              <Link
                to="/admin/account"
                className="user-menu-item"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
              >
                <LockIcon size={14} />
                <span>Account</span>
              </Link>
              <button
                type="button"
                className="user-menu-item user-menu-signout"
                role="menuitem"
                onClick={handleSignOut}
              >
                <LogOutIcon size={14} />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="app-body">
        <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="main-content">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}

