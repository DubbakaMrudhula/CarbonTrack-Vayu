import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import { AuthContext, AuthProvider } from '../context/AuthContext';
import OrgRoute from '../routes/OrgRoute';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import OrgPortalMembersPage from '../pages/org/OrgPortalMembersPage';
import SupportPage from '../pages/SupportPage';
import AdminSupportPage from '../pages/admin/AdminSupportPage';

const BASE_URL = 'http://localhost:8080/api';

describe('Prompt 18: Organization portal, support tickets, and email delivery flows', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('allows switching LoginPage to Organization and redirects to /org after sign-in', async () => {
    let capturedBody = null;
    server.use(
      http.post(`${BASE_URL}/auth/login`, async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({
          token: 'org-jwt',
          expiresAt: '2026-12-31T00:00:00Z',
          user: { id: 10, name: 'Asha Lead', email: 'lead@greenworks.test', role: 'ORGANIZATION' }
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/org" element={<div>Organization Workspace Home</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('radio', { name: 'Organization' }));
    await user.type(screen.getByLabelText(/organization email/i), 'lead@greenworks.test');
    await user.type(screen.getByLabelText(/password/i), 'SecurePass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Organization Workspace Home')).toBeInTheDocument();
    expect(capturedBody).toEqual({
      email: 'lead@greenworks.test',
      password: 'SecurePass123',
      accountType: 'ORGANIZATION'
    });
  });

  it('validates Organization name and registers an ORGANIZATION account on RegisterPage', async () => {
    let capturedBody = null;
    server.use(
      http.post(`${BASE_URL}/auth/register`, async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({
          token: 'org-reg-jwt',
          expiresAt: '2026-12-31T00:00:00Z',
          user: { id: 12, name: 'Riya Patel', email: 'riya@ecosprint.test', role: 'ORGANIZATION' }
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/org" element={<div>Organization Onboarding Done</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('radio', { name: 'Organization' }));
    await user.type(screen.getByLabelText(/contact person name/i), 'Riya Patel');
    await user.type(screen.getByLabelText(/organization email/i), 'riya@ecosprint.test');
    await user.type(screen.getByLabelText(/^password/i), 'SecurePass123');
    await user.type(screen.getByLabelText(/confirm password/i), 'SecurePass123');
    await user.click(screen.getByRole('checkbox'));

    await user.click(screen.getByRole('button', { name: /create organization account/i }));
    expect(await screen.findByText(/organization name must be between 2 and 80 characters/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/organization name/i), 'EcoSprint Solutions');
    await user.click(screen.getByRole('button', { name: /create organization account/i }));

    expect(await screen.findByText('Organization Onboarding Done')).toBeInTheDocument();
    expect(capturedBody).toMatchObject({
      name: 'Riya Patel',
      organizationName: 'EcoSprint Solutions',
      email: 'riya@ecosprint.test',
      accountType: 'ORGANIZATION',
      acceptedTerms: true
    });
  });

  it('enforces OrgRoute guard redirects for USER and allows ORGANIZATION role', async () => {
    localStorage.setItem('vayu_token', 'user-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 1, name: 'Asha', email: 'u@vayu.test', role: 'USER' }));

    const view = render(
      <MemoryRouter initialEntries={['/org']}>
        <AuthProvider>
          <Routes>
            <Route path="/dashboard" element={<div>Personal User Redirect</div>} />
            <Route element={<OrgRoute />}>
              <Route path="/org" element={<div>Protected Org Route</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('Personal User Redirect')).toBeInTheDocument();
    view.unmount();

    localStorage.setItem('vayu_token', 'org-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 2, name: 'Org', email: 'o@vayu.test', role: 'ORGANIZATION' }));
    server.use(
      http.get(`${BASE_URL}/users/me`, () =>
        HttpResponse.json({ id: 2, name: 'Org', email: 'o@vayu.test', role: 'ORGANIZATION', enabled: true })
      )
    );

    render(
      <MemoryRouter initialEntries={['/org']}>
        <AuthProvider>
          <Routes>
            <Route path="/dashboard" element={<div>Personal User Redirect</div>} />
            <Route element={<OrgRoute />}>
              <Route path="/org" element={<div>Protected Org Route</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('Protected Org Route')).toBeInTheDocument();
  });

  it('renders invite codes and sends invite email on OrgPortalMembersPage', async () => {
    let emailPayload = null;
    server.use(
      http.get(`${BASE_URL}/org-portal/summary`, () =>
        HttpResponse.json({
          orgId: 7,
          orgName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          memberInviteCode: 'MEM9988776',
          managerInviteCode: 'MGR1122334',
          memberCount: 1,
          sharingMemberCount: 1,
          minSharingRequired: 3,
          verificationStatus: 'VERIFIED'
        })
      ),
      http.get(`${BASE_URL}/org-portal/members`, () =>
        HttpResponse.json([
          { id: 21, displayName: 'Arjun Rao', role: 'MEMBER', shareWithOrg: true, joinedAt: '2026-11-20T10:00:00Z' }
        ])
      ),
      http.post(`${BASE_URL}/org-portal/invite-email`, async ({ request }) => {
        emailPayload = await request.json();
        return HttpResponse.json({
          sent: true,
          emailStatus: 'SENT',
          recipientEmail: emailPayload.recipientEmail,
          inviteCode: 'MEM9988776',
          detailMessage: `Invitation email sent to ${emailPayload.recipientEmail}.`
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OrgPortalMembersPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('MEM9988776')).toBeInTheDocument();
    expect(screen.getByText('Arjun Rao')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/recipient email address/i), 'colleague@greenworks.test');
    await user.type(screen.getByLabelText(/personal message/i), 'Welcome aboard');
    await user.click(screen.getByRole('button', { name: /send invite email/i }));

    expect(await screen.findByText('Invitation email sent to colleague@greenworks.test.')).toBeInTheDocument();
    expect(emailPayload).toEqual({
      recipientEmail: 'colleague@greenworks.test',
      message: 'Welcome aboard'
    });
  });

  it('submits support ticket on SupportPage and updates status from AdminSupportPage', async () => {
    let tickets = [
      {
        id: 1,
        ticketCode: 'TKT-OLD111',
        creatorRole: 'USER',
        creatorName: 'Asha',
        contactEmail: 'asha@vayu.test',
        subject: 'Initial question',
        category: 'ISSUE',
        priority: 'LOW',
        message: 'Checking previous question display.',
        status: 'RESOLVED',
        adminReply: 'Fixed already.',
        repliedByName: 'Admin',
        emailStatus: 'SENT',
        createdAt: '2026-11-25T10:00:00Z'
      }
    ];

    server.use(
      http.get(`${BASE_URL}/support/tickets`, () => HttpResponse.json(tickets)),
      http.post(`${BASE_URL}/support/tickets`, async ({ request }) => {
        const body = await request.json();
        const created = {
          id: 2,
          ticketCode: 'TKT-NEW222',
          creatorRole: 'ORGANIZATION',
          creatorName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          subject: body.subject,
          category: body.category,
          priority: body.priority,
          message: body.message,
          status: 'OPEN',
          adminReply: null,
          repliedByName: null,
          emailStatus: 'NOT_CONFIGURED',
          createdAt: '2026-12-01T10:00:00Z'
        };
        tickets = [created, ...tickets];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.get(`${BASE_URL}/admin/support/tickets`, () => HttpResponse.json(tickets)),
      http.patch(`${BASE_URL}/admin/support/tickets/:id/reply`, async ({ params, request }) => {
        const body = await request.json();
        const idNum = Number(params.id);
        tickets = tickets.map((t) =>
          t.id === idNum ? { ...t, status: body.status, adminReply: body.adminReply, emailStatus: 'SENT' } : t
        );
        return HttpResponse.json(tickets.find((t) => t.id === idNum));
      })
    );

    const user = userEvent.setup();
    const supportView = render(
      <MemoryRouter>
        <SupportPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Fixed already\./)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/subject/i), 'Need electricity factor review');
    await user.type(screen.getByLabelText(/description/i), 'Please confirm the state grid intensity value for Telangana.');
    await user.click(screen.getByRole('button', { name: /submit ticket/i }));

    expect(await screen.findByText(/Ticket TKT-NEW222 submitted\./i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Need electricity factor review/)).toBeInTheDocument());
    supportView.unmount();

    render(
      <MemoryRouter>
        <AdminSupportPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/TKT-NEW222: Need electricity factor review/)).toBeInTheDocument();
    const replyBtns = screen.getAllByRole('button', { name: /reply & update/i });
    await user.click(replyBtns[0]);
    await user.selectOptions(screen.getByLabelText(/^status$/i), 'RESOLVED');
    await user.type(screen.getByLabelText(/reply message/i), 'Factor verified against CEA 2025.');
    await user.click(screen.getByRole('button', { name: /save update/i }));

    expect(await screen.findByText(/Ticket TKT-NEW222 updated to RESOLVED/i)).toBeInTheDocument();
  });

  it('allows Organization account to view member tickets and escalate unresolved ones to Admin', async () => {
    let memberTickets = [
      {
        id: 50,
        ticketCode: 'TKT-MEM050',
        creatorRole: 'USER',
        creatorName: 'Arjun Rao',
        contactEmail: 'arjun@greenworks.test',
        subject: 'Shuttle factor missing',
        category: 'DATA_CORRECTION',
        priority: 'HIGH',
        message: 'Electric shuttle is not listed.',
        status: 'OPEN',
        targetLevel: 'ORGANIZATION',
        organizationId: 5,
        organizationName: 'GreenWorks',
        escalatedToAdmin: false,
        emailStatus: 'SENT',
        createdAt: '2026-12-07T10:00:00Z'
      }
    ];
    let escalatedReason = null;

    server.use(
      http.get(`${BASE_URL}/support/tickets`, () => HttpResponse.json([])),
      http.get(`${BASE_URL}/support/org/tickets`, () => HttpResponse.json(memberTickets)),
      http.post(`${BASE_URL}/support/org/tickets/50/escalate`, async ({ request }) => {
        const body = await request.json();
        escalatedReason = body.reason;
        memberTickets = memberTickets.map((t) =>
          t.id === 50
            ? { ...t, status: 'IN_PROGRESS', targetLevel: 'ADMIN', escalatedToAdmin: true, escalationReason: body.reason }
            : t
        );
        return HttpResponse.json(memberTickets[0]);
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { id: 9, name: 'GreenWorks', role: 'ORGANIZATION' } }}>
          <SupportPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/TKT-MEM050/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /escalate to admin/i }));
    await user.type(screen.getByLabelText(/escalation reason/i), 'Requires platform-wide factor update');
    await user.click(screen.getAllByRole('button', { name: /escalate to admin/i }).pop());

    expect(await screen.findByText(/Ticket TKT-MEM050 escalated to Vayu Admin\./i)).toBeInTheDocument();
    expect(escalatedReason).toBe('Requires platform-wide factor update');
  });
});
