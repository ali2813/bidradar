import { randomUUID } from 'node:crypto';
import type { ProfileInput } from './clients/bidradar-api.ts';

/** Unique per call, so parallel tests never collide on accounts or inboxes. */
export function uniqueEmail(tag = 'user'): string {
  return `${tag}-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}@test.bidradar.local`;
}

export function uniqueNoticeId(): string {
  return randomUUID().replace(/-/g, '');
}

export const PASSWORD = 'Passw0rd!Test';

/** Builders for contractor profiles. Start from a persona, override what the test cares about. */
export function buildProfile(overrides: Partial<ProfileInput> = {}): ProfileInput {
  return {
    companyName: 'Lakeshore Mechanical LLC',
    naicsCodes: ['238220', '236220'],
    states: ['NY'],
    certifications: ['SDVOSB'],
    alertsEnabled: false,
    alertMinScore: 50,
    ...overrides,
  };
}

/**
 * Personas created once in setup and reused by read-only tests.
 * Tests that change data create their own fresh user instead.
 */
export const PERSONAS = {
  contractor: {
    email: 'demo.contractor@test.bidradar.local',
    password: PASSWORD,
    profile: buildProfile(),
  },
  admin: {
    email: 'admin@test.bidradar.local',
    password: PASSWORD,
    profile: buildProfile({
      companyName: 'BidRadar Ops',
      naicsCodes: [],
      states: [],
      certifications: [],
    }),
  },
} as const;

/**
 * Notices from the mock SAM.gov fixtures (apps/mock-sam/src/fixtures.ts) that tests rely on.
 * Expected scores are for the `contractor` persona above.
 */
export const KNOWN = {
  hvacControls: {
    noticeId: 'c3f5e1a4d9f26a8b1c23d4e5f6071823',
    title: 'HVAC Controls Upgrade, Federal Building',
    expectedScore: 100, // NAICS exact 50 + NY 25 + small-business set-aside 25
  },
  roofSdvosb: {
    noticeId: 'a1f3c9e2b7d04e6f9a01b2c3d4e5f601',
    title: 'Roof Replacement, Building 5 — VA Medical Center',
    expectedScore: 65, // same subsector 15 + NY 25 + SDVOSB set-aside 25
  },
  electricalPortOfEntry: {
    noticeId: 'd4a6f2b5e0a37b9c2d34e5f607182934',
    title: 'Electrical Service Upgrade, Port of Entry',
    expectedScore: 65, // same industry group 30 + NY 25 + full and open 10
  },
  hangar8a: {
    noticeId: 'e5b7a3c6f1b48c0d3e45f60718293a45',
    title: 'Hangar Door Rehabilitation', // 8(a) set-aside → persona not eligible
  },
  elevatorClosed: {
    noticeId: 'c3958a147f926aebf2cdaef5c0182345',
    title: 'Elevator Modernization, Courthouse', // deadline 2 days ago
  },
  janitorial: {
    noticeId: 'f6c8bd47a2ac5d1e25f0d128f34b5678',
    title: 'Janitorial Services, Federal Building', // NAICS 561720 → must be filtered out
  },
  aeDesign: {
    noticeId: 'e5b7ac36919b4c0d14efc017e23a4567',
    title: 'Architect-Engineer Design Services, Clinic', // NAICS 541330 → filtered out
  },
} as const;
