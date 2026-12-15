import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import InsightsPage from '../pages/InsightsPage';
import SettingsPage from '../pages/SettingsPage';

const BASE_URL = 'http://localhost:8080/api';

describe('7-day email digest and 1-month CSV sheet features', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('vayu_token', 'user-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({
      id: 1,
      name: 'Asha',
      email: 'asha@vayu.test',
      role: 'USER',
      createdAt: '2026-01-01T00:00:00Z'
    }));
    await i18n.changeLanguage('en');
  });

  it('InsightsPage renders Download CSV button and requests monthly CSV sheet', async () => {
    let csvRequestedMonth = null;
    server.use(
      http.get(`${BASE_URL}/analytics/totals`, () => HttpResponse.json({ totalKgCo2e: 10, activityCount: 1, categoryTotals: [] })),
      http.get(`${BASE_URL}/analytics/period-compare`, () => HttpResponse.json({ currentTotalKg: 10, previousTotalKg: 8, changePct: 25 })),
      http.get(`${BASE_URL}/analytics/trend`, () => HttpResponse.json([])),
      http.get(`${BASE_URL}/analytics/streak`, () => HttpResponse.json({ currentStreak: 1, longestStreak: 1, days: [] })),
      http.get(`${BASE_URL}/benchmarks`, () => HttpResponse.json({ available: false })),
      http.get(`${BASE_URL}/activities`, () => HttpResponse.json({ content: [], totalElements: 0 })),
      http.get(`${BASE_URL}/insights/notes`, () => HttpResponse.json({ notes: [] })),
      http.get(`${BASE_URL}/reports/monthly/csv`, ({ request }) => {
        csvRequestedMonth = new URL(request.url).searchParams.get('month');
        return new HttpResponse('Date,Category\n01/12/2026,FOOD\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv;charset=UTF-8',
            'Content-Disposition': `attachment; filename="vayu-monthly-data-${csvRequestedMonth}.csv"`
          }
        });
      })
    );

    const origCreateObjectURL = window.URL.createObjectURL;
    const origRevokeObjectURL = window.URL.revokeObjectURL;
    window.URL.createObjectURL = () => 'blob:csv-mock';
    window.URL.revokeObjectURL = () => {};

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <InsightsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const csvBtn = await screen.findByRole('button', { name: /download csv/i });
    await user.click(csvBtn);

    await waitFor(() => expect(csvRequestedMonth).toMatch(/^\d{4}-\d{2}$/));

    window.URL.createObjectURL = origCreateObjectURL;
    window.URL.revokeObjectURL = origRevokeObjectURL;
  });

  it('SettingsPage toggles automatic email digests and sends 7-day and monthly CSV emails', async () => {
    let enabledState = true;
    const sentPeriods = [];

    server.use(
      http.get(`${BASE_URL}/users/me`, () => HttpResponse.json({ id: 1, name: 'Asha', email: 'asha@vayu.test', role: 'USER', enabled: true })),
      http.get(`${BASE_URL}/baseline`, () => HttpResponse.json(null)),
      http.get(`${BASE_URL}/community/settings`, () => HttpResponse.json({ optedIn: false })),
      http.get(`${BASE_URL}/reports/email-preferences`, () =>
        HttpResponse.json({
          emailReportsEnabled: enabledState,
          lastWeeklyDigestDate: '2026-11-29',
          lastMonthlyDigestMonth: '2026-11'
        })
      ),
      http.put(`${BASE_URL}/reports/email-preferences`, async ({ request }) => {
        const body = await request.json();
        enabledState = Boolean(body.emailReportsEnabled);
        return HttpResponse.json({
          emailReportsEnabled: enabledState,
          lastWeeklyDigestDate: '2026-11-29',
          lastMonthlyDigestMonth: '2026-11'
        });
      }),
      http.post(`${BASE_URL}/reports/email-digest/send`, ({ request }) => {
        const url = new URL(request.url);
        const period = url.searchParams.get('period');
        sentPeriods.push(period);
        return HttpResponse.json({
          sent: true,
          emailStatus: 'SENT',
          period,
          recipientEmail: 'asha@vayu.test',
          fromDate: '2026-11-30',
          toDate: '2026-12-06',
          activityCount: 5,
          totalKg: 24.5,
          attachmentFilename: period === 'MONTHLY' ? 'vayu-monthly-data-2026-12.csv' : 'vayu-7day-2026-12-06.csv',
          detailMessage: `Email with ${period === 'MONTHLY' ? 'vayu-monthly-data-2026-12.csv' : 'vayu-7day-2026-12-06.csv'} sent to asha@vayu.test.`
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <SettingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/29\/11\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/2026-11/)).toBeInTheDocument();

    const toggle = screen.getByRole('checkbox', { name: /enable automatic 7-day email digest/i });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(await screen.findByText(/automatic scheduled email reports paused/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /email 7-day digest now/i }));
    expect(await screen.findByText(/vayu-7day-2026-12-06\.csv sent to asha@vayu\.test/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /email monthly csv sheet/i }));
    expect(await screen.findByText(/vayu-monthly-data-2026-12\.csv sent to asha@vayu\.test/i)).toBeInTheDocument();
    expect(sentPeriods).toEqual(['WEEKLY', 'MONTHLY']);
  });
});
