/**
 * Synthetic SAM.gov notices. NOT real solicitations — agencies, titles and
 * numbers are made up to look realistic. Dates are relative to "now" so the
 * demo never goes stale: postedDaysAgo / deadlineInDays are materialized
 * when the mock starts or is reset.
 */
export interface FixtureTemplate {
  noticeId: string;
  title: string;
  solicitationNumber: string;
  agencyPath: string;
  type: string;
  setAside: { code: string; description: string } | null;
  naicsCode: string;
  postedDaysAgo: number;
  /** null → no response deadline (e.g. Sources Sought). Negative → already closed. */
  deadlineInDays: number | null;
  city: string;
  state: string;
}

const USACE = 'DEPT OF DEFENSE.DEPT OF THE ARMY.US ARMY CORPS OF ENGINEERS.BUFFALO DISTRICT';
const VA = 'VETERANS AFFAIRS, DEPARTMENT OF.NETWORK CONTRACT OFFICE 02';
const GSA = 'GENERAL SERVICES ADMINISTRATION.PUBLIC BUILDINGS SERVICE.PBS REGION 2';
const CBP = 'HOMELAND SECURITY, DEPARTMENT OF.US CUSTOMS AND BORDER PROTECTION';
const NPS = 'INTERIOR, DEPARTMENT OF THE.NATIONAL PARK SERVICE';
const FAA = 'TRANSPORTATION, DEPARTMENT OF.FEDERAL AVIATION ADMINISTRATION';
const AF = 'DEPT OF DEFENSE.DEPT OF THE AIR FORCE.914TH MISSION SUPPORT GROUP';

const SBA = { code: 'SBA', description: 'Total Small Business Set-Aside (FAR 19.5)' };
const SDVOSB = {
  code: 'SDVOSBC',
  description: 'Service-Disabled Veteran-Owned Small Business (SDVOSB) Set-Aside (FAR 19.14)',
};
const EIGHT_A = { code: '8A', description: '8(a) Set-Aside (FAR 19.8)' };
const HUBZONE = { code: 'HZC', description: 'HUBZone Set-Aside (FAR 19.13)' };
const WOSB = {
  code: 'WOSB',
  description: 'Women-Owned Small Business (WOSB) Program Set-Aside (FAR 19.15)',
};

