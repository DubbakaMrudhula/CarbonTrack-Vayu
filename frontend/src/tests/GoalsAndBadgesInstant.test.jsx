import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import ActivityLoggingPage from '../pages/ActivityLoggingPage';
import GoalsPage from '../pages/GoalsPage';
import BadgesPage from '../pages/BadgesPage';
import NotificationMenu from '../components/layout/NotificationMenu';

const BASE_URL = 'http://localhost:8080/api';

function setupAuth() {
  localStorage.setItem('vayu_token', 'mock-jwt-token');
  localStorage.setItem(
    'vayu_user',
    JSON.stringify({ id: 1, name: 'Asha Sharma', email: 'asha@vayu.test', role: 'USER' })
  );
}

describe('Instant Day-1 Goals & Badges mentor feedback', () => {
  beforeEach(() => {
    setupAuth();
  });

  it('shows live goal daily pace and unlocked First Activity badge right after logging on ActivityLoggingPage', async () => {
    server.use(
      http.get(`${BASE_URL}/goals/active`, () => {
        return HttpResponse.json({
          id: 11,
          title: '10% reduction over 30 days',
          targetReductionPct: 10,
          baselineDailyKg: 10.0,
          targetDailyKg: 9.0,
          periodDays: 30,
          endDate: '2026-12-25',
          status: 'ACTIVE'
        });
      }),
      http.get(`${BASE_URL}/goals/11/progress`, () => {
        return HttpResponse.json({
          goal: {
            id: 11,
            title: '10% reduction over 30 days',
            targetReductionPct: 10,
            baselineDailyKg: 10.0,
            targetDailyKg: 9.0,
            periodDays: 30,
            endDate: '2026-12-25',
            status: 'ACTIVE'
          },
          status: 'TOO_EARLY',
          daysElapsed: 1,
          daysLogged: 1,
          periodDays: 30,
          remainingDays: 29,
          expectedTotalKgCo2e: 9.0,
          actualTotalKgCo2e: 8.524,
          allowanceTotalKgCo2e: 270.0,
          projectedTotalKgCo2e: 255.72,
          projectedOnTrack: true,
          remainingAllowanceKgCo2e: 261.48,
          dailyAllowanceFromNow: 9.02,
          dailyAllowanceAvailable: true,
          todayActualKgCo2e: 8.52,
          todayTargetKgCo2e: 9.0,
          todayOnTrack: true,
          weeklyProgress: []
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <ActivityLoggingPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const groupSelect = await screen.findByLabelText(/group/i);
    await user.selectOptions(groupSelect, 'Car (own)');
    await user.selectOptions(screen.getByLabelText(/activity type/i), 'CAR_PETROL');
    await user.type(screen.getByLabelText(/distance \(km\)/i), '50');
    await user.click(screen.getByRole('button', { name: /log activity/i }));

    expect(await screen.findByRole('region', { name: /live goals and badges update/i })).toBeInTheDocument();
    expect(screen.getByText(/Today: 8\.52 \/ 9\.00 kg CO2e \(Within daily target\)/i)).toBeInTheDocument();
    expect(screen.getByText(/2 of 6 badges earned/i)).toBeInTheDocument();
    expect(screen.getByText(/Unlocked: First Activity Logged/i)).toBeInTheDocument();
  });

  it('displays Today Goal Check banner on GoalsPage even when period status is TOO_EARLY', async () => {
    server.use(
      http.get(`${BASE_URL}/goals/active`, () => {
        return HttpResponse.json({
          id: 12,
          title: 'Day 1 Reduction Plan',
          targetReductionPct: 10,
          baselineDailyKg: 10.0,
          targetDailyKg: 9.0,
          periodDays: 30,
          endDate: '2026-12-25',
          status: 'ACTIVE'
        });
      }),
      http.get(`${BASE_URL}/goals/12/progress`, () => {
        return HttpResponse.json({
          goal: {
            id: 12,
            title: 'Day 1 Reduction Plan',
            targetReductionPct: 10,
            baselineDailyKg: 10.0,
            targetDailyKg: 9.0,
            periodDays: 30,
            endDate: '2026-12-25',
            status: 'ACTIVE'
          },
          status: 'TOO_EARLY',
          daysElapsed: 1,
          daysLogged: 1,
          periodDays: 30,
          remainingDays: 29,
          expectedTotalKgCo2e: 9.0,
          actualTotalKgCo2e: 12.4,
          allowanceTotalKgCo2e: 270.0,
          projectedTotalKgCo2e: 372.0,
          projectedOnTrack: false,
          remainingAllowanceKgCo2e: 257.6,
          dailyAllowanceFromNow: 8.88,
          dailyAllowanceAvailable: true,
          todayActualKgCo2e: 12.4,
          todayTargetKgCo2e: 9.0,
          todayOnTrack: false,
          weeklyProgress: []
        });
      })
    );

    render(
      <MemoryRouter>
        <AuthProvider>
          <GoalsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const checkRegion = await screen.findByRole('region', { name: /today's daily goal check/i });
    expect(checkRegion).toBeInTheDocument();
    expect(checkRegion).toHaveTextContent('Exceeded daily target');
    expect(checkRegion).toHaveTextContent('Today: 12.40 / 9.00 kg CO2e');
    expect(screen.getByText('Early in period')).toBeInTheDocument();
  });

  it('displays FIRST_ACTIVITY earned badge immediately on BadgesPage', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <BadgesPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const badgeMatches = await screen.findAllByText('First Activity Logged');
    expect(badgeMatches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2 milestones achieved/i)).toBeInTheDocument();
  });

  it('refreshes NotificationMenu unread badge immediately on vayu:activity-logged event', async () => {
    let unread = 0;
    server.use(
      http.get(`${BASE_URL}/notifications/unread-count`, () => {
        return HttpResponse.json({ unreadCount: unread });
      })
    );

    render(<NotificationMenu />);
    expect(await screen.findByRole('button', { name: 'Notifications, 0 unread' })).toBeInTheDocument();

    unread = 2;
    window.dispatchEvent(new CustomEvent('vayu:activity-logged'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Notifications, 2 unread' })).toBeInTheDocument();
    });
  });
});
