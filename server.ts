import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

import {
  CAMPUS_LOCATIONS,
  DEPARTMENT_CODES,
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  MAX_IMAGE_BYTES,
} from './server/constants.ts';
import {
  getDb,
  loadDb,
  mutateDb,
  newId,
  type ItemRecord,
  type UserRecord,
} from './server/store.ts';
import {
  extractKeywords,
  findMatchesInStore,
  notifyPotentialMatches,
} from './server/matching.ts';
import { initializeStoreSeed } from './server/seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const JWT_SECRET = crypto.randomBytes(32).toString('hex');

// Safe DTOs
function serializeUser(user: UserRecord) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    registerNumber: user.registerNumber,
    phone: user.phone || '',
    department: user.department || '',
    year: user.year || '',
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

function getItemImageUrl(item: ItemRecord): string | null {
  if (item.imageId) {
    return `/api/items/${encodeURIComponent(item._id)}/image`;
  }
  if (
    item.sampleImageUrl &&
    item.sampleImageUrl.startsWith('/src/assets/images/') &&
    !item.sampleImageUrl.includes('..')
  ) {
    return item.sampleImageUrl;
  }
  return null;
}

function serializeItem(item: ItemRecord, ownerName?: string) {
  return {
    _id: item._id,
    type: item.type,
    title: item.title,
    category: item.category,
    description: item.description,
    location: item.location,
    date: item.date,
    status: item.status,
    imageUrl: getItemImageUrl(item),
    hasUploadedImage: Boolean(item.imageId),
    ownerId: item.ownerId,
    ownerName: ownerName || 'Campus Student',
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

function signAuthToken(user: UserRecord): string {
  return jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

function extractBearerToken(req: Request): string | null {
  const header = req.get('authorization');
  if (!header) return null;
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;
  const token = parts[1].trim();
  return token.length > 0 ? token : null;
}

// Validate base64 data URL image and enforce 500 KB max + magic-byte check
function parseAndValidateImage(dataUrl: string): {
  dataBase64: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  size: number;
} | null {
  const match = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;

  const contentType = match[1] as 'image/jpeg' | 'image/png' | 'image/webp';
  const buffer = Buffer.from(match[3], 'base64');

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return null;
  }

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';

  if (
    (contentType === 'image/jpeg' && !isJpeg) ||
    (contentType === 'image/png' && !isPng) ||
    (contentType === 'image/webp' && !isWebp)
  ) {
    return null;
  }

  return { dataBase64: match[3], contentType, size: buffer.length };
}

interface AuthedRequest extends Request {
  user?: UserRecord;
}

// Zod validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').max(120),
  registerNumber: z
    .string()
    .trim()
    .regex(/^(CS|IT|AI|EC|EE|ME|CE)202[3-6]\d{2}$/i, 'Use the format CS202601 with a valid department code, joining year, and two-digit number.')
    .transform((value) => value.toUpperCase()),
  department: z.enum(DEPARTMENT_CODES),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(30).optional().default(''),
  year: z.string().trim().max(24).optional().default(''),
}).refine((data) => data.registerNumber.startsWith(data.department), {
  message: 'The register number department code must match your selected department.',
  path: ['registerNumber'],
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().default(''),
  department: z.string().trim().max(80).optional().default(''),
  year: z.string().trim().max(24).optional().default(''),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const itemCreateSchema = z.object({
  type: z.enum(ITEM_TYPES),
  title: z.string().trim().min(3, 'Item name must be at least 3 characters').max(100),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1200),
  location: z.string().trim().min(2, 'Campus location is required').max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  imageDataUrl: z.string().max(900000).optional().nullable(),
});

const itemUpdateSchema = z.object({
  type: z.enum(ITEM_TYPES).optional(),
  title: z.string().trim().min(3).max(100).optional(),
  category: z.enum(ITEM_CATEGORIES).optional(),
  description: z.string().trim().min(10).max(1200).optional(),
  location: z.string().trim().min(2).max(100).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(ITEM_STATUSES).optional(),
  imageDataUrl: z.string().max(900000).optional().nullable(),
  removeImage: z.boolean().optional(),
});

const claimCreateSchema = z.object({
  hiddenDetail: z
    .string()
    .trim()
    .min(5, 'Describe a hidden or verifying detail (at least 5 characters)')
    .max(600),
  message: z.string().trim().max(600).optional().default(''),
});

const claimReviewSchema = z.object({
  decision: z.enum(['Approved', 'Rejected']),
  reviewNote: z.string().trim().max(400).optional().default(''),
});

const adminUserUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(['student', 'admin']).optional(),
});

