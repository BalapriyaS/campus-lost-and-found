export const ITEM_TYPES = ['lost', 'found'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const DEPARTMENT_CODES = ['CS', 'IT', 'AI', 'EC', 'EE', 'ME', 'CE'] as const;
export type DepartmentCode = (typeof DEPARTMENT_CODES)[number];

export const ITEM_STATUSES = ['Open', 'Claim Pending', 'Returned'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const ITEM_CATEGORIES = [
  'Electronics',
  'Keys & Lanyards',
  'Bags & Backpacks',
  'Bottles & Lunchboxes',
  'Books & Stationery',
  'ID Cards & Wallets',
  'Clothing & Accessories',
  'Sports Gear',
  'Other',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const CAMPUS_LOCATIONS = [
  'Main Library',
  'Science Block',
  'Engineering Hall',
  'Student Union',
  'Cafeteria',
  'Lecture Hall A',
  'Lecture Hall B',
  'Computer Lab',
  'Sports Complex',
  'North Hostel',
  'South Hostel',
  'Main Gate',
  'Auditorium',
  'Parking Lot',
] as const;

export const MAX_IMAGE_BYTES = 500 * 1024; // 500 KB

export interface SeedItemDefinition {
  key: string;
  type: ItemType;
  title: string;
  category: ItemCategory;
  description: string;
  location: string;
  daysAgo: number;
  status: ItemStatus;
  sampleImageUrl?: string;
  ownerName: string;
  ownerEmail: string;
  ownerRegisterNumber: string;
  ownerDept: string;
  ownerYear: string;
  ownerPhone: string;
}

export const SAMPLE_SEED_ITEMS: SeedItemDefinition[] = [
  {
    key: 'headphones-found',
    type: 'found',
    title: 'Matte black wireless over-ear headphones',
    category: 'Electronics',
    description:
      'Found on the second-floor quiet study desk near the tall arched windows in the Main Library. Left inside no carrying case, battery partially charged.',
    location: 'Main Library',
    daysAgo: 1,
    status: 'Open',
    sampleImageUrl: '/src/assets/images/item_headphones_1798088949606.jpg',
    ownerName: 'Priya Nair',
    ownerEmail: 'priya.nair@campus.example',
    ownerRegisterNumber: 'CS202304',
    ownerDept: 'Computer Science',
    ownerYear: '3rd Year',
    ownerPhone: '+1 (555) 210-4418',
  },
  {
    key: 'headphones-lost',
    type: 'lost',
    title: 'Black noise-canceling headphones',
    category: 'Electronics',
    description:
      'Left my matte black wireless headphones on a wooden study desk in the Main Library after evening exam prep. Please reach out if spotted.',
    location: 'Main Library',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Daniel Brooks',
    ownerEmail: 'daniel.brooks@campus.example',
    ownerRegisterNumber: 'EC202429',
    ownerDept: 'Electronics',
    ownerYear: '2nd Year',
    ownerPhone: '+1 (555) 391-7820',
  },
  {
    key: 'bottle-found',
    type: 'found',
    title: 'Cobalt blue insulated water bottle',
    category: 'Bottles & Lunchboxes',
    description:
      'Spotted on the stone bench outside the Science Block walkway after the afternoon rush. Black flip-straw lid, matte blue finish.',
    location: 'Science Block',
    daysAgo: 2,
    status: 'Open',
    sampleImageUrl: '/src/assets/images/item_bottle_1798088950153.jpg',
    ownerName: 'Meera Patel',
    ownerEmail: 'meera.patel@campus.example',
    ownerRegisterNumber: 'AI202317',
    ownerDept: 'Biotechnology',
    ownerYear: '3rd Year',
    ownerPhone: '+1 (555) 488-1934',
  },
  {
    key: 'keys-found',
    type: 'found',
    title: 'Brass and silver keys on navy lanyard',
    category: 'Keys & Lanyards',
    description:
      'Set of five keys (three silver, two brass) clipped to a woven navy blue fabric lanyard. Found on the counter near the Student Union exit.',
    location: 'Student Union',
    daysAgo: 3,
    status: 'Claim Pending',
    sampleImageUrl: '/src/assets/images/item_keys_1798088951662.jpg',
    ownerName: 'Arjun Rao',
    ownerEmail: 'arjun.rao@campus.example',
    ownerRegisterNumber: 'ME202361',
    ownerDept: 'Mechanical Engineering',
    ownerYear: '4th Year',
    ownerPhone: '+1 (555) 602-5591',
  },
  {
    key: 'calculator-found',
    type: 'found',
    title: 'Dark gray graphing calculator',
    category: 'Electronics',
    description:
      'Found on the third-row desk in Lecture Hall A right after the morning calculus session. A blue ballpoint pen was left beside it.',
    location: 'Lecture Hall A',
    daysAgo: 4,
    status: 'Open',
    sampleImageUrl: '/src/assets/images/item_calculator_1798088952522.jpg',
    ownerName: 'Priya Nair',
    ownerEmail: 'priya.nair@campus.example',
    ownerRegisterNumber: 'CS202304',
    ownerDept: 'Computer Science',
    ownerYear: '3rd Year',
    ownerPhone: '+1 (555) 210-4418',
  },
  {
    key: 'backpack-lost',
    type: 'lost',
    title: 'Slate-blue canvas student backpack',
    category: 'Bags & Backpacks',
    description:
      'Misplaced my slate-blue canvas backpack with brown leather straps near the hallway bench in Engineering Hall. Holds a steel bottle in the side pocket and class notes.',
    location: 'Engineering Hall',
    daysAgo: 1,
    status: 'Open',
    sampleImageUrl: '/src/assets/images/item_backpack_1798088953995.jpg',
    ownerName: 'Sofia Chen',
    ownerEmail: 'sofia.chen@campus.example',
    ownerRegisterNumber: 'CE202482',
    ownerDept: 'Civil Engineering',
    ownerYear: '2nd Year',
    ownerPhone: '+1 (555) 745-2209',
  },
  {
    key: 'keys-lost',
    type: 'lost',
    title: 'Lost room keys on blue woven lanyard',
    category: 'Keys & Lanyards',
    description:
      'Dropped my keyring with brass hostel keys and silver padlock keys somewhere between the Cafeteria and Student Union yesterday afternoon.',
    location: 'Student Union',
    daysAgo: 4,
    status: 'Open',
    ownerName: 'Daniel Brooks',
    ownerEmail: 'daniel.brooks@campus.example',
    ownerRegisterNumber: 'EC202429',
    ownerDept: 'Electronics',
    ownerYear: '2nd Year',
    ownerPhone: '+1 (555) 391-7820',
  },
  {
    key: 'notebook-returned',
    type: 'found',
    title: 'Hardcover organic chemistry lab manual',
    category: 'Books & Stationery',
    description:
      'Returned to the rightful owner after verifying handwritten margin notes inside the front cover.',
    location: 'Science Block',
    daysAgo: 6,
    status: 'Returned',
    ownerName: 'Meera Patel',
    ownerEmail: 'meera.patel@campus.example',
    ownerRegisterNumber: 'AI202317',
    ownerDept: 'Biotechnology',
    ownerYear: '3rd Year',
    ownerPhone: '+1 (555) 488-1934',
  },
];

export function formatIsoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}
