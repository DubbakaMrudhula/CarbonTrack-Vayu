import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import CommunitySettingsCard from '../components/community/CommunitySettingsCard';
import LeaderboardPage from '../pages/LeaderboardPage';
import CommunityProfilePage from '../pages/CommunityProfilePage';
import OrganizationPage from '../pages/OrganizationPage';
import AdminCommunityPage from '../pages/admin/AdminCommunityPage';
import AdminOrganizationsPage from '../pages/admin/AdminOrganizationsPage';
import Sidebar from '../components/layout/Sidebar';
import organizationService from '../api/organizationService';

const BASE_URL = 'http://localhost:8080/api';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

function setupAuth(role = 'USER') {
  localStorage.setItem('vayu_token', 'mock-jwt-token');
  localStorage.setItem(
    'vayu_user',
    JSON.stringify({ id: role === 'ADMIN' ? 99 : 1, name: 'Asha Sharma', email: role === 'ADMIN' ? 'admin@vayu.test' : 'asha@vayu.test', role })
  );
  server.use(
    http.get(`${BASE_URL}/users/me`, () =>
      HttpResponse.json({ id: role === 'ADMIN' ? 99 : 1, name: 'Asha Sharma', email: role === 'ADMIN' ? 'admin@vayu.test' : 'asha@vayu.test', role, enabled: true })
    )
  );
}

