import bcrypt from 'bcryptjs';
import {
  SAMPLE_SEED_ITEMS,
  formatIsoDateDaysAgo,
  type SeedItemDefinition,
} from './constants.ts';
import { extractKeywords } from './matching.ts';
import { mutateDb, newId, type ItemRecord, type UserRecord } from './store.ts';

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase() || 'admin@campus.edu';
const DEFAULT_ADMIN_PASS = process.env.ADMIN_PASSWORD || 'CampusAdmin2026!';
const SAMPLE_STUDENT_PASSWORD = process.env.SAMPLE_STUDENT_PASSWORD || 'Campus2026!';

const SAMPLE_STUDENTS = [
  {
    name: 'Priya Nair',
    email: 'priya.nair@campus.example',
    registerNumber: 'CS202304',
    phone: '+91 98765 21000',
    department: 'CS',
    year: '4th Year',
  },
  {
    name: 'Arun Kumar',
    email: 'arun.kumar@campus.example',
    registerNumber: 'CS202401',
    phone: '+91 98765 21001',
    department: 'CS',
    year: '3rd Year',
  },
  {
    name: 'Divya S',
    email: 'divya.s@campus.example',
    registerNumber: 'EC202302',
    phone: '+91 98765 21002',
    department: 'EC',
    year: '4th Year',
  },
  {
    name: 'Karthik R',
    email: 'karthik.r@campus.example',
    registerNumber: 'ME202404',
    phone: '+91 98765 21003',
    department: 'ME',
    year: '3rd Year',
  },
  {
    name: 'Meena V',
    email: 'meena.v@campus.example',
    registerNumber: 'AI202305',
    phone: '+91 98765 21004',
    department: 'AI',
    year: '4th Year',
  },
  {
    name: 'Sanjay M',
    email: 'sanjay.m@campus.example',
    registerNumber: 'CE202406',
    phone: '+91 98765 21005',
    department: 'CE',
    year: '3rd Year',
  },
  {
    name: 'Rahul P',
    email: 'rahul.p@campus.example',
    registerNumber: 'IT202307',
    phone: '+91 98765 21006',
    department: 'IT',
    year: '4th Year',
  },
  {
    name: 'Sneha K',
    email: 'sneha.k@campus.example',
    registerNumber: 'EE202408',
    phone: '+91 98765 21007',
    department: 'EE',
    year: '3rd Year',
  },
  {
    name: 'Vignesh T',
    email: 'vignesh.t@campus.example',
    registerNumber: 'CS202309',
    phone: '+91 98765 21008',
    department: 'CS',
    year: '4th Year',
  },
  {
    name: 'Harini R',
    email: 'harini.r@campus.example',
    registerNumber: 'AI202510',
    phone: '+91 98765 21009',
    department: 'AI',
    year: '2nd Year',
  },
  {
    name: 'Mohamed Ali',
    email: 'mohamed.ali@campus.example',
    registerNumber: 'EC202511',
    phone: '+91 98765 21010',
    department: 'EC',
    year: '2nd Year',
  },
  {
    name: 'Lakshmi N',
    email: 'lakshmi.n@campus.example',
    registerNumber: 'ME202512',
    phone: '+91 98765 21011',
    department: 'ME',
    year: '2nd Year',
  },
  {
    name: 'Surya V',
    email: 'surya.v@campus.example',
    registerNumber: 'CE202613',
    phone: '+91 98765 21012',
    department: 'CE',
    year: '1st Year',
  },
  {
    name: 'Anitha J',
    email: 'anitha.j@campus.example',
    registerNumber: 'IT202614',
    phone: '+91 98765 21013',
    department: 'IT',
    year: '1st Year',
  },
  {
    name: 'Deepak S',
    email: 'deepak.s@campus.example',
    registerNumber: 'EE202615',
    phone: '+91 98765 21014',
    department: 'EE',
    year: '1st Year',
  },
  {
    name: 'Keerthana M',
    email: 'keerthana.m@campus.example',
    registerNumber: 'CS202616',
    phone: '+91 98765 21015',
    department: 'CS',
    year: '1st Year',
  },
] as const;