export const FIXTURES: FixtureTemplate[] = [
  {
    noticeId: 'a1f3c9e2b7d04e6f9a01b2c3d4e5f601',
    title: 'Roof Replacement, Building 5 — VA Medical Center',
    solicitationNumber: 'BRM-36C242-27-B-0001',
    agencyPath: VA,
    type: 'Solicitation',
    setAside: SDVOSB,
    naicsCode: '238160',
    postedDaysAgo: 2,
    deadlineInDays: 21,
    city: 'Buffalo',
    state: 'NY',
  },
  {
    noticeId: 'b2e4d0f3c8e15f7a0b12c3d4e5f60712',
    title: 'Breakwater Repair, Outer Harbor',
    solicitationNumber: 'BRM-W912P4-27-B-0002',
    agencyPath: USACE,
    type: 'Solicitation',
    setAside: SBA,
    naicsCode: '237990',
    postedDaysAgo: 1,
    deadlineInDays: 30,
    city: 'Buffalo',
    state: 'NY',
  },
  {
    noticeId: 'c3f5e1a4d9f26a8b1c23d4e5f6071823',
    title: 'HVAC Controls Upgrade, Federal Building',
    solicitationNumber: 'BRM-47PB-27-R-0003',
    agencyPath: GSA,
    type: 'Combined Synopsis/Solicitation',
    setAside: SBA,
    naicsCode: '238220',
    postedDaysAgo: 3,
    deadlineInDays: 10,
    city: 'Buffalo',
    state: 'NY',
  },
  {
    noticeId: 'd4a6f2b5e0a37b9c2d34e5f607182934',
    title: 'Electrical Service Upgrade, Port of Entry',
    solicitationNumber: 'BRM-70B0-27-Q-0004',
    agencyPath: CBP,
    type: 'Solicitation',
    setAside: null,
    naicsCode: '238210',
    postedDaysAgo: 4,
    deadlineInDays: 14,
    city: 'Niagara Falls',
    state: 'NY',
  },
  {
    noticeId: 'e5b7a3c6f1b48c0d3e45f60718293a45',
    title: 'Hangar Door Rehabilitation',
    solicitationNumber: 'BRM-FA6601-27-B-0005',
    agencyPath: AF,
    type: 'Solicitation',
    setAside: EIGHT_A,
    naicsCode: '236220',
    postedDaysAgo: 5,
    deadlineInDays: 25,
    city: 'Niagara Falls',
    state: 'NY',
  },
  {
    noticeId: 'f6c8b4d7a2c59d1e4f5607182934ab56',
    title: 'Water Main Replacement, Visitor Area',
    solicitationNumber: 'BRM-140P-27-B-0006',
    agencyPath: NPS,
    type: 'Solicitation',
    setAside: HUBZONE,
    naicsCode: '237110',
    postedDaysAgo: 6,
    deadlineInDays: 18,
    city: 'Youngstown',
    state: 'NY',
  },
  {
    noticeId: '07d9c5e8b3d6ae2f5061829304bc6789',
    title: 'Parking Lot Paving and Striping',
    solicitationNumber: 'BRM-36C242-27-Q-0007',
    agencyPath: VA,
    type: 'Combined Synopsis/Solicitation',
    setAside: SDVOSB,
    naicsCode: '237310',
    postedDaysAgo: 2,
    deadlineInDays: 7,
    city: 'Batavia',
    state: 'NY',
  },
  {
    noticeId: '18eadf69c4e7bf30617293a415cd789a',
    title: 'Interior Painting, Floors 2–4',
    solicitationNumber: 'BRM-47PB-27-Q-0008',
    agencyPath: GSA,
    type: 'Solicitation',
    setAside: WOSB,
    naicsCode: '238320',
    postedDaysAgo: 1,
    deadlineInDays: 12,
    city: 'Rochester',
    state: 'NY',
  },
  {
    noticeId: '29fbe07ad5f8c041728304b526de89ab',
    title: 'Generator Replacement, Radar Facility',
    solicitationNumber: 'BRM-6973GH-27-R-0009',
    agencyPath: FAA,
    type: 'Presolicitation',
    setAside: SBA,
    naicsCode: '238210',
    postedDaysAgo: 7,
    deadlineInDays: 35,
    city: 'Syracuse',
    state: 'NY',
  },
  {
    noticeId: '3a0cf18be609d152839415c637ef9abc',
    title: 'Lock Chamber Concrete Repairs',
    solicitationNumber: 'BRM-W912P4-27-B-0010',
    agencyPath: USACE,
    type: 'Solicitation',
    setAside: null,
    naicsCode: '238110',
    postedDaysAgo: 3,
    deadlineInDays: 28,
    city: 'Oswego',
    state: 'NY',
  },
  {
    noticeId: '4b1d029cf71ae2639a4526d748f0abcd',
    title: 'Site Preparation, New Outpatient Clinic',
    solicitationNumber: 'BRM-36C242-27-B-0011',
    agencyPath: VA,
    type: 'Sources Sought',
    setAside: null,
    naicsCode: '238910',
    postedDaysAgo: 8,
    deadlineInDays: null,
    city: 'Jamestown',
    state: 'NY',
  },
  {
    noticeId: '5c2e13ad082bf374ab5637e859a1bcde',
    title: 'Restroom Renovation, Lighthouse Station',
    solicitationNumber: 'BRM-140P-27-Q-0012',
    agencyPath: NPS,
    type: 'Solicitation',
    setAside: SBA,
    naicsCode: '236118',
    postedDaysAgo: 4,
    deadlineInDays: 9,
    city: 'Erie',
    state: 'PA',
  },
  {
    noticeId: '6d3f24be193c0485bc6748f96ab2cdef',
    title: 'Bridge Deck Overlay, Access Road',
    solicitationNumber: 'BRM-W912P4-27-B-0013',
    agencyPath: USACE,
    type: 'Solicitation',
    setAside: EIGHT_A,
    naicsCode: '237310',
    postedDaysAgo: 5,
    deadlineInDays: 20,
    city: 'Cleveland',
    state: 'OH',
  },
  {
    noticeId: '7e4035cf2a4d1596cd7859a07bc3def0',
    title: 'Fire Alarm System Replacement',
    solicitationNumber: 'BRM-47PB-27-R-0014',
    agencyPath: GSA,
    type: 'Solicitation',
    setAside: SBA,
    naicsCode: '238210',
    postedDaysAgo: 2,
    deadlineInDays: 16,
    city: 'Pittsburgh',
    state: 'PA',
  },
  {
    noticeId: '8f5146d03b5e26a7de896ab18cd4ef01',
    title: 'Boiler Plant Modernization',
    solicitationNumber: 'BRM-36C242-27-B-0015',
    agencyPath: VA,
    type: 'Presolicitation',
    setAside: SDVOSB,
    naicsCode: '238220',
    postedDaysAgo: 9,
    deadlineInDays: 40,
    city: 'Canandaigua',
    state: 'NY',
  },
  {
    noticeId: '906257e14c6f37b8ef9a7bc29de5f012',
    title: 'Perimeter Fence Installation',
    solicitationNumber: 'BRM-70B0-27-Q-0016',
    agencyPath: CBP,
    type: 'Combined Synopsis/Solicitation',
    setAside: HUBZONE,
    naicsCode: '238990',
    postedDaysAgo: 1,
    deadlineInDays: 6,
    city: 'Champlain',
    state: 'NY',
  },
  {
    noticeId: 'a17368f25d7048c9f0ab8cd3aef60123',
    title: 'Barracks Renovation, Phase II',
    solicitationNumber: 'BRM-W912DS-27-B-0017',
    agencyPath: USACE,
    type: 'Solicitation',
    setAside: SBA,
    naicsCode: '236220',
    postedDaysAgo: 6,
    deadlineInDays: 33,
    city: 'Fort Drum',
    state: 'NY',
  },
  {
    noticeId: 'b28479036e8159dae1bc9de4bf071234',
    title: 'Runway Lighting Rehabilitation',
    solicitationNumber: 'BRM-6973GH-27-B-0018',
    agencyPath: FAA,
    type: 'Solicitation',
    setAside: null,
    naicsCode: '237130',
    postedDaysAgo: 10,
    deadlineInDays: 15,
    city: 'Richmond',
    state: 'VA',
  },
  {
    noticeId: 'c3958a147f926aebf2cdaef5c0182345',
    title: 'Elevator Modernization, Courthouse',
    solicitationNumber: 'BRM-47PB-26-B-0019',
    agencyPath: GSA,
    type: 'Solicitation',
    setAside: SBA,
    naicsCode: '238290',
    postedDaysAgo: 12,
    deadlineInDays: -2,
    city: 'Buffalo',
    state: 'NY',
  },
  {
    noticeId: 'd4a69b25808a3bfc03debf06d1293456',
    title: 'Storm Drain Rehabilitation',
    solicitationNumber: 'BRM-W912P4-27-Q-0020',
    agencyPath: USACE,
    type: 'Solicitation',
    setAside: WOSB,
    naicsCode: '237110',
    postedDaysAgo: 3,
    deadlineInDays: 11,
    city: 'Tonawanda',
    state: 'NY',
  },
  // Non-construction notices: the ingest must filter these out.
  {
    noticeId: 'e5b7ac36919b4c0d14efc017e23a4567',
    title: 'Architect-Engineer Design Services, Clinic',
    solicitationNumber: 'BRM-36C242-27-R-0021',
    agencyPath: VA,
    type: 'Presolicitation',
    setAside: SBA,
    naicsCode: '541330',
    postedDaysAgo: 2,
    deadlineInDays: 20,
    city: 'Buffalo',
    state: 'NY',
  },
  {
    noticeId: 'f6c8bd47a2ac5d1e25f0d128f34b5678',
    title: 'Janitorial Services, Federal Building',
    solicitationNumber: 'BRM-47PB-27-Q-0022',
    agencyPath: GSA,
    type: 'Combined Synopsis/Solicitation',
    setAside: SBA,
    naicsCode: '561720',
    postedDaysAgo: 1,
    deadlineInDays: 8,
    city: 'Buffalo',
    state: 'NY',
  },
];

/** UTC offset of America/New_York on a given day, e.g. "-05:00" or "-04:00". */
export function easternOffset(date: Date): string {
  const part = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    timeZoneName: 'shortOffset',
  })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value; // "GMT-5" / "GMT-4"
  const hours = Number((part ?? 'GMT-5').replace('GMT', '')) || -5;
  const sign = hours < 0 ? '-' : '+';
  return `${sign}${String(Math.abs(hours)).padStart(2, '0')}:00`;
}

/** yyyy-MM-dd for the calendar day in New York. */
export function easternDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(date);
}

/** A deadline at 2:00 PM Eastern, N days from now — SAM.gov style ISO string with offset. */
export function deadlineAt2pmEastern(now: Date, inDays: number): string {
  const target = new Date(now.getTime() + inDays * 86_400_000);
  return `${easternDay(target)}T14:00:00${easternOffset(target)}`;
}