describe('Prompt 16 Community, Leaderboard, and Organization UI', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await i18n.changeLanguage('en');
    setupAuth('USER');
  });

  it('requires consent in CommunitySettingsCard and checks debounced username availability', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CommunitySettingsCard />
      </MemoryRouter>
    );

    const input = await screen.findByLabelText(/community username/i);
    await user.type(input, 'taken_name');
    expect(await screen.findByText(/that username is taken\./i)).toBeInTheDocument();

    const optInCheckbox = screen.getByRole('checkbox', { name: /appear on the public community leaderboard/i });
    await user.click(optInCheckbox);

    const confirmBtn = await screen.findByRole('button', { name: /confirm opt-in/i });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: /i understand and consent/i }));
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);
    expect(optInCheckbox).toBeChecked();
  });

  it('allows defaulted opted-in user to stop leaderboard consent from CommunitySettingsCard', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${BASE_URL}/community/me`, () =>
        HttpResponse.json({
          username: 'member_1',
          leaderboardOptIn: true,
          showBadges: true,
          showHabits: false,
          hiddenByAdmin: false,
          hiddenReason: null,
          optedInAt: '2026-11-26T10:00:00Z',
          usernameChangedAt: null,
          nextUsernameChangeDate: null
        })
      )
    );

    render(
      <MemoryRouter>
        <CommunitySettingsCard />
      </MemoryRouter>
    );

    const optInCheckbox = await screen.findByRole('checkbox', { name: /appear on the public community leaderboard/i });
    expect(optInCheckbox).toBeChecked();

    await user.click(screen.getByRole('button', { name: /stop leaderboard consent/i }));
    expect(await screen.findByText(/leaderboard consent stopped\./i)).toBeInTheDocument();
    expect(optInCheckbox).not.toBeChecked();
  });

  it('renders leaderboard podium text alternatives, table links, badges modal, and standing reasons', async () => {
    let challengeJoined = false;
    server.use(
      http.get(`${BASE_URL}/community/challenge`, () =>
        HttpResponse.json({
          templateId: 1,
          code: 'WEEKLY_TRANSIT_FIVE',
          title: 'Five Days of Transit Logging',
          description: 'Log transportation choices on at least 5 days this week.',
          category: 'TRANSPORTATION',
          targetDays: 5,
          weekStart: '2026-11-23',
          myStatus: challengeJoined ? 'ACTIVE' : 'NOT_JOINED',
          participantCount: null,
          completedCount: null
        })
      ),
      http.post(`${BASE_URL}/challenges/:id/join`, ({ params }) => {
        challengeJoined = true;
        return HttpResponse.json({
          templateId: Number(params.id),
          code: 'WEEKLY_TRANSIT_FIVE',
          weekStart: '2026-11-23',
          status: 'ACTIVE'
        });
      }),
      http.get(`${BASE_URL}/leaderboard`, () =>
        HttpResponse.json({
          available: true,
          reason: null,
          participantCount: 12,
          windowDays: 30,
          entries: [
            { rank: 1, username: 'green_leader', avgKgPerLoggedDay: 1.5, daysLogged: 20, badgeCount: 2, badges: [{ code: 'FIRST_ACTIVITY', name: 'First Activity Logged', description: 'Logged activity' }], strengths: ['TRANSPORTATION'] },
            { rank: 2, username: 'solar_user', avgKgPerLoggedDay: 2.1, daysLogged: 18, badgeCount: 1, badges: [], strengths: [] },
            { rank: 3, username: 'rail_commuter', avgKgPerLoggedDay: 2.8, daysLogged: 17, badgeCount: null, badges: null, strengths: [] },
            { rank: 4, username: 'walker_four', avgKgPerLoggedDay: 3.4, daysLogged: 16, badgeCount: 1, badges: [{ code: 'FIRST_ACTIVITY', name: 'First Activity Logged', description: 'Logged activity' }], strengths: ['FOOD'] }
          ]
        })
      ),
      http.get(`${BASE_URL}/leaderboard/me`, () =>
        HttpResponse.json({
          eligible: false,
          reason: 'NOT_ENOUGH_DAYS',
          rank: null,
          participantCount: null,
          avgKgPerLoggedDay: null,
          lowerThanPct: null,
          daysLogged: 11,
          daysNeeded: 15
        })
      )
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <LeaderboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/First place \(Rank 1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Log activity on 4 more days to reach the 15-day minimum/i)).toBeInTheDocument();

    const profileLink = screen.getByRole('link', { name: 'walker_four' });
    expect(profileLink).toHaveAttribute('href', '/community/u/walker_four');

    await user.click(screen.getByRole('button', { name: /1 badges/i }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('First Activity Logged');
    await user.click(screen.getByRole('button', { name: /^close$/i }));

    await user.click(screen.getByRole('tab', { name: /^community$/i }));
    expect(await screen.findByText(/Five Days of Transit Logging/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /join challenge/i }));
    expect(await screen.findByText(/^active$/i)).toBeInTheDocument();
  });

  it('renders NEEDS_MORE_PARTICIPANTS message on empty leaderboard and 404 on unknown CommunityProfilePage', async () => {
    render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <LeaderboardPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/the leaderboard appears when at least 10 people have joined\./i)).toBeInTheDocument();

    server.use(
      http.get(`${BASE_URL}/community/profiles/unknown_user`, () =>
        HttpResponse.json({ status: 404, message: 'Profile not found.' }, { status: 404 })
      )
    );
    render(
      <MemoryRouter initialEntries={['/community/u/unknown_user']}>
        <Routes>
          <Route path="/community/u/:username" element={<CommunityProfilePage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Profile not found.')).toBeInTheDocument();
  });

  it('handles organization join consent gate, member hiding manager tabs, manager dashboard NEEDS_MORE_MEMBERS, charts, and CSV export', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${BASE_URL}/organizations/join`, async () =>
        HttpResponse.json({
          name: 'GreenWorks',
          role: 'MEMBER',
          displayName: 'Asha',
          shareWithOrg: true,
          joinedAt: '2026-11-20T00:00:00Z',
          memberCount: 2
        })
      ),
      http.delete(`${BASE_URL}/organizations/mine/me`, () => new HttpResponse(null, { status: 204 }))
    );

    const { unmount } = render(
      <MemoryRouter>
        <AuthProvider>
          <OrganizationPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const joinBtn = await screen.findByRole('button', { name: /join organization/i });
    expect(joinBtn).toBeDisabled();
    await user.type(screen.getByLabelText(/invite code/i), 'MEM1234567');
    await user.click(screen.getByRole('checkbox', { name: /i consent to sharing/i }));
    expect(joinBtn).toBeEnabled();
    await user.click(joinBtn);

    expect(await screen.findByText('GreenWorks')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /dashboard/i })).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /leave organization/i })[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(dialog.querySelector('button.btn-danger'));
    expect(await screen.findByRole('heading', { name: /join an organization/i })).toBeInTheDocument();
    unmount();

    // Manager view: first NEEDS_MORE_MEMBERS, then available with Recharts hidden tables & CSV export
    server.use(
      http.get(`${BASE_URL}/organizations/mine`, () =>
        HttpResponse.json({
          name: 'GreenWorks',
          role: 'MANAGER',
          displayName: 'Manager Asha',
          shareWithOrg: true,
          joinedAt: '2026-11-01T00:00:00Z',
          memberCount: 3
        })
      ),
      http.get(`${BASE_URL}/organizations/mine/dashboard`, () =>
        HttpResponse.json({
          available: false,
          reason: 'NEEDS_MORE_MEMBERS',
          month: '2026-11',
          memberCount: 3,
          sharingMemberCount: 2,
          teamTotalKg: null,
          byCategory: [],
          averageKgPerSharingMember: null,
          changeVsPreviousMonthPct: null,
          trend: [],
          perEmployee: []
        })
      )
    );

    const mgrRender = render(
      <MemoryRouter>
        <AuthProvider>
          <OrganizationPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText(/when at least 3 members share their monthly totals/i)).toBeInTheDocument();
    mgrRender.unmount();

    const exportSpy = vi.spyOn(organizationService, 'exportDashboardCsv').mockResolvedValue(new Blob(['Member,Month\n'], { type: 'text/csv' }));
    if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:mock';
    if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {};
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    server.use(
      http.get(`${BASE_URL}/organizations/mine/dashboard`, () =>
        HttpResponse.json({
          available: true,
          reason: null,
          month: '2026-11',
          memberCount: 3,
          sharingMemberCount: 3,
          teamTotalKg: 90.0,
          byCategory: [{ category: 'TRANSPORTATION', kg: 50.0, share: 55.6 }, { category: 'ELECTRICITY', kg: 40.0, share: 44.4 }],
          averageKgPerSharingMember: 30.0,
          changeVsPreviousMonthPct: -10.5,
          trend: [{ month: '2026-11', totalKg: 90.0, byCategory: {} }],
          perEmployee: [{ memberId: 1, displayName: 'Amit', totalKg: 25.0, byCategory: { TRANSPORTATION: 15, ELECTRICITY: 10 }, daysLogged: 8, differenceFromTeamAverageKg: -5.0 }]
        })
      )
    );

    render(
      <MemoryRouter>
        <AuthProvider>
          <OrganizationPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Amit')).toBeInTheDocument();
    expect(screen.getByText(/below/i)).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: /monthly emissions by category/i }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /12 month emissions trend/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /export csv/i }));
    await waitFor(() => expect(exportSpy).toHaveBeenCalled());
  }, 30000);

  it('requires reason on AdminCommunityPage hide modal, creates orgs once, and renders Community sidebar links', async () => {
    const user = userEvent.setup();
    setupAuth('ADMIN');
    server.use(
      http.get(`${BASE_URL}/admin/community/profiles`, () =>
        HttpResponse.json({
          content: [{ userId: 4, username: 'eco_four', leaderboardOptIn: true, hiddenByAdmin: false, hiddenReason: null, createdAt: '2026-11-10T00:00:00Z' }],
          totalElements: 1,
          totalPages: 1
        })
      ),
      http.post(`${BASE_URL}/admin/organizations`, () =>
        HttpResponse.json({
          id: 9,
          name: 'Apex Org',
          memberInviteCode: 'MEMAAAA111',
          managerInviteCode: 'MGRBBBB222',
          createdAt: '2026-11-20T00:00:00Z'
        }, { status: 201 })
      )
    );

    const { unmount } = render(
      <MemoryRouter>
        <AdminCommunityPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /^hide$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(dialog.querySelector('button.btn-danger'));
    expect(await screen.findByText(/reason is required when hiding a profile\./i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <AdminOrganizationsPage />
      </MemoryRouter>
    );
    await user.click(await screen.findByRole('button', { name: /create organization/i }));
    await user.type(screen.getByLabelText(/organization name/i), 'Apex Org');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    expect(await screen.findByText('MGRBBBB222')).toBeInTheDocument();
    expect(screen.getByText('MEMAAAA111')).toBeInTheDocument();

    render(
      <MemoryRouter>
        <AuthProvider>
          <Sidebar isOpen={true} onClose={() => {}} />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('link', { name: /^leaderboard$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^organization$/i })).toBeInTheDocument();
  });

  it('renders both podium and full standings table when 1 to 3 participants qualify', async () => {
    server.use(
      http.get(`${BASE_URL}/leaderboard`, () =>
        HttpResponse.json({
          available: true,
          reason: null,
          participantCount: 2,
          windowDays: 30,
          entries: [
            { rank: 1, username: 'member_6', avgKgPerLoggedDay: 4.7734, daysLogged: 1, badgeCount: 0, badges: [], strengths: [] },
            { rank: 2, username: 'member_1', avgKgPerLoggedDay: 84.012, daysLogged: 9, badgeCount: 1, badges: [], strengths: [] }
          ]
        })
      ),
      http.get(`${BASE_URL}/leaderboard/me`, () =>
        HttpResponse.json({
          eligible: true,
          reason: null,
          rank: 2,
          participantCount: 2,
          avgKgPerLoggedDay: 84.012,
          lowerThanPct: 0.0,
          daysLogged: 9,
          daysNeeded: 1
        })
      )
    );

    render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <LeaderboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/First place \(Rank 1\)/i)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: /leaderboard standings table/i });
    expect(table).toHaveTextContent('#1');
    expect(table).toHaveTextContent('#2');
    expect(table).toHaveTextContent('member_6');
    expect(table).toHaveTextContent('member_1');
  });
});
