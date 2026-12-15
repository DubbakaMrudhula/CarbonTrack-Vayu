import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import AdminLayout from '../layouts/AdminLayout';
import AdminAccountPage from '../pages/admin/AdminAccountPage';

const BASE_URL = 'http://localhost:8080/api';

function renderAdminShell() {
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
    <MemoryRouter initialEntries={['/admin/account']}>
      <AuthProvider>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<div>Overview Sentinel</div>} />
            <Route path="/admin/users" element={<div>Users Sentinel</div>} />
            <Route path="/admin/emission-factors" element={<div>Factors Sentinel</div>} />
            <Route path="/admin/audit-log" element={<div>Audit Sentinel</div>} />
            <Route path="/admin/account" element={<AdminAccountPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('AdminShell and AdminAccountPage', () => {
  it('renders strictly the 5 admin nav links with zero user nav items and changes password cleanly', async () => {
    let pwCalled = false;
    server.use(
      http.patch(`${BASE_URL}/users/me/password`, () => {
        pwCalled = true;
        return new HttpResponse(null, { status: 204 });
      })
    );

    const user = userEvent.setup();
    renderAdminShell();

    expect(await screen.findByRole('heading', { name: 'Admin Account' })).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /admin navigation/i });
    const links = Array.from(nav.querySelectorAll('a')).map((a) => a.textContent.trim());
    expect(links).toEqual(['Overview', 'Users', 'Analytics', 'Emission Factors', 'Community', 'Organizations', 'Support', 'Audit Log', 'Account']);

    ['Dashboard', 'Activity Logging', 'My Activities', 'Goals', 'Insights', 'Leaderboard', 'Organization', 'Profile', 'Settings', 'Log activity', 'Routines', 'Planner']
      .forEach((forbidden) => {
        expect(screen.queryByRole('link', { name: forbidden })).not.toBeInTheDocument();
      });

    expect(screen.queryByRole('button', { name: /delete my account/i })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/current password/i), 'AdminPassword123');
    await user.type(screen.getByLabelText(/^new password/i), 'NewAdminPass123');
    await user.type(screen.getByLabelText(/confirm new password/i), 'NewAdminPass123');
    await user.click(screen.getByRole('button', { name: /change password/i }));

    expect(await screen.findByText('Password changed successfully.')).toBeInTheDocument();
    expect(pwCalled).toBe(true);
  });
});

