import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import AdminAuditLogPage from '../pages/admin/AdminAuditLogPage';

const BASE_URL = 'http://localhost:8080/api';

describe('AdminAuditLogPage', () => {
  it('renders audit entries and filters by action type', async () => {
    let capturedAction = '';
    server.use(
      http.get(`${BASE_URL}/admin/audit-log`, ({ request }) => {
        const url = new URL(request.url);
        capturedAction = url.searchParams.get('action') || '';
        const items =
          capturedAction === 'FACTOR_UPDATED'
            ? [
                {
                  id: 2,
                  adminUserId: 99,
                  adminEmail: 'admin@vayu.test',
                  action: 'FACTOR_UPDATED',
                  targetType: 'EMISSION_FACTOR',
                  targetId: 12,
                  details: 'factorKgCo2e: 0 -> 0.12',
                  createdAt: '2026-11-12T08:30:00Z'
                }
              ]
            : [
                {
                  id: 1,
                  adminUserId: 99,
                  adminEmail: 'admin@vayu.test',
                  action: 'USER_DISABLED',
                  targetType: 'USER',
                  targetId: 2,
                  details: 'Disabled user2@vayu.test',
                  createdAt: '2026-11-11T10:15:00Z'
                }
              ];

        return HttpResponse.json({
          content: items,
          totalElements: items.length,
          totalPages: 1,
          number: 0,
          size: 20
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminAuditLogPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Disabled user2@vayu.test')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/action/i), 'FACTOR_UPDATED');

    await waitFor(() => {
      expect(capturedAction).toBe('FACTOR_UPDATED');
    });
    expect(await screen.findByText('factorKgCo2e: 0 -> 0.12')).toBeInTheDocument();
  });
});

