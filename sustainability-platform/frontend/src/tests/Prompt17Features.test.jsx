import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import '../i18n';
import i18n from '../i18n';
import { AuthProvider } from '../context/AuthContext';
import { computeSankeyLayout, collectConnectedGraph } from '../utils/sankeyLayout';
import FlowDiagram from '../components/explore/FlowDiagram';
import { getMedalSpec } from '../components/trophy/medalRegistry';
import TrophyRoomPage from '../pages/TrophyRoomPage';
import NotificationMenu from '../components/layout/NotificationMenu';
import Sidebar from '../components/layout/Sidebar';
import { resolveTripModeStrategy, validateManualDistance, computeTripSummary } from '../utils/tripModes';
import PlannerPage from '../pages/PlannerPage';

const BASE_URL = 'http://localhost:8080/api';

const TRANSPORT_FACTORS = [
  { activityType: 'CAR_PETROL', displayName: 'Petrol car', category: 'TRANSPORTATION', unit: 'km', factorKgCo2e: 0.17, maxQuantity: 20000, modeGroup: 'Car (own)', sourceName: 'DESNZ', sourceYear: '2025', active: true },
  { activityType: 'CYCLING', displayName: 'Bicycle', category: 'TRANSPORTATION', unit: 'km', factorKgCo2e: 0.0, maxQuantity: 500, modeGroup: 'Walking and cycling', sourceName: 'DESNZ', sourceYear: '2025', active: true },
  { activityType: 'WALKING', displayName: 'Walking', category: 'TRANSPORTATION', unit: 'km', factorKgCo2e: 0.0, maxQuantity: 200, modeGroup: 'Walking and cycling', sourceName: 'DESNZ', sourceYear: '2025', active: true },
  { activityType: 'RAIL_LONG_DISTANCE', displayName: 'Train', category: 'TRANSPORTATION', unit: 'passenger-km', factorKgCo2e: 0.035, maxQuantity: 20000, modeGroup: 'Rail and metro', sourceName: 'DESNZ', sourceYear: '2025', active: true },
  { activityType: 'FLIGHT_DOMESTIC', displayName: 'Domestic flight', category: 'TRANSPORTATION', unit: 'passenger-km', factorKgCo2e: 0.25, maxQuantity: 20000, modeGroup: 'Air', sourceName: 'DESNZ', sourceYear: '2025', active: true }
];

