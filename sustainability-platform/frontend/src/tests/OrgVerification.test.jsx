import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import AdminOrganizationsPage from '../pages/admin/AdminOrganizationsPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import OrgPortalAccountPage from '../pages/org/OrgPortalAccountPage';
import OrgPortalDashboardPage from '../pages/org/OrgPortalDashboardPage';
import OrgPortalMembersPage from '../pages/org/OrgPortalMembersPage';
import { AuthContext } from '../context/AuthContext';

const BASE_URL = 'http://localhost:8080/api';

describe('Organization document verification', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('allows Admin to preview an organization verification document and approve it', async () => {
    let orgList = [
      {
        id: 5,
        name: 'GreenWorks',
        memberCount: 4,
        createdAt: '2026-12-01T10:00:00Z',
        verificationStatus: 'PENDING',
        verificationDocName: 'certificate.pdf',
        hasDocument: true
      }
    ];

    server.use(
      http.get(`${BASE_URL}/admin/organizations`, () => HttpResponse.json(orgList)),
      http.get(`${BASE_URL}/admin/organizations/5/verification-document`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          verificationStatus: 'PENDING',
          documentName: 'certificate.pdf',
          documentType: 'application/pdf',
          documentDataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
          notes: 'CIN-998877',
          reviewNote: ''
        })
      ),
      http.patch(`${BASE_URL}/admin/organizations/5/verification`, async ({ request }) => {
        const body = await request.json();
        orgList = orgList.map((o) =>
          o.id === 5
            ? { ...o, verificationStatus: body.status, verificationReviewNote: body.reviewNote }
            : o
        );
        return HttpResponse.json(orgList[0]);
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminOrganizationsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('GreenWorks')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /review doc/i }));
    expect(await screen.findByText(/CIN-998877/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/admin review note/i), 'Certificate approved.');
    await user.click(screen.getByRole('button', { name: /approve & verify/i }));

    expect(await screen.findByText(/Organization GreenWorks verification updated to VERIFIED\./i)).toBeInTheDocument();
  });

  it('renders verification status and document upload controls on OrgPortalAccountPage', async () => {
    server.use(
      http.get(`${BASE_URL}/org-portal/summary`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          verificationStatus: 'UNSUBMITTED'
        })
      ),
      http.get(`${BASE_URL}/org-portal/verification`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          verificationStatus: 'UNSUBMITTED',
          documentName: null,
          notes: null,
          reviewNote: null
        })
      )
    );

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { id: 9, name: 'GreenWorks', email: 'ops@greenworks.test', role: 'ORGANIZATION' }, updateUserSummary: () => {} }}>
          <OrgPortalAccountPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Status: UNSUBMITTED/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/verification document/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit verification document/i })).toBeInTheDocument();
  });

  it('hides organization dashboard and locks member invites until Admin verifies document', async () => {
    server.use(
      http.get(`${BASE_URL}/org-portal/summary`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          memberInviteCode: 'MEM9988776',
          managerInviteCode: 'MGR1122334',
          verificationStatus: 'PENDING'
        })
      ),
      http.get(`${BASE_URL}/org-portal/members`, () => HttpResponse.json([]))
    );

    const dash = render(
      <MemoryRouter>
        <OrgPortalDashboardPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/Organization Verification Required/i)).toBeInTheDocument();
    expect(screen.queryByText(/MEM9988776/)).not.toBeInTheDocument();
    dash.unmount();

    render(
      <MemoryRouter>
        <OrgPortalMembersPage />
      </MemoryRouter>
    );
    expect(await screen.findByText(/Member Invites Locked Until Verified/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send invite email/i })).not.toBeInTheDocument();
  });

  it('allows rejected organization to upload multiple documents and keeps Admin Reject/Approve loading independent', async () => {
    server.use(
      http.get(`${BASE_URL}/org-portal/summary`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          contactEmail: 'ops@greenworks.test',
          verificationStatus: 'REJECTED',
          verificationReviewNote: 'Please also attach tax ID.'
        })
      ),
      http.get(`${BASE_URL}/org-portal/verification`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          verificationStatus: 'REJECTED',
          reviewNote: 'Please also attach tax ID.',
          documents: [{ id: 1, documentName: 'old.pdf', documentType: 'application/pdf' }]
        })
      )
    );

    const acc = render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { id: 9, name: 'GreenWorks', email: 'ops@greenworks.test', role: 'ORGANIZATION' }, updateUserSummary: () => {} }}>
          <OrgPortalAccountPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Status: REJECTED/i)).toBeInTheDocument();
    expect(screen.getByText(/Your previous submission was rejected/i)).toBeInTheDocument();
    const fileInput = screen.getByLabelText(/verification documents/i);
    expect(fileInput).toHaveAttribute('multiple');
    acc.unmount();

    let resolvePatch;
    server.use(
      http.get(`${BASE_URL}/admin/organizations`, () =>
        HttpResponse.json([
          {
            id: 5,
            name: 'GreenWorks',
            memberCount: 2,
            createdAt: '2026-12-01T10:00:00Z',
            verificationStatus: 'PENDING',
            verificationDocName: 'cert.pdf (+1 more)',
            hasDocument: true
          }
        ])
      ),
      http.get(`${BASE_URL}/admin/organizations/5/verification-document`, () =>
        HttpResponse.json({
          orgId: 5,
          orgName: 'GreenWorks',
          verificationStatus: 'PENDING',
          documents: [
            { id: 1, documentName: 'cert.pdf', documentType: 'application/pdf', documentDataUrl: 'data:application/pdf;base64,JVBERi0=' },
            { id: 2, documentName: 'tax.png', documentType: 'image/png', documentDataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
          ]
        })
      ),
      http.patch(`${BASE_URL}/admin/organizations/5/verification`, () => new Promise((resolve) => {
        resolvePatch = () => resolve(HttpResponse.json({ id: 5, name: 'GreenWorks', verificationStatus: 'REJECTED' }));
      }))
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminOrganizationsPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /review doc/i }));
    expect(await screen.findByText(/File 1:/i)).toBeInTheDocument();
    expect(screen.getByText(/File 2:/i)).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', { name: /approve & verify/i });
    const rejectBtn = screen.getByRole('button', { name: /reject/i });
    await user.click(rejectBtn);

    expect(rejectBtn.querySelector('.spinner')).not.toBeNull();
    expect(approveBtn.querySelector('.spinner')).toBeNull();
    resolvePatch();
    expect(await screen.findByText(/Organization GreenWorks verification updated to REJECTED\./i)).toBeInTheDocument();
  });

  it('differentiates Organization Accounts and Organization Managers in AdminUsersPage', async () => {
    server.use(
      http.get(`${BASE_URL}/admin/users`, () =>
        HttpResponse.json({
          content: [
            {
              id: 1,
              name: 'INFOSYS',
              email: 'org@infosys.test',
              role: 'ORGANIZATION',
              organizationRole: 'ORG_ACCOUNT',
              organizationName: 'INFOSYS',
              enabled: true,
              createdAt: '2026-12-01T10:00:00Z',
              activityCount: 0
            },
            {
              id: 2,
              name: 'Priya',
              email: 'priya@infosys.test',
              role: 'USER',
              organizationRole: 'MANAGER',
              organizationName: 'INFOSYS',
              enabled: true,
              createdAt: '2026-12-02T10:00:00Z',
              activityCount: 4
            }
          ],
          number: 0,
          totalPages: 1,
          totalElements: 2
        })
      )
    );

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { id: 99, email: 'admin@vayu.local', role: 'ADMIN' } }}>
          <AdminUsersPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Organization')).toBeInTheDocument();
    expect(screen.getByText('Organization Account: INFOSYS')).toBeInTheDocument();
    expect(screen.getByText('Org Manager')).toBeInTheDocument();
    expect(screen.getByText('Manager at INFOSYS')).toBeInTheDocument();
  });
});
