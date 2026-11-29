import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import AdminEmissionFactorsPage from '../pages/admin/AdminEmissionFactorsPage';

const BASE_URL = 'http://localhost:8080/api';

describe('AdminEmissionFactorsPage', () => {
  it('reads verified=false query param, marks zero factors as Needs value, and enforces citation/inUse modal rules', async () => {
    let capturedVerifiedParam = null;
    let updatedPayload = null;

    server.use(
      http.get(`${BASE_URL}/admin/emission-factors`, ({ request }) => {
        const url = new URL(request.url);
        capturedVerifiedParam = url.searchParams.get('verified');
        return HttpResponse.json({
          content: [
            {
              id: 5,
              category: 'TRANSPORTATION',
              activityType: 'WALKING',
              displayName: 'Walking',
              unit: 'km',
              factorKgCo2e: 0,
              maxQuantity: 100,
              sourceName: null,
              sourceYear: null,
              sourceUrl: null,
              verified: false,
              active: false,
              modeGroup: 'Walking and cycling',
              sortOrder: 80,
              inUse: true
            }
          ],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 20
        });
      }),
      http.put(`${BASE_URL}/admin/emission-factors/:id`, async ({ request }) => {
        updatedPayload = await request.json();
        return HttpResponse.json({
          id: 5,
          ...updatedPayload,
          inUse: true,
          message: 'Emission factor updated. Existing activity logs keep their recorded emission factor snapshot.'
        });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/emission-factors?verified=false']}>
        <AdminEmissionFactorsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Walking')).toBeInTheDocument();
    expect(capturedVerifiedParam).toBe('false');
    expect(screen.getByText('Needs value')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog).getByText(
        'Changing a factor affects new logs only. Existing logs keep the factor used when they were saved.'
      )
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/category/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/activity type code/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/^unit/i)).toBeDisabled();

    await user.click(within(dialog).getByLabelText(/verified source and citation complete/i));
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(
      await within(dialog).findByText('Source name is required when verified is checked.')
    ).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/source name/i), 'Operator Policy');
    await user.type(within(dialog).getByLabelText(/source year/i), '2026');
    await user.type(within(dialog).getByLabelText(/source url/i), 'https://example.org/policy');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updatedPayload).not.toBeNull();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(updatedPayload.modeGroup).toBe('Walking and cycling');
    expect(updatedPayload.sortOrder).toBe(80);
  });
});

