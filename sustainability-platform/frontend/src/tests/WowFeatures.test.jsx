import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import EcoWorldPage from '../pages/EcoWorldPage';
import DuelsPage from '../pages/DuelsPage';
import OffsetsPage from '../pages/OffsetsPage';
import VayuCityPage from '../pages/VayuCityPage';
import ListenWeekPage from '../pages/ListenWeekPage';
import FutureYouPage from '../pages/FutureYouPage';
import LevelsPage from '../pages/LevelsPage';
import ShoppingForm from '../components/activity/ShoppingForm';

const BASE_URL = 'http://localhost:8080/api';

describe('Vayu Wow Features', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('renders Personal 3D Eco-World stats from streak, badges, and offsets', async () => {
    server.use(
      http.get(`${BASE_URL}/analytics/streak`, () => HttpResponse.json({ totalActiveDays: 5, currentStreak: 5 })),
      http.get(`${BASE_URL}/badges`, () => HttpResponse.json([{ code: 'FIRST', earned: true }, { code: 'WEEK', earned: true }])),
      http.get(`${BASE_URL}/offsets/summary`, () => HttpResponse.json({ totalTreesPlanted: 3 }))
    );

    render(
      <MemoryRouter>
        <EcoWorldPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Personal 3D Eco-World')).toBeInTheDocument();
    expect(await screen.findByText('11')).toBeInTheDocument(); // 5 + 3*2 trees
    expect(screen.getByText('64%')).toBeInTheDocument();
  });

  it('creates a 7-day duel and displays streak shields on DuelsPage', async () => {
    let overview = {
      duels: [],
      streakShield: { shieldsAvailable: 1, shieldsUsed: 0 }
    };
    server.use(
      http.get(`${BASE_URL}/duels`, () => HttpResponse.json(overview)),
      http.post(`${BASE_URL}/duels`, async ({ request }) => {
        const body = await request.json();
        const created = {
          id: 9,
          title: body.title,
          status: 'PENDING',
          startDate: '2026-12-10',
          endDate: '2026-12-16',
          challengerId: 1,
          challengerName: 'Alice',
          challengerKg: 4.2,
          opponentId: 2,
          opponentName: 'Bob',
          opponentKg: 6.1,
          incomingForMe: false,
          daysRemaining: 7
        };
        overview = { ...overview, duels: [created] };
        return HttpResponse.json(created, { status: 201 });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DuelsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('7-Day Carbon Duels & Streak Shields')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/friend or teammate email/i), 'bob@vayu.test');
    await user.click(screen.getByRole('button', { name: /send 7-day duel challenge/i }));

    expect(await screen.findByText('7-day duel invitation sent.')).toBeInTheDocument();
    expect(await screen.findByText('Bob')).toBeInTheDocument();
  });

  it('claims a verified tree-planting milestone on OffsetsPage', async () => {
    let summary = {
      earnedCreditKg: 40,
      earnedBadgesCount: 1,
      activityCount: 3,
      totalTreesPlanted: 0,
      totalCo2eOffsetKg: 0,
      milestones: [
        {
          code: 'FIRST_TREE',
          title: 'First Eco Sapling',
          description: '1 tree planted',
          treesPlanted: 1,
          requiredCreditKg: 25,
          unlocked: true,
          claimed: false
        }
      ],
      claimedPledges: []
    };

    server.use(
      http.get(`${BASE_URL}/offsets/summary`, () => HttpResponse.json(summary)),
      http.post(`${BASE_URL}/offsets/claim`, () => {
        const pledge = {
          id: 55,
          milestoneCode: 'FIRST_TREE',
          title: 'First Eco Sapling',
          treesPlanted: 1,
          co2eSavedKg: 25,
          certificateCode: 'VAYU-TREE-ABC123',
          claimedAt: '2026-12-10T10:00:00Z',
          recipientName: 'Alice'
        };
        summary = {
          ...summary,
          totalTreesPlanted: 1,
          totalCo2eOffsetKg: 25,
          milestones: [{ ...summary.milestones[0], claimed: true }],
          claimedPledges: [pledge]
        };
        return HttpResponse.json(pledge, { status: 201 });
      })
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OffsetsPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /claim & plant tree/i }));
    expect(await screen.findByText(/VAYU-TREE-ABC123/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download certificate/i })).toBeInTheDocument();
  });

  it('renders Vayu City 3D, Listen to Your Week, Future You 2035, and Levels pages', async () => {
    server.use(
      http.get(`${BASE_URL}/activities`, () =>
        HttpResponse.json({
          content: [
            { id: 1, category: 'TRANSPORTATION', activityType: 'METRO', emissionKgCo2e: 1.2, logDate: new Date().toISOString().slice(0, 10) },
            { id: 2, category: 'ELECTRICITY', activityType: 'SOLAR_HOME', emissionKgCo2e: 0.5, logDate: new Date().toISOString().slice(0, 10) }
          ]
        })
      ),
      http.get(`${BASE_URL}/analytics/streak`, () => HttpResponse.json({ currentStreak: 4, totalActiveDays: 4 })),
      http.get(`${BASE_URL}/analytics/totals`, () => HttpResponse.json({ totalKg: 120, daysLogged: 20 })),
      http.get(`${BASE_URL}/goals/active`, () => HttpResponse.json({ targetReductionPct: 25 })),
      http.get(`${BASE_URL}/levels`, () =>
        HttpResponse.json({
          level: 2,
          levelTitle: 'Eco Sprout',
          totalXp: 140,
          currentLevelXp: 40,
          nextLevelXp: 100,
          selectedTheme: 'emerald-classic',
          themes: [
            { id: 'emerald-classic', name: 'Emerald Classic', description: 'Default', unlockLevel: 1, unlocked: true, selected: true, primaryHex: '#15803d' }
          ],
          seasonalQuests: [
            { id: 'Q1', title: 'Winter Low-Carbon Kickoff', description: 'Log 5 activities', progress: 5, target: 5, xpReward: 75, completed: true }
          ]
        })
      )
    );

    const city = render(<MemoryRouter><VayuCityPage /></MemoryRouter>);
    expect(await screen.findByText('Vayu City (3D)')).toBeInTheDocument();
    expect(await screen.findByText('Transit Trams')).toBeInTheDocument();
    city.unmount();

    const listen = render(<MemoryRouter><ListenWeekPage /></MemoryRouter>);
    expect(await screen.findByText('Listen to Your Week (Indian Raga Sonification)')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /play my week/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next week/i })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /previous week/i }));
    expect(await screen.findByText('1 week ago')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next week/i })).toBeEnabled();

    listen.unmount();

    const future = render(<MemoryRouter><FutureYouPage /></MemoryRouter>);
    expect(await screen.findByText('Future You: 2035 Projection')).toBeInTheDocument();
    expect(await screen.findByText('Total Saved by 2035')).toBeInTheDocument();
    future.unmount();

    render(<MemoryRouter><LevelsPage /></MemoryRouter>);
    expect(await screen.findByText('Eco Sprout')).toBeInTheDocument();
    expect(screen.getByText('Winter Low-Carbon Kickoff')).toBeInTheDocument();
  });

  it('parses UPI SMS and pre-fills ShoppingForm in INR', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ShoppingForm
          factors={[
            {
              id: 1,
              category: 'SHOPPING',
              activityType: 'SHOPPING_CLOTHING',
              displayName: 'Clothing & Footwear (INR)',
              unit: 'INR',
              factorKgCo2e: 0.0038,
              modeGroup: 'Clothing and accessories',
              active: true
            }
          ]}
          currency="INR"
          onSubmit={() => {}}
        />
      </MemoryRouter>
    );

    await user.type(
      screen.getByLabelText(/paste upi sms/i),
      'Paid Rs 1,499 to Zudio via Google Pay UPI Ref 4123456'
    );
    await user.click(screen.getByRole('button', { name: /apply upi to shopping log/i }));

    expect(await screen.findByText(/Pre-filled 1499 INR via Google Pay/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open upi app/i })).toHaveAttribute(
      'href',
      expect.stringContaining('upi://pay?am=1499&cu=INR')
    );
  });
});
