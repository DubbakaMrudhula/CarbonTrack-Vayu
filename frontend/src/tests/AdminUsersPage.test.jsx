import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import AdminUsersPage from '../pages/admin/AdminUsersPage';

const BASE_URL = 'http://localhost:8080/api';

function renderAdminUsersPage() {
  localStorage.setItem('vayu_token', 'admin-jwt');
  localStorage.setItem(
    'vayu_user',
    JSON.stringify({ id: 99, name: 'Platform Admin', email: 'admin@vayu.test', role: 'ADMIN' })
  );
  server.use(
    http.get(`${BASE_URL}/users/me`, () =>
      HttpResponse.json({ id: 99, name: 'Platform Admin', email: 'admin@vayu.test', role: 'ADMIN', enabled: true })
    )
  );
  return render(
    <MemoryRouter>
      <AuthProvider>
        <AdminUsersPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('AdminUsersPage', () => {
  it('renders user rows without action button on ADMIN/self rows and toggles USER status via modal', async () => {
    let userEnabled = true;
    let patchCalledWith = null;

    server.use(
      http.get(`${BASE_URL}/admin/users`, () =>
        HttpResponse.json({
          content: [
            {
              id: 99,
              name: 'Platform Admin',
              email: 'admin@vayu.test',
              role: 'ADMIN',
              enabled: true,
              createdAt: '2026-11-01T00:00:00Z',
              activityCount: 0
            },
            {
              id: 1,
              name: 'Asha Sharma',
              email: 'asha@vayu.test',
              role: 'USER',
              enabled: userEnabled,
              createdAt: '2026-11-05T00:00:00Z',
              activityCount: 4
            }
          ],
          totalElements: 2,
          totalPages: 1,
          number: 0,
          size: 20
        })
      ),
      http.patch(`${BASE_URL}/admin/users/:id/status`, async ({ request }) => {
        const body = await request.json();
        patchCalledWith = body.enabled;
        userEnabled = body.enabled;
        return HttpResponse.json({
          id: 1,
          name: 'Asha Sharma',
          email: 'asha@vayu.test',
          role: 'USER',
          enabled: userEnabled,
          createdAt: '2026-11-05T00:00:00Z',
          activityCount: 4
        });
      })
    );

    const user = userEvent.setup();
    renderAdminUsersPage();

    expect(await screen.findByText('asha@vayu.test')).toBeInTheDocument();
    expect(screen.getByText('Current account')).toBeInTheDocument();

    const disableButtons = screen.getAllByRole('button', { name: /^disable$/i });
    expect(disableButtons).toHaveLength(1);

    await user.click(disableButtons[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /disable account/i }));

    await waitFor(() => {
      expect(patchCalledWith).toBe(false);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await screen.findByText(/has been disabled/i)).toBeInTheDocument();
  });
});

