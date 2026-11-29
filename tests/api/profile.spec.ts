import { buildProfile } from '../support/data.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Profile API', () => {
  test('saves and returns the profile, removing duplicates', async ({ contractor }) => {
    const res = await contractor.api.updateProfile(
      buildProfile({
        companyName: '  Niagara Roofing Co  ',
        naicsCodes: ['238160', '238160', '236118'],
        states: ['ny', 'PA', 'NY'],
        certifications: ['WOSB'],
        alertMinScore: 70,
      }),
    );
    await expect(res).toBeOK();

    const saved = await (await contractor.api.getProfile()).json();
    expect(saved).toMatchObject({
      companyName: 'Niagara Roofing Co',
      naicsCodes: ['238160', '236118'],
      states: ['NY', 'PA'],
      certifications: ['WOSB'],
      alertMinScore: 70,
    });
  });

  const invalid = [
    {
      field: 'non-construction NAICS',
      patch: { naicsCodes: ['541330'] },
      message: 'Only construction NAICS codes (23xxxx) are supported',
    },
    {
      field: 'malformed NAICS',
      patch: { naicsCodes: ['2382'] },
      message: 'NAICS codes are 6 digits',
    },
    { field: 'unknown state', patch: { states: ['ZZ'] }, message: 'Unknown state code' },
    {
      field: 'unknown certification',
      patch: { certifications: ['GOLD_STAR'] },
      message: undefined,
    },
    { field: 'score above 100', patch: { alertMinScore: 101 }, message: undefined },
  ];

  for (const { field, patch, message } of invalid) {
    test(`rejects ${field}`, async ({ contractor }) => {
      const res = await contractor.api.updateProfile(buildProfile(patch as never));
      expect(res.status()).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('validation_error');
      if (message) expect(body.message).toBe(message);
    });
  }

  test('a rejected update leaves the old profile untouched', async ({ contractor }) => {
    const before = await (await contractor.api.getProfile()).json();
    await contractor.api.updateProfile(buildProfile({ states: ['ZZ'] }));
    const after = await (await contractor.api.getProfile()).json();
    expect(after).toEqual(before);
  });
});
