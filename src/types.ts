export const ITEM_TYPES = ['lost', 'found'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const DEPARTMENTS = [
  { code: 'CS', name: 'Computer Science' },
  { code: 'IT', name: 'Information Technology' },
  { code: 'AI', name: 'Artificial Intelligence' },
  { code: 'EC', name: 'Electronics and Communication' },
  { code: 'EE', name: 'Electrical Engineering' },
  { code: 'ME', name: 'Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering' },
] as const;
export type DepartmentCode = (typeof DEPARTMENTS)[number]['code'];

export const REGISTER_NUMBER_PATTERN = /^(CS|IT|AI|EC|EE|ME|CE)202[3-6]\d{2}$/;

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

export const MAX_IMAGE_BYTES = 500 * 1024;

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  registerNumber: string;
  phone: string;
  department: string;
  year: string;
  role: 'student' | 'admin';
  isActive: boolean;
  createdAt?: string;
  postCount?: number;
  claimCount?: number;
}

export interface ItemSummary {
  _id: string;
  type: ItemType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  status: ItemStatus;
  imageUrl: string | null;
  hasUploadedImage?: boolean;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
  ownerEmail?: string;
  ownerRegisterNumber?: string;
  claimCount?: number;
  pendingClaimCount?: number;
}

export interface ContactDetails {
  name: string;
  email: string;
  registerNumber: string;
  phone: string;
  department: string;
  year: string;
}

export interface ClaimRecord {
  _id: string;
  hiddenDetail: string;
  message: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewNote: string;
  createdAt: string;
  reviewedAt?: string | null;
  claimant?: {
    _id: string;
    name: string;
    department?: string;
    year?: string;
    email?: string;
    registerNumber?: string;
    phone?: string;
  };
  owner?: UserProfile | null;
  item?: ItemSummary;
  ownerContact?: ContactDetails | null;
}

export interface MatchSuggestion {
  item: ItemSummary;
}

export interface ItemDetailResponse {
  item: ItemSummary;
  isOwner: boolean;
  canViewContact: boolean;
  contactDetails: ContactDetails | null;
  approvedClaimantContact: ContactDetails | null;
  pickupMessage: string | null;
  myClaim: ClaimRecord | null;
  incomingClaims: ClaimRecord[];
  matches: MatchSuggestion[];
}

export interface AppNotification {
  _id: string;
  type: 'match' | 'claim_new' | 'claim_approved' | 'claim_rejected' | 'status_change';
  title: string;
  message: string;
  itemId: string | null;
  claimId: string | null;
  read: boolean;
  createdAt: string;
}

export interface ItemStats {
  lost: number;
  found: number;
  open: number;
  claimPending: number;
  returned: number;
  total: number;
}

export interface AdminOverviewCounts {
  lost: number;
  found: number;
  open: number;
  claimPending: number;
  returned: number;
  pendingClaims: number;
  totalUsers: number;
  activeUsers: number;
}
