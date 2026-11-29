#!/usr/bin/env node
/**
 * Manual test seed script for Prompt 16:
 * Creates 15 test users (.test emails) with 6 weeks of varied activity logs
 * (including ineligible low-day and single-category users) and opts 12 into
 * the community leaderboard with distinct usernames.
 *
 * Usage: node scripts/seed-community-demo.mjs
 * Env: VAYU_API_BASE (default http://localhost:8080/api)
 */

const BASE = process.env.VAYU_API_BASE || 'http://localhost:8080/api';

function isoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function api(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${data?.message || text}`);
  }
  return data;
}

async function ensureUser(idx) {
  const email = `community.demo${idx}@vayu.test`;
  const password = 'DemoUser123!';
  try {
    return await api('/auth/register', {
      method: 'POST',
      body: { name: `Demo User ${idx}`, email, password }
    });
  } catch {
    return await api('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
  }
}

async function main() {
  const created = [];
  for (let i = 1; i <= 15; i++) {
    const auth = await ensureUser(i);
    const token = auth.token;
    const isLowDays = i === 13;
    const isSingleCat = i === 14;
    const totalDays = isLowDays ? 2 : 38;

    for (let d = 0; d < totalDays; d += (isLowDays ? 1 : 2)) {
      const logDate = isoDateDaysAgo(d);
      const kmQty = 4 + (i % 5) * 3;
      await api('/activities', {
        method: 'POST',
        token,
        body: {
          category: 'TRANSPORTATION',
          activityType: i % 2 === 0 ? 'METRO' : 'CAR_PETROL',
          quantity: kmQty,
          unit: 'km',
          logDate
        }
      });
      if (!isSingleCat) {
        await api('/activities', {
          method: 'POST',
          token,
          body: {
            category: 'ELECTRICITY',
            activityType: 'ELECTRICITY_GRID',
            quantity: 2 + (i % 4),
            unit: 'kWh',
            logDate
          }
        });
        if (d % 4 === 0) {
          await api('/activities', {
            method: 'POST',
            token,
            body: {
              category: 'FOOD',
              activityType: 'MEAL_VEGETARIAN',
              quantity: 1,
              unit: 'serving',
              logDate
            }
          });
        }
      }
    }

    if (i <= 12) {
      const username = `eco_demo_${String(i).padStart(2, '0')}`;
      await api('/community/me', {
        method: 'PUT',
        token,
        body: {
          username,
          leaderboardOptIn: true,
          showBadges: true,
          showHabits: i % 2 === 0,
          consentAccepted: true
        }
      });
      created.push({ email: `community.demo${i}@vayu.test`, username, optedIn: true });
    } else {
      created.push({
        email: `community.demo${i}@vayu.test`,
        username: null,
        optedIn: false,
        note: isLowDays ? 'Too few days' : isSingleCat ? 'Single category' : 'Not opted in'
      });
    }
  }

  console.log(`Seeded ${created.length} demo accounts (.test):`);
  console.table(created);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