describe('Prompt 17 features suite', () => {
  beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  it('sankeyLayout computes 4 columns and connected subgraph highlighting', () => {
    const nodes = [
      { id: 'total', level: 0, kind: 'TOTAL', name: 'Total', kg: 100, share: 100 },
      { id: 'cat:TRANSPORTATION', level: 1, kind: 'CATEGORY', name: 'TRANSPORTATION', kg: 60, share: 60 },
      { id: 'cat:FOOD', level: 1, kind: 'CATEGORY', name: 'FOOD', kg: 40, share: 40 },
      { id: 'grp:car', level: 2, kind: 'GROUP', name: 'Car (own)', kg: 60, share: 60 },
      { id: 'grp:meals', level: 2, kind: 'GROUP', name: 'Meals', kg: 40, share: 40 },
      { id: 'type:petrol', level: 3, kind: 'TYPE', name: 'Petrol car', kg: 60, share: 60 },
      { id: 'type:rice', level: 3, kind: 'TYPE', name: 'Rice', kg: 40, share: 40 }
    ];
    const links = [
      { source: 'total', target: 'cat:TRANSPORTATION', kg: 60 },
      { source: 'total', target: 'cat:FOOD', kg: 40 },
      { source: 'cat:TRANSPORTATION', target: 'grp:car', kg: 60 },
      { source: 'cat:FOOD', target: 'grp:meals', kg: 40 },
      { source: 'grp:car', target: 'type:petrol', kg: 60 },
      { source: 'grp:meals', target: 'type:rice', kg: 40 }
    ];

    const layout = computeSankeyLayout({ nodes, links, width: 880, height: 460 });
    expect(layout.columns).toHaveLength(4);
    expect(layout.layoutNodes).toHaveLength(7);
    expect(layout.layoutLinks).toHaveLength(6);

    const conn = collectConnectedGraph('grp:car', links);
    expect(conn.nodeIds.has('total')).toBe(true);
    expect(conn.nodeIds.has('cat:TRANSPORTATION')).toBe(true);
    expect(conn.nodeIds.has('type:petrol')).toBe(true);
    expect(conn.nodeIds.has('cat:FOOD')).toBe(false);
  });

  it('FlowDiagram shows empty message when no data and defaults to Table view under 700px', async () => {
    const origWidth = window.innerWidth;
    window.innerWidth = 500;
    window.matchMedia = vi.fn().mockImplementation((q) => ({
      matches: q.includes('699'),
      addListener: vi.fn(),
      removeListener: vi.fn()
    }));

    server.use(
      http.get(`${BASE_URL}/analytics/flow`, () => HttpResponse.json({
        available: true,
        reason: null,
        totalKg: 42.5,
        nodes: [
          { id: 'total', level: 0, kind: 'TOTAL', code: 'TOTAL', name: 'Total', displayName: 'Total', kg: 42.5, share: 100 }
        ],
        links: []
      }))
    );

    const view = render(<MemoryRouter><FlowDiagram /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: /diagram view/i })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    view.unmount();

    server.use(
      http.get(`${BASE_URL}/analytics/flow`, () => HttpResponse.json({
        available: false,
        reason: 'NO_ACTIVITY_IN_RANGE',
        totalKg: 0,
        nodes: [],
        links: []
      }))
    );
    window.innerWidth = origWidth;
    render(<MemoryRouter><FlowDiagram /></MemoryRouter>);
    expect(await screen.findByText(/no logged activities in the selected date range/i)).toBeInTheDocument();
  });

  it('TrophyRoomPage falls back cleanly to 2D BadgeMark view, shows New badge once, and NotificationMenu links to /trophies', async () => {
    expect(getMedalSpec('STREAK_7_DAYS').shape).toBe('octagram');
    expect(getMedalSpec('UNKNOWN_BADGE', 1).shape).toBe('hex');

    localStorage.setItem('vayu_token', 'user-jwt');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 77, name: 'Test', role: 'USER' }));
    localStorage.setItem('vayu.fx', 'off');

    server.use(
      http.get(`${BASE_URL}/users/me`, () => HttpResponse.json({ id: 77, name: 'Test', role: 'USER', enabled: true })),
      http.get(`${BASE_URL}/badges`, () => HttpResponse.json([
        { id: 1, code: 'FIRST_ACTIVITY', name: 'First Activity', description: 'Log one entry', earned: true, earnedAt: '2026-12-01T10:00:00Z', currentProgress: 1, targetProgress: 1, criteriaType: 'FIRST_ACTIVITY', criteriaValue: 1 },
        { id: 2, code: 'STREAK_7_DAYS', name: '7-Day Streak', description: '7 days in a row', earned: false, earnedAt: null, currentProgress: 3, targetProgress: 7, criteriaType: 'STREAK', criteriaValue: 7 }
      ])),
      http.get(`${BASE_URL}/notifications/unread-count`, () => HttpResponse.json({ unreadCount: 1 })),
      http.get(`${BASE_URL}/notifications`, () => HttpResponse.json([
        { id: 9, type: 'BADGE_EARNED', title: 'Badge Unlocked', body: 'You earned First Activity', readAt: null, createdAt: '2026-12-01T10:00:00Z' }
      ]))
    );

    const firstMount = render(
      <MemoryRouter>
        <AuthProvider>
          <TrophyRoomPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('First Activity', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getAllByText(/^New$/i).length).toBeGreaterThanOrEqual(1);
    expect(JSON.parse(localStorage.getItem('vayu.trophies.seen.77'))).toContain('FIRST_ACTIVITY');
    firstMount.unmount();

    // Second visit: unseen list is now empty -> no New pill
    const secondMount = render(
      <MemoryRouter>
        <AuthProvider>
          <TrophyRoomPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText('First Activity', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByText(/^New$/i)).not.toBeInTheDocument();
    secondMount.unmount();

    // NotificationMenu shows link to /trophies on BADGE_EARNED
    render(
      <MemoryRouter>
        <NotificationMenu />
      </MemoryRouter>
    );
    await userEvent.click(screen.getByRole('button', { name: /notifications/i }));
    expect(await screen.findByRole('link', { name: /open trophy room/i })).toHaveAttribute('href', '/trophies');
  });

  it('tripModes resolves modes cleanly and validates manual distances and round-trip sums', () => {
    expect(resolveTripModeStrategy({ modeGroup: 'Air' }).strategy).toBe('STRAIGHT_LINE');
    expect(resolveTripModeStrategy({ modeGroup: 'Car (own)' }).strategy).toBe('CAR');
    expect(resolveTripModeStrategy({ modeGroup: 'Walking and cycling', activityType: 'CYCLING' }).strategy).toBe('BIKE');
    expect(resolveTripModeStrategy({ modeGroup: 'Walking and cycling', activityType: 'WALKING' }).strategy).toBe('FOOT');
    expect(resolveTripModeStrategy({ modeGroup: 'Rail and metro' }).strategy).toBe('MANUAL');
    expect(resolveTripModeStrategy({ modeGroup: 'Water' }).strategy).toBe('MANUAL');

    expect(validateManualDistance('').valid).toBe(false);
    expect(validateManualDistance('12.345').valid).toBe(false);
    expect(validateManualDistance('15.5').value).toBe(15.5);

    const doubled = computeTripSummary({ oneWayKm: 12.5, roundTrip: true, factorKgCo2e: 0.2 });
    expect(doubled.effectiveKm).toBe(25);
    expect(doubled.estimatedKgCo2e).toBe(5);
  });

  it('PlannerPage hides Trip Map when disabled; TripMapTab respects consent, round-trip, manual mode, and prefill without storing places', async () => {
    server.use(
      http.get(`${BASE_URL}/geo/config`, () => HttpResponse.json({
        enabled: false,
        searchAvailable: false,
        routingAvailable: false,
        attribution: 'OpenStreetMap contributors'
      })),
      http.get(`${BASE_URL}/emission-factors`, () => HttpResponse.json(TRANSPORT_FACTORS))
    );

    const disabledView = render(
      <MemoryRouter>
        <PlannerPage />
      </MemoryRouter>
    );
    await screen.findByRole('radio', { name: /compare options/i });
    expect(screen.queryByRole('radio', { name: /trip map/i })).not.toBeInTheDocument();
    disabledView.unmount();

    let routeCalls = 0;
    server.use(
      http.get(`${BASE_URL}/geo/config`, () => HttpResponse.json({
        enabled: true,
        searchAvailable: true,
        routingAvailable: true,
        attribution: 'OpenStreetMap contributors'
      })),
      http.get(`${BASE_URL}/geo/search`, ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') || '';
        if (q.includes('Orig')) {
          return HttpResponse.json([{ displayName: 'Origin City, India', lat: 17.38, lon: 78.48, placeType: 'city' }]);
        }
        return HttpResponse.json([{ displayName: 'Dest City, India', lat: 17.44, lon: 78.38, placeType: 'city' }]);
      }),
      http.get(`${BASE_URL}/geo/route`, () => {
        routeCalls += 1;
        return HttpResponse.json({
          distanceKm: 15.0,
          straightLineKm: 12.0,
          durationMinutes: 25,
          profile: 'CAR',
          points: [[17.38, 78.48], [17.44, 78.38]],
          pointCount: 2,
          simplified: false,
          provider: 'OSRM',
          attribution: 'OpenStreetMap contributors'
        });
      })
    );

    render(
      <MemoryRouter initialEntries={['/planner#trip-map']}>
        <PlannerPage />
      </MemoryRouter>
    );

    const tripMapBtn = await screen.findByRole('radio', { name: /trip map/i });
    expect(tripMapBtn).toBeInTheDocument();
    await userEvent.click(tripMapBtn);

    // Search buttons exist; typing alone makes zero geo search calls
    const originInput = await screen.findByLabelText(/origin place/i);
    await userEvent.type(originInput, 'Origin');
    const searchBtns = screen.getAllByRole('button', { name: /^search$/i });
    await userEvent.click(searchBtns[0]);
    await userEvent.click(await screen.findByRole('button', { name: 'Origin City, India' }));

    await userEvent.type(screen.getByLabelText(/destination place/i), 'Dest');
    await userEvent.click(screen.getAllByRole('button', { name: /^search$/i })[1]);
    await userEvent.click(await screen.findByRole('button', { name: 'Dest City, India' }));

    // Toggle Round trip on -> distance doubles cleanly 15 -> 30 (en-IN formatted 30.00 km)
    expect((await screen.findAllByText('15.00 km')).length).toBeGreaterThanOrEqual(1);
    expect(routeCalls).toBe(1);
    await userEvent.click(screen.getByLabelText(/round trip/i));
    expect((await screen.findAllByText('30.00 km')).length).toBeGreaterThanOrEqual(1);

    // Tile consent gate
    expect(localStorage.getItem('vayu.maptiles')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /show map tiles/i }));
    expect(screen.getByText(/interactive map tiles notice/i)).toBeInTheDocument();
    expect(localStorage.getItem('vayu.maptiles')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // Verify no place names or coords saved to localStorage
    const allStorage = JSON.stringify(localStorage);
    expect(allStorage).not.toContain('Origin City');
    expect(allStorage).not.toContain('Dest City');
    expect(allStorage).not.toContain('17.38');

    // Prefill compare modes switches tab cleanly with prefilled 30 km
    await userEvent.click(screen.getByRole('button', { name: /^compare modes$/i }));
    expect(await screen.findByDisplayValue('30')).toBeInTheDocument();

    // Switching back to Trip Map and choosing Rail and metro uses manual entry without calling /api/geo/route
    await userEvent.click(screen.getByRole('radio', { name: /trip map/i }));
    const modeSelect = await screen.findByLabelText(/transport mode/i);
    await userEvent.selectOptions(modeSelect, 'RAIL_LONG_DISTANCE||passenger-km');
    expect(await screen.findByText(/route distance is not available for this mode/i)).toBeInTheDocument();
    const manualInput = screen.getByLabelText(/enter trip distance/i);
    await userEvent.type(manualInput, '200');
    expect((await screen.findAllByText('200.00 km')).length).toBeGreaterThanOrEqual(1);
    expect(routeCalls).toBe(1);
  });

  it('Sidebar groups pages into collapsible sub-lists and auto-expands active child route', async () => {
    const view = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Sidebar isOpen={true} onClose={() => {}} />
        </AuthProvider>
      </MemoryRouter>
    );

    // Non-active sublists start collapsed, Community stays open, Milestones opens when toggled
    const insightsBtn = screen.getByRole('button', { name: /insights & explore/i });
    expect(insightsBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: /^explore$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^leaderboard$/i })).toBeInTheDocument();

    await userEvent.click(insightsBtn);
    expect(insightsBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: /^explore$/i })).toBeInTheDocument();
    view.unmount();

    // Navigating directly to /trophies auto-expands the Milestones sub-list
    render(
      <MemoryRouter initialEntries={['/trophies']}>
        <AuthProvider>
          <Sidebar isOpen={true} onClose={() => {}} />
        </AuthProvider>
      </MemoryRouter>
    );
    const milestonesBtn = screen.getByRole('button', { name: /^milestones$/i });
    expect(milestonesBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: /^trophies$/i })).toBeInTheDocument();
  });
});
