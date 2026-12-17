import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n';
import i18n from '../i18n';
import { changeAppLanguage, resolveInitialLanguage, SUPPORTED_LANGS } from '../i18n';
import LanguageSelect from '../components/common/LanguageSelect';
import ModeComparisonChart from '../components/planner/ModeComparisonChart';
import WhatIfTab from '../components/planner/WhatIfTab';
import RoutineForm from '../components/routines/RoutineForm';
import QuickLogBar from '../components/routines/QuickLogBar';
import Topbar from '../components/layout/Topbar';
import InstallPrompt from '../components/common/InstallPrompt';
import { getLocalizedDisplayName } from '../utils/formatters';
import {
  enqueuePendingActivity,
  listPendingActivities,
  clearAllMemoryFallback
} from '../offline/queue';
import { syncPendingActivities } from '../offline/syncService';
import axiosInstance from '../api/axiosInstance';
import emissionFactorService from '../api/emissionFactorService';
import plannerService from '../api/plannerService';
import routineService from '../api/routineService';
import { AuthContext } from '../context/AuthContext';
import { LanguageProvider } from '../context/LanguageContext';

describe('Prompt 11 Frontend Features', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    localStorage.clear();
    await clearAllMemoryFallback();
    await i18n.changeLanguage('en');
  });

  it('uses the current language preference when the legacy preference is unsupported', () => {
    localStorage.setItem('vayu_language', 'zz');
    localStorage.setItem('vayu.lang', 'hi-IN');

    expect(resolveInitialLanguage()).toBe('hi');
  });

  it('registers 100 Indian and global languages in SUPPORTED_LANGS', () => {
    expect(SUPPORTED_LANGS.length).toBe(100);
    expect(SUPPORTED_LANGS).toContain('ta');
    expect(SUPPORTED_LANGS).toContain('bn');
    expect(SUPPORTED_LANGS).toContain('ja');
    expect(SUPPORTED_LANGS).toContain('es');
  });

  it('loads a bundled non-eager locale on demand', async () => {
    expect(SUPPORTED_LANGS).toContain('fr');
    await changeAppLanguage('fr');

    expect(i18n.language).toBe('fr');
    expect(i18n.hasResourceBundle('fr', 'translation')).toBe(true);
    expect(i18n.t('common.cancel')).toBe('Annuler');
    expect(document.documentElement.lang).toBe('fr');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('LanguageSelect persists vayu.lang, sets document lang, and getLocalizedDisplayName falls back to English', async () => {
    render(
      <LanguageProvider>
        <LanguageSelect />
      </LanguageProvider>
    );
    const select = screen.getByLabelText(/language/i);

    fireEvent.change(select, { target: { value: 'hi' } });

    await waitFor(() => {
      expect(localStorage.getItem('vayu.lang')).toBe('hi');
      expect(document.documentElement.lang).toBe('hi');
    });

    const withHi = { displayName: 'Metro rail', displayNameHi: 'मेट्रो रेल', displayNameTe: 'మెట్రో రైలు' };
    const withoutHi = { displayName: 'Ferry', displayNameHi: '', displayNameTe: null };

    expect(getLocalizedDisplayName(withHi, 'hi')).toBe('मेट्रो रेल');
    expect(getLocalizedDisplayName(withHi, 'te')).toBe('మెట్రో రైలు');
    expect(getLocalizedDisplayName(withoutHi, 'hi')).toBe('Ferry');
  });

  it('ModeComparisonChart renders rows and visually hidden accessible table', () => {
    const rows = [
      {
        activityType: 'METRO',
        displayName: 'Metro rail',
        unit: 'passenger-km',
        emissionKgCo2e: 0.3,
        differenceFromLowestKg: 0,
        note: 'per passenger-km'
      },
      {
        activityType: 'CAR_PETROL',
        displayName: 'Petrol car',
        unit: 'km',
        emissionKgCo2e: 1.7,
        differenceFromLowestKg: 1.4,
        note: 'per vehicle-km'
      }
    ];

    const { container } = render(
      <MemoryRouter>
        <ModeComparisonChart rows={rows} distance={10} />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Metro rail').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Petrol car').length).toBeGreaterThanOrEqual(1);
    const srTable = container.querySelector('table.sr-only-table');
    expect(srTable).not.toBeNull();
    expect(srTable.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('WhatIfTab validates out-of-range inputs and supports switching categories', async () => {
    vi.spyOn(emissionFactorService, 'getFactors').mockResolvedValue([
      { category: 'TRANSPORTATION', activityType: 'CAR_PETROL', displayName: 'Petrol car', unit: 'km', modeGroup: 'Road' },
      { category: 'TRANSPORTATION', activityType: 'METRO', displayName: 'Metro rail', unit: 'passenger-km', modeGroup: 'Rail' },
      { category: 'FOOD', activityType: 'CHICKEN_KG', displayName: 'Chicken', unit: 'kg', modeGroup: 'Meat' },
      { category: 'FOOD', activityType: 'TOFU', displayName: 'Tofu', unit: 'kg', modeGroup: 'Plant' }
    ]);
    vi.spyOn(plannerService, 'getWhatIfSuggestions').mockResolvedValue({ suggestions: [], reason: 'No history' });
    const simSpy = vi.spyOn(plannerService, 'simulateWhatIf');

    render(<WhatIfTab />);
    await waitFor(() => expect(screen.getByLabelText(/current mode/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/current mode/i), { target: { value: 'CAR_PETROL||km' } });
    fireEvent.change(screen.getByLabelText(/switch to/i), { target: { value: 'METRO||passenger-km' } });
    fireEvent.change(screen.getByLabelText(/distance per trip/i), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText(/trips per week/i), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/number of weeks/i), { target: { value: '4' } });

    const form = screen.getByRole('button', { name: /calculate estimate/i }).closest('form');
    fireEvent.submit(form);

    expect(await screen.findByText(/trips per week must be a whole number from 1 to 14/i)).toBeInTheDocument();
    expect(simSpy).not.toHaveBeenCalled();

    // Switch to Food category and verify Food options load
    fireEvent.click(screen.getByRole('tab', { name: /food/i }));
    await waitFor(() => expect(screen.getByLabelText(/current option/i)).toBeInTheDocument());
    expect(screen.getAllByText(/chicken \(kg\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/tofu \(kg\)/i).length).toBeGreaterThanOrEqual(1);
  });

  it('RoutineForm validates required fields and QuickLogBar logs due routines in one click', async () => {
    const onSubmit = vi.fn();
    render(
      <RoutineForm
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        factors={[
          { category: 'TRANSPORTATION', activityType: 'METRO', displayName: 'Metro', unit: 'passenger-km', maxQuantity: 500 }
        ]}
      />
    );

    const form = screen.getByRole('button', { name: /save/i }).closest('form');
    fireEvent.submit(form);
    expect(await screen.findByText(/routine name is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    vi.spyOn(routineService, 'listRoutines').mockResolvedValue([
      {
        id: 1,
        name: 'Office metro',
        category: 'TRANSPORTATION',
        activityType: 'METRO',
        quantity: 12,
        unit: 'passenger-km',
        active: true,
        dueToday: true,
        loggedToday: false,
        factorAvailable: true
      }
    ]);
    vi.spyOn(routineService, 'logRoutine').mockResolvedValue({ emissionKgCo2e: 0.36 });

    render(
      <AuthContext.Provider value={{ user: { id: 1, role: 'USER' } }}>
        <QuickLogBar />
      </AuthContext.Provider>
    );

    const logBtn = await screen.findByRole('button', { name: /log: office metro/i });
    fireEvent.click(logBtn);
    await waitFor(() => expect(routineService.logRoutine).toHaveBeenCalledWith(1));
  });

  it('Offline queue syncs on online, drops on 400, keeps on 401, and isolates by userId', async () => {
    await enqueuePendingActivity({
      userId: 101,
      displayName: 'Metro',
      payload: { category: 'TRANSPORTATION', activityType: 'METRO', quantity: 10, unit: 'passenger-km', logDate: '2026-11-18' }
    });
    await enqueuePendingActivity({
      userId: 202,
      displayName: 'Other User Trip',
      payload: { category: 'TRANSPORTATION', activityType: 'BUS', quantity: 5, unit: 'passenger-km', logDate: '2026-11-18' }
    });

    // 401 keeps item in queue
    const postSpy = vi.spyOn(axiosInstance, 'post').mockRejectedValueOnce({ status: 401, message: 'Unauthorized' });
    const res401 = await syncPendingActivities(101);
    expect(res401.stoppedForAuth).toBe(true);
    expect((await listPendingActivities(101)).length).toBe(1);
    expect((await listPendingActivities(202)).length).toBe(1);

    // 400 drops item and notifies
    postSpy.mockRejectedValueOnce({ status: 400, message: 'Invalid factor' });
    const res400 = await syncPendingActivities(101);
    expect(res400.dropped.length).toBe(1);
    expect((await listPendingActivities(101)).length).toBe(0);
    // User 202's item was never sent or touched
    expect((await listPendingActivities(202)).length).toBe(1);

    // 201 syncs cleanly for user 202
    postSpy.mockResolvedValueOnce({ status: 201, data: { id: 99 } });
    const res201 = await syncPendingActivities(202);
    expect(res201.synced).toBe(1);
    expect((await listPendingActivities(202)).length).toBe(0);
  });

  it('Topbar shows logout warning modal when user has pending offline entries', async () => {
    await enqueuePendingActivity({
      userId: 55,
      displayName: 'Offline Bus',
      payload: { category: 'TRANSPORTATION', activityType: 'BUS', quantity: 8, unit: 'passenger-km', logDate: '2026-11-18' }
    });
    const logoutSpy = vi.fn();

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { id: 55, name: 'Asha', email: 'asha@test', role: 'USER' }, logout: logoutSpy }}>
          <LanguageProvider>
            <Topbar onMenuClick={vi.fn()} />
          </LanguageProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    const avatarBtn = screen.getByRole('button', { name: /user menu for asha/i });
    fireEvent.click(avatarBtn);
    const signOutBtn = screen.getByRole('menuitem', { name: /sign out/i });
    fireEvent.click(signOutBtn);

    expect(await screen.findByText(/unsent offline entries/i)).toBeInTheDocument();
    expect(logoutSpy).not.toHaveBeenCalled();

    const confirmBtn = screen.getByRole('button', { name: /sign out anyway/i });
    fireEvent.click(confirmBtn);
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });

  it('Translation files en, hi, te have matching key sets with no missing keys', async () => {
    const en = (await import('../i18n/locales/en.json')).default;
    const hi = (await import('../i18n/locales/hi.json')).default;
    const te = (await import('../i18n/locales/te.json')).default;

    const flatten = (obj, prefix = '') =>
      Object.entries(obj).flatMap(([k, v]) => {
        const key = prefix ? `${prefix}.${k}` : k;
        return v && typeof v === 'object' ? flatten(v, key) : [key];
      });

    const enKeys = flatten(en).sort();
    expect(flatten(hi).sort()).toEqual(enKeys);
    expect(flatten(te).sort()).toEqual(enKeys);
  });

  it('emissionFactorService caches factors and serves cached entries on offline network error', async () => {
    const getSpy = vi.spyOn(axiosInstance, 'get').mockResolvedValueOnce({
      data: [
        { category: 'TRANSPORTATION', activityType: 'METRO', displayName: 'Metro rail', unit: 'passenger-km' },
        { category: 'FOOD', activityType: 'TOFU', displayName: 'Tofu', unit: 'kg' }
      ]
    });

    const onlineResult = await emissionFactorService.getFactors();
    expect(onlineResult).toHaveLength(2);

    getSpy.mockRejectedValueOnce({ status: 0, isNetworkError: true, message: 'No response from server. Check connection.' });
    const offlineFiltered = await emissionFactorService.getFactors('FOOD');
    expect(offlineFiltered).toEqual([
      { category: 'FOOD', activityType: 'TOFU', displayName: 'Tofu', unit: 'kg' }
    ]);
  });

  it('InstallPrompt renders fallback install instructions in settings variant and activates on beforeinstallprompt', async () => {
    render(<InstallPrompt variant="settings" />);
    expect(screen.getByRole('status')).toHaveTextContent(/browser menu/i);

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const ev = new Event('beforeinstallprompt');
    ev.preventDefault = vi.fn();
    ev.prompt = promptMock;
    ev.userChoice = Promise.resolve({ outcome: 'accepted' });

    window.dispatchEvent(ev);
    const installBtn = await screen.findByRole('button', { name: /install app/i });
    fireEvent.click(installBtn);

    await waitFor(() => expect(promptMock).toHaveBeenCalledTimes(1));
  });
});
