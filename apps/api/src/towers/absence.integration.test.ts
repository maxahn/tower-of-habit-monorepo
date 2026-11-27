import { db, getMembership, memberships } from '@tower-of-habit/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { readErrorBody } from '../testing/harness.js';
import { useIntegrationApp } from '../testing/integration.js';

/*
 * 3.12: voluntary dormancy — POST / DELETE /towers/:id/absence.
 *
 * Harness clock: 2026-11-16T19:00Z (Monday noon in Edmonton MST).
 * Tower defaults: deadlineTime 22:00, timezone America/Edmonton.
 * Deadline: 2026-11-17T05:00Z (22:00 MST). Today tower-local: 2026-11-16.
 */

const it_ = useIntegrationApp();

async function started() {
  const s = await it_.fixtures.lobby({ members: 2 });
  expect(
    (await it_.request(`/v1/towers/${s.tower.id}/start`, { method: 'POST', as: s.host })).status
  ).toBe(200);
  return s;
}

describe('POST /v1/towers/:id/absence', () => {
  it('transitions the declaring member to dormant/voluntary with the correct return date', async () => {
    const s = await started();
    const member = s.members[1]!;
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      json: { from: '2026-11-17', to: '2026-11-23' },
    });
    expect(res.status).toBe(200);
    const m = await getMembership(db, member.membership.id);
    expect(m!.state).toBe('dormant');
    expect(m!.dormancyReason).toBe('voluntary');
    // Return date is the day after the last day of absence.
    expect(m!.voluntaryReturnDate).toBe('2026-11-24');
  });

  it('rejects a declaration longer than 14 days', async () => {
    const s = await started();
    const member = s.members[1]!;
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      // 15 days inclusive (Nov 17 through Dec 1)
      json: { from: '2026-11-17', to: '2026-12-01' },
    });
    expect(res.status).toBe(409);
    expect((await readErrorBody(res)).error.code).toBe('absence_too_long');
  });

  it('rejects a declaration when the member already has an active voluntary absence', async () => {
    const s = await started();
    const member = s.members[1]!;
    // Simulate an existing voluntary absence directly in the DB.
    await db
      .update(memberships)
      .set({
        state: 'dormant',
        dormantSince: it_.clock.now,
        dormancyReason: 'voluntary',
        voluntaryReturnDate: '2026-11-25',
      })
      .where(eq(memberships.id, member.membership.id));
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      json: { from: '2026-11-25', to: '2026-11-30' },
    });
    expect(res.status).toBe(409);
    expect((await readErrorBody(res)).error.code).toBe('absence_already_active');
  });

  it('rejects a declaration starting in the current period (absence_too_soon)', async () => {
    const s = await started();
    const member = s.members[1]!;
    // Tower-local today is 2026-11-16 (the current period for a daily tower).
    // from must be >= next period start (2026-11-17).
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      json: { from: '2026-11-16', to: '2026-11-20' },
    });
    expect(res.status).toBe(409);
    expect((await readErrorBody(res)).error.code).toBe('absence_too_soon');
  });

  it('accepts a declaration starting on the next period start date', async () => {
    const s = await started();
    const member = s.members[1]!;
    // Next period starts 2026-11-17 for a daily tower. Exactly on the boundary.
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      json: { from: '2026-11-17', to: '2026-11-17' },
    });
    expect(res.status).toBe(200);
  });

  it('accepts a declaration well in the future', async () => {
    const s = await started();
    const member = s.members[1]!;
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      json: { from: '2026-12-01', to: '2026-12-05' },
    });
    expect(res.status).toBe(200);
  });

  it('after the deadline, indicates the absence takes effect from the next period', async () => {
    const s = await started();
    const member = s.members[1]!;
    // Advance clock past the deadline (22:00 MST = 05:00Z next day).
    const afterDeadline = '2026-11-17T05:01:00.000Z';
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: member,
      now: afterDeadline,
      json: { from: '2026-11-17', to: '2026-11-23' },
    });
    expect(res.status).toBe(200);
    // The member should still be active for the current period — the
    // transition is deferred to the next period.
    const m = await getMembership(db, member.membership.id);
    expect(m!.state).toBe('active');
  });

  it('returns 404 to a non-member', async () => {
    const s = await started();
    const stranger = await it_.fixtures.user();
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: stranger,
      json: { from: '2026-11-17', to: '2026-11-23' },
    });
    expect(res.status).toBe(404);
  });

  it('returns 409 for a draft tower', async () => {
    const s = await it_.fixtures.lobby({ members: 2 });
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      as: s.host,
      json: { from: '2026-11-17', to: '2026-11-23' },
    });
    expect(res.status).toBe(409);
    expect((await readErrorBody(res)).error.code).toBe('tower_not_started');
  });
});

describe('DELETE /v1/towers/:id/absence', () => {
  it('restores a voluntarily dormant member to active', async () => {
    const s = await started();
    const member = s.members[1]!;
    // Set up voluntary dormancy directly.
    await db
      .update(memberships)
      .set({
        state: 'dormant',
        dormantSince: it_.clock.now,
        dormancyReason: 'voluntary',
        voluntaryReturnDate: '2026-11-25',
      })
      .where(eq(memberships.id, member.membership.id));
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      method: 'DELETE',
      as: member,
    });
    expect(res.status).toBe(204);
    const m = await getMembership(db, member.membership.id);
    expect(m!.state).toBe('active');
    expect(m!.dormancyReason).toBeNull();
    expect(m!.voluntaryReturnDate).toBeNull();
  });

  it('rejects cancellation when the member has no active voluntary absence', async () => {
    const s = await started();
    const member = s.members[1]!;
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      method: 'DELETE',
      as: member,
    });
    expect(res.status).toBe(409);
    expect((await readErrorBody(res)).error.code).toBe('no_active_absence');
  });

  it('returns 404 to a non-member', async () => {
    const s = await started();
    const stranger = await it_.fixtures.user();
    const res = await it_.request(`/v1/towers/${s.tower.id}/absence`, {
      method: 'DELETE',
      as: stranger,
    });
    expect(res.status).toBe(404);
  });
});