function countUnread(userId: string): number {
  return getDb().notifications.filter((n) => n.userId === userId && !n.read).length;
}

function getUserMap(): Map<string, UserRecord> {
  return new Map(getDb().users.map((u) => [u._id, u]));
}

async function startServer() {
  loadDb();
  await initializeStoreSeed();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-origin' },
    })
  );

  app.use(express.json({ limit: '1.2mb' }));

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : 'unknown';
      return `${ipKeyGenerator(req.ip || 'unknown')}:${email}`;
    },
    message: {
      error: 'Too many login attempts. Please wait 15 minutes and try again.',
    },
  });

  const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many registration attempts from this device. Please try again later.',
    },
  });

  const writeLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again.' },
  });

  function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
    const token = extractBearerToken(req);
    if (!token) return next();
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { sub?: string };
      if (!decoded?.sub) return next();
      const user = getDb().users.find((u) => u._id === decoded.sub);
      if (user && user.isActive) {
        req.user = user;
      }
    } catch {
      // Treat expired/invalid token as guest
    }
    return next();
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { sub?: string };
      if (!decoded?.sub) {
        return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
      }
      const user = getDb().users.find((u) => u._id === decoded.sub);
      if (!user || !user.isActive) {
        return res.status(401).json({
          error: user ? 'Your account has been deactivated.' : 'Account not found.',
        });
      }
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    }
  }

  function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator access is required.' });
    }
    return next();
  }

  // Health & Meta
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', storage: 'json-file' });
  });

  app.get('/api/meta', (_req, res) => {
    res.json({
      categories: ITEM_CATEGORIES,
      locations: CAMPUS_LOCATIONS,
      statuses: ITEM_STATUSES,
      types: ITEM_TYPES,
      maxImageBytes: MAX_IMAGE_BYTES,
    });
  });

  // ==========================
  // AUTH ROUTES
  // ==========================
  app.post('/api/auth/register', registerLimiter, async (req, res) => {
    const body =
      req.body && typeof req.body === 'object'
        ? {
            ...req.body,
            registerNumber: req.body.registerNumber ?? req.body.rollNumber,
          }
        : req.body;
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    }

    const email = parsed.data.email.toLowerCase();
    const registerNumber = parsed.data.registerNumber;

    try {
      const existing = getDb().users;
      if (existing.some((u) => u.email === email)) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      if (existing.some((u) => u.registerNumber.toUpperCase() === registerNumber)) {
        return res.status(409).json({ error: 'This register number is already registered.' });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      const user = await mutateDb((db) => {
        if (db.users.some((u) => u.email === email)) {
          throw new Error('DUP_EMAIL');
        }
        if (db.users.some((u) => u.registerNumber.toUpperCase() === registerNumber)) {
          throw new Error('DUP_REGISTER_NUMBER');
        }
        const now = new Date().toISOString();
        const created: UserRecord = {
          _id: newId(),
          name: parsed.data.name,
          email,
          registerNumber,
          phone: parsed.data.phone || '',
          department: parsed.data.department || '',
          year: parsed.data.year || '',
          passwordHash,
          role: 'student',
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        db.users.push(created);
        return created;
      });

      const token = signAuthToken(user);
      return res.status(201).json({ token, user: serializeUser(user), unreadCount: 0 });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUP_EMAIL') {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      if (err instanceof Error && err.message === 'DUP_REGISTER_NUMBER') {
        return res.status(409).json({ error: 'This register number is already registered.' });
      }
      console.error('[auth/register]', err);
      return res.status(500).json({ error: 'Failed to create account. Please try again.' });
    }
  });

  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    }

    const email = parsed.data.email.toLowerCase();
    try {
      const user = getDb().users.find((u) => u.email === email);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (!user.isActive) {
        return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      }

      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = signAuthToken(user);
      return res.json({
        token,
        user: serializeUser(user),
        unreadCount: countUnread(user._id),
      });
    } catch (err) {
      console.error('[auth/login]', err);
      return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', optionalAuth, (req: AuthedRequest, res) => {
    if (!req.user) {
      return res.json({ user: null, unreadCount: 0 });
    }
    return res.json({
      user: serializeUser(req.user),
      unreadCount: countUnread(req.user._id),
    });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    }
    const updated = await mutateDb((db) => {
      const u = db.users.find((x) => x._id === req.user!._id);
      if (!u) return null;
      u.name = parsed.data.name;
      u.phone = parsed.data.phone;
      u.department = parsed.data.department;
      u.year = parsed.data.year;
      u.updatedAt = new Date().toISOString();
      return u;
    });
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: serializeUser(updated) });
  });

  app.post('/api/auth/password', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    }

    const user = getDb().users.find((u) => u._id === req.user!._id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const matches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!matches) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await mutateDb((db) => {
      const u = db.users.find((x) => x._id === user._id);
      if (u) {
        u.passwordHash = newHash;
        u.updatedAt = new Date().toISOString();
      }
    });
    return res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ==========================
  // ITEM ROUTES
  // ==========================
  app.get('/api/items/stats', (_req, res) => {
    const items = getDb().items;
    res.json({
      lost: items.filter((i) => i.type === 'lost').length,
      found: items.filter((i) => i.type === 'found').length,
      open: items.filter((i) => i.status === 'Open').length,
      claimPending: items.filter((i) => i.status === 'Claim Pending').length,
      returned: items.filter((i) => i.status === 'Returned').length,
      total: items.length,
    });
  });

  app.get('/api/items', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80).toLowerCase() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const location = typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : '';
    const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 24));
    const page = Math.max(1, Number(req.query.page) || 1);

    let list = [...getDb().items];
    if (type === 'lost' || type === 'found') {
      list = list.filter((i) => i.type === type);
    }
    if (ITEM_CATEGORIES.includes(category as (typeof ITEM_CATEGORIES)[number])) {
      list = list.filter((i) => i.category === category);
    }
    if (ITEM_STATUSES.includes(status as (typeof ITEM_STATUSES)[number])) {
      list = list.filter((i) => i.status === status);
    }
    if (location && location !== 'all') {
      list = list.filter((i) => i.location.toLowerCase().includes(location));
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      list = list.filter((i) => i.date >= dateFrom);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      list = list.filter((i) => i.date <= dateTo);
    }
    if (q) {
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.location.toLowerCase().includes(q) ||
          i.keywords.some((k) => k.includes(q))
      );
    }

    if (sort === 'oldest') {
      list.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
    } else {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date));
    }

    const total = list.length;
    const paged = list.slice((page - 1) * limit, page * limit);
    const userMap = getUserMap();

    return res.json({
      items: paged.map((item) => serializeItem(item, userMap.get(item.ownerId)?.name)),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  app.get('/api/items/:id/image', (req, res) => {
    const db = getDb();
    const item = db.items.find((i) => i._id === req.params.id);
    if (!item?.imageId) return res.status(404).end();
    const image = db.images.find((img) => img._id === item.imageId);
    if (!image) return res.status(404).end();

    const buf = Buffer.from(image.dataBase64, 'base64');
    res.setHeader('Content-Type', image.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buf);
  });

  app.get('/api/items/:id', optionalAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const item = db.items.find((i) => i._id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });

    const userMap = getUserMap();
    const owner = userMap.get(item.ownerId);
    const viewer = req.user;
    const isOwner = Boolean(viewer && viewer._id === item.ownerId);
    const isAdmin = Boolean(viewer && viewer.role === 'admin');

    let myClaim = null;
    let hasApprovedClaim = false;
    if (viewer && !isOwner) {
      const claim = db.claims
        .filter((c) => c.itemId === item._id && c.claimantId === viewer._id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (claim) {
        hasApprovedClaim = claim.status === 'Approved';
        myClaim = {
          _id: claim._id,
          hiddenDetail: claim.hiddenDetail,
          message: claim.message,
          status: claim.status,
          reviewNote: claim.reviewNote,
          createdAt: claim.createdAt,
          reviewedAt: claim.reviewedAt,
        };
      }
    }

    const canViewContact = Boolean(owner && (isOwner || isAdmin || hasApprovedClaim));
    const contactDetails =
      canViewContact && owner
        ? {
            name: owner.name,
            email: owner.email,
            registerNumber: owner.registerNumber,
            phone: owner.phone || '',
            department: owner.department || '',
            year: owner.year || '',
          }
        : null;

    const approvedClaim = db.claims
      .filter((c) => c.itemId === item._id && c.status === 'Approved')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const approvedClaimant = approvedClaim ? userMap.get(approvedClaim.claimantId) : undefined;
    const approvedClaimantContact =
      (isOwner || isAdmin) && approvedClaimant
        ? {
            name: approvedClaimant.name,
            email: approvedClaimant.email,
            registerNumber: approvedClaimant.registerNumber,
            phone: approvedClaimant.phone || '',
            department: approvedClaimant.department || '',
            year: approvedClaimant.year || '',
          }
        : null;
    const pickupMessage = approvedClaim
      ? 'Please arrange pickup at the Campus Security Office. Bring a valid student ID.'
      : null;

    let incomingClaims: Array<Record<string, unknown>> = [];
    if (isOwner || isAdmin) {
      incomingClaims = db.claims
        .filter((c) => c.itemId === item._id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((c) => {
          const claimant = userMap.get(c.claimantId);
          return {
            _id: c._id,
            hiddenDetail: c.hiddenDetail,
            message: c.message,
            status: c.status,
            reviewNote: c.reviewNote,
            createdAt: c.createdAt,
            reviewedAt: c.reviewedAt,
            claimant: claimant
              ? {
                  _id: claimant._id,
                  name: claimant.name,
                  department: claimant.department || '',
                  year: claimant.year || '',
                  ...(c.status === 'Approved' || isAdmin
                    ? {
                        email: claimant.email,
                        registerNumber: claimant.registerNumber,
                        phone: claimant.phone || '',
                      }
                    : {}),
                }
              : undefined,
          };
        });
    }

    const matches = findMatchesInStore(item, 4).map((m) => ({
      item: serializeItem(m.item, userMap.get(m.item.ownerId)?.name),
    }));

    return res.json({
      item: serializeItem(item, owner?.name),
      isOwner,
      canViewContact,
      contactDetails,
      approvedClaimantContact,
      pickupMessage,
      myClaim,
      incomingClaims,
      matches,
    });
  });

  app.post('/api/items', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const parsed = itemCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid item details.' });
    }

    let validatedImage: ReturnType<typeof parseAndValidateImage> = null;
    if (parsed.data.imageDataUrl) {
      validatedImage = parseAndValidateImage(parsed.data.imageDataUrl);
      if (!validatedImage) {
        return res.status(400).json({
          error: 'Photo must be a valid JPEG, PNG, or WebP image under 500 KB.',
        });
      }
    }

    try {
      const createdItem = await mutateDb((db) => {
        const now = new Date().toISOString();
        let imageId: string | null = null;
        if (validatedImage) {
          imageId = newId();
          db.images.push({
            _id: imageId,
            contentType: validatedImage.contentType,
            dataBase64: validatedImage.dataBase64,
            size: validatedImage.size,
            createdAt: now,
          });
        }

        const item: ItemRecord = {
          _id: newId(),
          type: parsed.data.type,
          title: parsed.data.title,
          category: parsed.data.category,
          description: parsed.data.description,
          location: parsed.data.location,
          date: parsed.data.date,
          status: 'Open',
          keywords: extractKeywords(
            parsed.data.title,
            parsed.data.description,
            parsed.data.category,
            parsed.data.location
          ),
          imageId,
          sampleImageUrl: null,
          ownerId: req.user!._id,
          seedKey: null,
          createdAt: now,
          updatedAt: now,
        };
        db.items.push(item);
        return item;
      });

      const matches = findMatchesInStore(createdItem, 4);
      await notifyPotentialMatches(createdItem);
      const userMap = getUserMap();

      return res.status(201).json({
        item: serializeItem(createdItem, req.user!.name),
        matches: matches.map((m) => ({
          item: serializeItem(m.item, userMap.get(m.item.ownerId)?.name),
        })),
      });
    } catch (err) {
      console.error('[items/create]', err);
      return res.status(500).json({ error: 'Could not publish your post. Please try again.' });
    }
  });

  app.patch('/api/items/:id', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const parsed = itemUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
    }

    const existing = getDb().items.find((i) => i._id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Item not found.' });

    const isOwner = existing.ownerId === req.user!._id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }
    if (existing.status === 'Returned' && parsed.data.status && parsed.data.status !== 'Returned') {
      return res.status(400).json({ error: 'Returned items cannot be reopened.' });
    }
    if (parsed.data.status === 'Returned') {
      const hasApprovedClaim = getDb().claims.some(
        (claim) => claim.itemId === existing._id && claim.status === 'Approved'
      );
      if (!hasApprovedClaim) {
        return res.status(400).json({
          error: 'An approved claim is required before marking this item as returned.',
        });
      }
    }

    let validatedImage: ReturnType<typeof parseAndValidateImage> = null;
    if (parsed.data.imageDataUrl) {
      validatedImage = parseAndValidateImage(parsed.data.imageDataUrl);
      if (!validatedImage) {
        return res.status(400).json({
          error: 'Photo must be a valid JPEG, PNG, or WebP image under 500 KB.',
        });
      }
    }

    const updated = await mutateDb((db) => {
      const item = db.items.find((i) => i._id === req.params.id);
      if (!item) return null;

      if (parsed.data.type) item.type = parsed.data.type;
      if (parsed.data.title) item.title = parsed.data.title;
      if (parsed.data.category) item.category = parsed.data.category;
      if (parsed.data.description) item.description = parsed.data.description;
      if (parsed.data.location) item.location = parsed.data.location;
      if (parsed.data.date) item.date = parsed.data.date;
      if (parsed.data.status) item.status = parsed.data.status;

      if (parsed.data.removeImage && item.imageId) {
        db.images = db.images.filter((img) => img._id !== item.imageId);
        item.imageId = null;
        item.sampleImageUrl = null;
      } else if (validatedImage) {
        const oldId = item.imageId;
        const newImgId = newId();
        db.images.push({
          _id: newImgId,
          contentType: validatedImage.contentType,
          dataBase64: validatedImage.dataBase64,
          size: validatedImage.size,
          createdAt: new Date().toISOString(),
        });
        if (oldId) {
          db.images = db.images.filter((img) => img._id !== oldId);
        }
        item.imageId = newImgId;
        item.sampleImageUrl = null;
      }

      item.keywords = extractKeywords(
        item.title,
        item.description,
        item.category,
        item.location
      );
      item.updatedAt = new Date().toISOString();
      return item;
    });

    if (!updated) return res.status(404).json({ error: 'Item not found.' });
    const ownerName = getUserMap().get(updated.ownerId)?.name;
    return res.json({ item: serializeItem(updated, ownerName) });
  });

  app.delete('/api/items/:id', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const existing = getDb().items.find((i) => i._id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Item not found.' });

    const isOwner = existing.ownerId === req.user!._id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }

    await mutateDb((db) => {
      const target = db.items.find((i) => i._id === req.params.id);
      if (target?.imageId) {
        db.images = db.images.filter((img) => img._id !== target.imageId);
      }
      db.items = db.items.filter((i) => i._id !== req.params.id);
      db.claims = db.claims.filter((c) => c.itemId !== req.params.id);
      db.notifications = db.notifications.filter((n) => n.itemId !== req.params.id);
    });

    return res.json({ ok: true });
  });

  // ==========================
  // CLAIMS & MY POSTS ROUTES
  // ==========================
  app.post('/api/items/:id/claims', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const parsed = claimCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid claim details.' });
    }

    const dbSnapshot = getDb();
    const item = dbSnapshot.items.find((i) => i._id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });

    if (item.ownerId === req.user!._id) {
      return res.status(400).json({ error: 'You cannot submit a claim on your own post.' });
    }
    if (item.status === 'Returned') {
      return res.status(400).json({ error: 'This item has already been marked as returned.' });
    }
    if (dbSnapshot.claims.some((claim) => claim.itemId === item._id && claim.status === 'Approved')) {
      return res.status(409).json({ error: 'A claim has already been approved for this item.' });
    }
    if (
      dbSnapshot.claims.some(
        (c) =>
          c.itemId === item._id &&
          c.claimantId === req.user!._id &&
          c.status === 'Pending'
      )
    ) {
      return res.status(409).json({
        error: 'You already have a pending claim for this item.',
      });
    }

    const result = await mutateDb((db) => {
      const target = db.items.find((i) => i._id === req.params.id);
      if (!target) return { ok: false, error: 'Item not found.', statusCode: 404 } as const;
      if (target.ownerId === req.user!._id) {
        return { ok: false, error: 'You cannot submit a claim on your own post.', statusCode: 400 } as const;
      }
      if (target.status === 'Returned') {
        return { ok: false, error: 'This item has already been marked as returned.', statusCode: 400 } as const;
      }
      if (db.claims.some((claim) => claim.itemId === target._id && claim.status === 'Approved')) {
        return { ok: false, error: 'A claim has already been approved for this item.', statusCode: 409 } as const;
      }
      if (
        db.claims.some(
          (claim) =>
            claim.itemId === target._id &&
            claim.claimantId === req.user!._id &&
            claim.status === 'Pending'
        )
      ) {
        return { ok: false, error: 'You already have a pending claim for this item.', statusCode: 409 } as const;
      }
      const now = new Date().toISOString();
      const claim = {
        _id: newId(),
        itemId: target._id,
        claimantId: req.user!._id,
        ownerId: target.ownerId,
        hiddenDetail: parsed.data.hiddenDetail,
        message: parsed.data.message,
        status: 'Pending' as const,
        reviewNote: '',
        reviewedBy: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      db.claims.push(claim);

      if (target.status === 'Open') {
        target.status = 'Claim Pending';
        target.updatedAt = now;
      }

      db.notifications.push({
        _id: newId(),
        userId: target.ownerId,
        type: 'claim_new',
        title: `New claim on "${target.title}"`,
        message: `${req.user!.name} submitted verification details for your ${target.type} item.`,
        itemId: target._id,
        claimId: claim._id,
        read: false,
        createdAt: now,
      });

      const admins = db.users.filter(
        (u) => u.role === 'admin' && u.isActive && u._id !== target.ownerId
      );
      for (const admin of admins) {
        db.notifications.push({
          _id: newId(),
          userId: admin._id,
          type: 'claim_new',
          title: `Claim awaiting review: "${target.title}"`,
          message: `${req.user!.name} claimed this ${target.type} report.`,
          itemId: target._id,
          claimId: claim._id,
          read: false,
          createdAt: now,
        });
      }

      return { ok: true, claim, itemStatus: target.status } as const;
    });

    if (!result.ok) return res.status(result.statusCode).json({ error: result.error });
    return res.status(201).json({
      claim: {
        _id: result.claim._id,
        hiddenDetail: result.claim.hiddenDetail,
        message: result.claim.message,
        status: result.claim.status,
        reviewNote: result.claim.reviewNote,
        createdAt: result.claim.createdAt,
      },
      itemStatus: result.itemStatus,
    });
  });

  app.patch('/api/claims/:id/review', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const parsed = claimReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review decision.' });
    }

    const dbSnapshot = getDb();
    const existingClaim = dbSnapshot.claims.find((c) => c._id === req.params.id);
    if (!existingClaim) return res.status(404).json({ error: 'Claim not found.' });
    if (existingClaim.status !== 'Pending') {
      return res.status(400).json({ error: 'This claim has already been reviewed.' });
    }
    const existingItem = dbSnapshot.items.find((i) => i._id === existingClaim.itemId);
    if (!existingItem) return res.status(404).json({ error: 'Associated item not found.' });

    const isOwner = existingItem.ownerId === req.user!._id;
    const isAdmin = req.user!.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        error: 'Only the post owner or an admin can review this claim.',
      });
    }

    const outcome = await mutateDb((db) => {
      const claim = db.claims.find((c) => c._id === req.params.id);
      const item = claim ? db.items.find((i) => i._id === claim.itemId) : undefined;
      if (!claim || !item) {
        return { ok: false, error: 'Claim or associated item not found.', statusCode: 404 } as const;
      }
      if (claim.status !== 'Pending') {
        return { ok: false, error: 'This claim has already been reviewed.', statusCode: 400 } as const;
      }
      if (
        parsed.data.decision === 'Approved' &&
        db.claims.some(
          (other) => other.itemId === item._id && other._id !== claim._id && other.status === 'Approved'
        )
      ) {
        return { ok: false, error: 'Another claim has already been approved for this item.', statusCode: 409 } as const;
      }

      const now = new Date().toISOString();
      claim.status = parsed.data.decision;
      claim.reviewNote = parsed.data.reviewNote;
      claim.reviewedBy = req.user!._id;
      claim.reviewedAt = now;
      claim.updatedAt = now;

      if (parsed.data.decision === 'Approved') {
        if (item.status === 'Open') {
          item.status = 'Claim Pending';
          item.updatedAt = now;
        }

        db.notifications.push({
          _id: newId(),
          userId: claim.claimantId,
          type: 'claim_approved',
          title: `Claim approved: "${item.title}"`,
          message:
            'Contact details are now unlocked. Please arrange pickup at the Campus Security Office and bring a valid student ID.',
          itemId: item._id,
          claimId: claim._id,
          read: false,
          createdAt: now,
        });

        for (const other of db.claims) {
          if (other.itemId === item._id && other._id !== claim._id && other.status === 'Pending') {
            other.status = 'Rejected';
            other.reviewNote = 'Another claim was approved for this item.';
            other.reviewedBy = req.user!._id;
            other.reviewedAt = now;
            other.updatedAt = now;
            db.notifications.push({
              _id: newId(),
              userId: other.claimantId,
              type: 'claim_rejected',
              title: `Claim closed: "${item.title}"`,
              message: 'Another verified claim was approved for this item.',
              itemId: item._id,
              claimId: other._id,
              read: false,
              createdAt: now,
            });
          }
        }
      } else {
        const remainingPending = db.claims.some(
          (c) => c.itemId === item._id && c.status === 'Pending'
        );
        if (!remainingPending && item.status === 'Claim Pending') {
          item.status = 'Open';
          item.updatedAt = now;
        }
        db.notifications.push({
          _id: newId(),
          userId: claim.claimantId,
          type: 'claim_rejected',
          title: `Claim not approved: "${item.title}"`,
          message:
            parsed.data.reviewNote ||
            'The verifying details did not match the item record.',
          itemId: item._id,
          claimId: claim._id,
          read: false,
          createdAt: now,
        });
      }

      return { ok: true, status: claim.status, itemStatus: item.status } as const;
    });

    if (!outcome.ok) return res.status(outcome.statusCode).json({ error: outcome.error });
    return res.json(outcome);
  });

  app.patch('/api/items/:id/mark-returned', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const outcome = await mutateDb((db) => {
      const item = db.items.find((i) => i._id === req.params.id);
      if (!item) return { ok: false, error: 'Item not found.', statusCode: 404 } as const;

      const isOwner = item.ownerId === req.user!._id;
      const isAdmin = req.user!.role === 'admin';
      if (!isOwner && !isAdmin) {
        return { ok: false, error: 'Only the finder or an administrator can mark this item as returned.', statusCode: 403 } as const;
      }

      const approvedClaim = db.claims.find(
        (claim) => claim.itemId === item._id && claim.status === 'Approved'
      );
      if (!approvedClaim) {
        return { ok: false, error: 'An approved claim is required before marking this item as returned.', statusCode: 400 } as const;
      }
      if (item.status === 'Returned') {
        return { ok: true, item, status: 200 } as const;
      }

      const now = new Date().toISOString();
      item.status = 'Returned';
      item.updatedAt = now;

      const finder = db.users.find((user) => user._id === item.ownerId);
      db.notifications.push({
        _id: newId(),
        userId: approvedClaim.claimantId,
        type: 'status_change',
        title: `Item returned: "${item.title}"`,
        message: 'The finder has confirmed the item was returned. Thank you for completing the handover.',
        itemId: item._id,
        claimId: approvedClaim._id,
        read: false,
        createdAt: now,
      });
      if (finder) {
        db.notifications.push({
          _id: newId(),
          userId: finder._id,
          type: 'status_change',
          title: `Item marked returned: "${item.title}"`,
          message: 'This item is now marked as Returned.',
          itemId: item._id,
          claimId: approvedClaim._id,
          read: false,
          createdAt: now,
        });
      }

      return { ok: true, item, status: 200 } as const;
    });

    if (!outcome.ok) {
      return res.status(outcome.statusCode).json({ error: outcome.error });
    }
    const ownerName = getUserMap().get(outcome.item.ownerId)?.name;
    return res.json({ ok: true, item: serializeItem(outcome.item, ownerName) });
  });

  app.get('/api/my/posts', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const userMap = getUserMap();
    const myItems = db.items
      .filter((i) => i.ownerId === req.user!._id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const posts = myItems.map((item) => {
      const claims = db.claims
        .filter((c) => c.itemId === item._id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((c) => {
          const claimant = userMap.get(c.claimantId);
          return {
            _id: c._id,
            hiddenDetail: c.hiddenDetail,
            message: c.message,
            status: c.status,
            reviewNote: c.reviewNote,
            createdAt: c.createdAt,
            claimant: claimant
              ? {
                  _id: claimant._id,
                  name: claimant.name,
                  department: claimant.department || '',
                  year: claimant.year || '',
                  ...(c.status === 'Approved'
                    ? {
                        email: claimant.email,
                        registerNumber: claimant.registerNumber,
                        phone: claimant.phone || '',
                      }
                    : {}),
                }
              : undefined,
          };
        });

      return {
        ...serializeItem(item, req.user!.name),
        claims,
      };
    });

    res.json({ posts });
  });

  app.get('/api/my/claims', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const userMap = getUserMap();
    const itemMap = new Map(db.items.map((i) => [i._id, i]));

    const claims = db.claims
      .filter((c) => c.claimantId === req.user!._id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => {
        const item = itemMap.get(c.itemId);
        if (!item) return null;
        const owner = userMap.get(item.ownerId);
        return {
          _id: c._id,
          hiddenDetail: c.hiddenDetail,
          message: c.message,
          status: c.status,
          reviewNote: c.reviewNote,
          createdAt: c.createdAt,
          reviewedAt: c.reviewedAt,
          item: serializeItem(item, owner?.name),
          ownerContact:
            c.status === 'Approved' && owner
              ? {
                  name: owner.name,
                  email: owner.email,
                  registerNumber: owner.registerNumber,
                  phone: owner.phone || '',
                  department: owner.department || '',
                  year: owner.year || '',
                }
              : null,
        };
      })
      .filter(Boolean);

    res.json({ claims });
  });

  // ==========================
  // NOTIFICATIONS ROUTES
  // ==========================
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const filterParam = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const userNotifs = getDb().notifications
      .filter((n) => n.userId === req.user!._id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const unreadCount = userNotifs.filter((n) => !n.read).length;
    let filtered = userNotifs;
    if (filterParam === 'unread') filtered = userNotifs.filter((n) => !n.read);
    if (filterParam === 'match') filtered = userNotifs.filter((n) => n.type === 'match');
    if (filterParam === 'claim') {
      filtered = userNotifs.filter((n) =>
        n.type === 'claim_new' || n.type === 'claim_approved' || n.type === 'claim_rejected'
      );
    }

    res.json({
      notifications: filtered.slice(0, 80),
      unreadCount,
    });
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
    await mutateDb((db) => {
      for (const n of db.notifications) {
        if (n.userId === req.user!._id && !n.read) n.read = true;
      }
    });
    res.json({ ok: true, unreadCount: 0 });
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthedRequest, res) => {
    const unreadCount = await mutateDb((db) => {
      const target = db.notifications.find(
        (n) => n._id === req.params.id && n.userId === req.user!._id
      );
      if (target) target.read = true;
      return db.notifications.filter((n) => n.userId === req.user!._id && !n.read).length;
    });
    res.json({ ok: true, unreadCount });
  });

  // ==========================
  // ADMIN ROUTES
  // ==========================
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      counts: {
        lost: db.items.filter((i) => i.type === 'lost').length,
        found: db.items.filter((i) => i.type === 'found').length,
        open: db.items.filter((i) => i.status === 'Open').length,
        claimPending: db.items.filter((i) => i.status === 'Claim Pending').length,
        returned: db.items.filter((i) => i.status === 'Returned').length,
        pendingClaims: db.claims.filter((c) => c.status === 'Pending').length,
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => u.isActive).length,
      },
    });
  });

  app.get('/api/admin/claims', requireAuth, requireAdmin, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'Pending';
    const db = getDb();
    const userMap = getUserMap();
    const itemMap = new Map(db.items.map((i) => [i._id, i]));

    let claims = [...db.claims];
    if (status === 'Pending' || status === 'Approved' || status === 'Rejected') {
      claims = claims.filter((c) => c.status === status);
    }
    claims.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      claims: claims
        .map((c) => {
          const item = itemMap.get(c.itemId);
          if (!item) return null;
          const claimant = userMap.get(c.claimantId);
          const owner = userMap.get(item.ownerId);
          return {
            _id: c._id,
            hiddenDetail: c.hiddenDetail,
            message: c.message,
            status: c.status,
            reviewNote: c.reviewNote,
            createdAt: c.createdAt,
            reviewedAt: c.reviewedAt,
            item: serializeItem(item, owner?.name),
            claimant: claimant ? serializeUser(claimant) : null,
            owner: owner ? serializeUser(owner) : null,
          };
        })
        .filter(Boolean),
    });
  });

  app.get('/api/admin/posts', requireAuth, requireAdmin, (_req, res) => {
    const db = getDb();
    const userMap = getUserMap();
    const posts = [...db.items]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((item) => {
        const owner = userMap.get(item.ownerId);
        const itemClaims = db.claims.filter((c) => c.itemId === item._id);
        return {
          ...serializeItem(item, owner?.name),
          ownerEmail: owner?.email || '',
          ownerRegisterNumber: owner?.registerNumber || '',
          claimCount: itemClaims.length,
          pendingClaimCount: itemClaims.filter((c) => c.status === 'Pending').length,
        };
      });

    res.json({ posts });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
    const db = getDb();
    const users = [...db.users]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({
        ...serializeUser(u),
        postCount: db.items.filter((i) => i.ownerId === u._id).length,
        claimCount: db.claims.filter((c) => c.claimantId === u._id).length,
      }));

    res.json({ users });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const parsed = adminUserUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
    }
    if (req.user!._id === req.params.id) {
      return res.status(400).json({
        error: 'You cannot change your own role or deactivate your own account.',
      });
    }

    const updated = await mutateDb((db) => {
      const user = db.users.find((u) => u._id === req.params.id);
      if (!user) return null;
      if (typeof parsed.data.isActive === 'boolean') user.isActive = parsed.data.isActive;
      if (parsed.data.role) user.role = parsed.data.role;
      user.updatedAt = new Date().toISOString();
      return user;
    });

    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: serializeUser(updated) });
  });

  // Unknown API route fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server error]', err.message);
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] Campus Lost and Found listening on http://localhost:${PORT} (JSON store ready)`);
  });
}

startServer().catch((err) => {
  console.error('[startup fatal]', err);
  process.exit(1);
});
