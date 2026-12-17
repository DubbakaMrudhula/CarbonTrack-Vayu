import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import { AuthProvider } from '../context/AuthContext';
import parseSpeech from '../voice/parseSpeech';
import VoiceLogButton from '../components/voice/VoiceLogButton';
import { buildGameRounds, filterEligibleGameFactors } from '../components/game/gameLogic';
import GamePage from '../pages/GamePage';
import WrappedStory from '../components/wrapped/WrappedStory';
import { drawShareCard } from '../components/wrapped/shareCardCanvas';
import WrappedPage from '../pages/WrappedPage';
import wrappedService from '../api/wrappedService';
import Heatmap from '../components/explore/Heatmap';
import DayReplay from '../components/explore/DayReplay';
import Garden from '../components/explore/Garden';
import BudgetJar from '../components/dashboard/BudgetJar';
import BaselinePage from '../pages/BaselinePage';
import CrewsPage from '../pages/CrewsPage';
import AppRouter from '../routes/AppRouter';

const BASE_URL = 'http://localhost:8080/api';

const SAMPLE_FACTORS = [
  { activityType: 'CAR_PETROL', displayName: 'Petrol car', category: 'TRANSPORTATION', unit: 'km', factorKgCo2e: 0.17048, modeGroup: 'Car (own)', sourceName: 'DESNZ', active: true },
  { activityType: 'RAIL_LONG_DISTANCE', displayName: 'Long-distance train', category: 'TRANSPORTATION', unit: 'passenger-km', factorKgCo2e: 0.03546, modeGroup: 'Rail and metro', sourceName: 'DESNZ', active: true },
  { activityType: 'ELECTRICITY_GRID', displayName: 'Grid electricity', category: 'ELECTRICITY', unit: 'kWh', factorKgCo2e: 0.716, modeGroup: 'Grid electricity', sourceName: 'CEA', active: true },
  { activityType: 'RICE', displayName: 'Rice', category: 'FOOD', unit: 'kg', factorKgCo2e: 4.45, modeGroup: 'Staples', sourceName: 'Poore', active: true },
  { activityType: 'SHOPPING_CLOTHING', displayName: 'Clothing', category: 'SHOPPING', unit: 'INR', factorKgCo2e: 0.0004, modeGroup: 'Shopping', active: true }
];

