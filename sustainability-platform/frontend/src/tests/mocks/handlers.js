import { http, HttpResponse } from 'msw';

const BASE_URL = 'http://localhost:8080/api';

export const MOCK_FACTORS = [
  {
    activityType: 'CAR_PETROL',
    displayName: 'Petrol Car (Medium)',
    category: 'TRANSPORTATION',
    unit: 'km',
    factorKgCo2e: 0.17048,
    maxQuantity: 5000,
    modeGroup: 'Car (own)',
    sortOrder: 10,
    sourceName: 'UK DESNZ',
    sourceYear: '2024',
    sourceUrl: 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2024'
  },
  {
    activityType: 'ELECTRICITY_GRID',
    displayName: 'Grid Electricity (India Average)',
    category: 'ELECTRICITY',
    unit: 'kWh',
    factorKgCo2e: 0.716,
    maxQuantity: 10000,
    modeGroup: 'Grid electricity',
    sortOrder: 10,
    sourceName: 'CEA CO2 Baseline Database',
    sourceYear: '2023',
    sourceUrl: 'https://cea.nic.in'
  },
  {
    activityType: 'MEAL_VEGETARIAN',
    displayName: 'Vegetarian Meal',
    category: 'FOOD',
    unit: 'serving',
    factorKgCo2e: 0.5,
    maxQuantity: 20,
    modeGroup: 'Meals',
    sortOrder: 20,
    sourceName: 'Poore and Nemecek',
    sourceYear: '2018',
    sourceUrl: 'https://science.org'
  },
  {
    activityType: 'SHOPPING_CLOTHING',
    displayName: 'Clothing & Footwear (INR)',
    category: 'SHOPPING',
    unit: 'INR',
    factorKgCo2e: 0.00004,
    maxQuantity: 1000000,
    modeGroup: 'Clothing and footwear',
    sortOrder: 10,
    sourceName: 'EPA USEEIO',
    sourceYear: '2023',
    sourceUrl: 'https://cfpub.epa.gov'
  }
];

export const MOCK_ACTIVITIES = [
  {
    id: 1,
    category: 'ELECTRICITY',
    activityType: 'ELECTRICITY_GRID',
    displayName: 'Grid Electricity (India Average)',
    quantity: 100,
    unit: 'kWh',
    factorUsed: 0.716,
    factorUnitLabel: 'kg CO2e per kWh',
    sourceName: 'CEA CO2 Baseline Database',
    sourceYear: '2023',
    emissionKgCo2e: 71.6,
    logDate: '2026-11-11',
    notes: 'Home bill'
  },
  {
    id: 2,
    category: 'TRANSPORTATION',
    activityType: 'CAR_PETROL',
    displayName: 'Petrol Car (Medium)',
    quantity: 50,
    unit: 'km',
    factorUsed: 0.17048,
    factorUnitLabel: 'kg CO2e per km',
    sourceName: 'UK DESNZ',
    sourceYear: '2024',
    emissionKgCo2e: 8.524,
    logDate: '2026-11-11',
    notes: 'Office commute'
  }
];

