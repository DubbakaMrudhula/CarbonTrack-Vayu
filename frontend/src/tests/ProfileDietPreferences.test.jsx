import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import ProfilePage from '../pages/ProfilePage';

const BASE_URL = 'http://localhost:8080/api';

function renderProfilePage() {
  localStorage.setItem('vayu_token', 'test-jwt');
  localStorage.setItem(
    'vayu_user',
    JSON.stringify({ id: 1, name: 'Asha Sharma', email: 'asha@vayu.test', role: 'USER' })
  );

  return render(
    <MemoryRouter>
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('ProfilePage Diet Preferences', () => {
  it('renders all 7 diet type options with plain English labels and saves selected preference', async () => {
    const user = userEvent.setup();
    let updatedPayload = null;

    server.use(
      http.get(`${BASE_URL}/users/me`, () =>
        HttpResponse.json({
          id: 1,
          name: 'Asha Sharma',
          email: 'asha@vayu.test',
          role: 'USER',
          enabled: true,
          createdAt: '2026-01-01T00:00:00Z'
        })
      ),
      http.get(`${BASE_URL}/users/me/preferences`, () =>
        HttpResponse.json({
          id: 10,
          country: 'India',
          region: 'Karnataka',
          currency: 'INR',
          dietType: 'VEGETARIAN',
          primaryTransport: 'METRO',
          householdSize: 2,
          focusCategories: 'TRANSPORTATION,FOOD',
          weeklyTargetKg: 25.0,
          updatedAt: '2026-01-02T00:00:00Z'
        })
      ),
      http.put(`${BASE_URL}/users/me/preferences`, async ({ request }) => {
        updatedPayload = await request.json();
        return HttpResponse.json({
          id: 10,
          ...updatedPayload,
          updatedAt: '2026-01-03T00:00:00Z'
        });
      })
    );

    renderProfilePage();

    await waitFor(() => {
      expect(screen.getByLabelText(/country/i)).toHaveValue('India');
    });

    const dietSelect = screen.getByLabelText(/diet type/i);
    const options = Array.from(dietSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(options).toEqual([
      'Vegetarian',
      'Vegan',
      'Eggetarian',
      'Jain',
      'Pescatarian',
      'Non-vegetarian',
      'No preference'
    ]);
    expect(dietSelect).toHaveValue('VEGETARIAN');

    await user.selectOptions(dietSelect, 'JAIN');
    expect(dietSelect).toHaveValue('JAIN');

    const savePrefsButton = screen.getByRole('button', { name: /save preferences/i });
    await user.click(savePrefsButton);

    await waitFor(() => {
      expect(screen.getByText('Preferences saved successfully.')).toBeInTheDocument();
    });

    expect(updatedPayload).toMatchObject({
      dietType: 'JAIN',
      country: 'India',
      currency: 'INR'
    });
  });

  it('loads existing stored NO_PREFERENCE diet type seamlessly', async () => {
    server.use(
      http.get(`${BASE_URL}/users/me`, () =>
        HttpResponse.json({
          id: 2,
          name: 'Rahul V.',
          email: 'rahul@vayu.test',
          role: 'USER',
          enabled: true,
          createdAt: '2026-01-01T00:00:00Z'
        })
      ),
      http.get(`${BASE_URL}/users/me/preferences`, () =>
        HttpResponse.json({
          id: 11,
          country: 'India',
          region: null,
          currency: 'INR',
          dietType: 'NO_PREFERENCE',
          primaryTransport: 'BUS_CITY',
          householdSize: 1,
          focusCategories: 'TRANSPORTATION',
          weeklyTargetKg: null,
          updatedAt: '2026-01-02T00:00:00Z'
        })
      )
    );

    renderProfilePage();

    await waitFor(() => {
      expect(screen.getByLabelText(/diet type/i)).toHaveValue('NO_PREFERENCE');
    });
  });
});

