/**
 * TripKar seed script — realistic, idempotent fixtures for local dev.
 *
 * What it creates (all upserted by their natural keys, so re-runs are safe):
 *   • 1 super-admin, 1 admin
 *   • 10 travelers
 *   • 3 agencies — verified / pending / rejected (with documents)
 *   • 6 packages (4 published, 1 draft, 1 archived)
 *   • 3 bookings (different statuses)
 *   • 12 posts with hashtags + likes + a few comments
 *   • A few follow edges + reviews
 *
 * Default password for every seeded account: `Password@123`.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AgencyDocumentStatus,
  AgencyDocumentType,
  AgencyStatus,
  BookingStatus,
  PackageStatus,
  PostVisibility,
  PrismaClient,
  ReviewTarget,
  Role,
  SubscriptionPlanCode,
  SubscriptionStatus,
  UserStatus,
  WalletOwnerType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const PWD = 'Password@123';

async function main() {
  console.log('🌱 Seeding TripKar — this is idempotent, re-run anytime.');
  const password = await bcrypt.hash(PWD, 10);

  // ─── Subscription plans (4 canonical) ─────────────────────────────────────
  const starter = await upsertPlan(SubscriptionPlanCode.STARTER, {
    name: 'Starter',
    description: 'Small / local agencies starting on TripKar.',
    price: 299,
    durationDays: 30,
    maxActivePackages: 3,
    packageActiveDays: 15,
    packageUploadCooldownHours: 240,
    commissionPercent: 15,
    platformFeeFlat: 0,
    isPublic: true,
  });
  const growth = await upsertPlan(SubscriptionPlanCode.GROWTH, {
    name: 'Growth',
    description: 'Growing travel agencies.',
    price: 999,
    durationDays: 30,
    maxActivePackages: 15,
    packageActiveDays: 30,
    packageUploadCooldownHours: 48,
    commissionPercent: 12,
    platformFeeFlat: 0,
    isPublic: true,
  });
  const professional = await upsertPlan(SubscriptionPlanCode.PROFESSIONAL, {
    name: 'Professional',
    description: 'Large tourism agencies — featured listings + priority support.',
    price: 2999,
    durationDays: 30,
    maxActivePackages: -1,
    packageActiveDays: 60,
    packageUploadCooldownHours: 0,
    commissionPercent: 8,
    platformFeeFlat: 0,
    isPublic: true,
  });
  const enterprise = await upsertPlan(SubscriptionPlanCode.ENTERPRISE, {
    name: 'Enterprise / Verified Partner',
    description: 'Custom pricing + dedicated account manager. Contact sales.',
    price: 0,
    durationDays: 30,
    maxActivePackages: -1,
    packageActiveDays: 90,
    packageUploadCooldownHours: 0,
    commissionPercent: 5,
    platformFeeFlat: 0,
    isPublic: false,
  });
  console.log(`✅ Plans: ${[starter, growth, professional, enterprise].map((p) => p.code).join(', ')}`);

  // ─── Admins ───────────────────────────────────────────────────────────────
  const superAdmin = await upsertUser({
    email: 'superadmin@tripkar.local',
    password,
    firstName: 'Super',
    lastName: 'Admin',
    role: Role.SUPER_ADMIN,
  });
  const admin = await upsertUser({
    email: 'admin@tripkar.local',
    password,
    firstName: 'Asha',
    lastName: 'Reviewer',
    role: Role.ADMIN,
  });
  console.log(`✅ Admins: ${superAdmin.email}, ${admin.email}`);

  // ─── Travelers ────────────────────────────────────────────────────────────
  const travelers = await Promise.all(
    [
      ['rohan@tripkar.local', 'Rohan', 'Kapoor', 'rohan'],
      ['ananya@tripkar.local', 'Ananya', 'Iyer', 'ananya'],
      ['vikram@tripkar.local', 'Vikram', 'Singh', 'vikram'],
      ['meera@tripkar.local', 'Meera', 'Nair', 'meera'],
      ['arjun@tripkar.local', 'Arjun', 'Patel', 'arjun'],
      ['sara@tripkar.local', 'Sara', 'Desai', 'sara'],
      ['kabir@tripkar.local', 'Kabir', 'Rao', 'kabir'],
      ['nisha@tripkar.local', 'Nisha', 'Joshi', 'nisha'],
      ['dev@tripkar.local', 'Dev', 'Mehta', 'dev'],
      ['priya@tripkar.local', 'Priya', 'Kulkarni', 'priya'],
    ].map(([email, firstName, lastName, username]) =>
      upsertUser({
        email,
        password,
        firstName,
        lastName,
        username,
        role: Role.TRAVELER,
        bio: `${firstName} loves exploring new places and sharing trip stories.`,
        location: 'India',
      }),
    ),
  );
  console.log(`✅ Travelers: ${travelers.length}`);

  // ─── Agency owners + agencies ─────────────────────────────────────────────
  const himalayanOwner = await upsertUser({
    email: 'himalayan@tripkar.local',
    password,
    firstName: 'Tenzin',
    lastName: 'Wangchuk',
    role: Role.AGENCY,
  });
  const goaOwner = await upsertUser({
    email: 'goa@tripkar.local',
    password,
    firstName: 'Joaquim',
    lastName: 'Fernandes',
    role: Role.AGENCY,
  });
  const desertOwner = await upsertUser({
    email: 'desert@tripkar.local',
    password,
    firstName: 'Pratap',
    lastName: 'Singh',
    role: Role.AGENCY,
  });

  const himalayan = await upsertAgency(himalayanOwner.id, {
    name: 'Himalayan Trails Co.',
    slug: 'himalayan-trails-co',
    description: 'Curated Himalayan treks and high-altitude expeditions since 2014.',
    contactEmail: 'contact@himalayantrails.in',
    contactPhone: '+919812345678',
    city: 'Manali',
    state: 'Himachal Pradesh',
    country: 'India',
    status: AgencyStatus.VERIFIED,
  });
  const goa = await upsertAgency(goaOwner.id, {
    name: 'Coastline Goa Tours',
    slug: 'coastline-goa-tours',
    description: 'Hidden beaches, sunset cruises, and Portuguese-quarter walks.',
    contactEmail: 'hello@coastlinegoa.in',
    contactPhone: '+919876543210',
    city: 'Panaji',
    state: 'Goa',
    country: 'India',
    status: AgencyStatus.PENDING_VERIFICATION,
  });
  const desert = await upsertAgency(desertOwner.id, {
    name: 'Desert Wind Holidays',
    slug: 'desert-wind-holidays',
    description: 'Camel safaris, dune camping, and Rajasthani folk evenings.',
    contactEmail: 'desk@desertwind.in',
    contactPhone: '+919900112233',
    city: 'Jaisalmer',
    state: 'Rajasthan',
    country: 'India',
    status: AgencyStatus.REJECTED,
  });
  console.log(`✅ Agencies: ${himalayan.slug}, ${goa.slug}, ${desert.slug}`);

  // ─── Subscriptions for the verified agency ────────────────────────────────
  // himalayan is on the Growth plan with a fresh expiry; goa + desert have no
  // active subscription so the publish guard refuses uploads until they pick one.
  await upsertActiveSubscription(himalayan.id, growth.id);
  console.log(`✅ Subscription: ${himalayan.name} → ${growth.code}`);

  // ─── Wallets (idempotent) ─────────────────────────────────────────────────
  // Pre-fund wallets so the dashboards have something to render. The platform
  // wallet seeds itself at first WalletService boot — this just front-loads it.
  await upsertWallet(WalletOwnerType.AGENCY, himalayan.id, 12500);
  await upsertWallet(WalletOwnerType.USER, travelers[0].id, 500);
  await upsertWallet(WalletOwnerType.PLATFORM, 'platform', 4250);
  console.log('✅ Wallets seeded.');

  // ─── Agency documents ────────────────────────────────────────────────────
  // himalayan: every required doc APPROVED → VERIFIED
  await upsertDocument(himalayan.id, AgencyDocumentType.PAN, AgencyDocumentStatus.APPROVED);
  await upsertDocument(
    himalayan.id,
    AgencyDocumentType.BUSINESS_REGISTRATION,
    AgencyDocumentStatus.APPROVED,
  );
  await upsertDocument(himalayan.id, AgencyDocumentType.BANK_PROOF, AgencyDocumentStatus.APPROVED);
  // goa: docs uploaded, awaiting review
  await upsertDocument(goa.id, AgencyDocumentType.PAN, AgencyDocumentStatus.PENDING_REVIEW);
  await upsertDocument(
    goa.id,
    AgencyDocumentType.BUSINESS_REGISTRATION,
    AgencyDocumentStatus.PENDING_REVIEW,
  );
  // desert: rejected with notes
  await upsertDocument(
    desert.id,
    AgencyDocumentType.PAN,
    AgencyDocumentStatus.REJECTED,
    'PAN scan unreadable — please re-upload at higher resolution.',
  );

  // ─── Packages (only verified agency can publish; the others stay DRAFT) ──
  const pkgLeh = await upsertPackage(himalayan.id, {
    title: 'Leh-Ladakh High Altitude — 7D / 6N',
    slug: 'leh-ladakh-7d',
    summary: 'Pangong, Nubra, Khardung La and Magnetic Hill across a week.',
    description:
      'A week-long Himalayan immersion: arrival acclimatisation in Leh, Pangong sunrise, Nubra dunes, Khardung La pass, monastery hops in Hemis and Thiksey.',
    price: 28999,
    durationDays: 7,
    destinations: ['Leh', 'Pangong', 'Nubra', 'Khardung La'],
    inclusions: ['Hotel', 'Breakfast & dinner', 'All transfers', 'Inner-line permits'],
    exclusions: ['Flights', 'Personal expenses', 'Travel insurance'],
    status: PackageStatus.PUBLISHED,
  });
  const pkgManali = await upsertPackage(himalayan.id, {
    title: 'Manali-Spiti Loop — 5D / 4N',
    slug: 'manali-spiti-5d',
    summary: 'High-octane bike-friendly loop through Spiti Valley.',
    description:
      'Manali → Kaza via Rohtang and Kunzum, Key Monastery, Chandratal, return via Atal Tunnel.',
    price: 18499,
    durationDays: 5,
    destinations: ['Manali', 'Kaza', 'Chandratal'],
    inclusions: ['Stay', 'Breakfast', 'Backup vehicle support'],
    exclusions: ['Bike rental', 'Fuel'],
    status: PackageStatus.PUBLISHED,
  });
  const pkgKedarnath = await upsertPackage(himalayan.id, {
    title: 'Kedarnath Yatra — 4D / 3N',
    slug: 'kedarnath-yatra-4d',
    summary: 'Rishikesh start, helicopter assist available.',
    description:
      'Rishikesh → Sonprayag → Gaurikund → Kedarnath darshan with optional heli return.',
    price: 14999,
    durationDays: 4,
    destinations: ['Rishikesh', 'Sonprayag', 'Kedarnath'],
    inclusions: ['Stays', 'Vegetarian meals', 'Local guide'],
    exclusions: ['Helicopter charges', 'Pony hire'],
    status: PackageStatus.PUBLISHED,
  });
  const pkgGoaWinter = await upsertPackage(himalayan.id, {
    title: 'Goa Beach Escape — 3D / 2N',
    slug: 'goa-beach-3d',
    summary: 'North Goa, sunset cruise, hopper-bike included.',
    description:
      'Calangute base, Anjuna sunset, Vagator dolphin trip, scooter included for self-explore.',
    price: 8499,
    durationDays: 3,
    destinations: ['Calangute', 'Anjuna', 'Vagator'],
    inclusions: ['Beachside stay', 'Breakfast', 'Scooter'],
    exclusions: ['Flights', 'Water sports'],
    status: PackageStatus.PUBLISHED,
  });
  const pkgDraft = await upsertPackage(himalayan.id, {
    title: 'Bhutan Cultural Trail — 6D / 5N (Coming Soon)',
    slug: 'bhutan-trail-6d',
    summary: 'Paro, Thimphu, Punakha — draft itinerary.',
    description: 'Draft itinerary; awaiting Tourism Council approvals.',
    price: 39999,
    durationDays: 6,
    destinations: ['Paro', 'Thimphu', 'Punakha'],
    inclusions: ['Stays'],
    exclusions: ['Flights'],
    status: PackageStatus.DRAFT,
  });
  const pkgArchived = await upsertPackage(himalayan.id, {
    title: 'Sikkim Monsoon — 4D / 3N',
    slug: 'sikkim-monsoon-4d',
    summary: 'Discontinued for the 2026 season.',
    description: 'Gangtok base, Tsomgo Lake, Rumtek monastery.',
    price: 12499,
    durationDays: 4,
    destinations: ['Gangtok', 'Tsomgo'],
    inclusions: ['Stay', 'Local transport'],
    exclusions: ['Flights'],
    status: PackageStatus.ARCHIVED,
  });
  console.log(
    `✅ Packages: ${[pkgLeh, pkgManali, pkgKedarnath, pkgGoaWinter, pkgDraft, pkgArchived]
      .map((p) => p.slug)
      .join(', ')}`,
  );

  // ─── Bookings (idempotent by reference) ──────────────────────────────────
  const totalLeh = (Number(pkgLeh.price) * 2).toString();
  const totalManali = Number(pkgManali.price).toString();
  const totalGoa = (Number(pkgGoaWinter.price) * 4).toString();
  await upsertBooking('TRP-SEED01', {
    packageId: pkgLeh.id,
    travelerId: travelers[0].id,
    status: BookingStatus.CONFIRMED,
    travelDate: new Date('2026-08-15'),
    groupSize: 2,
    totalAmount: totalLeh,
    notes: 'Honeymoon trip — request quieter rooms.',
  });
  await upsertBooking('TRP-SEED02', {
    packageId: pkgManali.id,
    travelerId: travelers[2].id,
    status: BookingStatus.PENDING,
    travelDate: new Date('2026-09-02'),
    groupSize: 1,
    totalAmount: totalManali,
    notes: 'Riding own Royal Enfield, need backup support only.',
  });
  await upsertBooking('TRP-SEED03', {
    packageId: pkgGoaWinter.id,
    travelerId: travelers[3].id,
    status: BookingStatus.COMPLETED,
    travelDate: new Date('2026-03-20'),
    groupSize: 4,
    totalAmount: totalGoa,
  });
  console.log('✅ Bookings: 3');

  // ─── Posts (12) with hashtags + likes ────────────────────────────────────
  const posts = await Promise.all([
    upsertPost(travelers[0].id, 'leh-pangong-1', {
      content:
        'Sunrise at Pangong, -4°C and zero regret. Tea hits different at 14,000 ft. #LehLadakh #Sunrise',
      location: 'Pangong, Ladakh',
      hashtags: ['lehladakh', 'sunrise'],
    }),
    upsertPost(travelers[1].id, 'spiti-chandratal-1', {
      content:
        'Chandratal under a full moon — felt like another planet. #Spiti #Chandratal #SoloTravel',
      location: 'Chandratal, Spiti',
      hashtags: ['spiti', 'chandratal', 'solotravel'],
    }),
    upsertPost(travelers[2].id, 'kedar-yatra-1', {
      content:
        'Made it to Kedarnath. The walk up is hard, the return is harder, the silence at the top is worth all of it.',
      location: 'Kedarnath',
      hashtags: ['kedarnath', 'yatra'],
    }),
    upsertPost(travelers[3].id, 'goa-anjuna-1', {
      content:
        'Anjuna sunset > any filter. #Goa #BeachLife',
      location: 'Anjuna, Goa',
      hashtags: ['goa', 'beachlife'],
    }),
    upsertPost(travelers[4].id, 'manali-rohtang-1', {
      content:
        'First snow of the season at Rohtang. Indeed worth the early-morning start. #Manali',
      location: 'Rohtang Pass',
      hashtags: ['manali'],
    }),
    upsertPost(travelers[5].id, 'rishikesh-raft-1', {
      content:
        'Rafting the Ganga — class III rapids, full body workout, solid breakfast after. #Rishikesh',
      location: 'Rishikesh',
      hashtags: ['rishikesh'],
    }),
    upsertPost(travelers[6].id, 'jaisalmer-dune-1', {
      content:
        'Camel safari + dune camping. Stargazing here ruins city skies for you. #Rajasthan #Jaisalmer',
      location: 'Jaisalmer',
      hashtags: ['rajasthan', 'jaisalmer'],
    }),
    upsertPost(travelers[7].id, 'sikkim-tsomgo-1', {
      content:
        'Tsomgo Lake in October — bluer than any photo can show. #Sikkim',
      location: 'Tsomgo Lake',
      hashtags: ['sikkim'],
    }),
    upsertPost(travelers[0].id, 'leh-monastery-1', {
      content:
        'Hemis Monastery is now my favourite monastery in the country. The murals tell stories. #Ladakh',
      location: 'Hemis',
      hashtags: ['ladakh'],
    }),
    upsertPost(travelers[1].id, 'mumbai-darshan-1', {
      content:
        'Local rules of Mumbai Darshan: never carry too much, never refuse vada pav. #Mumbai #FoodTrails',
      location: 'Mumbai',
      hashtags: ['mumbai', 'foodtrails'],
    }),
    upsertPost(travelers[8].id, 'meghalaya-cherra-1', {
      content:
        'Living root bridges in Meghalaya — they take 25 years to grow. Engineering, but slow. #Meghalaya',
      location: 'Cherrapunji',
      hashtags: ['meghalaya'],
    }),
    upsertPost(travelers[9].id, 'kashmir-dal-1', {
      content:
        'Shikara at sunrise on Dal Lake. Quiet, gold, and a bit of mist. #Kashmir #Srinagar',
      location: 'Srinagar',
      hashtags: ['kashmir', 'srinagar'],
    }),
  ]);

  // Likes — every traveler likes a couple of posts (skip own).
  for (const t of travelers) {
    for (const p of posts.slice(0, 4)) {
      if (p.authorId === t.id) continue;
      await prisma.like
        .upsert({
          where: { postId_userId: { postId: p.id, userId: t.id } },
          create: { postId: p.id, userId: t.id },
          update: {},
        })
        .catch(() => undefined);
    }
  }
  await syncLikeCounts(posts.map((p) => p.id));

  // A handful of comments
  await upsertComment(posts[0].id, travelers[2].id, 'rohan-pangong-c1', 'Stunning shot — which lens?');
  await upsertComment(posts[0].id, travelers[3].id, 'rohan-pangong-c2', 'Adding this to my bucket list.');
  await upsertComment(posts[3].id, travelers[1].id, 'goa-anjuna-c1', 'Heading there next month — any tips?');

  // ─── Follows ─────────────────────────────────────────────────────────────
  await Promise.all(
    [
      [travelers[0].id, travelers[1].id],
      [travelers[0].id, travelers[2].id],
      [travelers[1].id, travelers[0].id],
      [travelers[2].id, travelers[1].id],
      [travelers[3].id, travelers[0].id],
      [travelers[4].id, travelers[1].id],
    ].map(([followerId, followingId]) =>
      prisma.follow
        .upsert({
          where: { followerId_followingId: { followerId, followingId } },
          create: { followerId, followingId },
          update: {},
        })
        .catch(() => undefined),
    ),
  );

  // ─── Reviews (with rating snapshot sync) ─────────────────────────────────
  await upsertReview(travelers[0].id, ReviewTarget.PACKAGE, pkgLeh.id, 5, 'Once-in-a-lifetime', 'Pangong sunrise alone was worth the trip. Ops were tight, guide was great.');
  await upsertReview(travelers[3].id, ReviewTarget.PACKAGE, pkgGoaWinter.id, 4, 'Lovely', 'Solid base, scooter was a nice touch. Could have done with one more half-day excursion.');
  await upsertReview(travelers[1].id, ReviewTarget.AGENCY, himalayan.id, 5, 'Reliable', 'Two trips in, both flawless. Would recommend.');

  await syncRatingSnapshot(ReviewTarget.PACKAGE, pkgLeh.id);
  await syncRatingSnapshot(ReviewTarget.PACKAGE, pkgGoaWinter.id);
  await syncRatingSnapshot(ReviewTarget.AGENCY, himalayan.id);

  console.log('✅ Posts, likes, comments, follows, reviews seeded.');
  console.log(`\n🎉 Seed complete. Default password for every account: ${PWD}\n`);
}

// ─── Helpers ───────────────────────────────────────────────────────────────

interface UserSeed {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username?: string;
  role: Role;
  bio?: string;
  location?: string;
}

async function upsertUser(input: UserSeed) {
  return prisma.user.upsert({
    where: { email: input.email },
    update: {
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      bio: input.bio,
      location: input.location,
    },
    create: {
      email: input.email,
      password: input.password,
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      role: input.role,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      bio: input.bio,
      location: input.location,
    },
  });
}

async function upsertAgency(
  ownerId: string,
  input: {
    name: string;
    slug: string;
    description: string;
    contactEmail: string;
    contactPhone: string;
    city: string;
    state: string;
    country: string;
    status: AgencyStatus;
  },
) {
  return prisma.agency.upsert({
    where: { ownerId },
    update: {
      name: input.name,
      description: input.description,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      city: input.city,
      state: input.state,
      country: input.country,
      status: input.status,
    },
    create: { ownerId, ...input },
  });
}

async function upsertDocument(
  agencyId: string,
  type: AgencyDocumentType,
  status: AgencyDocumentStatus,
  reviewerNotes?: string,
) {
  return prisma.agencyDocument.upsert({
    where: { agencyId_type: { agencyId, type } },
    create: {
      agencyId,
      type,
      fileUrl: `https://placehold.co/600x400?text=${type}`,
      status,
      reviewerNotes: reviewerNotes ?? null,
      reviewedAt: status === AgencyDocumentStatus.PENDING_REVIEW ? null : new Date(),
    },
    update: { status, reviewerNotes: reviewerNotes ?? null },
  });
}

async function upsertPackage(
  agencyId: string,
  input: {
    title: string;
    slug: string;
    summary: string;
    description: string;
    price: number;
    durationDays: number;
    destinations: string[];
    inclusions: string[];
    exclusions: string[];
    status: PackageStatus;
  },
) {
  return prisma.package.upsert({
    where: { slug: input.slug },
    update: {
      title: input.title,
      summary: input.summary,
      description: input.description,
      price: input.price,
      durationDays: input.durationDays,
      destinations: input.destinations,
      inclusions: input.inclusions,
      exclusions: input.exclusions,
      status: input.status,
    },
    create: {
      agencyId,
      ...input,
      maxGroupSize: 20,
      images: [`https://placehold.co/1200x675?text=${encodeURIComponent(input.title)}`],
    },
  });
}

async function upsertBooking(
  reference: string,
  input: {
    packageId: string;
    travelerId: string;
    status: BookingStatus;
    travelDate: Date;
    groupSize: number;
    totalAmount: string;
    notes?: string;
  },
) {
  return prisma.booking.upsert({
    where: { reference },
    create: { reference, currency: 'INR', ...input },
    update: { status: input.status, notes: input.notes },
  });
}

async function upsertPost(
  authorId: string,
  uniqueMarker: string,
  input: { content: string; location: string; hashtags: string[] },
) {
  // Posts have no natural unique key; we tag the content with `uniqueMarker`
  // so re-runs collapse onto the same row.
  const tagged = `${input.content}\n<seed:${uniqueMarker}>`;
  const existing = await prisma.post.findFirst({
    where: { authorId, content: tagged },
  });
  if (existing) return existing;

  return prisma.$transaction(async (tx) => {
    const post = await tx.post.create({
      data: {
        authorId,
        content: tagged,
        location: input.location,
        visibility: PostVisibility.PUBLIC,
        images: [],
      },
    });
    for (const tag of input.hashtags) {
      const hashtag = await tx.hashtag.upsert({
        where: { tag: tag.toLowerCase() },
        create: { tag: tag.toLowerCase() },
        update: {},
      });
      await tx.postHashtag.create({ data: { postId: post.id, hashtagId: hashtag.id } });
    }
    return post;
  });
}

async function upsertComment(
  postId: string,
  authorId: string,
  uniqueMarker: string,
  content: string,
) {
  const tagged = `${content}\n<seed:${uniqueMarker}>`;
  const existing = await prisma.comment.findFirst({
    where: { postId, authorId, content: tagged },
  });
  if (existing) return existing;
  const c = await prisma.comment.create({
    data: { postId, authorId, content: tagged },
  });
  await prisma.post.update({ where: { id: postId }, data: { commentCount: { increment: 1 } } });
  return c;
}

async function upsertReview(
  authorId: string,
  targetType: ReviewTarget,
  targetId: string,
  rating: number,
  title: string,
  content: string,
) {
  const existing = await prisma.review.findFirst({
    where: { authorId, targetType, targetId, deletedAt: null },
  });
  if (existing) {
    return prisma.review.update({
      where: { id: existing.id },
      data: { rating, title, content },
    });
  }
  return prisma.review.create({
    data: { authorId, targetType, targetId, rating, title, content },
  });
}

async function syncLikeCounts(postIds: string[]) {
  for (const id of postIds) {
    const count = await prisma.like.count({ where: { postId: id } });
    await prisma.post.update({ where: { id }, data: { likeCount: count } });
  }
}

async function syncRatingSnapshot(targetType: ReviewTarget, targetId: string) {
  const agg = await prisma.review.aggregate({
    where: { targetType, targetId, deletedAt: null },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const data = {
    ratingAverage: agg._avg.rating ?? 0,
    ratingCount: agg._count._all,
  };
  if (targetType === 'PACKAGE') {
    await prisma.package.update({ where: { id: targetId }, data });
  } else {
    await prisma.agency.update({ where: { id: targetId }, data });
  }
}

// ─── Subscription / wallet helpers ──────────────────────────────────────────

async function upsertPlan(
  code: SubscriptionPlanCode,
  data: {
    name: string;
    description: string;
    price: number;
    durationDays: number;
    maxActivePackages: number;
    packageActiveDays: number;
    packageUploadCooldownHours: number;
    commissionPercent: number;
    platformFeeFlat: number;
    isPublic: boolean;
  },
) {
  return prisma.subscriptionPlan.upsert({
    where: { code },
    create: { code, ...data },
    update: data,
  });
}

async function upsertActiveSubscription(agencyId: string, planId: string) {
  const existing = await prisma.agencySubscription.findFirst({
    where: { agencyId, status: SubscriptionStatus.ACTIVE },
  });
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  if (existing) {
    return prisma.agencySubscription.update({
      where: { id: existing.id },
      data: { planId, expiresAt, status: SubscriptionStatus.ACTIVE },
    });
  }
  return prisma.agencySubscription.create({
    data: {
      agencyId,
      planId,
      status: SubscriptionStatus.ACTIVE,
      startedAt: now,
      expiresAt,
      autoRenew: true,
    },
  });
}

async function upsertWallet(ownerType: WalletOwnerType, ownerId: string, seedBalance = 0) {
  const existing = await prisma.wallet.findFirst({
    where: { ownerType, ownerId, currency: 'INR' },
  });
  if (existing) return existing;
  // Create + insert a single ADJUSTMENT row so the cached balance and the
  // ledger are consistent — the WalletService invariant.
  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.create({ data: { ownerType, ownerId, currency: 'INR' } });
    if (seedBalance > 0) {
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'CREDIT',
          category: 'ADJUSTMENT',
          amount: seedBalance,
          balanceAfter: seedBalance,
          referenceType: 'SEED',
          referenceId: 'initial-balance',
          description: 'Initial balance — seed script.',
        },
      });
      await tx.wallet.update({ where: { id: wallet.id }, data: { balance: seedBalance } });
    }
    return wallet;
  });
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
