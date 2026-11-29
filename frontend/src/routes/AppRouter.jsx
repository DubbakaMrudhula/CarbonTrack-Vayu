import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

import MainLayout from '../layouts/MainLayout';
import AdminLayout from '../layouts/AdminLayout';
import AuthLayout from '../layouts/AuthLayout';
import LegalLayout from '../layouts/LegalLayout';
import UserRoute from './UserRoute';
import AdminRoute from './AdminRoute';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import PrivacyPage from '../pages/PrivacyPage';
import TermsPage from '../pages/TermsPage';

import DashboardPage from '../pages/DashboardPage';
import ActivityLoggingPage from '../pages/ActivityLoggingPage';
import MyActivitiesPage from '../pages/MyActivitiesPage';
import ProfilePage from '../pages/ProfilePage';
import SettingsPage from '../pages/SettingsPage';
import GoalsPage from '../pages/GoalsPage';
import BadgesPage from '../pages/BadgesPage';
import PlannerPage from '../pages/PlannerPage';
import RoutinesPage from '../pages/RoutinesPage';
import InsightsPage from '../pages/InsightsPage';
import RecommendationsPage from '../pages/RecommendationsPage';
import LeaderboardPage from '../pages/LeaderboardPage';
import CommunityProfilePage from '../pages/CommunityProfilePage';
import OrganizationPage from '../pages/OrganizationPage';
import OrganizationDashboardPage from '../pages/OrganizationDashboardPage';

import AdminOverviewPage from '../pages/admin/AdminOverviewPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import AdminAnalyticsPage from '../pages/admin/AdminAnalyticsPage';
import AdminEmissionFactorsPage from '../pages/admin/AdminEmissionFactorsPage';
import AdminCommunityPage from '../pages/admin/AdminCommunityPage';
import AdminOrganizationsPage from '../pages/admin/AdminOrganizationsPage';
import AdminAuditLogPage from '../pages/admin/AdminAuditLogPage';
import AdminAccountPage from '../pages/admin/AdminAccountPage';

function AuthGuard({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

function NotFoundPage() {
  return (
    <div style={{ padding: '48px 24px', textAlign: 'left' }}>
      <h1 style={{ fontSize: '1.5rem', marginBottom: '12px' }}>404: Page not found</h1>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: '16px' }}>
        The page you are looking for does not exist.
      </p>
      <a href="/" style={{ color: 'var(--color-accent)' }}>
        Go to home
      </a>
    </div>
  );
}

export default function AppRouter() {
  return (
    <Routes>
      {/* Public Landing Page */}
      <Route path="/" element={<LandingPage />} />

      {/* Public auth routes */}
      <Route
        path="/login"
        element={
          <AuthGuard>
            <AuthLayout>
              <LoginPage />
            </AuthLayout>
          </AuthGuard>
        }
      />
      <Route
        path="/register"
        element={
          <AuthGuard>
            <AuthLayout>
              <RegisterPage />
            </AuthLayout>
          </AuthGuard>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <AuthGuard>
            <AuthLayout>
              <ForgotPasswordPage />
            </AuthLayout>
          </AuthGuard>
        }
      />
      <Route
        path="/reset-password"
        element={
          <AuthGuard>
            <AuthLayout>
              <ResetPasswordPage />
            </AuthLayout>
          </AuthGuard>
        }
      />

      {/* Legal pages */}
      <Route
        path="/privacy"
        element={
          <LegalLayout>
            <PrivacyPage />
          </LegalLayout>
        }
      />
      <Route
        path="/terms"
        element={
          <LegalLayout>
            <TermsPage />
          </LegalLayout>
        }
      />

      {/* Protected regular user routes */}
      <Route element={<UserRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/log-activity" element={<ActivityLoggingPage />} />
          <Route path="/my-activities" element={<MyActivitiesPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/badges" element={<BadgesPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/analytics" element={<InsightsPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/community/u/:username" element={<CommunityProfilePage />} />
          <Route path="/organization" element={<OrganizationPage />} />
          <Route path="/organization/dashboard" element={<OrganizationDashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Protected administrator routes */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverviewPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
          <Route path="/admin/analytics/:userId" element={<AdminAnalyticsPage />} />
          <Route path="/admin/emission-factors" element={<AdminEmissionFactorsPage />} />
          <Route path="/admin/community" element={<AdminCommunityPage />} />
          <Route path="/admin/organizations" element={<AdminOrganizationsPage />} />
          <Route path="/admin/audit-log" element={<AdminAuditLogPage />} />
          <Route path="/admin/account" element={<AdminAccountPage />} />
        </Route>
      </Route>

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
