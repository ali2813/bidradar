/**
 * Construction NAICS codes (sector 23). BidRadar only ingests opportunities
 * whose NAICS code starts with "23".
 */
export const CONSTRUCTION_NAICS_PREFIX = '23';

export const CONSTRUCTION_NAICS: Record<string, string> = {
  '236115': 'New Single-Family Housing Construction',
  '236116': 'New Multifamily Housing Construction',
  '236118': 'Residential Remodelers',
  '236210': 'Industrial Building Construction',
  '236220': 'Commercial and Institutional Building Construction',
  '237110': 'Water and Sewer Line Construction',
  '237130': 'Power and Communication Line Construction',
  '237310': 'Highway, Street, and Bridge Construction',
  '237990': 'Other Heavy and Civil Engineering Construction',
  '238110': 'Poured Concrete Foundation and Structure Contractors',
  '238160': 'Roofing Contractors',
  '238210': 'Electrical Contractors',
  '238220': 'Plumbing, Heating, and Air-Conditioning Contractors',
  '238290': 'Other Building Equipment Contractors',
  '238320': 'Painting and Wall Covering Contractors',
  '238910': 'Site Preparation Contractors',
  '238990': 'All Other Specialty Trade Contractors',
};

export function isConstructionNaics(code: string | null | undefined): boolean {
  return typeof code === 'string' && code.startsWith(CONSTRUCTION_NAICS_PREFIX);
}

export function naicsLabel(code: string | null | undefined): string {
  if (!code) return 'Unknown';
  return CONSTRUCTION_NAICS[code] ?? code;
}