const ADDITIONAL_ITEMS: SeedItemDefinition[] = [
  {
    key: 'arun-found-bottle',
    type: 'found',
    title: 'Blue insulated water bottle',
    category: 'Bottles & Lunchboxes',
    description: 'Blue steel bottle with a black lid, found on a table near the Cafeteria entrance.',
    location: 'Cafeteria',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Arun Kumar',
    ownerEmail: 'arun.kumar@campus.example',
    ownerRegisterNumber: 'CS202401',
    ownerDept: 'CS',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21001',
  },
  {
    key: 'arun-lost-umbrella',
    type: 'lost',
    title: 'Charcoal folding umbrella',
    category: 'Clothing & Accessories',
    description: 'Compact charcoal umbrella misplaced near the Main Library reading rooms.',
    location: 'Main Library',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Arun Kumar',
    ownerEmail: 'arun.kumar@campus.example',
    ownerRegisterNumber: 'CS202401',
    ownerDept: 'CS',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21001',
  },
  {
    key: 'divya-lost-calculator',
    type: 'lost',
    title: 'Scientific calculator with gray case',
    category: 'Electronics',
    description: 'Gray scientific calculator last used in the Science Block tutorial room.',
    location: 'Science Block',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Divya S',
    ownerEmail: 'divya.s@campus.example',
    ownerRegisterNumber: 'EC202302',
    ownerDept: 'EC',
    ownerYear: '3rd Year',
    ownerPhone: '+91 98765 21002',
  },
  {
    key: 'divya-found-notebook',
    type: 'found',
    title: 'Green spiral-bound notebook',
    category: 'Books & Stationery',
    description: 'Green spiral notebook found on a desk after the afternoon lecture.',
    location: 'Lecture Hall A',
    daysAgo: 3,
    status: 'Open',
    ownerName: 'Divya S',
    ownerEmail: 'divya.s@campus.example',
    ownerRegisterNumber: 'EC202302',
    ownerDept: 'EC',
    ownerYear: '3rd Year',
    ownerPhone: '+91 98765 21002',
  },
  {
    key: 'karthik-found-keys',
    type: 'found',
    title: 'Two keys on a red fabric tag',
    category: 'Keys & Lanyards',
    description: 'Two metal keys on a red fabric tag, found beside the Engineering Hall noticeboard.',
    location: 'Engineering Hall',
    daysAgo: 2,
    status: 'Claim Pending',
    ownerName: 'Karthik R',
    ownerEmail: 'karthik.r@campus.example',
    ownerRegisterNumber: 'ME202404',
    ownerDept: 'ME',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21003',
  },
  {
    key: 'karthik-lost-earbuds',
    type: 'lost',
    title: 'White wireless earbuds case',
    category: 'Electronics',
    description: 'White earbuds case misplaced after practice at the Sports Complex.',
    location: 'Sports Complex',
    daysAgo: 4,
    status: 'Open',
    ownerName: 'Karthik R',
    ownerEmail: 'karthik.r@campus.example',
    ownerRegisterNumber: 'ME202404',
    ownerDept: 'ME',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21003',
  },
  {
    key: 'meena-found-manual',
    type: 'found',
    title: 'Organic chemistry lab manual',
    category: 'Books & Stationery',
    description: 'Lab manual found in the Science Block and returned after its owner verified a private marking.',
    location: 'Science Block',
    daysAgo: 5,
    status: 'Returned',
    ownerName: 'Meena V',
    ownerEmail: 'meena.v@campus.example',
    ownerRegisterNumber: 'AI202305',
    ownerDept: 'AI',
    ownerYear: '3rd Year',
    ownerPhone: '+91 98765 21004',
  },
  {
    key: 'meena-lost-wallet',
    type: 'lost',
    title: 'Brown card wallet',
    category: 'ID Cards & Wallets',
    description: 'Small brown card wallet last seen near the Student Union seating area.',
    location: 'Student Union',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Meena V',
    ownerEmail: 'meena.v@campus.example',
    ownerRegisterNumber: 'AI202305',
    ownerDept: 'AI',
    ownerYear: '3rd Year',
    ownerPhone: '+91 98765 21004',
  },
  {
    key: 'sanjay-found-watch',
    type: 'found',
    title: 'Black sports watch',
    category: 'Sports Gear',
    description: 'Black digital sports watch found near the outdoor court entrance.',
    location: 'Sports Complex',
    daysAgo: 2,
    status: 'Claim Pending',
    ownerName: 'Sanjay M',
    ownerEmail: 'sanjay.m@campus.example',
    ownerRegisterNumber: 'CE202406',
    ownerDept: 'CE',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21005',
  },
  {
    key: 'sanjay-lost-charger',
    type: 'lost',
    title: 'USB-C laptop charger',
    category: 'Electronics',
    description: 'Black USB-C laptop charger misplaced in the Computer Lab.',
    location: 'Computer Lab',
    daysAgo: 3,
    status: 'Open',
    ownerName: 'Sanjay M',
    ownerEmail: 'sanjay.m@campus.example',
    ownerRegisterNumber: 'CE202406',
    ownerDept: 'CE',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21005',
  },
  {
    key: 'rahul-found-charger',
    type: 'found',
    title: 'USB-C laptop charger with braided cable',
    category: 'Electronics',
    description: 'Black 65W charger found beside a study table in the Computer Lab.',
    location: 'Computer Lab',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Rahul P',
    ownerEmail: 'rahul.p@campus.example',
    ownerRegisterNumber: 'IT202307',
    ownerDept: 'IT',
    ownerYear: '4th Year',
    ownerPhone: '+91 98765 21006',
  },
  {
    key: 'sneha-lost-id',
    type: 'lost',
    title: 'Blue campus ID card in clear sleeve',
    category: 'ID Cards & Wallets',
    description: 'Campus ID card in a clear sleeve, last seen near the Student Union entrance.',
    location: 'Student Union',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Sneha K',
    ownerEmail: 'sneha.k@campus.example',
    ownerRegisterNumber: 'EE202408',
    ownerDept: 'EE',
    ownerYear: '3rd Year',
    ownerPhone: '+91 98765 21007',
  },
  {
    key: 'vignesh-found-notebook',
    type: 'found',
    title: 'Grid-paper engineering notebook',
    category: 'Books & Stationery',
    description: 'Spiral engineering notebook found on a desk after the afternoon lecture.',
    location: 'Lecture Hall B',
    daysAgo: 3,
    status: 'Open',
    ownerName: 'Vignesh T',
    ownerEmail: 'vignesh.t@campus.example',
    ownerRegisterNumber: 'CS202309',
    ownerDept: 'CS',
    ownerYear: '4th Year',
    ownerPhone: '+91 98765 21008',
  },
  {
    key: 'harini-lost-bottle',
    type: 'lost',
    title: 'Lavender insulated water bottle',
    category: 'Bottles & Lunchboxes',
    description: 'Lavender steel bottle with a loop lid, possibly left near the library study area.',
    location: 'Main Library',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Harini R',
    ownerEmail: 'harini.r@campus.example',
    ownerRegisterNumber: 'AI202510',
    ownerDept: 'AI',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21009',
  },
  {
    key: 'mohamed-found-backpack',
    type: 'found',
    title: 'Olive canvas backpack',
    category: 'Bags & Backpacks',
    description: 'Olive backpack found on a bench outside the Engineering Hall.',
    location: 'Engineering Hall',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Mohamed Ali',
    ownerEmail: 'mohamed.ali@campus.example',
    ownerRegisterNumber: 'EC202511',
    ownerDept: 'EC',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21010',
  },
  {
    key: 'lakshmi-lost-keys',
    type: 'lost',
    title: 'Three hostel keys on a yellow tag',
    category: 'Keys & Lanyards',
    description: 'Three keys attached to a yellow fabric tag, last noticed near North Hostel.',
    location: 'North Hostel',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Lakshmi N',
    ownerEmail: 'lakshmi.n@campus.example',
    ownerRegisterNumber: 'ME202512',
    ownerDept: 'ME',
    ownerYear: '2nd Year',
    ownerPhone: '+91 98765 21011',
  },
  {
    key: 'surya-found-calculator',
    type: 'found',
    title: 'Scientific calculator in a navy pouch',
    category: 'Electronics',
    description: 'Calculator in a soft navy pouch found in the Science Block tutorial room.',
    location: 'Science Block',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Surya V',
    ownerEmail: 'surya.v@campus.example',
    ownerRegisterNumber: 'CE202613',
    ownerDept: 'CE',
    ownerYear: '1st Year',
    ownerPhone: '+91 98765 21012',
  },
  {
    key: 'anitha-lost-umbrella',
    type: 'lost',
    title: 'Compact green umbrella',
    category: 'Clothing & Accessories',
    description: 'Small green folding umbrella misplaced after class in Lecture Hall A.',
    location: 'Lecture Hall A',
    daysAgo: 3,
    status: 'Open',
    ownerName: 'Anitha J',
    ownerEmail: 'anitha.j@campus.example',
    ownerRegisterNumber: 'IT202614',
    ownerDept: 'IT',
    ownerYear: '1st Year',
    ownerPhone: '+91 98765 21013',
  },
  {
    key: 'deepak-found-lunchbox',
    type: 'found',
    title: 'Stainless steel lunchbox',
    category: 'Bottles & Lunchboxes',
    description: 'Two-tier steel lunchbox found on a cafeteria table after lunch.',
    location: 'Cafeteria',
    daysAgo: 2,
    status: 'Open',
    ownerName: 'Deepak S',
    ownerEmail: 'deepak.s@campus.example',
    ownerRegisterNumber: 'EE202615',
    ownerDept: 'EE',
    ownerYear: '1st Year',
    ownerPhone: '+91 98765 21014',
  },
  {
    key: 'keerthana-lost-earbuds',
    type: 'lost',
    title: 'White wireless earbuds case',
    category: 'Electronics',
    description: 'White earbuds case, last used near the auditorium seating area.',
    location: 'Auditorium',
    daysAgo: 1,
    status: 'Open',
    ownerName: 'Keerthana M',
    ownerEmail: 'keerthana.m@campus.example',
    ownerRegisterNumber: 'CS202616',
    ownerDept: 'CS',
    ownerYear: '1st Year',
    ownerPhone: '+91 98765 21015',
  },
];