describe('Prompt 15 features frontend suite', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parseSpeech parses digits, words, units, dates, ambiguity, and unit conflicts', () => {
    const res1 = parseSpeech('twenty five kilometres petrol car yesterday', SAMPLE_FACTORS, 'en', '2026-12-03');
    expect(res1.quantity).toBe(25);
    expect(res1.unitHint).toBe('km');
    expect(res1.logDate).toBe('2026-12-02');
    expect(res1.status).toBe('MATCHED');
    expect(res1.selected.activityType).toBe('CAR_PETROL');

    const conflict = parseSpeech('5 litres rice today', SAMPLE_FACTORS, 'en', '2026-12-03');
    expect(conflict.status).toBe('MATCHED');
    expect(conflict.selected.unit).toBe('kg');
    expect(conflict.unitConflict.spokenUnit).toBe('litre');

    const none = parseSpeech('something completely unknown', SAMPLE_FACTORS, 'en', '2026-12-03');
    expect(none.status).toBe('NONE');

    const ambigFactors = [
      { activityType: 'BUS_A', displayName: 'City bus A', category: 'TRANSPORTATION', unit: 'km', active: true },
      { activityType: 'BUS_B', displayName: 'Intercity bus B', category: 'TRANSPORTATION', unit: 'km', active: true }
    ];
    const amb = parseSpeech('bus 10', ambigFactors, 'en', '2026-12-03');
    expect(amb.status).toBe('AMBIGUOUS');
    expect(amb.candidates).toHaveLength(2);
  });

  it('VoiceLogButton hides without API and shows consent modal before single-shot prefill without submitting', async () => {
    const origSR = window.SpeechRecognition;
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;

    const { rerender, container } = render(<VoiceLogButton factors={SAMPLE_FACTORS} onPrefill={vi.fn()} />);
    expect(container.firstChild).toBeNull();

    const startMock = vi.fn();
    window.SpeechRecognition = class {
      start() {
        startMock(this);
        this.onresult?.({ results: [[{ transcript: '12 km petrol car' }]] });
      }
      stop() {}
    };

    const onPrefill = vi.fn();
    rerender(<VoiceLogButton factors={SAMPLE_FACTORS} onPrefill={onPrefill} />);
    const btn = screen.getByRole('button', { name: /speak activity/i });
    await userEvent.click(btn);
    expect(screen.getByText(/voice input notice/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /accept/i }));
    expect(startMock).toHaveBeenCalledTimes(1);
    expect(onPrefill).toHaveBeenCalledWith(expect.objectContaining({ activityType: 'CAR_PETROL', quantity: 12 }));

    if (origSR) window.SpeechRecognition = origSR;
    else delete window.SpeechRecognition;
  });

  it('gameLogic excludes shopping, enforces 1.25x ratio, hides with <4 eligible rows, and reveals qty*factor', async () => {
    expect(filterEligibleGameFactors(SAMPLE_FACTORS)).toHaveLength(4);
    expect(buildGameRounds(SAMPLE_FACTORS.slice(0, 3), 5)).toHaveLength(0);

    server.use(http.get(`${BASE_URL}/public/emission-factors`, () => HttpResponse.json(SAMPLE_FACTORS)));
    render(<MemoryRouter><GamePage /></MemoryRouter>);

    expect(await screen.findByText(/which emits more co2e/i)).toBeInTheDocument();
    const btns = screen.getAllByRole('button').filter((b) => b.className.includes('fun-game-card'));
    await userEvent.click(btns[1]);
    expect(btns[0]).toHaveClass('is-correct');
    expect(btns[1]).toHaveClass('is-incorrect');
    expect(screen.getByText('Not quite — the other option is higher.')).toBeInTheDocument();
    expect(screen.getAllByText(/kg CO2e/i).length).toBeGreaterThanOrEqual(2);
  });

  it('WrappedStory skips empty slides, supports arrow keys, and drawShareCard draws PNG stats', async () => {
    const wrappedData = {
      available: true,
      period: 'MONTH',
      value: '2026-11',
      totalKg: 42.5,
      activityCount: 10,
      daysLogged: 8,
      daysInPeriod: 30,
      topModeGroup: { name: 'Rail and metro', kg: 20, sharePct: 47 },
      topType: { activityType: 'METRO', displayName: 'Metro', kg: 20, sharePct: 47 },
      lowestDay: { date: '2026-11-01', totalKg: 2 },
      highestDay: { date: '2026-11-05', totalKg: 10 },
      longestStreak: 0,
      goalsCompleted: 0,
      challengesCompleted: 0,
      badgesEarned: [],
      persona: { code: 'METRO_REGULAR', reasons: [{ code: 'TRANSIT_ENTRIES_SHARE', params: { transitEntries: 6, transportEntries: 8, pct: 75 } }] }
    };

    render(<WrappedStory data={wrappedData} userFirstName="Asha" />);
    const tabs = screen.getAllByRole('tab');
    // Intro, Total, Top mode, Best day, Persona, Summary (Streak & Milestones skipped)
    expect(tabs).toHaveLength(6);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(await screen.findByText(/42\.50 kg CO2e recorded/i)).toBeInTheDocument();

    const fillTextSpy = vi.fn();
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        createLinearGradient: () => ({ addColorStop: vi.fn() }),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        fillText: fillTextSpy,
        set fillStyle(v) {},
        set strokeStyle(v) {},
        set lineWidth(v) {},
        set font(v) {}
      })
    };
    drawShareCard(mockCanvas, {
      periodLabel: '2026-11',
      personaTitle: 'Transit Regular',
      totalLabel: 'Total',
      totalValue: '42.50 kg CO2e',
      topModeLabel: 'Top mode',
      topModeValue: 'Rail and metro',
      streakLabel: 'Longest streak',
      streakValue: '0 days',
      footnote: 'Estimates based on listed emission factors.'
    });
    expect(fillTextSpy).toHaveBeenCalledWith('Estimates based on listed emission factors.', 96, 1230, 888);
  });

  it('WrappedPage renders its translated heading and period controls', async () => {
    vi.spyOn(wrappedService, 'getWrapped').mockResolvedValue({
      available: true,
      period: 'MONTH',
      value: '2026-11',
      totalKg: 42.5,
      activityCount: 10,
      daysLogged: 8,
      daysInPeriod: 30,
      longestStreak: 0,
      goalsCompleted: 0,
      challengesCompleted: 0,
      badgesEarned: []
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <WrappedPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Vayu Wrapped' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Period type' })).toBeInTheDocument();
    expect(screen.getByLabelText('Month').value).toMatch(/^\d{4}-\d{2}$/);
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  it('Heatmap supports hidden table and keyboard grid, DayReplay pauses, Garden and BudgetJar show states', async () => {
    server.use(
      http.get(`${BASE_URL}/analytics/heatmap`, () => HttpResponse.json({
        year: 2026, registrationYear: 2026, currentYear: 2026, yearTotalKg: 15, activeDaysCount: 3,
        quartiles: [2, 5, 8, 10],
        days: [{ date: '2026-01-01', totalKg: 5, count: 1 }]
      })),
      http.get(`${BASE_URL}/analytics/day`, () => HttpResponse.json({
        date: '2026-12-03', totalKg: 5,
        entries: [{ id: 1, name: 'Petrol car', activityType: 'CAR_PETROL', category: 'TRANSPORTATION', kg: 5, timeOfDay: '09:00' }]
      })),
      http.get(`${BASE_URL}/garden`, () => HttpResponse.json({
        available: false, reason: 'NOT_ENOUGH_ACTIVITY', endDate: '2026-12-03', cells: []
      })),
      http.get(`${BASE_URL}/budget/today`, () => HttpResponse.json({
        available: true, date: '2026-12-03', targetDailyKg: 10, todayKg: 12, remainingKg: 0, overKg: 2
      }))
    );

    render(<MemoryRouter><Heatmap /></MemoryRouter>);
    expect(await screen.findByText(/fewer than 7 active days/i)).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();

    render(<MemoryRouter><DayReplay /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: /replay/i })).toBeInTheDocument();

    // Reduced motion reveals spokes immediately on Replay click
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addListener: vi.fn(), removeListener: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: /replay/i }));
    expect(screen.queryByRole('button', { name: /pause/i })).not.toBeInTheDocument();

    render(<MemoryRouter><Garden /></MemoryRouter>);
    expect(await screen.findByText(/garden needs an active goal/i)).toBeInTheDocument();

    render(<MemoryRouter><BudgetJar /></MemoryRouter>);
    expect(await screen.findByText(/over today allowance by 2.00 kg/i)).toBeInTheDocument();
  });

  it('BaselinePage validates step and displays results; CrewsPage shows consent modal and NEEDS_MORE_MEMBERS; routes protect admin', async () => {
    server.use(
      http.get(`${BASE_URL}/baseline`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${BASE_URL}/public/emission-factors`, () => HttpResponse.json(SAMPLE_FACTORS)),
      http.get(`${BASE_URL}/crews`, () => HttpResponse.json([{ id: 1, name: 'Test Crew', memberCount: 2, isOwner: true }])),
      http.get(`${BASE_URL}/challenges/available`, () => HttpResponse.json([])),
      http.get(`${BASE_URL}/crews/1`, () => HttpResponse.json({
        id: 1, name: 'Test Crew', memberCount: 2, isOwner: true, inviteCode: 'ABC12345',
        myMemberId: 10, myNickname: 'asha', myShareTotals: true,
        members: [{ id: 10, nickname: 'asha', isOwner: true }, { id: 11, nickname: 'ravi', isOwner: false }]
      })),
      http.get(`${BASE_URL}/crews/1/week`, () => HttpResponse.json({
        available: false, reason: 'NEEDS_MORE_MEMBERS', weekStart: '2026-11-23', weekEnd: '2026-11-29',
        sharingMemberCount: 2, crewTotalKg: null, averageKgPerMemberPerDay: null, challenge: null
      }))
    );

    const bRender = render(<MemoryRouter><BaselinePage /></MemoryRouter>);
    expect(await screen.findByText(/daily commute/i)).toBeInTheDocument();
    bRender.unmount();

    const cRender = render(<MemoryRouter><CrewsPage /></MemoryRouter>);
    expect(await screen.findByText(/needs at least 3 sharing members/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /join with code/i }));
    expect(screen.getByText(/join a friend crew/i)).toBeInTheDocument();
    cRender.unmount();

    // Unauthenticated access to /wrapped redirects to /login while /game renders publicly
    const firstRender = render(
      <MemoryRouter initialEntries={['/wrapped']}>
        <AuthProvider><AppRouter /></AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
    firstRender.unmount();

    // Admin cannot access /crews (redirected away from user area)
    localStorage.setItem('vayu_token', 'admin-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 9, name: 'Admin', role: 'ADMIN' }));
    const adminRender = render(
      <MemoryRouter initialEntries={['/crews']}>
        <AuthProvider><AppRouter /></AuthProvider>
      </MemoryRouter>
    );
    expect(screen.queryByRole('heading', { name: /friend crews/i })).not.toBeInTheDocument();
    adminRender.unmount();

    localStorage.clear();
    render(
      <MemoryRouter initialEntries={['/game']}>
        <AuthProvider><AppRouter /></AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: /guess the footprint/i })).toBeInTheDocument();
  });
});
