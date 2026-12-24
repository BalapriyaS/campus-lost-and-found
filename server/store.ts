import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import type { ItemCategory, ItemStatus, ItemType } from './constants.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export interface UserRecord {
  _id: string;
  name: string;
  email: string;
  registerNumber: string;
  phone: string;
  department: string;
  year: string;
  passwordHash: string;
  role: 'student' | 'admin';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ItemImageRecord {
  _id: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataBase64: string;
  size: number;
  createdAt: string;
}

export interface ItemRecord {
  _id: string;
  type: ItemType;
  title: string;
  category: ItemCategory;
  description: string;
  location: string;
  date: string;
  status: ItemStatus;
  keywords: string[];
  imageId: string | null;
  sampleImageUrl: string | null;
  ownerId: string;
  seedKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimRecord {
  _id: string;
  itemId: string;
  claimantId: string;
  ownerId: string;
  hiddenDetail: string;
  message: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  _id: string;
  userId: string;
  type: 'match' | 'claim_new' | 'claim_approved' | 'claim_rejected' | 'status_change';
  title: string;
  message: string;
  itemId: string | null;
  claimId: string | null;
  read: boolean;
  createdAt: string;
}

export interface JsonDatabase {
  users: UserRecord[];
  items: ItemRecord[];
  images: ItemImageRecord[];
  claims: ClaimRecord[];
  notifications: NotificationRecord[];
  seedVersion?: number;
}

function createEmptyDb(): JsonDatabase {
  return {
    users: [],
    items: [],
    images: [],
    claims: [],
    notifications: [],
  };
}

let dbCache: JsonDatabase | null = null;
let writeChain: Promise<void> = Promise.resolve();

export function newId(): string {
  return crypto.randomUUID();
}

export function loadDb(): JsonDatabase {
  if (dbCache) return dbCache;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const empty = createEmptyDb();
    persistDbSync(empty);
    dbCache = empty;
    return dbCache;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Omit<Partial<JsonDatabase>, 'users'> & {
      users?: Array<Partial<UserRecord> & { rollNumber?: string; registerNumber?: string }>;
    };
    dbCache = {
      users: Array.isArray(parsed.users)
        ? parsed.users.map((user) => {
            const { rollNumber, ...record } = user;
            return {
              ...record,
              registerNumber:
                typeof user.registerNumber === 'string'
                  ? user.registerNumber
                  : rollNumber || '',
            } as UserRecord;
          })
        : [],
      items: Array.isArray(parsed.items) ? parsed.items : [],
      images: Array.isArray(parsed.images) ? parsed.images : [],
      claims: Array.isArray(parsed.claims) ? parsed.claims : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      ...(typeof parsed.seedVersion === 'number' ? { seedVersion: parsed.seedVersion } : {}),
    };
  } catch (err) {
    console.error('[store] Failed to read JSON store, initializing clean store:', err);
    const empty = createEmptyDb();
    persistDbSync(empty);
    dbCache = empty;
  }

  return dbCache;
}

function persistDbSync(data: JsonDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

/**
 * Serialized atomic write queue so overlapping mutations never corrupt db.json.
 */
export async function mutateDb<T>(fn: (db: JsonDatabase) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = loadDb();
    const result = await fn(db);
    persistDbSync(db);
    return result;
  };

  const next = writeChain.then(run, run);
  writeChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function getDb(): JsonDatabase {
  return loadDb();
}