const SAMPLE_CLAIMS = [
  {
    itemKey: 'arun-found-bottle',
    claimantEmail: 'divya.s@campus.example',
    status: 'Pending' as const,
    hiddenDetail: 'There is a small blue wave sticker on the bottom.',
    message: 'I can verify the bottle in person.',
  },
  {
    itemKey: 'karthik-found-keys',
    claimantEmail: 'meena.v@campus.example',
    status: 'Approved' as const,
    hiddenDetail: 'One key has a tiny triangle stamped near the head.',
    message: 'I can collect it at the security office.',
  },
  {
    itemKey: 'meena-found-manual',
    claimantEmail: 'arun.kumar@campus.example',
    status: 'Approved' as const,
    hiddenDetail: 'My initials are written inside the back cover.',
    message: 'I have verified the manual and collected it.',
  },
  {
    itemKey: 'sanjay-found-watch',
    claimantEmail: 'karthik.r@campus.example',
    status: 'Pending' as const,
    hiddenDetail: 'The underside of the strap has a small white paint spot.',
    message: 'I can meet after my afternoon class.',
  },
  {
    itemKey: 'rahul-found-charger',
    claimantEmail: 'anitha.j@campus.example',
    status: 'Rejected' as const,
    hiddenDetail: 'I can identify the small initials on the plug.',
    message: 'I may have left this in the lab.',
  },
];

