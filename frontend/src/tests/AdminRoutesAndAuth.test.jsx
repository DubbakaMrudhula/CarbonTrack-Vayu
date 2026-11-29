import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import UserRoute from '../routes/UserRoute';
import AdminRoute from '../routes/AdminRoute';
import LoginPage from '../pages/LoginPage';
import axiosInstance from '../api/axiosInstance';

const BASE_URL = 'http://localhost:8080/api';

function renderRoleRoutes(initialEntries) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<UserRoute />}>
            <Route path="/dashboard" element={<div>User Dashboard View</div>} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin Overview View</div>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Role routing, AuthContext reload hydration, and 403 handling', () => {
  it('redirects ADMIN from UserRoute to /admin and blocks USER from AdminRoute', async () => {
    localStorage.setItem('vayu_token', 'admin-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 99, name: 'Admin', email: 'admin@vayu.test', role: 'ADMIN' }));
    server.use(
      http.get(`${BASE_URL}/users/me`, () =>
        HttpResponse.json({ id: 99, name: 'Admin', email: 'admin@vayu.test', role: 'ADMIN', enabled: true })
      )
    );

    renderRoleRoutes(['/dashboard']);
    expect(await screen.findByText('Admin Overview View')).toBeInTheDocument();
  });

  it('redirects USER away from AdminRoute to /dashboard', async () => {
    localStorage.setItem('vayu_token', 'user-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 1, name: 'Asha', email: 'asha@vayu.test', role: 'USER' }));

    renderRoleRoutes(['/admin']);
    expect(await screen.findByText('User Dashboard View')).toBeInTheDocument();
  });

  it('picks up a promoted ADMIN role from /users/me on reload (DBeaver promotion flow)', async () => {
    localStorage.setItem('vayu_token', 'promoted-user-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 1, name: 'Asha', email: 'asha@vayu.test', role: 'USER' }));
    server.use(
      http.get(`${BASE_URL}/users/me`, () =>
        HttpResponse.json({ id: 1, name: 'Asha', email: 'asha@vayu.test', role: 'ADMIN', enabled: true })
      )
    );

    renderRoleRoutes(['/dashboard']);
    expect(await screen.findByText('Admin Overview View')).toBeInTheDocument();
  });

  it('redirects ADMIN to /admin after login and displays disabled account 403 message', async () => {
    server.use(
      http.post(`${BASE_URL}/auth/login`, async ({ request }) => {
        const body = await request.json();
        if (body.email === 'disabled@vayu.test') {
          return HttpResponse.json(
            {
              status: 403,
              error: 'Forbidden',
              message: 'This account is disabled. Contact the administrator.',
              fieldErrors: []
            },
            { status: 403 }
          );
        }
        return HttpResponse.json({
          token: 'admin-jwt',
          expiresAt: '2026-11-11T16:00:00Z',
          user: { id: 99, name: 'Platform Admin', email: body.email, role: 'ADMIN' }
        });
      })
    );

    const user = userEvent.setup();
    renderRoleRoutes(['/login']);

    await user.type(screen.getByLabelText(/email address/i), 'disabled@vayu.test');
    await user.type(screen.getByLabelText(/password/i), 'ValidPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account is disabled. Contact the administrator.'
    );

    await user.clear(screen.getByLabelText(/email address/i));
    await user.type(screen.getByLabelText(/email address/i), 'admin@vayu.test');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Admin Overview View')).toBeInTheDocument();
  });

  it('normalizes non-login API 403 error message to You do not have access to this page.', async () => {
    localStorage.setItem('vayu_token', 'user-jwt');
    server.use(
      http.get(`${BASE_URL}/admin/overview`, () =>
        HttpResponse.json(
          { status: 403, error: 'Forbidden', message: 'Access Denied', fieldErrors: [] },
          { status: 403 }
        )
      )
    );

    await expect(axiosInstance.get('/admin/overview')).rejects.toEqual({
      status: 403,
      message: 'You do not have access to this page.',
      fieldErrors: []
    });
  });
});

