import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import AdminOverviewPage from '../pages/admin/AdminOverviewPage';

const BASE_URL = 'http://localhost:8080/api';

describe('AdminOverviewPage', () => {
  it('renders platform metrics, category breakdown, factor summary, and unverified link', async () => {
    render(
      <MemoryRouter>
        <AdminOverviewPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Administration Overview')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('48')).toBeInTheDocument();
    expect(screen.getByText('1,245.5000 kg')).toBeInTheDocument();
    expect(screen.getByText('Electricity and energy')).toBeInTheDocument();
    expect(screen.getByText('58')).toBeInTheDocument();

    const reviewLink = screen.getByRole('link', { name: /review unverified factors/i });
    expect(reviewLink).toHaveAttribute('href', '/admin/emission-factors?verified=false');
  });

  it('shows error alert with retry button when overview request fails', async () => {
    let fail = true;
    server.use(
      http.get(`${BASE_URL}/admin/overview`, () => {
        if (fail) {
          return HttpResponse.json({ status: 500, message: 'Overview unavailable' }, { status: 500 });
        }
        return HttpResponse.json({
          totalUsers: 1,
          activeUsers: 1,
          disabledUsers: 0,
          totalActivities: 0,
          totalKgCo2e: 0,
          categoryBreakdown: [],
          activeFactors: 2,
          inactiveFactors: 0,
          unverifiedFactors: 0
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminOverviewPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Overview unavailable');
    fail = false;
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('0.0000 kg')).toBeInTheDocument();
  });
});