function createSeedItem(def: SeedItemDefinition, owner: UserRecord, now: string): ItemRecord {
  const itemDate = formatIsoDateDaysAgo(def.daysAgo);
  const itemCreated = new Date(Date.now() - def.daysAgo * 86400000).toISOString();
  return {
    _id: newId(),
    seedKey: def.key,
    type: def.type,
    title: def.title,
    category: def.category,
    description: def.description,
    location: def.location,
    date: itemDate,
    status: def.status,
    keywords: extractKeywords(def.title, def.description, def.category, def.location),
    imageId: null,
    sampleImageUrl: def.sampleImageUrl ?? null,
    ownerId: owner._id,
    createdAt: itemCreated,
    updatedAt: itemCreated || now,
  };
}

export async function initializeStoreSeed(): Promise<void> {
  const adminHash = await bcrypt.hash(DEFAULT_ADMIN_PASS, 12);
  const legacyStudentHash = await bcrypt.hash(
    `sample-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    10
  );
  const sampleStudentHash = await bcrypt.hash(SAMPLE_STUDENT_PASSWORD, 12);

  await mutateDb((db) => {
    const now = new Date().toISOString();

    let admin = db.users.find((u) => u.email === DEFAULT_ADMIN_EMAIL);
    if (!admin) {
      admin = {
        _id: newId(),
        name: 'Campus Admin',
        email: DEFAULT_ADMIN_EMAIL,
        registerNumber: 'ADMIN-001',
        phone: '',
        department: 'Campus Administration',
        year: 'Staff',
        passwordHash: adminHash,
        role: 'admin',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(admin);
    } else {
      admin.role = 'admin';
      admin.isActive = true;
      admin.updatedAt = now;
    }

    const userByEmail = new Map<string, UserRecord>(
      db.users.map((user) => [user.email.toLowerCase(), user])
    );
    const ensureUser = (
      def: Pick<SeedItemDefinition, 'ownerName' | 'ownerEmail' | 'ownerRegisterNumber' | 'ownerDept' | 'ownerYear' | 'ownerPhone'>,
      passwordHash: string
    ): UserRecord => {
      const email = def.ownerEmail.toLowerCase();
      const existing = userByEmail.get(email);
      if (existing) return existing;

      const registerNumber = def.ownerRegisterNumber.toUpperCase();
      if (db.users.some((user) => user.registerNumber.toUpperCase() === registerNumber)) {
        throw new Error(`Cannot seed ${def.ownerName}: register number ${registerNumber} is already in use.`);
      }

      const created: UserRecord = {
        _id: newId(),
        name: def.ownerName,
        email,
        registerNumber,
        phone: def.ownerPhone,
        department: def.ownerDept,
        year: def.ownerYear,
        passwordHash,
        role: 'student',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(created);
      userByEmail.set(email, created);
      return created;
    };

    for (const student of SAMPLE_STUDENTS) {
      ensureUser(
        {
          ownerName: student.name,
          ownerEmail: student.email,
          ownerRegisterNumber: student.registerNumber,
          ownerDept: student.department,
          ownerYear: student.year,
          ownerPhone: student.phone,
        },
        sampleStudentHash
      );
    }
    for (const def of SAMPLE_SEED_ITEMS) ensureUser(def, legacyStudentHash);

    if (db.seedVersion !== 2) {
      for (const student of SAMPLE_STUDENTS) {
        const user = userByEmail.get(student.email);
        if (!user) continue;
        user.name = student.name;
        user.registerNumber = student.registerNumber;
        user.phone = student.phone;
        user.department = student.department;
        user.year = student.year;
        user.passwordHash = sampleStudentHash;
        user.updatedAt = now;
      }
      admin.passwordHash = adminHash;
      admin.updatedAt = now;
      db.seedVersion = 2;
    }

    const ensureItem = (def: SeedItemDefinition): ItemRecord => {
      const existing = db.items.find((item) => item.seedKey === def.key);
      if (existing) return existing;
      const owner = userByEmail.get(def.ownerEmail.toLowerCase());
      if (!owner) throw new Error(`Cannot seed ${def.key}: owner account is missing.`);
      const item = createSeedItem(def, owner, now);
      db.items.push(item);
      return item;
    };

    if (db.items.length === 0) {
      for (const def of SAMPLE_SEED_ITEMS) ensureItem(def);
    }
    for (const def of ADDITIONAL_ITEMS) ensureItem(def);

    const itemByKey = new Map(
      db.items.filter((item) => item.seedKey).map((item) => [item.seedKey!, item])
    );
    const ensureClaim = (
      item: ItemRecord,
      claimant: UserRecord,
      status: 'Pending' | 'Approved' | 'Rejected',
      hiddenDetail: string,
      message: string,
      createdAt = now
    ) => {
      if (item.ownerId === claimant._id) {
        throw new Error(`Cannot seed a self-claim for item ${item._id}.`);
      }
      if (db.claims.some((claim) => claim.itemId === item._id && claim.claimantId === claimant._id)) {
        return;
      }

      const claimId = newId();
      db.claims.push({
        _id: claimId,
        itemId: item._id,
        claimantId: claimant._id,
        ownerId: item.ownerId,
        hiddenDetail,
        message,
        status,
        reviewNote: '',
        reviewedBy: status === 'Pending' ? null : admin._id,
        reviewedAt: status === 'Pending' ? null : createdAt,
        createdAt,
        updatedAt: createdAt,
      });

      if (status === 'Pending' && item.status === 'Open') {
        item.status = 'Claim Pending';
        item.updatedAt = createdAt;
      }
      if (status === 'Approved' && item.status === 'Open') {
        item.status = 'Claim Pending';
        item.updatedAt = createdAt;
      }
    };

    const keysFound = itemByKey.get('keys-found');
    const keysLostOwner = SAMPLE_SEED_ITEMS.find((item) => item.key === 'keys-lost');
    const keysClaimant = keysLostOwner
      ? userByEmail.get(keysLostOwner.ownerEmail.toLowerCase())
      : undefined;
    if (keysFound && keysClaimant) {
      ensureClaim(
        keysFound,
        keysClaimant,
        'Pending',
        'One of the brass keys has a tiny green paint mark on the top bow.',
        'I can stop by the Student Union desk after my 2 PM lab.',
        new Date(Date.now() - 12 * 3600000).toISOString()
      );
    }

    for (const def of SAMPLE_CLAIMS) {
      const item = itemByKey.get(def.itemKey);
      const claimant = userByEmail.get(def.claimantEmail);
      if (item && claimant) {
        ensureClaim(item, claimant, def.status, def.hiddenDetail, def.message);
      }
    }

    const pendingClaims = db.claims.filter((claim) => claim.status === 'Pending');
    for (const claim of pendingClaims) {
      const item = db.items.find((entry) => entry._id === claim.itemId);
      if (!item) continue;
      const ensurePendingNotification = (userId: string) => {
        const alreadyNotified = db.notifications.some(
          (notification) =>
            notification.claimId === claim._id &&
            notification.type === 'claim_new' &&
            notification.userId === userId
        );
        if (alreadyNotified) return;
        db.notifications.push({
          _id: newId(),
          userId,
          type: 'claim_new',
          title: `New claim on "${item.title}"`,
          message: `A student submitted verification details for this ${item.type} report.`,
          itemId: item._id,
          claimId: claim._id,
          read: false,
          createdAt: claim.createdAt,
        });
      };
      ensurePendingNotification(item.ownerId);
      for (const user of db.users.filter((entry) => entry.role === 'admin' && entry.isActive)) {
        ensurePendingNotification(user._id);
      }
    }

    const headphonesFound = itemByKey.get('headphones-found');
    const headphonesLost = itemByKey.get('headphones-lost');
    if (headphonesFound && headphonesLost) {
      const hasMatchNotification = db.notifications.some(
        (notification) =>
          notification.type === 'match' &&
          notification.userId === headphonesLost.ownerId &&
          notification.itemId === headphonesFound._id
      );
      if (!hasMatchNotification) {
        db.notifications.push({
          _id: newId(),
          userId: headphonesLost.ownerId,
          type: 'match',
          title: `Possible match for "${headphonesLost.title}"`,
          message: `Found post "${headphonesFound.title}" may be related to this report.`,
          itemId: headphonesFound._id,
          claimId: null,
          read: false,
          createdAt: now,
        });
      }
    }
  });
}
