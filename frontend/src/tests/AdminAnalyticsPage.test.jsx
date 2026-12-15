import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminAnalyticsPage from '../pages/admin/AdminAnalyticsPage';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';
import LanguageSelect from '../components/common/LanguageSelect';
import LanguageToggle from '../components/layout/LanguageToggle';
import i18n from '../i18n';

function LanguageSyncProbe() {
  const { language } = useLanguage();
  return <span data-testid="ctx-lang">{language}</span>;
}

describe('AdminAnalyticsPage (Combined Dashboard UI) & Language Sync', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('renders Dashboard-style combined platform analytics across all users', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <Routes>
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Platform Analytics' })).toBeInTheDocument();
    expect(await screen.findByText(/Combined CO2e/i)).toBeInTheDocument();
    expect(screen.getAllByText('425.5000 kg').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Combined emissions by category')).toBeInTheDocument();
    expect(screen.getByText('Category totals across users')).toBeInTheDocument();
    expect(screen.getByText('Petrol Car (Medium)')).toBeInTheDocument();
    expect(screen.getByText(/Logged across 8 active users/i)).toBeInTheDocument();
  });

  it('filters combined analytics via both category tiles and the AnalyticsFilterBar controls', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <Routes>
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Combined CO2e/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/from date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/to date/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /past 7 days/i })).toBeInTheDocument();

    const electricityBtn = screen.getByRole('button', { name: /electricity.*120\.5000 kg/i });
    await user.click(electricityBtn);

    expect(screen.getByText(/Combined Electricity/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show all/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getByText(/Combined CO2e/i)).toBeInTheDocument();
  });

  it('keeps LanguageSelect and LanguageToggle synchronized via LanguageProvider', async () => {
    const user = userEvent.setup();
    render(
      <LanguageProvider>
        <LanguageSelect />
        <LanguageToggle />
        <LanguageSyncProbe />
      </LanguageProvider>
    );

    const select = screen.getByRole('combobox', { name: /language/i });
    fireEvent.change(select, { target: { value: 'te' } });
    expect(screen.getByTestId('ctx-lang')).toHaveTextContent('te');
    expect(localStorage.getItem('vayu_language')).toBe('te');
    expect(localStorage.getItem('vayu.lang')).toBe('te');

    await user.click(screen.getByRole('button', { name: /translate page language/i }));
    await user.click(screen.getByRole('option', { name: /spanish/i }));
    expect(await screen.findByTestId('ctx-lang')).toHaveTextContent('es');
    await waitFor(() => {
      expect(i18n.language).toBe('es');
      expect(localStorage.getItem('vayu_language')).toBe('es');
    });
  });
});
