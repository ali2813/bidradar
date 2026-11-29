/**
 * Small-business certifications a contractor can hold, and which SAM.gov
 * set-aside codes each one makes them eligible for.
 *
 * Simplified on purpose (real rules have more nuance): every socio-economic
 * certification implies "small business"; SDVOSB implies VOSB; EDWOSB implies WOSB.
 */
export const CERTIFICATIONS = [
  'SMALL_BUSINESS',
  '8A',
  'HUBZONE',
  'SDVOSB',
  'VOSB',
  'WOSB',
  'EDWOSB',
] as const;

export type Certification = (typeof CERTIFICATIONS)[number];

export const CERTIFICATION_LABELS: Record<Certification, string> = {
  SMALL_BUSINESS: 'Small business',
  '8A': '8(a)',
  HUBZONE: 'HUBZone',
  SDVOSB: 'Service-disabled veteran-owned (SDVOSB)',
  VOSB: 'Veteran-owned (VOSB)',
  WOSB: 'Women-owned (WOSB)',
  EDWOSB: 'Economically disadvantaged women-owned (EDWOSB)',
};

/** SAM.gov `typeOfSetAside` code → certification required to bid. */
export const SET_ASIDE_REQUIREMENT: Record<string, Certification> = {
  SBA: 'SMALL_BUSINESS',
  SBP: 'SMALL_BUSINESS',
  '8A': '8A',
  '8AN': '8A',
  HZC: 'HUBZONE',
  HZS: 'HUBZONE',
  SDVOSBC: 'SDVOSB',
  SDVOSBS: 'SDVOSB',
  VSA: 'VOSB',
  VSS: 'VOSB',
  WOSB: 'WOSB',
  WOSBSS: 'WOSB',
  EDWOSB: 'EDWOSB',
  EDWOSBSS: 'EDWOSB',
};

const IMPLIES: Partial<Record<Certification, Certification[]>> = {
  '8A': ['SMALL_BUSINESS'],
  HUBZONE: ['SMALL_BUSINESS'],
  SDVOSB: ['SMALL_BUSINESS', 'VOSB'],
  VOSB: ['SMALL_BUSINESS'],
  WOSB: ['SMALL_BUSINESS'],
  EDWOSB: ['SMALL_BUSINESS', 'WOSB'],
};

export function isCertification(value: string): value is Certification {
  return (CERTIFICATIONS as readonly string[]).includes(value);
}

/** Expands held certifications with everything they imply. */
export function effectiveCertifications(held: readonly string[]): Set<Certification> {
  const out = new Set<Certification>();
  for (const c of held) {
    if (!isCertification(c)) continue;
    out.add(c);
    for (const implied of IMPLIES[c] ?? []) out.add(implied);
  }
  return out;
}

export type SetAsideEligibility =
  | { kind: 'open' }
  | { kind: 'eligible'; requires: Certification }
  | { kind: 'ineligible'; requires: Certification }
  | { kind: 'unknown'; code: string };

export function setAsideEligibility(
  setAsideCode: string | null | undefined,
  held: readonly string[],
): SetAsideEligibility {
  if (!setAsideCode || setAsideCode === 'NONE') return { kind: 'open' };
  const requires = SET_ASIDE_REQUIREMENT[setAsideCode];
  if (!requires) return { kind: 'unknown', code: setAsideCode };
  return effectiveCertifications(held).has(requires)
    ? { kind: 'eligible', requires }
    : { kind: 'ineligible', requires };
}
