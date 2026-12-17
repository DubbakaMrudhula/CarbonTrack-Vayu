import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import ImageLogScanner from '../components/activity/ImageLogScanner';

const BASE_URL = 'http://localhost:8080/api';

describe('ImageLogScanner Gemini photo analysis', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('vayu_token', 'user-jwt');
    await i18n.changeLanguage('en');
  });

  it('uploads photo, calculates emission factor via Gemini endpoint, and invokes callbacks', async () => {
    let seenAutoLog = null;
    let prefilled = null;
    let loggedResult = null;

    server.use(
      http.post(`${BASE_URL}/activities/analyze-image`, async ({ request }) => {
        const body = await request.json();
        seenAutoLog = body.autoLog;
        expect(body.mimeType).toBe('image/png');
        expect(body.imageBase64).toContain('base64,');
        return HttpResponse.json({
          matched: true,
          logged: true,
          loggedActivityId: 404,
          detectedItem: 'Chicken Biryani plate',
          confidence: 'HIGH',
          reasoning: 'Detected one serving of meat meal.',
          category: 'FOOD',
          activityType: 'MEAL_CHICKEN',
          displayName: 'Chicken meal',
          quantity: 1,
          unit: 'serving',
          factorKgCo2e: 2.1,
          sourceName: 'DESNZ',
          sourceYear: '2025',
          estimatedEmissionKgCo2e: 2.1,
          geminiSuggestedFactorKgCo2e: 2.1,
          warningMessage: null
        });
      })
    );

    const origCreateObjectURL = window.URL.createObjectURL;
    const origRevokeObjectURL = window.URL.revokeObjectURL;
    window.URL.createObjectURL = () => 'blob:photo-preview';
    window.URL.revokeObjectURL = () => {};

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ImageLogScanner
          onPrefill={(v) => { prefilled = v; }}
          onLogged={(v) => { loggedResult = v; }}
        />
      </MemoryRouter>
    );

    const fileInput = screen.getByLabelText(/upload activity photo/i);
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'meal.png', { type: 'image/png' });
    await user.upload(fileInput, pngFile);

    await user.click(screen.getByRole('button', { name: /analyze & log photo/i }));

    expect(await screen.findByText('Chicken Biryani plate')).toBeInTheDocument();
    expect(screen.getByText(/2\.1000 kg CO2e \/ serving/i)).toBeInTheDocument();
    expect(screen.getByText(/Activity logged automatically to your carbon ledger\./i)).toBeInTheDocument();
    expect(seenAutoLog).toBe(true);
    expect(prefilled).toMatchObject({ category: 'FOOD', activityType: 'MEAL_CHICKEN', quantity: 1 });
    expect(loggedResult?.loggedActivityId).toBe(404);

    window.URL.createObjectURL = origCreateObjectURL;
    window.URL.revokeObjectURL = origRevokeObjectURL;
  });
});