export const handlers = [
  http.get(`${BASE_URL}/admin/analytics/summary`, () => {
    return HttpResponse.json({
      from: '2026-10-28',
      to: '2026-11-26',
      totalRegisteredUsers: 12,
      activeContributors: 8,
      totals: {
        totalKgCo2e: 425.5,
        totalActivityCount: 34,
        perCategoryTotals: {
          TRANSPORTATION: 210.0,
          ELECTRICITY: 120.5,
          FOOD: 60.0,
          SHOPPING: 35.0
        },
        perCategoryShare: {
          TRANSPORTATION: 49.35,
          ELECTRICITY: 28.32,
          FOOD: 14.10,
          SHOPPING: 8.23
        },
        dailyAverage: 14.1833,
        equivalentKmPetrolCar: 2495.89,
        equivalentFactorUsed: 0.17048,
        equivalentSourceName: 'UK DESNZ',
        equivalentSourceYear: '2024'
      },
      categoryCounts: {
        TRANSPORTATION: 15,
        ELECTRICITY: 9,
        FOOD: 6,
        SHOPPING: 4
      },
      trend: {
        granularity: 'DAILY',
        from: '2026-10-28',
        to: '2026-11-26',
        buckets: [
          {
            periodKey: '2026-11-25',
            startDate: '2026-11-25',
            endDate: '2026-11-25',
            totalKgCo2e: 200.0,
            categoryTotals: { TRANSPORTATION: 110, ELECTRICITY: 60, FOOD: 20, SHOPPING: 10 }
          },
          {
            periodKey: '2026-11-26',
            startDate: '2026-11-26',
            endDate: '2026-11-26',
            totalKgCo2e: 225.5,
            categoryTotals: { TRANSPORTATION: 100, ELECTRICITY: 60.5, FOOD: 40, SHOPPING: 25 }
          }
        ]
      },
      periodCompare: null,
      topActivities: [
        {
          activityType: 'CAR_PETROL',
          displayName: 'Petrol Car (Medium)',
          category: 'TRANSPORTATION',
          activityCount: 12,
          totalKgCo2e: 180.0
        }
      ]
    });
  }),

  http.get(`${BASE_URL}/auth/providers`, () => {
    return HttpResponse.json({
      googleEnabled: true,
      googleClientId: 'mock-google-client-id.apps.googleusercontent.com'
    });
  }),

  http.post(`${BASE_URL}/auth/google`, async ({ request }) => {
    const body = await request.json();
    if (body.accessToken === 'invalid-google-token') {
      return HttpResponse.json(
        { status: 401, error: 'Unauthorized', message: 'Invalid or expired Google access token.', fieldErrors: [] },
        { status: 401 }
      );
    }
    return HttpResponse.json({
      token: 'mock-google-jwt-token',
      expiresAt: '2026-11-11T16:00:00Z',
      user: {
        id: 2,
        name: 'Google Tester',
        email: 'google@vayu.test',
        role: 'USER'
      }
    });
  }),

  http.post(`${BASE_URL}/auth/forgot-password`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      message: 'If an account exists for that email address, password reset instructions have been sent.',
      resetUrl: body.email === 'asha@vayu.test' ? 'http://localhost:5173/reset-password?token=mock-reset-token' : null,
      expiresInMinutes: 15
    });
  }),

  http.get(`${BASE_URL}/auth/reset-password/validate`, ({ request }) => {
    const url = new URL(request.url);
    const token = url.searchParams.get('token');
    if (token === 'expired-token') {
      return HttpResponse.json(
        { status: 400, error: 'Bad Request', message: 'Reset link is invalid or has expired. Please request a new one.' },
        { status: 400 }
      );
    }
    return HttpResponse.json({ valid: true });
  }),

  http.post(`${BASE_URL}/auth/reset-password`, async ({ request }) => {
    const body = await request.json();
    if (!body.token || body.token === 'expired-token') {
      return HttpResponse.json(
        { status: 400, error: 'Bad Request', message: 'Reset link is invalid or has expired. Please request a new one.' },
        { status: 400 }
      );
    }
    return HttpResponse.json({
      message: 'Your password has been reset. You can now sign in.'
    });
  }),

  http.post(`${BASE_URL}/auth/login`, async ({ request }) => {
    const body = await request.json();
    if (body.email === 'wrong@vayu.test' || body.password === 'WrongPass123') {
      return HttpResponse.json(
        { status: 401, error: 'Unauthorized', message: 'Invalid email or password', fieldErrors: [] },
        { status: 401 }
      );
    }
    return HttpResponse.json({
      token: 'mock-jwt-token',
      expiresAt: '2026-11-11T16:00:00Z',
      user: {
        id: 1,
        name: 'Asha Sharma',
        email: body.email || 'asha@vayu.test',
        role: 'USER'
      }
    });
  }),

  http.post(`${BASE_URL}/auth/register`, async ({ request }) => {
    const body = await request.json();
    if (body.email === 'duplicate@vayu.test') {
      return HttpResponse.json(
        {
          status: 409,
          error: 'Conflict',
          message: 'Email is already registered: duplicate@vayu.test',
          fieldErrors: []
        },
        { status: 409 }
      );
    }
    return HttpResponse.json(
      {
        token: 'mock-jwt-token',
        expiresAt: '2026-11-11T16:00:00Z',
        user: {
          id: 1,
          name: body.name,
          email: body.email,
          role: 'USER'
        }
      },
      { status: 201 }
    );
  }),

  http.get(`${BASE_URL}/users/me`, () => {
    return HttpResponse.json({
      id: 1,
      name: 'Asha Sharma',
      email: 'asha@vayu.test',
      role: 'USER',
      enabled: true,
      createdAt: '2026-11-01T00:00:00Z'
    });
  }),

  http.get(`${BASE_URL}/users/me/preferences`, () => {
    return HttpResponse.json({
      id: 1,
      country: 'India',
      region: 'Karnataka',
      currency: 'INR',
      dietType: 'VEGETARIAN',
      primaryTransport: 'METRO',
      householdSize: 2,
      focusCategories: 'TRANSPORTATION,ELECTRICITY',
      weeklyTargetKg: 25
    });
  }),

  http.get(`${BASE_URL}/emission-factors`, ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    const filtered = category
      ? MOCK_FACTORS.filter((f) => f.category === category)
      : MOCK_FACTORS;
    return HttpResponse.json(filtered);
  }),

  http.get(`${BASE_URL}/public/emission-factors`, () => {
    return HttpResponse.json(MOCK_FACTORS);
  }),

  http.post(`${BASE_URL}/activities`, async ({ request }) => {
    const body = await request.json();
    const factor = MOCK_FACTORS.find((f) => f.activityType === body.activityType);
    const emission = body.activityType === 'ELECTRICITY_GRID'
      ? Number((body.quantity * 0.716).toFixed(4))
      : Number((body.quantity * 0.17048).toFixed(4));
    return HttpResponse.json(
      {
        id: 101,
        category: body.category,
        activityType: body.activityType,
        displayName: factor ? factor.displayName : body.activityType,
        quantity: body.quantity,
        unit: body.unit,
        emissionKgCo2e: emission,
        logDate: body.logDate,
        notes: body.notes || null
      },
      { status: 201 }
    );
  }),

  http.get(`${BASE_URL}/activities`, ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    const items = category
      ? MOCK_ACTIVITIES.filter((a) => a.category === category)
      : MOCK_ACTIVITIES;
    return HttpResponse.json({
      content: items,
      totalElements: items.length,
      totalPages: 1,
      number: 0,
      size: 20
    });
  }),

  http.put(`${BASE_URL}/activities/:id`, async ({ params, request }) => {
    const body = await request.json();
    const existing = MOCK_ACTIVITIES.find((a) => a.id === Number(params.id)) || MOCK_ACTIVITIES[0];
    return HttpResponse.json({
      ...existing,
      quantity: body.quantity,
      logDate: body.logDate,
      notes: body.notes || null,
      emissionKgCo2e: Number((body.quantity * 0.716).toFixed(4))
    });
  }),

  http.delete(`${BASE_URL}/activities/:id`, () => {
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${BASE_URL}/dashboard/summary`, () => {
    return HttpResponse.json({
      date: '2026-11-11',
      totalEmissionKgCo2e: 80.124,
      totalActivityCount: 2,
      recentActivities: MOCK_ACTIVITIES,
      categoryTotals: [
        { category: 'TRANSPORTATION', totalEmissionKgCo2e: 8.524 },
        { category: 'ELECTRICITY', totalEmissionKgCo2e: 71.6 },
        { category: 'FOOD', totalEmissionKgCo2e: 0 },
        { category: 'SHOPPING', totalEmissionKgCo2e: 0 }
      ]
    });
  }),

  http.get(`${BASE_URL}/admin/overview`, () => {
    return HttpResponse.json({
      totalUsers: 12,
      activeUsers: 10,
      disabledUsers: 2,
      totalActivities: 48,
      totalKgCo2e: 1245.5,
      categoryBreakdown: [
        { category: 'TRANSPORTATION', activityCount: 20, totalKgCo2e: 540.25 },
        { category: 'ELECTRICITY', activityCount: 15, totalKgCo2e: 610.0 },
        { category: 'FOOD', activityCount: 10, totalKgCo2e: 75.25 },
        { category: 'SHOPPING', activityCount: 3, totalKgCo2e: 20.0 }
      ],
      activeFactors: 27,
      inactiveFactors: 42,
      unverifiedFactors: 58
    });
  }),

  http.get(`${BASE_URL}/admin/users`, () => {
    return HttpResponse.json({
      content: [
        {
          id: 99,
          name: 'Platform Admin',
          email: 'admin@vayu.test',
          role: 'ADMIN',
          enabled: true,
          createdAt: '2026-11-01T00:00:00Z',
          activityCount: 0
        },
        {
          id: 1,
          name: 'Asha Sharma',
          email: 'asha@vayu.test',
          role: 'USER',
          enabled: true,
          createdAt: '2026-11-05T00:00:00Z',
          activityCount: 4
        }
      ],
      totalElements: 2,
      totalPages: 1,
      number: 0,
      size: 20
    });
  }),

  http.patch(`${BASE_URL}/admin/users/:id/status`, async ({ params, request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: Number(params.id),
      name: 'Asha Sharma',
      email: 'asha@vayu.test',
      role: 'USER',
      enabled: body.enabled,
      createdAt: '2026-11-05T00:00:00Z',
      activityCount: 4
    });
  }),

  http.get(`${BASE_URL}/admin/emission-factors`, () => {
    return HttpResponse.json({
      content: [
        {
          id: 1,
          category: 'TRANSPORTATION',
          activityType: 'CAR_PETROL',
          displayName: 'Petrol Car (Medium)',
          unit: 'km',
          factorKgCo2e: 0.17048,
          maxQuantity: 5000,
          sourceName: 'UK DESNZ 2024',
          sourceYear: '2024',
          sourceUrl: 'https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2024',
          verified: true,
          active: true,
          modeGroup: 'Car (own)',
          sortOrder: 10,
          inUse: true
        }
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20
    });
  }),

  http.get(`${BASE_URL}/admin/audit-log`, () => {
    return HttpResponse.json({
      content: [
        {
          id: 1,
          adminUserId: 99,
          adminEmail: 'admin@vayu.test',
          action: 'USER_DISABLED',
          targetType: 'USER',
          targetId: 2,
          details: 'Disabled account user2@vayu.test',
          createdAt: '2026-11-11T10:15:00Z'
        }
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20
    });
  }),

  // Milestone 2 Handlers
  http.get(`${BASE_URL}/analytics/period-compare`, () => {
    return HttpResponse.json({
      periodDays: 7,
      currentPeriodKg: 80.124,
      previousPeriodKg: 95.0,
      deltaKg: -14.876,
      pctChange: -15.66,
      categoryDeltas: []
    });
  }),

  http.get(`${BASE_URL}/analytics/streak`, () => {
    return HttpResponse.json({
      currentStreak: 3,
      longestStreak: 5,
      lastLoggedDate: '2026-11-11',
      breakdown28Days: [
        false, false, false, false, false, false, false,
        false, false, false, false, false, false, false,
        false, false, false, false, false, false, false,
        false, false, false, false, true, true, true
      ]
    });
  }),

  http.get(`${BASE_URL}/analytics/totals`, () => {
    return HttpResponse.json({
      days: 30,
      totalKg: 80.124,
      petrolCarKmEquivalent: 470.0,
      categoryTotals: [
        { category: 'TRANSPORTATION', totalKg: 8.524, sharePct: 10.64 },
        { category: 'ELECTRICITY', totalKg: 71.6, sharePct: 89.36 },
        { category: 'FOOD', totalKg: 0, sharePct: 0 },
        { category: 'SHOPPING', totalKg: 0, sharePct: 0 }
      ]
    });
  }),

  http.get(`${BASE_URL}/analytics/trend`, () => {
    return HttpResponse.json({
      period: 'daily',
      buckets: [
        { date: '2026-11-09', totalKg: 10.2 },
        { date: '2026-11-10', totalKg: 35.0 },
        { date: '2026-11-11', totalKg: 34.924 }
      ]
    });
  }),

  http.get(`${BASE_URL}/recommendations`, () => {
    return HttpResponse.json({
      days: 30,
      items: [
        {
          activityType: 'CAR_PETROL',
          displayName: 'Petrol Car (Medium)',
          category: 'TRANSPORTATION',
          totalKgCo2e: 8.524,
          share: 100,
          tips: [{
            id: 1,
            title: 'Switch urban commutes to electric vehicle',
            body: 'Switching from a medium petrol car to an electric vehicle reduces emissions per kilometer by over 60 percent.',
            comparisonNote: null,
            potentialSaving: {
              alternativeActivityType: 'CAR_EV',
              alternativeDisplayName: 'Electric Car',
              currentFactor: 0.17048,
              alternativeFactor: 0.06819,
              unit: 'km',
              savingKgCo2e: 5.12,
              comparisonNote: null
            }
          }]
        }
      ]
    });
  }),

  http.get(`${BASE_URL}/goals/active`, () => {
    return HttpResponse.json(null);
  }),

  http.get(`${BASE_URL}/goals/:id/progress`, ({ params }) => {
    return HttpResponse.json({
      goal: {
        id: Number(params.id),
        title: '10% reduction over 30 days',
        targetReductionPct: 10,
        baselineDailyKg: 10.0,
        targetDailyKg: 9.0,
        periodDays: 30,
        status: 'ACTIVE'
      },
      status: 'TOO_EARLY',
      daysElapsed: 1,
      daysLogged: 1,
      periodDays: 30,
      remainingDays: 29,
      expectedTotalKgCo2e: 9.0,
      actualTotalKgCo2e: 5.0,
      allowanceTotalKgCo2e: 270.0,
      projectedTotalKgCo2e: 150.0,
      projectedOnTrack: true,
      remainingAllowanceKgCo2e: 265.0,
      dailyAllowanceFromNow: 9.14,
      dailyAllowanceAvailable: true,
      todayActualKgCo2e: 5.0,
      todayTargetKgCo2e: 9.0,
      todayOnTrack: true,
      weeklyProgress: [],
      unloggedDaysNote: null
    });
  }),

  http.get(`${BASE_URL}/goals`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${BASE_URL}/benchmark`, () => {
    return HttpResponse.json({
      daysEvaluated: 30,
      userDailyAvgKg: 2.67,
      platformDailyAvgKg: 4.15,
      lowerThanPct: 72.5,
      activeUsersInCohort: 45,
      categories: [
        { category: 'TRANSPORTATION', userDailyKg: 0.28, platformDailyKg: 1.15, differenceKg: -0.87 },
        { category: 'ELECTRICITY', userDailyKg: 2.39, platformDailyKg: 1.85, differenceKg: 0.54 },
        { category: 'FOOD', userDailyKg: 0.0, platformDailyKg: 0.85, differenceKg: -0.85 },
        { category: 'SHOPPING', userDailyKg: 0.0, platformDailyKg: 0.3, differenceKg: -0.3 }
      ]
    });
  }),

  http.get(`${BASE_URL}/badges`, () => {
    return HttpResponse.json([
      {
        id: 6,
        code: 'FIRST_ACTIVITY',
        name: 'First Activity Logged',
        description: 'Logged your first carbon-tracked activity to kick off your sustainability journey',
        earned: true,
        earnedAt: '2026-11-26T10:00:00Z',
        currentProgress: 1,
        targetProgress: 1
      },
      {
        id: 1,
        code: 'STREAK_7_DAYS',
        name: '7-Day Streak',
        description: 'Log at least one activity every day for 7 consecutive days.',
        earned: false,
        currentProgress: 3,
        targetProgress: 7
      },
      {
        id: 2,
        code: 'FIRST_GOAL_ACHIEVED',
        name: 'First Goal Reached',
        description: 'Complete your first emission reduction goal on track.',
        earned: true,
        earnedAt: '2026-11-10T12:00:00Z',
        currentProgress: 1,
        targetProgress: 1
      },
      {
        id: 3,
        code: 'REDUCTION_10_KG',
        name: '10 kg CO2e Reduced',
        description: 'Achieve 10 kg CO2e in cumulative emissions reductions across completed goals.',
        earned: false,
        currentProgress: 4.5,
        targetProgress: 10
      },
      {
        id: 4,
        code: 'REDUCTION_25_KG',
        name: '25 kg CO2e Reduced',
        description: 'Achieve 25 kg CO2e in cumulative emissions reductions across completed goals.',
        earned: false,
        currentProgress: 4.5,
        targetProgress: 25
      },
      {
        id: 5,
        code: 'REDUCTION_50_KG',
        name: '50 kg CO2e Reduced',
        description: 'Achieve 50 kg CO2e in cumulative emissions reductions across completed goals.',
        earned: false,
        currentProgress: 4.5,
        targetProgress: 50
      }
    ]);
  }),

  http.get(`${BASE_URL}/notifications`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${BASE_URL}/notifications/unread-count`, () => {
    return HttpResponse.json({ unreadCount: 0 });
  }),

  http.get(`${BASE_URL}/routines`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${BASE_URL}/insights/notes`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${BASE_URL}/community/me`, () => {
    return HttpResponse.json({
      username: null,
      leaderboardOptIn: false,
      showBadges: true,
      showHabits: false,
      hiddenByAdmin: false,
      hiddenReason: null,
      optedInAt: null,
      usernameChangedAt: null,
      nextUsernameChangeDate: null
    });
  }),

  http.put(`${BASE_URL}/community/me`, async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      username: body.username || 'eco_asha',
      leaderboardOptIn: Boolean(body.leaderboardOptIn),
      showBadges: body.showBadges !== false,
      showHabits: Boolean(body.showHabits),
      hiddenByAdmin: false,
      hiddenReason: null,
      optedInAt: body.leaderboardOptIn ? '2026-11-26T10:00:00Z' : null,
      usernameChangedAt: '2026-11-26T10:00:00Z',
      nextUsernameChangeDate: '2026-12-26'
    });
  }),

  http.get(`${BASE_URL}/community/username-available`, ({ request }) => {
    const url = new URL(request.url);
    const name = url.searchParams.get('username') || '';
    if (name.toLowerCase().includes('admin')) {
      return HttpResponse.json({ available: false, reasonCode: 'RESERVED_WORD' });
    }
    if (name.toLowerCase() === 'taken_name') {
      return HttpResponse.json({ available: false, reasonCode: 'TAKEN' });
    }
    return HttpResponse.json({ available: true, reasonCode: null });
  }),

  http.get(`${BASE_URL}/community/stats`, () => {
    return HttpResponse.json({
      available: false,
      reason: 'NEEDS_MORE_PARTICIPANTS',
      activeUserCount: null,
      overallDailyAvgKg: null,
      categoryDailyAverages: null,
      topModeGroups: []
    });
  }),

  http.get(`${BASE_URL}/community/challenge`, () => {
    return HttpResponse.json({
      templateId: 1,
      code: 'WEEKLY_TRANSIT_FIVE',
      title: 'Five Days of Transit Logging',
      description: 'Log transportation choices on at least 5 days this week.',
      category: 'TRANSPORTATION',
      targetDays: 5,
      weekStart: '2026-11-23',
      myStatus: 'NOT_JOINED',
      participantCount: null,
      completedCount: null
    });
  }),

  http.post(`${BASE_URL}/challenges/:id/join`, ({ params }) => {
    return HttpResponse.json({
      templateId: Number(params.id),
      code: 'WEEKLY_TRANSIT_FIVE',
      weekStart: '2026-11-23',
      status: 'ACTIVE'
    });
  }),

  http.get(`${BASE_URL}/leaderboard`, () => {
    return HttpResponse.json({
      available: false,
      reason: 'NEEDS_MORE_PARTICIPANTS',
      participantCount: null,
      windowDays: 30,
      entries: []
    });
  }),

  http.get(`${BASE_URL}/leaderboard/me`, () => {
    return HttpResponse.json({
      eligible: false,
      reason: 'NOT_OPTED_IN',
      rank: null,
      participantCount: null,
      avgKgPerLoggedDay: null,
      lowerThanPct: null,
      daysLogged: 0,
      daysNeeded: 15
    });
  }),

  http.get(`${BASE_URL}/organizations/mine`, () => {
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${BASE_URL}/admin/community/profiles`, () => {
    return HttpResponse.json({ content: [], totalElements: 0, totalPages: 0 });
  }),

  http.get(`${BASE_URL}/admin/organizations`, () => {
    return HttpResponse.json([]);
  })
];

