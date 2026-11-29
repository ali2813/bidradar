import { describe, expect, it } from 'vitest';
import { formatAgency, formatDeadlineET } from './format.ts';

describe('formatAgency', () => {
  it.each([
    [
      'DEPT OF DEFENSE.DEPT OF THE ARMY.US ARMY CORPS OF ENGINEERS.BUFFALO DISTRICT',
      'US Army Corps of Engineers › Buffalo District',
    ],
    [
      'GENERAL SERVICES ADMINISTRATION.PUBLIC BUILDINGS SERVICE.PBS REGION 2',
      'Public Buildings Service › PBS Region 2',
    ],
    [
      'VETERANS AFFAIRS, DEPARTMENT OF.NETWORK CONTRACT OFFICE 02',
      'Veterans Affairs, Department of › Network Contract Office 02',
    ],
    ['SINGLE LEVEL', 'Single Level'],
  ])('%s', (input, expected) => {
    expect(formatAgency(input)).toBe(expected);
  });

  it('handles a missing agency', () => {
    expect(formatAgency(null)).toBe('Unknown agency');
  });
});

describe('formatDeadlineET', () => {
  it('shows Eastern time with the right abbreviation across DST', () => {
    expect(formatDeadlineET(new Date('2027-01-12T19:00:00Z'))).toBe('Jan 12, 2027, 2:00 PM EST');
    expect(formatDeadlineET(new Date('2027-07-12T18:00:00Z'))).toBe('Jul 12, 2027, 2:00 PM EDT');
  });
});
