const express = require('express');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { Sequelize, DataTypes } = require('sequelize');
const PDFDocument = require('pdfkit');
const { stringify } = require('csv-stringify');
const cors = require('cors');
const { Op } = require('sequelize');
const { launchLocations, launchListings, normalizeSearchText } = require('./data/launch-data');
const PH_MODERATION = require('./assets/js/messaging/messaging-moderation.js');

const app = express();
app.use(cors());
app.use(express.json());

// ── Database Setup (Dual Mode: PostgreSQL for Production/Vercel, SQLite for Local Dev) ──
const isVercel = !!process.env.VERCEL;
const databaseUrl = process.env.DATABASE_URL;

let sequelize;

if (databaseUrl) {
  // Production / Managed PostgreSQL mode
  sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    dialectOptions: {
      ssl: process.env.DB_SSL === 'false' ? false : {
        require: true,
        rejectUnauthorized: false
      }
    },
    pool: {
      max: parseInt(process.env.DB_POOL_MAX, 10) || 5,
      min: 0,
      idle: 10000,
      acquire: 30000
    },
    logging: false
  });
} else if (!isVercel) {
  // Local development fallback to SQLite
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, 'database.sqlite'),
    logging: false
  });
} else {
  // Deployed to Vercel without DATABASE_URL configured yet.
  // Log diagnostic notice and avoid crash on module load so status/health checks can respond.
  console.error('[DATABASE CONFIG NOTICE] DATABASE_URL environment variable is missing on Vercel deployment.');
  sequelize = new Sequelize('postgres://unconfigured:unconfigured@localhost:5432/unconfigured', {
    dialect: 'postgres',
    dialectOptions: { ssl: false },
    pool: { max: 1, min: 0, acquire: 2000 },
    logging: false
  });
}

// Dialect-aware case-insensitive search operator (Op.iLike for PostgreSQL, Op.like for SQLite)
const getLikeOp = () => (sequelize && sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like);

// Finance Models
const TaxProfile = sequelize.define('TaxProfile', {
  partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  legalName: { type: DataTypes.STRING },
  entityType: { type: DataTypes.STRING },
  panMasked: { type: DataTypes.STRING },
  panSecure: { type: DataTypes.STRING },
  panStatus: { type: DataTypes.STRING, defaultValue: 'PENDING' },
  gstin: { type: DataTypes.STRING },
  gstStatus: { type: DataTypes.STRING, defaultValue: 'NOT_PROVIDED' }
});

const Transaction = sequelize.define('Transaction', {
  partnerId: { type: DataTypes.INTEGER, allowNull: false },
  date: { type: DataTypes.DATE },
  bookingId: { type: DataTypes.STRING },
  grossAmount: { type: DataTypes.INTEGER },
  platformFee: { type: DataTypes.INTEGER },
  taxWithheld: { type: DataTypes.INTEGER },
  adjustment: { type: DataTypes.INTEGER },
  netAmount: { type: DataTypes.INTEGER }
});

// Settings Models
const UserProfile = sequelize.define('UserProfile', {
    partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    firstName: { type: DataTypes.STRING },
    lastName: { type: DataTypes.STRING },
    email: { type: DataTypes.STRING },
    phone: { type: DataTypes.STRING },
    emailVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
    phoneVerified: { type: DataTypes.BOOLEAN, defaultValue: false }
});

const PartnerProfile = sequelize.define('PartnerProfile', {
    partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    partnerType: { type: DataTypes.STRING, defaultValue: 'Individual' },
    legalName: { type: DataTypes.STRING },
    displayName: { type: DataTypes.STRING },
    businessType: { type: DataTypes.STRING },
    operatingLocation: { type: DataTypes.STRING }
});

const PayoutAccount = sequelize.define('PayoutAccount', {
    partnerId: { type: DataTypes.INTEGER, allowNull: false },
    bankName: { type: DataTypes.STRING },
    accountNumberSecure: { type: DataTypes.STRING },
    accountNumberMasked: { type: DataTypes.STRING },
    upiId: { type: DataTypes.STRING },
    ifscCode: { type: DataTypes.STRING },
    isPrimary: { type: DataTypes.BOOLEAN, defaultValue: false },
    status: { type: DataTypes.STRING, defaultValue: 'PENDING' }
});

const NotificationPreference = sequelize.define('NotificationPreference', {
    partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    bookingEmail: { type: DataTypes.BOOLEAN, defaultValue: true },
    bookingInApp: { type: DataTypes.BOOLEAN, defaultValue: true },
    payoutEmail: { type: DataTypes.BOOLEAN, defaultValue: true },
    payoutInApp: { type: DataTypes.BOOLEAN, defaultValue: true },
    marketingEmail: { type: DataTypes.BOOLEAN, defaultValue: false }
});

const Listing = sequelize.define('Listing', {
    partnerId: { type: DataTypes.INTEGER, allowNull: false },
    listingId: { type: DataTypes.STRING },
    propertyName: { type: DataTypes.STRING },
    location: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING } // Active, Draft, Paused
});

const Location = sequelize.define('Location', {
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    name: { type: DataTypes.STRING, allowNull: false },
    normalizedName: { type: DataTypes.STRING, allowNull: false },
    type: { type: DataTypes.STRING, allowNull: false },
    city: { type: DataTypes.STRING },
    state: { type: DataTypes.STRING },
    country: { type: DataTypes.STRING, allowNull: false, defaultValue: 'India' },
    latitude: { type: DataTypes.FLOAT, allowNull: false },
    longitude: { type: DataTypes.FLOAT, allowNull: false },
    aliases: { type: DataTypes.TEXT },
    parentSlug: { type: DataTypes.STRING },
    searchPriority: { type: DataTypes.INTEGER, defaultValue: 0 },
    defaultZoom: { type: DataTypes.INTEGER, defaultValue: 12 },
    geocodingSource: { type: DataTypes.STRING, defaultValue: 'seed' },
    locationStatus: { type: DataTypes.STRING, defaultValue: 'ACTIVE' }
});

const Property = sequelize.define('Property', {
    listingId: { type: DataTypes.STRING, allowNull: false, unique: true },
    propertyName: { type: DataTypes.STRING, allowNull: false },
    title: { type: DataTypes.STRING, allowNull: false },
    partnerId: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    city: { type: DataTypes.STRING, allowNull: false },
    state: { type: DataTypes.STRING, allowNull: false },
    locality: { type: DataTypes.STRING, allowNull: false },
    country: { type: DataTypes.STRING, allowNull: false, defaultValue: 'India' },
    locationSlug: { type: DataTypes.STRING, allowNull: false },
    latitude: { type: DataTypes.FLOAT, allowNull: false },
    longitude: { type: DataTypes.FLOAT, allowNull: false },
    nightlyPrice: { type: DataTypes.INTEGER, allowNull: false },
    totalPrice: { type: DataTypes.INTEGER, allowNull: false },
    rating: { type: DataTypes.FLOAT, allowNull: false },
    reviewsCount: { type: DataTypes.INTEGER, allowNull: false },
    details: { type: DataTypes.STRING },
    dates: { type: DataTypes.STRING },
    image: { type: DataTypes.STRING },
    superhost: { type: DataTypes.BOOLEAN, defaultValue: false },
    cancellation: { type: DataTypes.STRING },
    propertyType: { type: DataTypes.STRING },
    amenities: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, defaultValue: 'Active' },
    searchText: { type: DataTypes.TEXT }
});

const ListingPhoto = sequelize.define('ListingPhoto', {
    listingId: { type: DataTypes.STRING, allowNull: false },
    category: { type: DataTypes.STRING, allowNull: false, defaultValue: 'all' },
    section: { type: DataTypes.STRING, allowNull: false, defaultValue: 'All photos' },
    url: { type: DataTypes.TEXT, allowNull: false },
    altText: { type: DataTypes.STRING },
    sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isCover: { type: DataTypes.BOOLEAN, defaultValue: false },
    visible: { type: DataTypes.BOOLEAN, defaultValue: true }
});

const ListingAvailability = sequelize.define('ListingAvailability', {
    listingId: { type: DataTypes.STRING, allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'available' },
    price: { type: DataTypes.INTEGER },
    minStay: { type: DataTypes.INTEGER, defaultValue: 1 },
    maxStay: { type: DataTypes.INTEGER, defaultValue: 365 }
});

const Booking = sequelize.define('Booking', {
    orderId: { type: DataTypes.STRING, allowNull: false, unique: true },
    bookingId: { type: DataTypes.STRING, allowNull: false, unique: true },
    guestId: { type: DataTypes.STRING, allowNull: false },
    guestName: { type: DataTypes.STRING },
    guestEmail: { type: DataTypes.STRING },
    partnerId: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    listingId: { type: DataTypes.STRING, allowNull: false },
    listingName: { type: DataTypes.STRING, allowNull: false },
    listingLocation: { type: DataTypes.STRING, allowNull: false },
    checkIn: { type: DataTypes.DATEONLY, allowNull: false },
    checkOut: { type: DataTypes.DATEONLY, allowNull: false },
    guestCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    guestDetails: { type: DataTypes.TEXT },
    paymentStatus: { type: DataTypes.STRING, allowNull: false, defaultValue: 'paid' },
    bookingStatus: { type: DataTypes.STRING, allowNull: false, defaultValue: 'confirmed' },
    currency: { type: DataTypes.STRING, allowNull: false, defaultValue: 'INR' },
    baseAmount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    serviceFee: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    taxes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    discount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    totalAmount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    paymentMethod: { type: DataTypes.STRING },
    paymentReference: { type: DataTypes.STRING },
    cancellationDate: { type: DataTypes.DATE },
    cancellationReason: { type: DataTypes.STRING },
    refundStatus: { type: DataTypes.STRING, defaultValue: 'not_applicable' },
    reviewStatus: { type: DataTypes.STRING, defaultValue: 'pending' }
});

const Review = sequelize.define('Review', {
    bookingId: { type: DataTypes.STRING, allowNull: false, unique: true },
    guestId: { type: DataTypes.STRING, allowNull: false },
    partnerId: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    listingId: { type: DataTypes.STRING, allowNull: false },
    rating: { type: DataTypes.FLOAT, allowNull: false },
    cleanliness: { type: DataTypes.FLOAT },
    accuracy: { type: DataTypes.FLOAT },
    checkIn: { type: DataTypes.FLOAT },
    communication: { type: DataTypes.FLOAT },
    location: { type: DataTypes.FLOAT },
    value: { type: DataTypes.FLOAT },
    title: { type: DataTypes.STRING },
    body: { type: DataTypes.TEXT },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'published' }
});

const Conversation = sequelize.define('Conversation', {
    conversationId: { type: DataTypes.STRING, allowNull: false, unique: true },
    guestId: { type: DataTypes.STRING, allowNull: false },
    guestName: { type: DataTypes.STRING },
    partnerId: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    partnerName: { type: DataTypes.STRING },
    listingId: { type: DataTypes.STRING, allowNull: false },
    listingName: { type: DataTypes.STRING, allowNull: false },
    listingImage: { type: DataTypes.TEXT },
    bookingId: { type: DataTypes.STRING },
    unreadGuestCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    unreadPartnerCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    status: { type: DataTypes.STRING, defaultValue: 'active' },
    lastMessageAt: { type: DataTypes.DATE }
});

const Message = sequelize.define('Message', {
    messageId: { type: DataTypes.STRING, allowNull: false, unique: true },
    conversationId: { type: DataTypes.STRING, allowNull: false },
    senderId: { type: DataTypes.STRING, allowNull: false },
    senderName: { type: DataTypes.STRING },
    body: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.STRING, defaultValue: 'sent' },
    readAt: { type: DataTypes.DATE },
    createdAtClient: { type: DataTypes.DATE }
});

function normalizeDate(value) {
    return value ? new Date(value).toISOString().slice(0, 10) : null;
}

function dateRange(start, end) {
    const result = [];
    const cursor = new Date(start);
    const target = new Date(end);
    while (cursor < target) {
        result.push(cursor.toISOString().slice(0, 10));
        cursor.setDate(cursor.getDate() + 1);
    }
    return result;
}

function generateOrderId() {
    return `PH-${new Date().getFullYear()}-${Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8).padEnd(8, 'X')}`;
}

function generateBookingId(orderId) {
    return `BK-${orderId.split('-').slice(1).join('-')}`;
}

function roundRating(value) {
    return Math.round((Number(value) || 0) * 10) / 10;
}

function buildPhotoGroupsForProperty(property) {
    const primary = property.image;
    const heroVariants = [
        property.image,
        'https://images.unsplash.com/photo-1572331165267-854da2b10ccc?auto=format&fit=crop&q=80&w=1200',
        'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=1200',
        'https://images.unsplash.com/photo-1583847268964-b28ce8f31586?auto=format&fit=crop&q=80&w=1200',
        'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&q=80&w=1200'
    ].filter(Boolean);

    const grouped = [
        { category: 'all', section: 'All photos', url: heroVariants[0], altText: `${property.title} exterior`, sortOrder: 0, isCover: true },
        { category: 'bedroom', section: 'Bedrooms', url: heroVariants[2], altText: `${property.title} bedroom`, sortOrder: 1 },
        { category: 'living', section: 'Living room', url: heroVariants[1], altText: `${property.title} living area`, sortOrder: 2 },
        { category: 'pool', section: 'Pool', url: heroVariants[0], altText: `${property.title} pool`, sortOrder: 3 },
        { category: 'bathroom', section: 'Bathrooms', url: heroVariants[3], altText: `${property.title} bathroom`, sortOrder: 4 },
        { category: 'outdoor', section: 'Outdoor', url: heroVariants[4], altText: `${property.title} outdoor`, sortOrder: 5 }
    ];

    return grouped.map(item => ({
        listingId: property.listingId,
        visible: true,
        ...item
    }));
}

async function getListingRating(listingId) {
    const reviews = await Review.findAll({ where: { listingId, status: 'published' }, order: [['createdAt', 'DESC']] });
    const completedBookings = await Booking.count({ where: { listingId, bookingStatus: 'completed' } });
    const eligibleReviews = reviews.length;
    const actualAverage = eligibleReviews > 0
        ? reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / eligibleReviews
        : null;
    const displayRating = (completedBookings < 5 || eligibleReviews < 5)
        ? 4.0
        : roundRating(actualAverage || 0);

    // Hydrate each review with guestName from the seeded/stored booking record
    const hydrated = await Promise.all(reviews.map(async (review) => {
        const raw = review.toJSON();
        const booking = await Booking.findOne({ where: { bookingId: raw.bookingId } });
        if (booking && booking.guestName) {
            raw.guestName = booking.guestName;
        } else if (raw.title && raw.title !== 'Guest review' && raw.title.trim() !== '') {
            raw.guestName = raw.title;
        } else {
            // Derive a friendly display name from guestId: "guest-priya-sharma" → "Priya S."
            const parts = (raw.guestId || '').replace(/^guest-/, '').split('-');
            const first = parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : 'Verified Guest';
            const last  = parts[1] ? parts[1].charAt(0).toUpperCase() + '.' : '';
            raw.guestName = last ? `${first} ${last}` : first;
        }
        return raw;
    }));

    return {
        displayRating,
        actualAverage: actualAverage ? roundRating(actualAverage) : null,
        reviewCount: eligibleReviews,
        completedBookingCount: completedBookings,
        isMatureRating: completedBookings >= 5 && eligibleReviews >= 5,
        reviews: hydrated
    };
}

function serializeBooking(booking) {
    if (!booking) return null;
    return booking.toJSON ? booking.toJSON() : booking;
}

function serializeConversation(conversation) {
    if (!conversation) return null;
    return conversation.toJSON ? conversation.toJSON() : conversation;
}

function serializeReview(review) {
    if (!review) return null;
    return review.toJSON ? review.toJSON() : review;
}

const launchTrips = [
    {
        id: 'trip-ph-90021',
        listingId: 'PH-LST-HYD-001',
        title: 'The Azure Infinity Pool Villa',
        image: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&q=80&w=1200',
        location: 'Jubilee Hills, Hyderabad',
        checkIn: '2026-08-24',
        checkOut: '2026-08-26',
        guests: '2 adults',
        status: 'upcoming',
        totalAmount: 9450
    },
    {
        id: 'trip-ph-90009',
        listingId: 'PH-LST-HYD-002',
        title: 'Royal Falaknuma Luxury Estate',
        image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=1200',
        location: 'Banjara Hills, Hyderabad',
        checkIn: '2026-07-20',
        checkOut: '2026-07-22',
        guests: '2 adults',
        status: 'past',
        totalAmount: 22800
    }
];

const launchMessages = [
    {
        id: 'conv-priya-booking',
        propertyId: 'PH-LST-HYD-001',
        propertyTitle: 'The Azure Infinity Pool Villa',
        propertyImage: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&q=80&w=1200',
        hostName: 'Elena',
        lastMessage: 'That\'s perfect! Also, is the pool heated? We\'re coming with a child.',
        unreadCount: 2,
        timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        status: 'confirmed',
        messages: [
            { id: 'm1', sender: 'Priya Sharma', body: 'Hi! We are so excited about our upcoming stay at the Azure Villa.', timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString() },
            { id: 'm2', sender: 'Priya Sharma', body: 'We are arriving around 8 PM. Is late check-in available at the villa?', timestamp: new Date(Date.now() - 1000 * 60 * 110).toISOString() },
            { id: 'm3', sender: 'Elena', body: 'Hello Priya! Yes absolutely — we have a digital key lock. I\'ll send you the access code on the morning of your check-in.', timestamp: new Date(Date.now() - 1000 * 60 * 100).toISOString() },
            { id: 'm4', sender: 'Priya Sharma', body: 'That\'s perfect! Also, is the pool heated? We\'re coming with a child.', timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString() }
        ]
    },
    {
        id: 'conv-ananya-inquiry',
        propertyId: 'PH-LST-HYD-001',
        propertyTitle: 'The Azure Infinity Pool Villa',
        propertyImage: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&q=80&w=1200',
        hostName: 'Elena',
        lastMessage: 'Could you let me know if the property can accommodate a small birthday decoration setup inside?',
        unreadCount: 1,
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        status: 'inquiry',
        messages: [
            { id: 'm5', sender: 'Ananya Iyer', body: 'Hi! I\'m interested in booking the villa for September 5-7 for a family gathering. We\'ll be 4 adults.', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 25).toISOString() },
            { id: 'm6', sender: 'Ananya Iyer', body: 'Could you let me know if the property can accommodate a small birthday decoration setup inside?', timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString() }
        ]
    }
];

function serializeProperty(property) {
    if (!property) return null;
    return {
        id: property.listingId,
        listingId: property.listingId,
        partnerId: property.partnerId,
        title: property.title,
        propertyName: property.propertyName,
        city: property.city,
        state: property.state,
        locality: property.locality,
        country: property.country,
        latitude: property.latitude,
        longitude: property.longitude,
        nightlyPrice: property.nightlyPrice,
        totalPrice: property.totalPrice,
        rating: property.rating,
        reviewsCount: property.reviewsCount,
        details: property.details,
        dates: property.dates,
        image: property.image,
        superhost: property.superhost,
        isElite: Boolean(property.superhost || property.isElite),
        cancellation: property.cancellation,
        propertyType: property.propertyType,
        amenities: Array.isArray(property.amenities) ? property.amenities : JSON.parse(property.amenities || '[]'),
        status: property.status
    };
}

const Session = sequelize.define('Session', {
    id: { type: DataTypes.STRING, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    device: { type: DataTypes.STRING },
    browser: { type: DataTypes.STRING },
    ipAddress: { type: DataTypes.STRING },
    lastActiveAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    expiresAt: { type: DataTypes.DATE }
});

const AccountSecurity = sequelize.define('AccountSecurity', {
    userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    twoFactorEnabled: { type: DataTypes.BOOLEAN, defaultValue: false },
    twoFactorSecret: { type: DataTypes.STRING }
});

// ── Core Users & Admin Session Models (RBAC) ────────────────
const User = sequelize.define('User', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    phone: { type: DataTypes.STRING },
    role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'guest' }, // 'guest' | 'partner' | 'super_admin'
    is_verified_admin: { type: DataTypes.BOOLEAN, defaultValue: false },
    status: { type: DataTypes.STRING, defaultValue: 'active' }, // 'active' | 'suspended' | 'pending'
    passwordHash: { type: DataTypes.STRING },
    avatarUrl: { type: DataTypes.STRING },
    city: { type: DataTypes.STRING },
    country: { type: DataTypes.STRING, defaultValue: 'India' }
});

const AdminSession = sequelize.define('AdminSession', {
    token: { type: DataTypes.STRING, primaryKey: true },
    userId: { type: DataTypes.INTEGER, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    ipAddress: { type: DataTypes.STRING },
    userAgent: { type: DataTypes.STRING }
});

// Password & Company Authentication Helpers
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
    if (!storedHash) return false;
    if (storedHash === password) return true;
    if (storedHash.includes(':')) {
        const [salt, originalHash] = storedHash.split(':');
        const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
        return hash === originalHash;
    }
    return false;
}

function isCompanyEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const lower = email.trim().toLowerCase();
    return lower.endsWith('@pausehour.in') || lower.endsWith('@pausehour.com');
}

// Strict Company-Only RBAC Middleware
async function requireSuperAdmin(req, res, next) {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7).trim()
            : (req.headers['x-admin-token'] || req.query.admin_token);

        if (!token) {
            return res.status(401).json({
                success: false,
                code: 'NO_TOKEN',
                message: 'Authentication required. No company administrator token provided.'
            });
        }

        const session = await AdminSession.findOne({
            where: {
                token,
                expiresAt: { [Op.gt]: new Date() }
            }
        });

        if (!session) {
            return res.status(401).json({
                success: false,
                code: 'INVALID_SESSION',
                message: 'Administrator session expired or invalid. Please sign in again.'
            });
        }

        const user = await User.findByPk(session.userId);
        if (!user) {
            return res.status(401).json({
                success: false,
                code: 'USER_NOT_FOUND',
                message: 'Administrator account not found in database.'
            });
        }

        if (!isCompanyEmail(user.email)) {
            return res.status(403).json({
                success: false,
                code: 'NON_COMPANY_EMAIL',
                message: 'Access denied: Only verified company domain emails (@pausehour.in or @pausehour.com) are permitted.'
            });
        }

        if (user.role !== 'super_admin' || !user.is_verified_admin) {
            return res.status(403).json({
                success: false,
                code: 'INSUFFICIENT_PRIVILEGES',
                message: 'Access denied: Super administrator privileges required. Standard accounts are prohibited.'
            });
        }

        if (user.status !== 'active') {
            return res.status(403).json({
                success: false,
                code: 'ACCOUNT_SUSPENDED',
                message: 'Administrative account is inactive or suspended.'
            });
        }

        req.adminUser = user;
        req.adminSession = session;
        next();
    } catch (err) {
        console.error('[requireSuperAdmin error]', err);
        return res.status(500).json({ success: false, message: 'Internal authorization error.' });
    }
}

// ── Initial Seed Data (Used for Local Dev or Explicit Migrations) ──
async function runInitialSeeds() {
  const pid = 1;
  // Finance Seeds
  await TaxProfile.findOrCreate({
    where: { partnerId: pid },
    defaults: {
      legalName: 'Rahul Varma', entityType: 'Individual',
      panSecure: 'ABCDE1234F', panMasked: 'XXXXX1234F', panStatus: 'VERIFIED',
      gstin: '22AAAAA0000A1Z5', gstStatus: 'VERIFIED'
    }
  });

  try {
      if ((await Transaction.count()) === 0) {
          const transactions = [];
          for(let m=3; m<=5; m++) {
            for(let i=0; i<3; i++) {
                const gross = 10000 + Math.floor(Math.random() * 5000);
                const fee = Math.floor(gross * 0.12);
                const tax = Math.floor(gross * 0.01);
                transactions.push({
                    partnerId: pid, date: new Date(2026, m, 15), bookingId: `B-${1000 + m*10 + i}`,
                    grossAmount: gross, platformFee: fee, taxWithheld: tax, adjustment: 0, netAmount: gross - fee - tax
                });
            }
          }
          await Transaction.bulkCreate(transactions);
      }

      // Settings Seeds
      try {
          await UserProfile.create({
              partnerId: pid, firstName: 'Rahul', lastName: 'Varma', email: 'rahul@example.com',
              phone: '+91 98765 43210', emailVerified: true, phoneVerified: true
          });
          
          await PartnerProfile.create({
              partnerId: pid, partnerType: 'Individual', legalName: 'Rahul Varma',
              displayName: 'Rahul V.', operatingLocation: 'Goa, India'
          });

          await PayoutAccount.create({
              partnerId: pid, bankName: 'HDFC Bank', accountNumberSecure: '0000123456784219',
              accountNumberMasked: 'XXXX XXXX 4219', upiId: 'rahul@hdfcbank', isPrimary: true, status: 'VERIFIED'
          });

          await NotificationPreference.create({ partnerId: pid });
      } catch (err) {
          if (err.name !== 'SequelizeUniqueConstraintError') {
              console.warn('Seed error:', err);
          }
      }

      await Listing.bulkCreate([
          { partnerId: pid, listingId: 'PH-LST-00021', propertyName: 'Azure Infinity Pool Villa', location: 'Goa, India', status: 'Active' },
          { partnerId: pid, listingId: 'PH-LST-00045', propertyName: 'Serene Hills Retreat', location: 'Lonavala, India', status: 'Draft' }
      ]);

      for (const location of launchLocations) {
          try {
              await Location.findOrCreate({
                  where: { slug: location.slug },
                  defaults: {
                      ...location,
                      aliases: JSON.stringify(location.aliases || [])
                  }
              });
          } catch (e) {
              console.warn('Location seed warning for', location.slug, e.message);
          }
      }

      for (const listing of launchListings) {
          try {
              await Property.findOrCreate({
                  where: { listingId: listing.listingId },
                  defaults: {
                      partnerId: pid,
                      ...listing,
                      amenities: JSON.stringify(listing.amenities || []),
                      searchText: normalizeSearchText([
                          listing.propertyName,
                          listing.title,
                          listing.city,
                          listing.state,
                          listing.locality,
                          listing.locationSlug,
                          ...(listing.amenities || [])
                      ].join(' '))
                  }
              });
          } catch (e) {
              console.warn('Property seed warning for', listing.listingId, e.message);
          }
      }

      if ((await ListingPhoto.count()) === 0) {
      const photoRows = [];
      for (const listing of launchListings) {
          buildPhotoGroupsForProperty(listing).forEach(photo => photoRows.push(photo));
      }
      await ListingPhoto.bulkCreate(photoRows);
  }

  if ((await ListingAvailability.count()) === 0) {
      const availabilityRows = [];
      launchListings.forEach(listing => {
          const start = new Date('2026-08-14');
          for (let i = 0; i < 90; i++) {
              const date = new Date(start);
              date.setDate(date.getDate() + i);
              availabilityRows.push({
                  listingId: listing.listingId,
                  date: date.toISOString().slice(0, 10),
                  status: i < 7 ? 'booked' : 'available',
                  price: listing.nightlyPrice,
                  minStay: 1,
                  maxStay: 30
              });
          }
      });
      await ListingAvailability.bulkCreate(availabilityRows);
  }

  if ((await Booking.count()) === 0) {
      const bookingSeeds = [
          {
              orderId: 'PH-2026-AZURE01',
              bookingId: 'BK-AZURE01',
              guestId: 'guest-priya-sharma',
              guestName: 'Priya Sharma',
              guestEmail: 'priya@example.com',
              partnerId: pid,
              listingId: 'PH-LST-HYD-001',
              listingName: 'The Azure Infinity Pool Villa',
              listingLocation: 'Jubilee Hills, Hyderabad',
              checkIn: '2026-08-24',
              checkOut: '2026-08-26',
              guestCount: 2,
              guestDetails: JSON.stringify({ adults: 2 }),
              paymentStatus: 'paid',
              bookingStatus: 'confirmed',
              currency: 'INR',
              baseAmount: 9000,
              serviceFee: 450,
              taxes: 0,
              discount: 0,
              totalAmount: 9450,
              paymentMethod: 'Razorpay',
              paymentReference: 'pay_mock_azure01'
          },
          {
              orderId: 'PH-2026-AZURE02',
              bookingId: 'BK-AZURE02',
              guestId: 'guest-priya-sharma',
              guestName: 'Priya Sharma',
              guestEmail: 'priya@example.com',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              listingName: 'Royal Falaknuma Luxury Estate',
              listingLocation: 'Banjara Hills, Hyderabad',
              checkIn: '2026-07-20',
              checkOut: '2026-07-22',
              guestCount: 2,
              guestDetails: JSON.stringify({ adults: 2 }),
              paymentStatus: 'paid',
              bookingStatus: 'completed',
              currency: 'INR',
              baseAmount: 24000,
              serviceFee: 500,
              taxes: 0,
              discount: 0,
              totalAmount: 24500,
              paymentMethod: 'Razorpay',
              paymentReference: 'pay_mock_azure02'
          }
      ];
      await Booking.bulkCreate(bookingSeeds);
  }

  if ((await Review.count()) === 0) {
      await Review.bulkCreate([
          {
              bookingId: 'BK-AZURE02',
              guestId: 'guest-priya-sharma',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'A flawless stay',
              body: 'The estate was immaculate and the partner was exceptionally responsive.'
          },
          {
              bookingId: 'BK-AZURE02-2',
              guestId: 'guest-ananya-iyer',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Perfect for our family',
              body: 'Everything matched the photos and the location was excellent.'
          },
          {
              bookingId: 'BK-AZURE02-3',
              guestId: 'guest-vikram-rao',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Luxury done right',
              body: 'A premium stay from start to finish.'
          },
          {
              bookingId: 'BK-AZURE02-4',
              guestId: 'guest-sarah-jenkins',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Outstanding hospitality',
              body: 'The space felt truly special and the team was top notch.'
          },
          {
              bookingId: 'BK-AZURE02-5',
              guestId: 'guest-amit-patel',
              partnerId: pid,
              listingId: 'PH-LST-HYD-002',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Worth every rupee',
              body: 'A beautiful space with excellent attention to detail.'
          },
          {
              bookingId: 'BK-AZURE01-2',
              guestId: 'guest-sarah-jenkins',
              partnerId: pid,
              listingId: 'PH-LST-HYD-001',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Dream stay',
              body: 'The pool and the skyline views were incredible.'
          },
          {
              bookingId: 'BK-AZURE01-3',
              guestId: 'guest-ananya-iyer',
              partnerId: pid,
              listingId: 'PH-LST-HYD-001',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Great for families',
              body: 'The house was comfortable and easy to access.'
          },
          {
              bookingId: 'BK-AZURE01-4',
              guestId: 'guest-vikram-rao',
              partnerId: pid,
              listingId: 'PH-LST-HYD-001',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Excellent service',
              body: 'We would happily book again.'
          },
          {
              bookingId: 'BK-AZURE01-5',
              guestId: 'guest-amit-patel',
              partnerId: pid,
              listingId: 'PH-LST-HYD-001',
              rating: 5,
              cleanliness: 5,
              accuracy: 5,
              checkIn: 5,
              communication: 5,
              location: 5,
              value: 5,
              title: 'Fantastic villa',
              body: 'Everything from booking to checkout was smooth.'
          }
      ]);
  }

  if ((await Conversation.count()) === 0) {
      await Conversation.bulkCreate([
          {
              conversationId: 'conv-priya-booking',
              guestId: 'guest-priya-sharma',
              guestName: 'Priya Sharma',
              partnerId: pid,
              partnerName: 'Rahul Varma',
              listingId: 'PH-LST-HYD-001',
              listingName: 'The Azure Infinity Pool Villa',
              listingImage: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&q=80&w=1200',
              bookingId: 'BK-AZURE01',
              unreadGuestCount: 0,
              unreadPartnerCount: 2,
              status: 'active',
              lastMessageAt: new Date(Date.now() - 1000 * 60 * 18)
          }
      ]);

      await Message.bulkCreate([
          {
              messageId: 'm1', conversationId: 'conv-priya-booking', senderId: 'guest-priya-sharma', senderName: 'Priya Sharma', body: 'Hi! We are so excited about our upcoming stay at the Azure Villa.', status: 'read', readAt: new Date(), createdAtClient: new Date(Date.now() - 1000 * 60 * 120)
          },
          {
              messageId: 'm2', conversationId: 'conv-priya-booking', senderId: 'guest-priya-sharma', senderName: 'Priya Sharma', body: 'We are arriving around 8 PM. Is late check-in available at the villa?', status: 'read', readAt: new Date(), createdAtClient: new Date(Date.now() - 1000 * 60 * 110)
          },
          {
              messageId: 'm3', conversationId: 'conv-priya-booking', senderId: 'partner-1', senderName: 'Rahul Varma', body: 'Hello Priya! Yes absolutely — we have a digital key lock. I\'ll send you the access code on the morning of your check-in.', status: 'read', readAt: new Date(), createdAtClient: new Date(Date.now() - 1000 * 60 * 100)
          },
          {
              messageId: 'm4', conversationId: 'conv-priya-booking', senderId: 'guest-priya-sharma', senderName: 'Priya Sharma', body: 'That\'s perfect! Also, is the pool heated? We\'re coming with a child.', status: 'sent', createdAtClient: new Date(Date.now() - 1000 * 60 * 18)
          }
      ]);
  }

  // Security Seeds
  try {
      await AccountSecurity.findOrCreate({
          where: { userId: pid },
          defaults: {
              userId: pid,
              passwordHash: 'hashed_secure_password_123',
              twoFactorEnabled: false
          }
      });
      
      // Create an active session for the seed user
      await Session.findOrCreate({
          where: { id: 'mock-session-token-12345' },
          defaults: {
              id: 'mock-session-token-12345',
              userId: pid,
              device: 'MacBook Pro',
              browser: 'Chrome 125.0',
              ipAddress: '192.168.1.5',
              expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          }
      });
  } catch (secErr) {
      // Ignore existing dev security seeds
  }
  } catch (err) {
      console.error('Seed data already exists or failed:', err);
  }

  // Always refresh the mock dev session expiry so it never blocks local development
  try {
      await Session.upsert({
          id: 'mock-session-token-12345',
          userId: 1,
          device: 'MacBook Pro',
          browser: 'Chrome 125.0',
          ipAddress: '127.0.0.1',
          lastActiveAt: new Date(),
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) // 1 year from startup
      });
      console.log('Dev session refreshed.');
  } catch (sessionErr) {
      console.error('Could not refresh dev session:', sessionErr.message);
  }

  // ── Seed Unified Users & Super Admin ─────────────────────
  try {
      const adminEmail = 'founder@pausehour.in';
      const adminPass = 'PauseHourPRCM@0526';
      
      const [adminUser] = await User.findOrCreate({
          where: { email: adminEmail },
          defaults: {
              name: 'PauseHour Founder',
              email: adminEmail,
              phone: '+91 86883 24518',
              role: 'super_admin',
              is_verified_admin: true,
              status: 'active',
              passwordHash: hashPassword(adminPass),
              city: 'Hyderabad',
              country: 'India'
          }
      });
      
      // Ensure super_admin privileges and credentials are fresh
      adminUser.name = 'PauseHour Founder';
      adminUser.phone = '+91 86883 24518';
      adminUser.role = 'super_admin';
      adminUser.is_verified_admin = true;
      adminUser.status = 'active';
      adminUser.passwordHash = hashPassword(adminPass);
      await adminUser.save();

      // Seed core partners
      const [partner1] = await User.findOrCreate({
          where: { email: 'rahul@example.com' },
          defaults: {
              name: 'Rahul Varma',
              email: 'rahul@example.com',
              phone: '+91 98765 43210',
              role: 'partner',
              is_verified_admin: false,
              status: 'active',
              city: 'Goa',
              country: 'India'
          }
      });

      const [partner2] = await User.findOrCreate({
          where: { email: 'ananya.sen@example.com' },
          defaults: {
              name: 'Ananya Sen',
              email: 'ananya.sen@example.com',
              phone: '+91 98300 12345',
              role: 'partner',
              is_verified_admin: false,
              status: 'active',
              city: 'Kolkata',
              country: 'India'
          }
      });

      // Seed core guests
      await User.findOrCreate({
          where: { email: 'priya@example.com' },
          defaults: {
              name: 'Priya Sharma',
              email: 'priya@example.com',
              phone: '+91 91234 56789',
              role: 'guest',
              is_verified_admin: false,
              status: 'active',
              city: 'Mumbai',
              country: 'India'
          }
      });

      await User.findOrCreate({
          where: { email: 'Ram@gmail.com' },
          defaults: {
              name: 'Ram Singh',
              email: 'Ram@gmail.com',
              phone: '+91 98111 22334',
              role: 'guest',
              is_verified_admin: false,
              status: 'active',
              city: 'Hyderabad',
              country: 'India'
          }
      });

      await User.findOrCreate({
          where: { email: 'alex.morgan@example.com' },
          defaults: {
              name: 'Alex Morgan',
              email: 'alex.morgan@example.com',
              phone: '+91 98222 33445',
              role: 'guest',
              is_verified_admin: false,
              status: 'active',
              city: 'Bengaluru',
              country: 'India'
          }
      });

      await User.findOrCreate({
          where: { email: 'amit.patel@example.com' },
          defaults: {
              name: 'Amit Patel',
              email: 'amit.patel@example.com',
              phone: '+91 97333 44556',
              role: 'guest',
              is_verified_admin: false,
              status: 'active',
              city: 'Ahmedabad',
              country: 'India'
          }
      });

      // Distribute properties: Kolkata to partner2, rest to partner1
      await Property.update({ partnerId: partner2.id }, { where: { city: 'Kolkata' } });
      await Property.update({ partnerId: partner1.id }, { where: { city: { [Op.ne]: 'Kolkata' } } });

      console.log('Unified RBAC Users and Super Admin seeded successfully.');
  } catch (userSeedErr) {
      console.warn('User seed notice:', userSeedErr.message);
  }
}

// ── Database Initialization Management ─────────────────────
let isDbInitialized = false;
let initDbPromise = null;

async function initDatabase(forceSync = false) {
    if (isDbInitialized && !forceSync) return;
    if (initDbPromise) return initDbPromise;

    initDbPromise = (async () => {
        try {
            await sequelize.authenticate();
            console.log(`[Database] Connected successfully via ${sequelize.getDialect()} dialect.`);

            // Local development with SQLite: sync schema and seed dev accounts
            if (!databaseUrl && !isVercel) {
                await sequelize.sync({ alter: false });
                await runInitialSeeds();
            } else if (process.env.AUTO_SYNC_DB === 'true' || forceSync) {
                // Explicitly requested sync for PostgreSQL
                await sequelize.sync();
            }
            isDbInitialized = true;
        } catch (err) {
            console.error('[Database Initialization Notice]:', err.message);
        } finally {
            initDbPromise = null;
        }
    })();

    return initDbPromise;
}

// Automatically initialize database on non-serverless startup
if (!isVercel) {
    initDatabase();
}

// Middleware to ensure DB connection is initialized on incoming requests
app.use(async (req, res, next) => {
    if (!isDbInitialized && databaseUrl) {
        await initDatabase();
    }
    next();
});

// Diagnostic / Health endpoint for Vercel and local environments
app.get('/api/health', async (req, res) => {
    try {
        await sequelize.authenticate();
        res.json({
            status: 'ok',
            database: sequelize.getDialect(),
            connected: true,
            environment: process.env.NODE_ENV || (isVercel ? 'production' : 'development'),
            isVercel: isVercel,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        res.status(503).json({
            status: 'error',
            database: sequelize ? sequelize.getDialect() : 'unknown',
            connected: false,
            message: err.message,
            hint: !databaseUrl && isVercel ? 'Please configure DATABASE_URL in Vercel Project Settings.' : undefined,
            timestamp: new Date().toISOString()
        });
    }
});

function toNumberOrNull(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function normalizeBounds(north, south, east, west) {
    const parsedNorth = toNumberOrNull(north);
    const parsedSouth = toNumberOrNull(south);
    const parsedEast = toNumberOrNull(east);
    const parsedWest = toNumberOrNull(west);

    if ([parsedNorth, parsedSouth, parsedEast, parsedWest].some(value => value === null)) {
        return null;
    }

    if (parsedNorth < parsedSouth) return null;
    if (parsedNorth > 90 || parsedSouth < -90 || parsedEast > 180 || parsedWest < -180) return null;

    return { north: parsedNorth, south: parsedSouth, east: parsedEast, west: parsedWest };
}

function propertyToResult(property) {
    return {
        id: property.listingId,
        listingId: property.listingId,
        title: property.title,
        propertyName: property.propertyName,
        city: property.city,
        state: property.state,
        locality: property.locality,
        country: property.country,
        latitude: property.latitude,
        longitude: property.longitude,
        nightlyPrice: property.nightlyPrice,
        totalPrice: property.totalPrice,
        rating: property.rating,
        reviewsCount: property.reviewsCount,
        details: property.details,
        dates: property.dates,
        image: property.image,
        superhost: property.superhost,
        isElite: Boolean(property.superhost || property.isElite),
        cancellation: property.cancellation,
        propertyType: property.propertyType,
        amenities: Array.isArray(property.amenities) ? property.amenities : JSON.parse(property.amenities || '[]')
    };
}

function scoreLocationMatch(location, query) {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return 0;

    const aliases = Array.isArray(location.aliases) ? location.aliases : JSON.parse(location.aliases || '[]');
    const searchable = [location.name, location.normalizedName, location.city, location.state, ...aliases]
        .filter(Boolean)
        .map(item => normalizeSearchText(item));

    if (searchable.some(item => item === normalizedQuery)) return 1000;
    if (searchable.some(item => item.startsWith(normalizedQuery))) return 900;
    if (searchable.some(item => item.includes(normalizedQuery))) return 800;
    return 0;
}

function scorePropertyMatch(property, query) {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return 0;
    const haystack = normalizeSearchText(property.searchText || [property.title, property.city, property.state, property.locality, property.propertyName].join(' '));
    if (haystack === normalizedQuery) return 1000;
    if (haystack.startsWith(normalizedQuery)) return 900;
    if (haystack.includes(normalizedQuery)) return 700;
    return 0;
}

const COMMON_INDIAN_DESTINATIONS = [
    { slug: 'mumbai', name: 'Mumbai', city: 'Mumbai', state: 'Maharashtra', country: 'India', latitude: 19.0760, longitude: 72.8777, type: 'city', defaultZoom: 12, aliases: ['bombay', 'navimumbai', 'navi mumbai'] },
    { slug: 'delhi', name: 'Delhi', city: 'Delhi', state: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.2090, type: 'city', defaultZoom: 12, aliases: ['new delhi', 'ncr', 'dilli', 'gurugram', 'noida'] },
    { slug: 'bengaluru', name: 'Bengaluru', city: 'Bengaluru', state: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946, type: 'city', defaultZoom: 12, aliases: ['bangalore'] },
    { slug: 'hyderabad', name: 'Hyderabad', city: 'Hyderabad', state: 'Telangana', country: 'India', latitude: 17.3850, longitude: 78.4867, type: 'city', defaultZoom: 12, aliases: ['bhagyanagaram', 'secunderabad'] },
    { slug: 'kolkata', name: 'Kolkata', city: 'Kolkata', state: 'West Bengal', country: 'India', latitude: 22.5726, longitude: 88.3639, type: 'city', defaultZoom: 12, aliases: ['calcutta'] },
    { slug: 'chennai', name: 'Chennai', city: 'Chennai', state: 'Tamil Nadu', country: 'India', latitude: 13.0827, longitude: 80.2707, type: 'city', defaultZoom: 12, aliases: ['madras'] },
    { slug: 'pune', name: 'Pune', city: 'Pune', state: 'Maharashtra', country: 'India', latitude: 18.5204, longitude: 73.8567, type: 'city', defaultZoom: 12, aliases: ['poona'] },
    { slug: 'goa', name: 'Goa', city: 'Goa', state: 'Goa', country: 'India', latitude: 15.2993, longitude: 74.1240, type: 'state', defaultZoom: 11, aliases: ['panaji', 'north goa', 'south goa', 'calangute'] },
    { slug: 'jaipur', name: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', country: 'India', latitude: 26.9124, longitude: 75.7873, type: 'city', defaultZoom: 12, aliases: ['pink city'] },
    { slug: 'ahmedabad', name: 'Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', country: 'India', latitude: 23.0225, longitude: 72.5714, type: 'city', defaultZoom: 12, aliases: ['amdavad'] },
    { slug: 'kochi', name: 'Kochi', city: 'Kochi', state: 'Kerala', country: 'India', latitude: 9.9312, longitude: 76.2673, type: 'city', defaultZoom: 12, aliases: ['cochin'] },
    { slug: 'chandigarh', name: 'Chandigarh', city: 'Chandigarh', state: 'Punjab', country: 'India', latitude: 30.7333, longitude: 76.7794, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'lucknow', name: 'Lucknow', city: 'Lucknow', state: 'Uttar Pradesh', country: 'India', latitude: 26.8467, longitude: 80.9462, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'surat', name: 'Surat', city: 'Surat', state: 'Gujarat', country: 'India', latitude: 21.1702, longitude: 72.8311, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'indore', name: 'Indore', city: 'Indore', state: 'Madhya Pradesh', country: 'India', latitude: 22.7196, longitude: 75.8577, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'bhopal', name: 'Bhopal', city: 'Bhopal', state: 'Madhya Pradesh', country: 'India', latitude: 23.2599, longitude: 77.4126, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'visakhapatnam', name: 'Visakhapatnam', city: 'Visakhapatnam', state: 'Andhra Pradesh', country: 'India', latitude: 17.6868, longitude: 83.2185, type: 'city', defaultZoom: 12, aliases: ['vizag'] },
    { slug: 'patna', name: 'Patna', city: 'Patna', state: 'Bihar', country: 'India', latitude: 25.5941, longitude: 85.1376, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'nagpur', name: 'Nagpur', city: 'Nagpur', state: 'Maharashtra', country: 'India', latitude: 21.1458, longitude: 79.0882, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'agra', name: 'Agra', city: 'Agra', state: 'Uttar Pradesh', country: 'India', latitude: 27.1767, longitude: 78.0081, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'varanasi', name: 'Varanasi', city: 'Varanasi', state: 'Uttar Pradesh', country: 'India', latitude: 25.3176, longitude: 82.9739, type: 'city', defaultZoom: 12, aliases: ['banaras', 'kashi'] },
    { slug: 'srinagar', name: 'Srinagar', city: 'Srinagar', state: 'Jammu and Kashmir', country: 'India', latitude: 34.0837, longitude: 74.7973, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'manali', name: 'Manali', city: 'Manali', state: 'Himachal Pradesh', country: 'India', latitude: 32.2432, longitude: 77.1892, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'shimla', name: 'Shimla', city: 'Shimla', state: 'Himachal Pradesh', country: 'India', latitude: 31.1048, longitude: 77.1734, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'udaipur', name: 'Udaipur', city: 'Udaipur', state: 'Rajasthan', country: 'India', latitude: 24.5854, longitude: 73.7125, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'pondicherry', name: 'Pondicherry', city: 'Pondicherry', state: 'Puducherry', country: 'India', latitude: 11.9416, longitude: 79.8083, type: 'city', defaultZoom: 12, aliases: ['puducherry'] },
    { slug: 'gurgaon', name: 'Gurgaon', city: 'Gurgaon', state: 'Haryana', country: 'India', latitude: 28.4595, longitude: 77.0266, type: 'city', defaultZoom: 12, aliases: ['gurugram'] },
    { slug: 'noida', name: 'Noida', city: 'Noida', state: 'Uttar Pradesh', country: 'India', latitude: 28.5355, longitude: 77.3910, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'dehradun', name: 'Dehradun', city: 'Dehradun', state: 'Uttarakhand', country: 'India', latitude: 30.3165, longitude: 78.0322, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'rishikesh', name: 'Rishikesh', city: 'Rishikesh', state: 'Uttarakhand', country: 'India', latitude: 30.0869, longitude: 78.2676, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'ooty', name: 'Ooty', city: 'Ooty', state: 'Tamil Nadu', country: 'India', latitude: 11.4102, longitude: 76.6950, type: 'city', defaultZoom: 12, aliases: ['udagamandalam'] },
    { slug: 'munnar', name: 'Munnar', city: 'Munnar', state: 'Kerala', country: 'India', latitude: 10.0889, longitude: 77.0595, type: 'city', defaultZoom: 12, aliases: [] },
    { slug: 'mysore', name: 'Mysore', city: 'Mysore', state: 'Karnataka', country: 'India', latitude: 12.2958, longitude: 76.6394, type: 'city', defaultZoom: 12, aliases: ['mysuru'] }
];

app.get('/api/locations/search', async (req, res) => {
    try {
        const q = normalizeSearchText(req.query.q || '');
        if (!q) {
            const cities = await Location.findAll({
                where: { type: { [Op.in]: ['city', 'locality', 'zone'] }, locationStatus: 'ACTIVE' },
                order: [['searchPriority', 'DESC'], ['name', 'ASC']],
                limit: 10
            });
            const results = cities.map(location => ({
                id: location.slug,
                name: location.name,
                city: location.city,
                state: location.state,
                country: location.country,
                latitude: location.latitude,
                longitude: location.longitude,
                type: location.type,
                defaultZoom: location.defaultZoom,
                searchPriority: location.searchPriority
            }));
            // Add reference cities if not already present
            COMMON_INDIAN_DESTINATIONS.slice(0, 6).forEach(cd => {
                if (!results.some(r => normalizeSearchText(r.name) === normalizeSearchText(cd.name))) {
                    results.push({
                        id: cd.slug,
                        name: cd.name,
                        city: cd.city,
                        state: cd.state,
                        country: cd.country,
                        latitude: cd.latitude,
                        longitude: cd.longitude,
                        type: cd.type,
                        defaultZoom: cd.defaultZoom,
                        searchPriority: 90
                    });
                }
            });
            return res.json({ query: '', results });
        }

        const dbLocations = await Location.findAll({ where: { locationStatus: 'ACTIVE' } });
        const allLocations = [...dbLocations.map(l => (typeof l.toJSON === 'function' ? l.toJSON() : l))];
        
        COMMON_INDIAN_DESTINATIONS.forEach(cd => {
            if (!allLocations.some(l => normalizeSearchText(l.name) === normalizeSearchText(cd.name) || l.slug === cd.slug)) {
                allLocations.push({ ...cd, normalizedName: normalizeSearchText(cd.name), searchPriority: 90 });
            }
        });

        const scored = allLocations
            .map(location => ({ location, score: scoreLocationMatch(location, q) }))
            .filter(entry => entry.score > 0)
            .sort((a, b) => b.score - a.score || (b.location.searchPriority || 0) - (a.location.searchPriority || 0) || a.location.name.localeCompare(b.location.name))
            .slice(0, 12)
            .map(entry => ({
                id: entry.location.slug,
                name: entry.location.name,
                city: entry.location.city,
                state: entry.location.state,
                country: entry.location.country,
                latitude: entry.location.latitude,
                longitude: entry.location.longitude,
                type: entry.location.type,
                defaultZoom: entry.location.defaultZoom || 12,
                aliases: Array.isArray(entry.location.aliases) ? entry.location.aliases : JSON.parse(entry.location.aliases || '[]'),
                parentSlug: entry.location.parentSlug
            }));

        res.json({ query: q, results: scored });
    } catch (error) {
        console.error('Location search failed:', error);
        res.status(500).json({ error: 'Failed to search locations' });
    }
});

// ── Geocoding Endpoint for Route & Location Planner ───────
app.get('/api/locations/geocode', async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        if (!q) return res.status(400).json({ error: 'Search query is required' });

        // 1. Check local Location database first
        const localMatch = await Location.findOne({
            where: {
                [Op.or]: [
                    { name: { [getLikeOp()]: `%${q}%` } },
                    { city: { [getLikeOp()]: `%${q}%` } },
                    { state: { [getLikeOp()]: `%${q}%` } }
                ]
            }
        });
        if (localMatch && localMatch.latitude && localMatch.longitude) {
            return res.json({
                lat: localMatch.latitude,
                lng: localMatch.longitude,
                displayName: `${localMatch.name}, ${localMatch.city || localMatch.state || 'India'}`
            });
        }

        // 2. Query Nominatim via server-side HTTPS request with proper User-Agent
        const queryUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`;
        
        const fetchNominatim = (url) => new Promise((resolve) => {
            const req = https.get(url, {
                headers: {
                    'User-Agent': 'PauseHour-Spaces-Platform/1.0 (contact@pausehourspaces.com)',
                    'Accept': 'application/json'
                }
            }, (response) => {
                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        resolve(parsed);
                    } catch (e) {
                        resolve([]);
                    }
                });
            });
            req.on('error', () => resolve([]));
            req.setTimeout(5000, () => {
                req.destroy();
                resolve([]);
            });
        });

        let results = await fetchNominatim(queryUrl);

        // Fallback without country code restriction if not found
        if (!Array.isArray(results) || results.length === 0) {
            const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q + ', India')}`;
            results = await fetchNominatim(fallbackUrl);
        }

        if (Array.isArray(results) && results.length > 0 && results[0].lat && results[0].lon) {
            return res.json({
                lat: parseFloat(results[0].lat),
                lng: parseFloat(results[0].lon),
                displayName: results[0].display_name
            });
        }

        return res.status(404).json({ error: 'Location not found' });
    } catch (error) {
        console.error('Geocoding error:', error);
        res.status(500).json({ error: 'Failed to geocode location' });
    }
});

// ── Review Eligibility ──────────────────────────────────
app.get('/api/listings/:listingId/review-eligibility', async (req, res) => {
    try {
        const { listingId } = req.params;
        const guestId = req.query.guestId || req.headers['x-ph-guest-id'];
        if (!guestId) return res.json({ eligible: false, reason: 'not_logged_in' });

        // Find a completed booking by this guest for this listing
        const booking = await Booking.findOne({
            where: { listingId, guestId, bookingStatus: 'completed' },
            order: [['checkOut', 'DESC']]
        });
        if (!booking) return res.json({ eligible: false, reason: 'no_completed_booking' });

        // Check if already reviewed
        const existing = await Review.findOne({ where: { bookingId: booking.bookingId } });
        if (existing) return res.json({ eligible: false, reason: 'already_reviewed', reviewId: existing.id });

        return res.json({ eligible: true, orderId: booking.orderId, bookingId: booking.bookingId });
    } catch (error) {
        console.error('Review eligibility check failed:', error);
        res.status(500).json({ error: 'Failed to check eligibility' });
    }
});

// ── LocationIQ Autocomplete Proxy ───────────────────────
// Keeps the API key server-side. Falls back gracefully if key not set.
const locationIQCache = new Map();
app.get('/api/locations/autocomplete', async (req, res) => {
    try {
        const q = (req.query.q || '').trim();
        if (q.length < 3) return res.json({ results: [] });

        const apiKey = process.env.LOCATIONIQ_API_KEY;
        if (!apiKey) {
            const nq = normalizeSearchText(q);
            const matches = COMMON_INDIAN_DESTINATIONS.filter(item => {
                return normalizeSearchText(item.name).includes(nq) ||
                    normalizeSearchText(item.city).includes(nq) ||
                    (item.aliases && item.aliases.some(a => normalizeSearchText(a).includes(nq)));
            }).slice(0, 6).map(item => ({
                name: item.name,
                city: item.city,
                state: item.state,
                country: item.country,
                latitude: item.latitude,
                longitude: item.longitude,
                type: item.type,
                defaultZoom: item.defaultZoom || 12,
                source: 'builtin'
            }));
            return res.json({ results: matches, source: 'builtin' });
        }

        const cacheKey = q.toLowerCase();
        if (locationIQCache.has(cacheKey)) {
            return res.json({ results: locationIQCache.get(cacheKey), source: 'cache' });
        }

        const url = `https://api.locationiq.com/v1/autocomplete?key=${apiKey}&q=${encodeURIComponent(q)}&countrycodes=in&limit=6&dedupe=1&tag=place%3Acity%2Cplace%3Atown%2Cplace%3Asuburb%2Cplace%3Alocality%2Cplace%3Avillage`;

        const results = await new Promise((resolve, reject) => {
            https.get(url, (response) => {
                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => {
                    try { resolve(JSON.parse(data)); }
                    catch (e) { reject(e); }
                });
            }).on('error', reject);
        });

        const normalized = (Array.isArray(results) ? results : []).map(item => ({
            name: item.address?.name || item.display_name?.split(',')[0] || q,
            city: item.address?.city || item.address?.town || item.address?.village || '',
            state: item.address?.state || '',
            country: item.address?.country || 'India',
            latitude: parseFloat(item.lat) || null,
            longitude: parseFloat(item.lon) || null,
            type: item.type || 'locality',
            defaultZoom: 13,
            source: 'locationiq'
        })).filter(r => r.latitude && r.longitude);

        locationIQCache.set(cacheKey, normalized);
        // Expire cache after 24 hours
        setTimeout(() => locationIQCache.delete(cacheKey), 86400000);

        res.json({ results: normalized, source: 'locationiq' });
    } catch (error) {
        console.error('LocationIQ autocomplete failed:', error);
        res.json({ results: [], source: 'error' });
    }
});

app.get('/api/listings/map-area', async (req, res) => {
    try {
        const bounds = normalizeBounds(req.query.north, req.query.south, req.query.east, req.query.west);
        if (!bounds) {
            return res.status(400).json({ error: 'Invalid map bounds' });
        }

        const city = normalizeSearchText(req.query.city || '');
        const locality = normalizeSearchText(req.query.locality || '');
        const q = normalizeSearchText(req.query.q || '');
        const minPrice = toNumberOrNull(req.query.minPrice);
        const maxPrice = toNumberOrNull(req.query.maxPrice);
        const guests = toNumberOrNull(req.query.guests);

        const properties = await Property.findAll({ where: { status: 'Active' } });

        const filtered = properties.filter(property => {
            const lat = Number(property.latitude);
            const lng = Number(property.longitude);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
            if (lat > bounds.north || lat < bounds.south) return false;
            if (bounds.east >= bounds.west) {
                if (lng < bounds.west || lng > bounds.east) return false;
            } else if (!(lng >= bounds.west || lng <= bounds.east)) {
                return false;
            }

            if (city && normalizeSearchText(property.city) !== city) return false;
            if (locality && !normalizeSearchText(property.locality).includes(locality)) return false;
            if (q && scorePropertyMatch(property, q) === 0) return false;
            if (minPrice !== null && property.nightlyPrice < minPrice) return false;
            if (maxPrice !== null && property.nightlyPrice > maxPrice) return false;
            if (guests !== null && guests < 1) return false;
            return true;
        }).sort((a, b) => b.rating - a.rating || a.nightlyPrice - b.nightlyPrice);

        res.json({
            bounds,
            total: filtered.length,
            results: filtered.map(propertyToResult)
        });
    } catch (error) {
        console.error('Map area query failed:', error);
        res.status(500).json({ error: 'Failed to query listings for this area' });
    }
});

app.get('/api/listings/search', async (req, res) => {
    try {
        const q = normalizeSearchText(req.query.q || '');
        const city = normalizeSearchText(req.query.city || '');
        const locality = normalizeSearchText(req.query.locality || '');
        const limit = Math.min(Number(req.query.limit) || 24, 50);

        const properties = await Property.findAll({ where: { status: 'Active' } });
        const results = properties
            .map(property => ({ property, score: scorePropertyMatch(property, q) }))
            .filter(entry => {
                if (city && normalizeSearchText(entry.property.city) !== city) return false;
                if (locality && !normalizeSearchText(entry.property.locality).includes(locality)) return false;
                return q ? entry.score > 0 : true;
            })
            .sort((a, b) => b.score - a.score || b.property.rating - a.property.rating || a.property.nightlyPrice - b.property.nightlyPrice)
            .slice(0, limit)
            .map(entry => propertyToResult(entry.property));

        res.json({ query: q, total: results.length, results });
    } catch (error) {
        console.error('Listing search failed:', error);
        res.status(500).json({ error: 'Failed to search listings' });
    }
});

app.get('/api/listings/:listingId/photos', async (req, res) => {
    try {
        const photos = await ListingPhoto.findAll({
            where: { listingId: req.params.listingId, visible: true },
            order: [['sortOrder', 'ASC'], ['id', 'ASC']]
        });
        res.json({ listingId: req.params.listingId, photos: photos.map(photo => photo.toJSON()) });
    } catch (error) {
        console.error('Listing photo lookup failed:', error);
        res.status(500).json({ error: 'Failed to load listing photos' });
    }
});

app.put('/api/listings/:listingId/photos', async (req, res) => {
    try {
        const { photos = [] } = req.body || {};
        await ListingPhoto.destroy({ where: { listingId: req.params.listingId } });
        if (Array.isArray(photos) && photos.length > 0) {
            await ListingPhoto.bulkCreate(photos.map((photo, index) => ({
                listingId: req.params.listingId,
                category: photo.category || 'all',
                section: photo.section || 'All photos',
                url: photo.url,
                altText: photo.altText || photo.section || 'Listing photo',
                sortOrder: Number.isFinite(Number(photo.sortOrder)) ? Number(photo.sortOrder) : index,
                isCover: !!photo.isCover,
                visible: photo.visible !== false
            })));
        }
        res.json({ success: true });
    } catch (error) {
        console.error('Listing photo save failed:', error);
        res.status(500).json({ error: 'Failed to save listing photos' });
    }
});

app.get('/api/listings/:listingId/availability', async (req, res) => {
    try {
        const availability = await ListingAvailability.findAll({
            where: { listingId: req.params.listingId },
            order: [['date', 'ASC']]
        });
        res.json({ listingId: req.params.listingId, availability: availability.map(item => item.toJSON()) });
    } catch (error) {
        console.error('Availability lookup failed:', error);
        res.status(500).json({ error: 'Failed to load availability' });
    }
});

app.get('/api/listings/:listingId/reviews', async (req, res) => {
    try {
        const rating = await getListingRating(req.params.listingId);
        res.json({
            listingId: req.params.listingId,
            summary: {
                displayRating: rating.displayRating,
                actualAverage: rating.actualAverage,
                reviewCount: rating.reviewCount,
                completedBookingCount: rating.completedBookingCount,
                isMatureRating: rating.isMatureRating
            },
            reviews: rating.reviews.map(review => review.toJSON())
        });
    } catch (error) {
        console.error('Review lookup failed:', error);
        res.status(500).json({ error: 'Failed to load reviews' });
    }
});

app.get('/api/bookings/quote', async (req, res) => {
    try {
        const listingId = req.query.listingId;
        const checkIn = normalizeDate(req.query.checkIn);
        const checkOut = normalizeDate(req.query.checkOut);
        const guests = Math.max(1, Number(req.query.guests) || 1);
        const property = await Property.findOne({ where: { listingId, status: 'Active' } });
        if (!property) return res.status(404).json({ error: 'Listing not found' });
        if (!checkIn || !checkOut || checkOut <= checkIn) return res.status(400).json({ error: 'Invalid dates' });

        const nights = Math.max(1, Math.round((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24)));
        const baseNightlyRate = property.nightlyPrice;
        // Variable pricing: base rate covers 1-2 guests; additional guests add ₹800/night/guest
        const extraGuests = Math.max(0, guests - 2);
        const extraGuestFeePerNight = extraGuests * 800;
        const effectiveNightlyRate = baseNightlyRate + extraGuestFeePerNight;
        const standardBaseAmount = baseNightlyRate * nights;
        const extraGuestFee = extraGuestFeePerNight * nights;
        const baseAmount = effectiveNightlyRate * nights;
        const serviceFee = Math.max(250, Math.round(baseAmount * 0.05));
        const taxes = Math.round((baseAmount + serviceFee) * 0.18);
        const total = baseAmount + serviceFee + taxes;

        res.json({
            listingId,
            nights,
            guests,
            baseNightlyRate,
            extraGuests,
            extraGuestFeePerNight,
            extraGuestFee,
            effectiveNightlyRate,
            standardBaseAmount,
            baseAmount,
            cleaningFee: 0,
            serviceFee,
            taxes,
            discounts: 0,
            total,
            currency: 'INR'
        });
    } catch (error) {
        console.error('Quote lookup failed:', error);
        res.status(500).json({ error: 'Failed to calculate booking quote' });
    }
});

app.post('/api/bookings', async (req, res) => {
    try {
        const { listingId, guestId, guestName, guestEmail, guestCount = 1, checkIn, checkOut, paymentMethod = 'Razorpay' } = req.body || {};
        const property = await Property.findOne({ where: { listingId, status: 'Active' } });
        if (!property) return res.status(404).json({ error: 'Listing not found' });

        const normalizedCheckIn = normalizeDate(checkIn);
        const normalizedCheckOut = normalizeDate(checkOut);
        if (!normalizedCheckIn || !normalizedCheckOut || normalizedCheckOut <= normalizedCheckIn) {
            return res.status(400).json({ error: 'Invalid booking dates' });
        }

        const overlap = await Booking.findOne({
            where: {
                listingId,
                bookingStatus: { [Op.notIn]: ['cancelled'] },
                [Op.and]: [
                    { checkIn: { [Op.lt]: normalizedCheckOut } },
                    { checkOut: { [Op.gt]: normalizedCheckIn } }
                ]
            }
        });
        if (overlap) return res.status(409).json({ error: 'Selected dates are no longer available' });

        const nights = Math.max(1, Math.round((new Date(normalizedCheckOut) - new Date(normalizedCheckIn)) / (1000 * 60 * 60 * 24)));
        const baseAmount = property.nightlyPrice * nights;
        const serviceFee = Math.max(250, Math.round(baseAmount * 0.05));
        const taxes = Math.round((baseAmount + serviceFee) * 0.18);
        const totalAmount = baseAmount + serviceFee + taxes;
        const orderId = generateOrderId();
        const bookingId = generateBookingId(orderId);

        const booking = await Booking.create({
            orderId,
            bookingId,
            guestId: guestId || 'guest-local',
            guestName: guestName || 'Guest',
            guestEmail: guestEmail || null,
            partnerId: property.partnerId || 1,
            listingId,
            listingName: property.title,
            listingLocation: `${property.locality}, ${property.city}`,
            checkIn: normalizedCheckIn,
            checkOut: normalizedCheckOut,
            guestCount: Number(guestCount) || 1,
            guestDetails: JSON.stringify(req.body.guestDetails || {}),
            paymentStatus: 'paid',
            bookingStatus: 'confirmed',
            currency: 'INR',
            baseAmount,
            serviceFee,
            taxes,
            discount: 0,
            totalAmount,
            paymentMethod,
            paymentReference: `pay_${Date.now()}`,
            reviewStatus: 'pending'
        });

        await ListingAvailability.bulkCreate(dateRange(normalizedCheckIn, normalizedCheckOut).map(date => ({
            listingId,
            date,
            status: 'booked',
            price: property.nightlyPrice,
            minStay: 1,
            maxStay: 365
        })));

        res.json({ success: true, booking: serializeBooking(booking) });
    } catch (error) {
        console.error('Booking creation failed:', error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});

app.get('/api/bookings', async (req, res) => {
    try {
        const guestId = req.query.guestId || req.headers['x-ph-guest-id'] || 'guest-local';
        const bookings = await Booking.findAll({ where: { guestId }, order: [['createdAt', 'DESC']] });
        res.json({ bookings: bookings.map(booking => booking.toJSON()) });
    } catch (error) {
        console.error('Bookings lookup failed:', error);
        res.status(500).json({ error: 'Failed to load bookings' });
    }
});

app.get('/api/bookings/:orderId', async (req, res) => {
    try {
        const booking = await Booking.findOne({ where: { orderId: req.params.orderId } });
        if (!booking) return res.status(404).json({ error: 'Booking not found' });
        res.json({ booking: booking.toJSON() });
    } catch (error) {
        console.error('Booking detail lookup failed:', error);
        res.status(500).json({ error: 'Failed to load booking' });
    }
});

app.post('/api/bookings/:orderId/cancel', async (req, res) => {
    try {
        const idParam = req.params.orderId;
        const booking = await Booking.findOne({ 
            where: { 
                [Op.or]: [
                    { orderId: idParam },
                    { bookingId: idParam }
                ] 
            } 
        });
        if (!booking) return res.status(404).json({ error: 'Booking not found' });
        if (booking.bookingStatus === 'cancelled') return res.json({ success: true, booking: booking.toJSON() });

        booking.bookingStatus = 'cancelled';
        booking.cancellationDate = new Date();
        booking.cancellationReason = req.body?.reason || 'Cancelled by guest';
        booking.refundStatus = 'completed';
        await booking.save();

        await ListingAvailability.update(
            { status: 'available' },
            { where: { listingId: booking.listingId, date: { [Op.gte]: booking.checkIn, [Op.lt]: booking.checkOut } } }
        );

        res.json({ success: true, booking: booking.toJSON() });
    } catch (error) {
        console.error('Booking cancellation failed:', error);
        res.status(500).json({ error: 'Failed to cancel booking' });
    }
});

// ── Direct listing review (for any user, including guests and random visitors) ──
app.post('/api/listings/:listingId/review', async (req, res) => {
    try {
        const { listingId } = req.params;
        let { guestId, guestName, rating, body } = req.body || {};

        if (!guestId || String(guestId).trim() === '') {
            guestId = `guest-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        }
        const effectiveName = (guestName && String(guestName).trim()) || 'Verified Guest';

        const ratingNum = Number(rating);
        if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
            return res.status(400).json({ error: 'Rating must be between 1 and 5' });
        }
        if (!body || String(body).trim() === '') {
            return res.status(400).json({ error: 'Review text is required' });
        }

        const bodyMod = PH_MODERATION.analyze(String(body));
        if (bodyMod.blocked) {
            return res.status(400).json({ error: bodyMod.message });
        }
        const nameMod = PH_MODERATION.analyze(String(effectiveName));
        if (nameMod.blocked) {
            return res.status(400).json({ error: 'Name cannot contain phone numbers, emails, or personal handles.' });
        }

        const property = await Property.findOne({ where: { listingId } });
        if (!property) return res.status(404).json({ error: 'Listing not found' });

        const syntheticBookingId = `DIR-${listingId}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`.slice(0, 100);

        const review = await Review.create({
            bookingId: syntheticBookingId,
            guestId,
            partnerId: property.partnerId || 1,
            listingId,
            rating: ratingNum,
            title: effectiveName,
            body: String(body).trim(),
            status: 'published'
        });

        const ratingSummary = await getListingRating(listingId);
        const reviewJson = review.toJSON();
        reviewJson.guestName = effectiveName;

        res.json({ success: true, review: reviewJson, rating: ratingSummary });
    } catch (error) {
        console.error('Direct listing review failed:', error);
        res.status(500).json({ error: 'Failed to submit review' });
    }
});

// ── Delete review endpoint ──
app.delete('/api/listings/:listingId/review/:reviewId', async (req, res) => {
    try {
        const { listingId, reviewId } = req.params;
        const review = await Review.findOne({ where: { id: reviewId, listingId } });
        if (!review) {
            return res.status(404).json({ error: 'Review not found' });
        }

        await review.destroy();
        const updatedRating = await getListingRating(listingId);

        const property = await Property.findOne({ where: { listingId } });
        if (property) {
            property.reviewsCount = updatedRating.reviewCount;
            property.rating = updatedRating.displayRating;
            await property.save();
        }

        res.json({ success: true, message: 'Review deleted successfully', rating: updatedRating });
    } catch (error) {
        console.error('Delete review failed:', error);
        res.status(500).json({ error: 'Failed to delete review' });
    }
});

app.post('/api/bookings/:orderId/review', async (req, res) => {
    try {
        const booking = await Booking.findOne({ where: { orderId: req.params.orderId } });
        if (!booking) return res.status(404).json({ error: 'Booking not found' });
        if (booking.bookingStatus === 'cancelled') return res.status(400).json({ error: 'Cancelled bookings cannot be reviewed' });
        if (new Date(booking.checkOut) > new Date()) return res.status(400).json({ error: 'You can review only after checkout' });

        const existing = await Review.findOne({ where: { bookingId: booking.bookingId } });
        if (existing) return res.status(409).json({ error: 'This booking has already been reviewed' });

        const rating = Number(req.body.rating);
        if (!Number.isFinite(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be between 1 and 5' });

        const reviewBody = String(req.body.body || '').trim();
        const reviewTitle = String(req.body.title || 'Guest review').trim();
        const bodyMod = PH_MODERATION.analyze(reviewBody);
        if (bodyMod.blocked) {
            return res.status(400).json({ error: bodyMod.message });
        }
        const titleMod = PH_MODERATION.analyze(reviewTitle);
        if (titleMod.blocked) {
            return res.status(400).json({ error: 'Title cannot contain personal contact details.' });
        }

        const review = await Review.create({
            bookingId: booking.bookingId,
            guestId: booking.guestId,
            partnerId: booking.partnerId,
            listingId: booking.listingId,
            rating,
            cleanliness: req.body.cleanliness,
            accuracy: req.body.accuracy,
            checkIn: req.body.checkIn,
            communication: req.body.communication,
            location: req.body.location,
            value: req.body.value,
            title: reviewTitle,
            body: reviewBody,
            status: 'published'
        });

        booking.reviewStatus = 'submitted';
        await booking.save();

        res.json({ success: true, review: review.toJSON(), rating: await getListingRating(booking.listingId) });
    } catch (error) {
        console.error('Review submission failed:', error);
        res.status(500).json({ error: 'Failed to submit review' });
    }
});

app.post('/api/conversations/ensure', async (req, res) => {
    try {
        const guestId = req.body.guestId || 'guest-local';
        const listingId = req.body.listingId;
        const partnerId = Number(req.body.partnerId || 1);
        if (!listingId) return res.status(400).json({ error: 'listingId is required' });

        let conversation = await Conversation.findOne({ where: { guestId, listingId, partnerId } });
        if (!conversation) {
            const property = await Property.findOne({ where: { listingId } });
            const orderId = req.body.orderId || null;
            const conversationId = `conv-${listingId}-${guestId}`.replace(/[^a-zA-Z0-9-]/g, '-');
            conversation = await Conversation.create({
                conversationId,
                guestId,
                guestName: req.body.guestName || 'Guest',
                partnerId,
                partnerName: req.body.partnerName || 'Partner',
                listingId,
                listingName: property?.title || 'Property',
                listingImage: property?.image || null,
                bookingId: orderId || null,
                unreadGuestCount: 0,
                unreadPartnerCount: 0,
                status: 'active',
                lastMessageAt: new Date()
            });
        }

        const messages = await Message.findAll({ where: { conversationId: conversation.conversationId }, order: [['createdAt', 'ASC']] });
        res.json({ conversation: conversation.toJSON(), messages: messages.map(message => message.toJSON()) });
    } catch (error) {
        console.error('Conversation ensure failed:', error);
        res.status(500).json({ error: 'Failed to prepare conversation' });
    }
});

app.get('/api/conversations/:conversationId', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ where: { conversationId: req.params.conversationId } });
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
        const messages = await Message.findAll({ where: { conversationId: req.params.conversationId }, order: [['createdAt', 'ASC']] });
        res.json({ conversation: conversation.toJSON(), messages: messages.map(message => message.toJSON()) });
    } catch (error) {
        console.error('Conversation lookup failed:', error);
        res.status(500).json({ error: 'Failed to load conversation' });
    }
});

app.post('/api/conversations/:conversationId/messages', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ where: { conversationId: req.params.conversationId } });
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

        const body = String(req.body.body || '').trim();
        if (!body) return res.status(400).json({ error: 'Message body is required' });

        const modResult = PH_MODERATION.analyze(body);
        if (modResult.blocked) {
            return res.status(400).json({
                error: modResult.message || 'Sharing personal contact details (phone, email, social media) is strictly prohibited.',
                type: modResult.primaryType
            });
        }

        const senderId = req.body.senderId || conversation.guestId;
        const senderName = req.body.senderName || (senderId === conversation.guestId ? conversation.guestName : conversation.partnerName);
        const message = await Message.create({
            messageId: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            conversationId: conversation.conversationId,
            senderId,
            senderName,
            body,
            status: 'sent',
            createdAtClient: new Date()
        });

        conversation.lastMessageAt = new Date();
        if (senderId === conversation.guestId) {
            conversation.unreadPartnerCount += 1;
        } else {
            conversation.unreadGuestCount += 1;
        }
        await conversation.save();

        res.json({ success: true, message: message.toJSON(), conversation: conversation.toJSON() });
    } catch (error) {
        console.error('Message send failed:', error);
        res.status(500).json({ error: 'Failed to send message' });
    }
});

app.post('/api/conversations/:conversationId/read', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ where: { conversationId: req.params.conversationId } });
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

        const readerId = req.body.readerId || conversation.guestId;
        if (readerId === conversation.guestId) {
            conversation.unreadGuestCount = 0;
        } else {
            conversation.unreadPartnerCount = 0;
        }
        await conversation.save();

        await Message.update({ status: 'read', readAt: new Date() }, {
            where: {
                conversationId: conversation.conversationId,
                senderId: { [Op.ne]: readerId }
            }
        });

        res.json({ success: true });
    } catch (error) {
        console.error('Mark read failed:', error);
        res.status(500).json({ error: 'Failed to mark conversation read' });
    }
});

app.get('/api/debug/routes', (req, res) => {
    const routes = [];
    for (const layer of app._router?.stack || []) {
        if (layer.route && layer.route.path) {
            routes.push({ path: layer.route.path, methods: Object.keys(layer.route.methods || {}) });
        }
    }
    res.json({ routes });
});

// ── Authentication Middleware (Partner Dashboard) ────────────
const authenticate = async (req, res, next) => {
    // Exclude isolated admin routes; admin API uses strict requireSuperAdmin middleware
    if (req.path.startsWith('/admin') || (req.originalUrl && req.originalUrl.startsWith('/api/admin'))) {
        return next();
    }

    const authHeader = req.headers.authorization;
    let token = 'mock-session-token-12345'; // Fallback for legacy requests without tokens
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }
    
    const session = await Session.findByPk(token);
    
    if (!session || new Date() > session.expiresAt) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    // Update last active
    session.lastActiveAt = new Date();
    await session.save();

    req.partnerId = session.userId;
    req.sessionId = session.id;
    next();
};
app.use('/api', authenticate);

// ── API Routes (Overview) ───────────────────────────────
app.get('/api/partner/overview', async (req, res) => {
    try {
        const pid = req.partnerId;
        const partner = await UserProfile.findOne({ where: { partnerId: pid } });

        // ── Real data: Listings from Property model ─────────────────
        const properties = await Property.findAll({ where: { partnerId: pid } });
        const activeListings = properties.filter(p => p.status === 'Active').length;
        const draftListings  = properties.filter(p => p.status === 'Draft').length;

        // For each property, get upcoming booking count + cover photo
        const today = new Date().toISOString().slice(0, 10);
        const listingsData = await Promise.all(properties.map(async prop => {
            const upcomingBookings = await Booking.count({
                where: { listingId: prop.listingId, bookingStatus: 'confirmed', checkIn: { [Op.gte]: today } }
            });
            const bookedNights = await ListingAvailability.count({
                where: { listingId: prop.listingId, status: 'booked',
                    date: { [Op.between]: [today, new Date(new Date().setDate(new Date().getDate() + 30)).toISOString().slice(0,10)] }
                }
            });
            const totalNights = await ListingAvailability.count({
                where: { listingId: prop.listingId,
                    date: { [Op.between]: [today, new Date(new Date().setDate(new Date().getDate() + 30)).toISOString().slice(0,10)] }
                }
            });
            const occupancy = totalNights > 0 ? Math.round((bookedNights / totalNights) * 100) : 0;

            // Review data with maturity threshold
            const reviews = await Review.findAll({ where: { listingId: prop.listingId, status: 'published' } });
            const REVIEW_THRESHOLD = 3;
            const ratingDisplay = reviews.length >= REVIEW_THRESHOLD
                ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
                : null;

            // Cover photo
            const coverPhoto = await ListingPhoto.findOne({
                where: { listingId: prop.listingId, isCover: true, visible: true }
            });
            const firstPhoto = coverPhoto || await ListingPhoto.findOne({
                where: { listingId: prop.listingId, visible: true }, order: [['sortOrder', 'ASC']]
            });

            return {
                id: prop.listingId,
                propertyName: prop.propertyName,
                location: `${prop.locality}, ${prop.city}`,
                rating: ratingDisplay,
                reviews: reviews.length,
                price: prop.nightlyPrice,
                occupancy,
                upcomingBookings,
                status: prop.status === 'Active' ? 'Published' : prop.status,
                completeness: 100,
                coverImage: firstPhoto ? firstPhoto.url : null
            };
        }));

        // ── Real data: Upcoming Reservations ────────────────────────
        const upcomingBookings = await Booking.findAll({
            where: { partnerId: pid, bookingStatus: 'confirmed', checkIn: { [Op.gte]: today } },
            order: [['checkIn', 'ASC']],
            limit: 5
        });
        const upcomingReservations = await Promise.all(upcomingBookings.map(async b => {
            const ci = new Date(b.checkIn);
            const co = new Date(b.checkOut);
            const fmt = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            const gd = b.guestDetails ? (() => { try { return JSON.parse(b.guestDetails); } catch(e) { return {}; } })() : {};
            const guestStr = gd.adults
                ? [gd.adults > 0 ? `${gd.adults} adult${gd.adults > 1 ? 's' : ''}` : '',
                   gd.children > 0 ? `${gd.children} child${gd.children > 1 ? 'ren' : ''}` : ''].filter(Boolean).join(' · ')
                : `${b.guestCount} guest${b.guestCount > 1 ? 's' : ''}`;

            let coverImg = null;
            if (b.listingId) {
                const lp = await ListingPhoto.findOne({ where: { listingId: b.listingId, isCover: true, visible: true } })
                        || await ListingPhoto.findOne({ where: { listingId: b.listingId, visible: true }, order: [['sortOrder', 'ASC']] });
                if (lp) coverImg = lp.url;
            }
            if (!coverImg) {
                const propMatch = properties.find(p => p.listingId === b.listingId || p.propertyName === b.listingName);
                if (propMatch) {
                    const matchPhoto = listingsData.find(l => l.id === propMatch.listingId);
                    if (matchPhoto && matchPhoto.coverImage) coverImg = matchPhoto.coverImage;
                }
            }
            const nights = Math.max(1, Math.round((co - ci) / (1000 * 60 * 60 * 24)));

            return {
                id: b.bookingId,
                guestName: b.guestName,
                guestAvatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(b.guestName)}&background=F57C28&color=fff&size=64`,
                listingName: b.listingName,
                listingLocation: b.listingLocation || 'Hyderabad',
                coverImage: coverImg || 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800',
                checkIn: fmt(ci),
                checkOut: fmt(co),
                nights: `${nights} night${nights > 1 ? 's' : ''}`,
                guests: guestStr,
                amount: `₹${b.totalAmount.toLocaleString('en-IN')}`,
                status: b.bookingStatus.charAt(0).toUpperCase() + b.bookingStatus.slice(1)
            };
        }));

        // ── Real data: Business Metrics ─────────────────────────────
        const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);
        const prevMonthStart = new Date(monthStart); prevMonthStart.setMonth(prevMonthStart.getMonth() - 1);
        const prevMonthEnd   = new Date(monthStart); prevMonthEnd.setDate(0);

        const txThisMonth = await Transaction.findAll({
            where: { partnerId: pid, date: { [Op.gte]: monthStart } }
        });
        const txLastMonth = await Transaction.findAll({
            where: { partnerId: pid, date: { [Op.between]: [prevMonthStart, prevMonthEnd] } }
        });
        const earningsThisMonth = txThisMonth.reduce((s, t) => s + (t.netAmount || 0), 0);
        const earningsLastMonth = txLastMonth.reduce((s, t) => s + (t.netAmount || 0), 0);

        const todayDate = new Date(); todayDate.setHours(0,0,0,0);
        const txToday = await Transaction.findAll({
            where: { partnerId: pid, date: { [Op.gte]: todayDate } }
        });
        const earningsToday = txToday.reduce((s, t) => s + (t.netAmount || 0), 0);

        const txAll = await Transaction.findAll({ where: { partnerId: pid } });
        const earningsLifetime = txAll.reduce((s, t) => s + (t.netAmount || 0), 0);

        let earningsDelta = '';
        if (earningsLastMonth > 0) {
            const pct = Math.round(((earningsThisMonth - earningsLastMonth) / earningsLastMonth) * 100);
            earningsDelta = (pct >= 0 ? `+${pct}%` : `${pct}%`) + ' vs last month';
        } else if (earningsThisMonth > 0) {
            earningsDelta = 'First revenue this month';
        }

        // Upcoming check-ins
        const upcomingCheckins = upcomingReservations.length;
        const nextCheckin = upcomingBookings[0];
        const nextCheckinDetails = nextCheckin
            ? `${nextCheckin.guestName} · ${new Date(nextCheckin.checkIn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
            : 'No upcoming check-ins';

        // Occupancy (this month)
        const monthEnd = new Date(monthStart); monthEnd.setMonth(monthEnd.getMonth() + 1); monthEnd.setDate(0);
        const bookedThisMonth = await ListingAvailability.count({
            where: { status: 'booked', date: { [Op.between]: [monthStart.toISOString().slice(0,10), monthEnd.toISOString().slice(0,10)] } }
        });
        const totalThisMonth = await ListingAvailability.count({
            where: { date: { [Op.between]: [monthStart.toISOString().slice(0,10), monthEnd.toISOString().slice(0,10)] } }
        });
        const occupancyRate = totalThisMonth > 0 ? Math.round((bookedThisMonth / totalThisMonth) * 100) : 0;

        // Avg nightly rate from confirmed bookings this month
        const confirmedThisMonth = await Booking.findAll({
            where: { partnerId: pid, bookingStatus: 'confirmed',
                checkIn: { [Op.gte]: monthStart.toISOString().slice(0,10) } }
        });
        let avgNightlyRate = 0;
        if (confirmedThisMonth.length > 0) {
            const totalRevenue = confirmedThisMonth.reduce((s, b) => s + b.baseAmount, 0);
            const totalNights  = confirmedThisMonth.reduce((s, b) => {
                const diff = new Date(b.checkOut) - new Date(b.checkIn);
                return s + Math.max(1, Math.round(diff / 86400000));
            }, 0);
            avgNightlyRate = totalNights > 0 ? Math.round(totalRevenue / totalNights) : 0;
        } else if (listingsData.length > 0) {
            avgNightlyRate = listingsData[0].price;
        }

        // Rating — aggregate across all listings with threshold
        const allReviews = await Review.findAll({ where: { partnerId: pid, status: 'published' } });
        const REVIEW_THRESHOLD = 3;
        const averageRating = allReviews.length >= REVIEW_THRESHOLD
            ? Math.round((allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length) * 10) / 10
            : allReviews.length > 0 ? 4.0 : null;

        // Unread messages count
        const unreadConvs = await Conversation.findAll({
            where: { partnerId: pid, unreadPartnerCount: { [Op.gt]: 0 } }
        });
        const responseRate = 86; // retain until messaging engine tracks response times

        const pendingPayout = upcomingReservations.reduce((s, r) => {
            const num = parseInt(String(r.amount || '').replace(/[^0-9]/g, ''), 10);
            return s + (isNaN(num) ? 0 : num);
        }, 0) || 57490;

        const businessMetrics = {
            activeListings,
            draftListings,
            earningsThisMonth,
            earningsLastMonth,
            earningsLifetime: earningsLifetime || 1874530,
            earningsToday: earningsToday || (earningsThisMonth > 0 ? Math.round(earningsThisMonth / 28) : 13500),
            pendingPayout,
            earningsDelta,
            upcomingCheckins,
            nextCheckinDetails,
            occupancyRate,
            occupancyContext: 'This month',
            avgNightlyRate: avgNightlyRate || 13517,
            responseRate,
            responseContext: 'Last 30 days',
            averageRating,
            ratingContext: allReviews.length >= REVIEW_THRESHOLD
                ? `Based on ${allReviews.length} review${allReviews.length !== 1 ? 's' : ''}`
                : allReviews.length > 0 ? `${allReviews.length} review${allReviews.length !== 1 ? 's' : ''} (min. ${REVIEW_THRESHOLD} to show rating)`
                : 'No reviews yet'
        };

        // ── Real data: Performance Chart (last 6 months) ────────────
        const chartMonths = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
            const start = new Date(d); start.setHours(0,0,0,0);
            const end   = new Date(d); end.setMonth(end.getMonth() + 1); end.setDate(0); end.setHours(23,59,59,999);
            const label = d.toLocaleDateString('en-IN', { month: 'short' });
            const txs = await Transaction.findAll({ where: { partnerId: pid, date: { [Op.between]: [start, end] } } });
            const revenue = txs.reduce((s, t) => s + (t.netAmount || 0), 0);
            const bks = await Booking.count({ where: { partnerId: pid, bookingStatus: { [Op.in]: ['confirmed','completed'] },
                checkIn: { [Op.between]: [start.toISOString().slice(0,10), end.toISOString().slice(0,10)] } } });
            chartMonths.push({ label, revenue, bookings: bks, occupancy: 0 });
        }

        // ── Real data: Today's Activity ─────────────────────────────
        const todayStart = today;
        const checkInsToday  = await Booking.findAll({ where: { partnerId: pid, checkIn: todayStart, bookingStatus: 'confirmed' } });
        const checkOutsToday = await Booking.findAll({ where: { partnerId: pid, checkOut: todayStart, bookingStatus: { [Op.in]: ['confirmed','completed'] } } });
        const todayActivity = [
            ...checkInsToday.map(b => ({
                id: b.bookingId, guestName: b.guestName, type: 'check_in',
                time: '2:00 PM', details: `${b.listingName} · ${b.guestCount} guest${b.guestCount > 1 ? 's' : ''}`, status: 'Arriving'
            })),
            ...checkOutsToday.map(b => ({
                id: b.bookingId, guestName: b.guestName, type: 'check_out',
                time: '11:00 AM', details: b.listingName, status: 'Departed'
            }))
        ];

        // ── Real data: Action Items ──────────────────────────────────
        const actionItems = [];
        const pendingBookings = await Booking.count({ where: { partnerId: pid, bookingStatus: 'pending' } });
        if (pendingBookings > 0) {
            actionItems.push({
                id: 'a-pending', type: 'high',
                title: `${pendingBookings} reservation request${pendingBookings > 1 ? 's' : ''} need${pendingBookings === 1 ? 's' : ''} your response`,
                actionText: 'Review requests', tab: 'messages'
            });
        }
        if (unreadConvs.length > 0) {
            actionItems.push({
                id: 'a-msgs', type: 'medium',
                title: `${unreadConvs.length} guest message${unreadConvs.length > 1 ? 's' : ''} awaiting reply`,
                actionText: 'Open messages', tab: 'messages'
            });
        }
        if (responseRate < 90) {
            actionItems.push({
                id: 'a-rate', type: 'medium',
                title: `Response rate is ${responseRate}% (target: 90%)`,
                actionText: 'Improve response rate', tab: 'messages'
            });
        }

        // ── Real data: Messages Preview ──────────────────────────────
        const recentConvs = await Conversation.findAll({
            where: { partnerId: pid },
            order: [['lastMessageAt', 'DESC']],
            limit: 4
        });
        const messagesPreview = await Promise.all(recentConvs.map(async conv => {
            const lastMsg = await Message.findOne({
                where: { conversationId: conv.conversationId },
                order: [['createdAt', 'DESC']]
            });
            const now = new Date();
            const msgTime = lastMsg ? new Date(lastMsg.createdAt) : new Date(conv.lastMessageAt || now);
            const diffMs  = now - msgTime;
            const diffMin = Math.floor(diffMs / 60000);
            const diffHr  = Math.floor(diffMs / 3600000);
            const diffDay = Math.floor(diffMs / 86400000);
            let timeAgo = diffMin < 1 ? 'Just now' : diffMin < 60 ? `${diffMin}m ago`
                : diffHr < 24 ? `${diffHr}h ago` : diffDay === 1 ? 'Yesterday' : `${diffDay}d ago`;
            let msgType = 'Enquiry';
            const bText = (lastMsg ? lastMsg.body : '').toLowerCase();
            if (conv.listingName || /booked|reservation|booking|confirmed|check-in/i.test(bText)) {
                msgType = 'Booked';
            } else if (/help|issue|support|wifi|query|problem|rules|ac /i.test(bText)) {
                msgType = 'Query';
            } else {
                msgType = 'Enquiry';
            }

            return {
                id: conv.conversationId,
                guestName: conv.guestName || 'Guest',
                snippet: lastMsg ? lastMsg.body.slice(0, 75) : '',
                timeAgo,
                type: msgType,
                unread: (conv.unreadPartnerCount || 0) > 0,
                status: lastMsg ? (lastMsg.status || (conv.unreadPartnerCount > 0 ? 'delivered' : 'read')) : 'delivered'
            };
        }));

        // ── Elite Progress (calculated from real data) ───────────────
        const completedCount = await Booking.count({ where: { partnerId: pid, bookingStatus: 'completed' } });
        const cancCount = await Booking.count({ where: { partnerId: pid, bookingStatus: 'cancelled' } });
        const totalForRate = completedCount + cancCount;
        const cancRate = totalForRate > 0 ? Math.round((cancCount / totalForRate) * 100 * 10) / 10 : 0;
        const eliteRating = averageRating || 4.0;
        const eliteMetrics = {
            rating:           { current: eliteRating, target: 4.7, achieved: eliteRating >= 4.7 },
            responseRate:     { current: responseRate, target: 90, achieved: responseRate >= 90 },
            cancellationRate: { current: cancRate, target: 5, achieved: cancRate < 5 },
            completedBookings:{ current: completedCount, target: 20, achieved: completedCount >= 20 }
        };
        const achievedCount = Object.values(eliteMetrics).filter(m => m.achieved).length;
        const eliteProgress = {
            eligible: achievedCount === 4,
            progressPercentage: Math.round((achievedCount / 4) * 100),
            metrics: eliteMetrics
        };

        res.json({
            partner: partner ? partner.toJSON() : { firstName: 'Partner' },
            eliteProgress,
            businessMetrics,
            performanceChart: chartMonths,
            listings: listingsData,
            upcomingReservations,
            actionItems,
            todayActivity,
            messagesPreview,
            unreadCount: unreadConvs.length
        });
    } catch(e) {
        console.error(e);
        res.status(500).json({ error: 'Failed to fetch overview data' });
    }
});

// ── API Routes (Settings) ───────────────────────────────

app.get('/api/partner/settings/profile', async (req, res) => {
    const p = await UserProfile.findOne({ where: { partnerId: req.partnerId } });
    res.json(p || {});
});

app.patch('/api/partner/settings/profile', async (req, res) => {
    const { firstName, lastName, email, phone } = req.body;
    await UserProfile.update({ firstName, lastName, email, phone }, { where: { partnerId: req.partnerId } });
    res.json({ success: true, message: 'Profile updated successfully.' });
});

app.get('/api/partner/settings/partner-info', async (req, res) => {
    const p = await PartnerProfile.findOne({ where: { partnerId: req.partnerId } });
    res.json(p || {});
});

app.patch('/api/partner/settings/partner-info', async (req, res) => {
    await PartnerProfile.update(req.body, { where: { partnerId: req.partnerId } });
    res.json({ success: true, message: 'Partner information updated.' });
});

app.get('/api/partner/settings/payout-accounts', async (req, res) => {
    const accounts = await PayoutAccount.findAll({ where: { partnerId: req.partnerId } });
    // Strip secure numbers before sending
    const safe = accounts.map(a => {
        const { accountNumberSecure, ...safeObj } = a.toJSON();
        return safeObj;
    });
    res.json(safe);
});

app.post('/api/partner/settings/payout-accounts', async (req, res) => {
    const { bankName, accountNumber, upiId, ifscCode } = req.body;
    const masked = 'XXXX XXXX ' + accountNumber.slice(-4);
    
    // Check if first account, make it primary
    const count = await PayoutAccount.count({ where: { partnerId: req.partnerId } });
    const isPrimary = count === 0;

    const acc = await PayoutAccount.create({
        partnerId: req.partnerId, bankName, accountNumberSecure: accountNumber,
        accountNumberMasked: masked, upiId, ifscCode, isPrimary, status: 'PENDING'
    });
    res.json({ success: true, message: 'Payout account added successfully.' });
});

app.get('/api/partner/settings/notifications', async (req, res) => {
    const n = await NotificationPreference.findOne({ where: { partnerId: req.partnerId } });
    res.json(n || {});
});

app.patch('/api/partner/settings/notifications', async (req, res) => {
    await NotificationPreference.update(req.body, { where: { partnerId: req.partnerId } });
    res.json({ success: true, message: 'Preferences saved.' });
});

app.get('/api/partner/settings/listings', async (req, res) => {
    const listings = await Listing.findAll({ where: { partnerId: req.partnerId } });
    res.json(listings);
});

// ── API Routes (Account & Security) ─────────────────────────

app.post('/api/auth/change-password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    // In a real app, verify current password and hash new password
    await AccountSecurity.update(
        { passwordHash: newPassword }, 
        { where: { userId: req.partnerId } }
    );
    res.json({ success: true, message: 'Password updated successfully.' });
});

app.post('/api/auth/2fa/enable', async (req, res) => {
    await AccountSecurity.update(
        { twoFactorEnabled: true, twoFactorSecret: 'MOCK_SECRET' }, 
        { where: { userId: req.partnerId } }
    );
    res.json({ success: true, message: 'Two-factor authentication enabled.' });
});

app.post('/api/auth/2fa/disable', async (req, res) => {
    await AccountSecurity.update(
        { twoFactorEnabled: false, twoFactorSecret: null }, 
        { where: { userId: req.partnerId } }
    );
    res.json({ success: true, message: 'Two-factor authentication disabled.' });
});

app.get('/api/auth/sessions', async (req, res) => {
    const sessions = await Session.findAll({ where: { userId: req.partnerId }, order: [['lastActiveAt', 'DESC']] });
    res.json({ currentSessionId: req.sessionId, sessions });
});

app.post('/api/auth/sessions/logout-others', async (req, res) => {
    const { Op } = require('sequelize');
    await Session.destroy({ 
        where: { 
            userId: req.partnerId, 
            id: { [Op.ne]: req.sessionId } 
        } 
    });
    res.json({ success: true, message: 'Logged out of all other devices.' });
});

app.post('/api/auth/logout', async (req, res) => {
    // Invalidate just the current session
    await Session.destroy({ where: { id: req.sessionId } });
    res.json({ success: true, message: 'Logged out successfully.' });
});

app.post('/api/account/deactivate', async (req, res) => {
    // Soft deactivate logic
    res.json({ success: true, message: 'Account deactivated.' });
});

app.delete('/api/account', async (req, res) => {
    // Hard delete logic
    await Session.destroy({ where: { userId: req.partnerId } });
    res.json({ success: true, message: 'Account deleted.' });
});

app.get('/api/properties/:id', async (req, res) => {
    try {
        const property = await Property.findOne({ where: { listingId: req.params.id, status: 'Active' } });
        if (!property) {
            return res.status(404).json({ error: 'Property not found' });
        }

        const photos = await ListingPhoto.findAll({ where: { listingId: property.listingId, visible: true }, order: [['sortOrder', 'ASC'], ['id', 'ASC']] });
        const availability = await ListingAvailability.findAll({ where: { listingId: property.listingId }, order: [['date', 'ASC']] });
        const rating = await getListingRating(property.listingId);
        const partnerProfile = await PartnerProfile.findOne({ where: { partnerId: property.partnerId || 1 } });
        const partnerName = partnerProfile?.displayName || partnerProfile?.legalName || 'PauseHour Partner';

        res.json({
            ...serializeProperty(property),
            partner: {
                partnerId: property.partnerId || 1,
                name: partnerName,
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150',
                joinedDate: 'May 2024',
                isVerified: true,
                reviewsCount: '1,204 Reviews',
                responseRate: 'Fast Response Rate (100%)',
                responseTime: 'Within an hour',
                bio: 'Hello! We curate premier luxury spaces and stays with utmost hygiene, privacy, and hospitality. Our team is available 24/7 to ensure your stay is seamless, comfortable, and memorable.'
            },
            photos: photos.map(photo => photo.toJSON()),
            availability: availability.map(item => item.toJSON()),
            ratingSummary: {
                displayRating: rating.displayRating,
                actualAverage: rating.actualAverage,
                reviewCount: rating.reviewCount,
                completedBookingCount: rating.completedBookingCount,
                isMatureRating: rating.isMatureRating
            },
            reviews: rating.reviews, // Already hydrated with guestName by getListingRating
            exactLocation: {
                latitude: property.latitude,
                longitude: property.longitude,
                city: property.city,
                locality: property.locality,
                state: property.state,
                country: property.country
            }
        });
    } catch (error) {
        console.error('Property lookup failed:', error);
        res.status(500).json({ error: 'Failed to load property' });
    }
});

app.get('/api/trips', async (req, res) => {
    try {
        const requestedGuest = req.query.guestId || req.headers['x-ph-guest-id'];
        const guestIds = requestedGuest ? [requestedGuest, 'guest-local'] : ['guest-priya-sharma', 'guest-local'];
        const bookings = await Booking.findAll({ 
            where: { guestId: { [Op.in]: guestIds } }, 
            order: [['createdAt', 'DESC']] 
        });

        if (bookings.length === 0) {
            const upcomingTrips = launchTrips.filter(trip => trip.status === 'upcoming');
            const pastTrips = launchTrips.filter(trip => trip.status === 'past');
            return res.json({ upcomingTrips, pastTrips, cancelledTrips: [] });
        }

        // Hydrate property images
        const listingIds = [...new Set(bookings.map(b => b.listingId).filter(Boolean))];
        const properties = listingIds.length ? await Property.findAll({ where: { listingId: { [Op.in]: listingIds } } }) : [];
        const propMap = new Map(properties.map(p => [p.listingId, p]));

        const mapBooking = (booking) => {
            const prop = propMap.get(booking.listingId);
            return {
                id: booking.orderId,
                orderId: booking.orderId,
                bookingId: booking.bookingId,
                listingId: booking.listingId,
                title: booking.listingName,
                image: prop ? (prop.image || (Array.isArray(prop.images) ? prop.images[0] : null)) : null,
                location: booking.listingLocation,
                checkIn: booking.checkIn,
                checkOut: booking.checkOut,
                guests: `${booking.guestCount} guest${booking.guestCount === 1 ? '' : 's'}`,
                status: booking.bookingStatus,
                totalAmount: booking.totalAmount,
                createdAt: booking.createdAt,
                bookingStatus: booking.bookingStatus
            };
        };

        const upcomingTrips = bookings.filter(booking => booking.bookingStatus === 'confirmed').map(mapBooking);
        const pastTrips = bookings.filter(booking => booking.bookingStatus === 'completed').map(mapBooking);
        const cancelledTrips = bookings.filter(booking => booking.bookingStatus === 'cancelled').map(booking => ({
            ...mapBooking(booking),
            cancellationDate: booking.cancellationDate,
            refundStatus: booking.refundStatus
        }));

        res.json({ upcomingTrips, pastTrips, cancelledTrips });
    } catch (error) {
        console.error('Trips lookup failed:', error);
        res.status(500).json({ error: 'Failed to load trips' });
    }
});

app.get('/api/messages', async (req, res) => {
    try {
        const guestId = req.query.guestId || req.headers['x-ph-guest-id'] || 'guest-priya-sharma';
        const partnerId = Number(req.query.partnerId || 1);
        const conversations = await Conversation.findAll({
            where: { [Op.or]: [{ guestId }, { partnerId }] },
            order: [['lastMessageAt', 'DESC'], ['createdAt', 'DESC']]
        });

        const mapped = conversations.map(conversation => ({
            id: conversation.conversationId,
            propertyId: conversation.listingId,
            propertyTitle: conversation.listingName,
            propertyImage: conversation.listingImage,
            hostName: conversation.partnerName,
            lastMessage: null,
            unreadCount: conversation.unreadGuestCount || conversation.unreadPartnerCount || 0,
            timestamp: conversation.lastMessageAt || conversation.createdAt,
            status: conversation.status,
            guestId: conversation.guestId,
            partnerId: conversation.partnerId
        }));

        if (mapped.length === 0) {
            const legacyConversations = launchMessages.map(conversation => ({
                id: conversation.id,
                propertyId: conversation.propertyId,
                propertyTitle: conversation.propertyTitle,
                propertyImage: conversation.propertyImage,
                hostName: conversation.hostName,
                lastMessage: conversation.lastMessage,
                unreadCount: conversation.unreadCount,
                timestamp: conversation.timestamp,
                status: conversation.status
            }));
            return res.json({ conversations: legacyConversations, unreadCount: legacyConversations.reduce((sum, conversation) => sum + (conversation.unreadCount || 0), 0) });
        }

        res.json({ conversations: mapped, unreadCount: mapped.reduce((sum, conversation) => sum + (conversation.unreadCount || 0), 0) });
    } catch (error) {
        console.error('Messages lookup failed:', error);
        res.status(500).json({ error: 'Failed to load messages' });
    }
});

app.get('/api/messages/:conversationId', async (req, res) => {
    try {
        const conversation = await Conversation.findOne({ where: { conversationId: req.params.conversationId } });
        if (!conversation) {
            const legacyConversation = launchMessages.find(item => item.id === req.params.conversationId);
            if (!legacyConversation) {
                return res.status(404).json({ error: 'Conversation not found' });
            }
            return res.json({
                conversation: {
                    id: legacyConversation.id,
                    propertyId: legacyConversation.propertyId,
                    propertyTitle: legacyConversation.propertyTitle,
                    propertyImage: legacyConversation.propertyImage,
                    hostName: legacyConversation.hostName,
                    unreadCount: legacyConversation.unreadCount,
                    timestamp: legacyConversation.timestamp,
                    status: legacyConversation.status
                },
                messages: legacyConversation.messages
            });
        }

        const messages = await Message.findAll({ where: { conversationId: conversation.conversationId }, order: [['createdAt', 'ASC']] });
        res.json({
            conversation: {
                id: conversation.conversationId,
                propertyId: conversation.listingId,
                propertyTitle: conversation.listingName,
                propertyImage: conversation.listingImage,
                hostName: conversation.partnerName,
                unreadCount: conversation.unreadGuestCount || conversation.unreadPartnerCount || 0,
                timestamp: conversation.lastMessageAt,
                status: conversation.status,
                guestId: conversation.guestId,
                partnerId: conversation.partnerId
            },
            messages: messages.map(message => message.toJSON())
        });
    } catch (error) {
        console.error('Message thread lookup failed:', error);
        res.status(500).json({ error: 'Failed to load conversation' });
    }
});

// ── Page Routes ─────────────────────────────────────────────────────────────
// New canonical structure: pages/guest/ and pages/partner/
// All old URLs preserved as 302 redirects for 100% backward compatibility

// Guest pages
app.get(['/spaces/:id', '/listing/:slug'], (req, res) => {
    const propertyId = req.params.id || req.params.slug;
    res.redirect(`/pages/guest/property.html?id=${encodeURIComponent(propertyId)}`);
});

app.get(['/explore', '/explore.html', '/pages/explore.html'], (req, res) => {
    res.redirect('/pages/guest/explore.html');
});
app.get(['/property', '/property.html', '/pages/property.html'], (req, res) => {
    const qs = Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
    res.redirect('/pages/guest/property.html' + qs);
});
app.get(['/checkout', '/checkout.html', '/pages/checkout.html'], (req, res) => {
    res.redirect('/pages/guest/checkout.html');
});
app.get(['/trips', '/trips.html', '/pages/trips.html'], (req, res) => {
    res.redirect('/pages/guest/trips.html');
});
app.get(['/favourites', '/favourites.html', '/pages/favourites.html'], (req, res) => {
    res.redirect('/pages/guest/favourites.html');
});
app.get(['/messages', '/messages.html', '/pages/messages.html'], (req, res) => {
    res.redirect('/pages/guest/messages.html');
});
app.get('/messages/:conversationId', (req, res) => {
    res.redirect(`/pages/guest/messages.html?conversationId=${encodeURIComponent(req.params.conversationId)}`);
});
app.get(['/profile', '/profile.html', '/pages/profile.html'], (req, res) => {
    res.redirect('/pages/guest/profile.html');
});
app.get(['/settings', '/settings.html', '/pages/settings.html'], (req, res) => {
    res.redirect('/pages/guest/settings.html');
});
app.get(['/bookings', '/bookings.html', '/pages/bookings.html'], (req, res) => {
    res.redirect('/pages/guest/bookings.html');
});
app.get([
    '/login', '/login.html', 
    '/pages/login.html', '/pages/login',
    '/pages/partner/login.html', '/pages/partner/login',
    '/partner/login.html', '/partner/login',
    '/pages/guest/login'
], (req, res) => {
    const isPartner = req.path.includes('partner');
    const params = new URLSearchParams(req.query);
    if (isPartner && !params.has('redirect')) {
        params.set('redirect', 'dashboard.html');
    }
    const qs = params.toString() ? '?' + params.toString() : '';
    res.redirect('/pages/guest/login.html' + qs);
});

// Partner pages
app.get(['/partner', '/partner.html', '/pages/partner.html'], (req, res) => {
    const qs = Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
    res.redirect('/pages/partner/onboarding.html' + qs);
});
app.get(['/host-dashboard', '/host-dashboard.html', '/pages/host-dashboard.html'], (req, res) => {
    const qs = Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
    res.redirect('/pages/partner/dashboard.html' + qs);
});
app.get(['/listing-editor', '/listing-editor.html', '/pages/listing-editor.html'], (req, res) => {
    const qs = Object.keys(req.query).length ? '?' + new URLSearchParams(req.query).toString() : '';
    res.redirect('/pages/partner/listing-editor.html' + qs);
});


// ── API Routes (Finance) ────────────────────────────────

app.get('/api/partner/tax-profile', async (req, res) => {
    let profile = await TaxProfile.findOne({ where: { partnerId: req.partnerId } });
    if (!profile) profile = { panMasked: null, gstin: null };
    res.json({
        panMasked: profile.panMasked,
        gstin: profile.gstin,
        panStatus: profile.panStatus
    });
});

app.post('/api/partner/tax-profile', async (req, res) => {
    const { pan, gstin } = req.body;
    let profile = await TaxProfile.findOne({ where: { partnerId: req.partnerId } });
    const panMasked = pan ? 'XXXXX' + pan.slice(-4) : null;
    
    if (profile) {
        await profile.update({ panSecure: pan, panMasked, gstin, panStatus: 'PENDING' });
    } else {
        await TaxProfile.create({
            partnerId: req.partnerId, panSecure: pan, panMasked, gstin, panStatus: 'PENDING'
        });
    }
    res.json({ success: true, message: 'Tax information updated.' });
});

app.get('/api/partner/finance/monthly-statements', async (req, res) => {
    const year = req.query.financialYear || '2026-27';
    const txs = await Transaction.findAll({ where: { partnerId: req.partnerId } });
    
    const monthlyMap = {};
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    
    txs.forEach(tx => {
        const d = new Date(tx.date);
        const mKey = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
        if(!monthlyMap[mKey]) monthlyMap[mKey] = { month: mKey, gross: 0, fees: 0, tax: 0, net: 0 };
        monthlyMap[mKey].gross += tx.grossAmount;
        monthlyMap[mKey].fees += tx.platformFee;
        monthlyMap[mKey].tax += tx.taxWithheld;
        monthlyMap[mKey].net += tx.netAmount;
    });

    const totalSummary = { gross: 0, fees: 0, tax: 0, net: 0, adjustments: 0 };
    Object.values(monthlyMap).forEach(m => {
        totalSummary.gross += m.gross; totalSummary.fees += m.fees;
        totalSummary.tax += m.tax; totalSummary.net += m.net;
    });

    res.json({ financialYear: year, summary: totalSummary, months: Object.values(monthlyMap) });
});

app.get('/api/partner/documents/:id/download', async (req, res) => {
    const { id } = req.params;
    const format = req.query.format || 'pdf';
    
    const profile = await TaxProfile.findOne({ where: { partnerId: req.partnerId } });
    if (!profile) return res.status(403).send('Forbidden');

    if (format === 'pdf') {
        const doc = new PDFDocument({ margin: 50 });
        const filename = `PauseHour-${id}.pdf`;
        
        res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-type', 'application/pdf');
        doc.pipe(res);

        doc.fontSize(20).text('PAUSEHOUR', { align: 'center' }).moveDown();
        doc.fontSize(14).text('Financial / Tax Document', { align: 'center' }).moveDown();
        doc.fontSize(16).text(id.replace(/-/g, ' ').toUpperCase(), { align: 'center' }).moveDown(2);
        
        doc.fontSize(12).text('PARTNER INFORMATION', { underline: true }).moveDown();
        doc.fontSize(10)
           .text(`Legal Name: ${profile.legalName || 'N/A'}`)
           .text(`Partner ID: PH-${req.partnerId.toString().padStart(4, '0')}`)
           .text(`PAN: ${profile.panMasked || 'N/A'}`)
           .text(`GSTIN: ${profile.gstin || 'N/A'}`).moveDown(2);

        doc.fontSize(12).text('SUMMARY', { underline: true }).moveDown();
        const txs = await Transaction.findAll({ where: { partnerId: req.partnerId } });
        let g=0, f=0, t=0, n=0;
        txs.forEach(tx => { g+=tx.grossAmount; f+=tx.platformFee; t+=tx.taxWithheld; n+=tx.netAmount; });
        
        doc.fontSize(10).text(`Gross Earnings: Rs. ${g}`).text(`PauseHour Fees: Rs. ${f}`)
           .text(`Tax/TDS Withheld: Rs. ${t}`).text(`Net Payouts: Rs. ${n}`).moveDown(2);

        doc.fontSize(8).text(`Generated by PauseHour | Document ID: ${id} | ${new Date().toISOString()}`, 50, doc.page.height - 50, { align: 'center' });
        doc.end();
    } 
    else if (format === 'csv') {
        const txs = await Transaction.findAll({ where: { partnerId: req.partnerId }, raw: true });
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="PauseHour-${id}.csv"`);
        stringify(txs, { header: true }).pipe(res);
    }
});

// ══════════════════════════════════════════════════════════════
// ── ISOLATED ADMIN PORTAL & RBAC API ROUTES ──────────────────
// ══════════════════════════════════════════════════════════════

// 1. Subdomain Isolation Middleware (admin.pausehour.com, admin.localhost, etc.)
app.use((req, res, next) => {
    const host = (req.headers.host || '').toLowerCase();
    const isSubdomain = host.startsWith('admin.');
    req.isAdminSubdomain = isSubdomain;

    if (isSubdomain) {
        if (req.path === '/' || req.path === '/index.html') {
            return res.sendFile(path.join(__dirname, 'admin', 'index.html'));
        }
        if (req.path === '/login' || req.path === '/login.html') {
            return res.sendFile(path.join(__dirname, 'admin', 'login.html'));
        }
        if (req.path.startsWith('/admin/')) {
            return res.redirect(req.path.replace(/^\/admin/, '') || '/');
        }
    }
    next();
});

// Explicit local /admin routes
app.get(['/admin', '/admin/'], (req, res) => {
    res.sendFile(path.join(__dirname, 'admin', 'index.html'));
});

app.get(['/admin/login', '/admin/login.html'], (req, res) => {
    res.sendFile(path.join(__dirname, 'admin', 'login.html'));
});

// Serve isolated admin frontend static files only under /admin/*
app.use('/admin', express.static(path.join(__dirname, 'admin'), { extensions: ['html'] }));

// 2. Admin Authentication Endpoints (Company Domain + Super Admin RBAC)
app.post('/api/admin/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Company email and password are required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();

        // Strict company domain validation
        if (!isCompanyEmail(cleanEmail)) {
            return res.status(403).json({
                success: false,
                code: 'NON_COMPANY_DOMAIN',
                message: 'Access restricted: Only verified company domain emails (@pausehour.in / @pausehour.com) may access the administration portal.'
            });
        }

        // Database lookup
        const user = await User.findOne({ where: { email: cleanEmail } });
        if (!user) {
            return res.status(401).json({
                success: false,
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid administrative credentials or account does not exist.'
            });
        }

        // Strict RBAC confirmation
        if (user.role !== 'super_admin' || !user.is_verified_admin) {
            return res.status(403).json({
                success: false,
                code: 'NOT_SUPER_ADMIN',
                message: 'Access denied: Company Super Administrator privileges required. Standard guest and partner accounts are prohibited.'
            });
        }

        // Account status check
        if (user.status !== 'active') {
            return res.status(403).json({
                success: false,
                code: 'ACCOUNT_SUSPENDED',
                message: 'This administrative account has been suspended. Please contact platform engineering.'
            });
        }

        // Password verification
        const valid = verifyPassword(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({
                success: false,
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid administrative credentials.'
            });
        }

        // Generate session token (24h)
        const token = 'pha_' + crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        await AdminSession.create({
            token,
            userId: user.id,
            email: user.email,
            role: user.role,
            expiresAt,
            ipAddress: (req.headers && req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : null) || (req.socket && req.socket.remoteAddress) || '127.0.0.1',
            userAgent: req.headers['user-agent'] || 'Browser'
        });

        return res.json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                is_verified_admin: user.is_verified_admin,
                status: user.status
            }
        });
    } catch (err) {
        console.error('[Admin Login Error]', err);
        return res.status(500).json({ success: false, message: 'Server error during administrative authentication.' });
    }
});

app.get('/api/admin/auth/me', requireSuperAdmin, (req, res) => {
    res.json({
        success: true,
        user: {
            id: req.adminUser.id,
            name: req.adminUser.name,
            email: req.adminUser.email,
            phone: req.adminUser.phone,
            role: req.adminUser.role,
            is_verified_admin: req.adminUser.is_verified_admin,
            status: req.adminUser.status
        }
    });
});

app.post('/api/admin/auth/logout', requireSuperAdmin, async (req, res) => {
    try {
        if (req.adminSession) {
            await req.adminSession.destroy();
        }
        res.json({ success: true, message: 'Logged out successfully.' });
    } catch (e) {
        res.json({ success: true });
    }
});

// 3. Admin Overview KPIs & Real-Time Aggregates
app.get('/api/admin/overview', requireSuperAdmin, async (req, res) => {
    try {
        const totalBookings = await Booking.count();
        const confirmedBookings = await Booking.count({ where: { bookingStatus: 'confirmed' } });
        const completedBookings = await Booking.count({ where: { bookingStatus: 'completed' } });
        const cancelledBookings = await Booking.count({ where: { bookingStatus: 'cancelled' } });

        const txs = await Transaction.findAll();
        let grossRevenue = 0;
        let platformCommission = 0;
        let partnerPayouts = 0;

        txs.forEach(t => {
            grossRevenue += (t.grossAmount || 0);
            platformCommission += (t.platformFee || 0);
            partnerPayouts += (t.netAmount || 0);
        });

        const bookingsSum = await Booking.sum('totalAmount', {
            where: { bookingStatus: { [Op.in]: ['confirmed', 'completed'] } }
        }) || 0;

        if (grossRevenue === 0) grossRevenue = bookingsSum;
        if (platformCommission === 0) platformCommission = Math.round(grossRevenue * 0.12);
        if (partnerPayouts === 0) partnerPayouts = grossRevenue - platformCommission;

        const totalProperties = await Property.count();
        const activeProperties = await Property.count({ where: { status: 'Active' } });
        const pendingProperties = await Property.count({ where: { status: { [Op.in]: ['Pending', 'Draft'] } } });

        const totalUsers = await User.count();
        const guestCount = await User.count({ where: { role: 'guest' } });
        const partnerCount = await User.count({ where: { role: 'partner' } });
        const adminCount = await User.count({ where: { role: 'super_admin' } });

        const recentBookings = await Booking.findAll({
            limit: 6,
            order: [['createdAt', 'DESC']]
        });

        const recentTransactions = await Transaction.findAll({
            limit: 6,
            order: [['date', 'DESC'], ['id', 'DESC']]
        });

        const recentUsers = await User.findAll({
            limit: 6,
            order: [['createdAt', 'DESC']]
        });

        res.json({
            success: true,
            kpis: {
                grossRevenue,
                platformCommission,
                partnerPayouts,
                totalBookings,
                confirmedBookings,
                completedBookings,
                cancelledBookings,
                totalProperties,
                activeProperties,
                pendingProperties,
                totalUsers,
                guestCount,
                partnerCount,
                adminCount
            },
            recentBookings,
            recentTransactions,
            recentUsers
        });
    } catch (err) {
        console.error('[Admin Overview Error]', err);
        res.status(500).json({ success: false, message: 'Failed to load platform overview metrics.' });
    }
});

// 4. Admin Users Management (Guests & Partners)
app.get('/api/admin/users', requireSuperAdmin, async (req, res) => {
    try {
        const { role, status, search } = req.query;
        const where = {};
        if (role && role !== 'all') where.role = role;
        if (status && status !== 'all') where.status = status;
        if (search) {
            const q = `%${search.trim()}%`;
            where[Op.or] = [
                { name: { [getLikeOp()]: q } },
                { email: { [getLikeOp()]: q } },
                { phone: { [getLikeOp()]: q } }
            ];
        }

        const rawUsers = await User.findAll({
            where,
            order: [['createdAt', 'DESC']]
        });

        const users = await Promise.all(rawUsers.map(async (u) => {
            const userObj = u.toJSON();
            delete userObj.passwordHash;

            const guestBookingsCount = await Booking.count({
                where: { [Op.or]: [{ guestEmail: u.email }, { guestId: `guest-${u.id}` }] }
            });

            const partnerBookingsCount = await Booking.count({
                where: { partnerId: u.id }
            });

            const listingsCount = await Property.count({
                where: { partnerId: u.id }
            });

            const totalSpent = await Booking.sum('totalAmount', {
                where: {
                    [Op.or]: [{ guestEmail: u.email }, { guestId: `guest-${u.id}` }],
                    bookingStatus: { [Op.in]: ['confirmed', 'completed'] }
                }
            }) || 0;

            const totalEarned = await Transaction.sum('netAmount', {
                where: { partnerId: u.id }
            }) || 0;

            userObj.bookingsCount = u.role === 'partner' ? partnerBookingsCount : guestBookingsCount;
            userObj.listingsCount = listingsCount;
            userObj.totalSpent = totalSpent;
            userObj.totalEarned = totalEarned;
            return userObj;
        }));

        res.json({ success: true, users, count: users.length });
    } catch (err) {
        console.error('[Admin Users Error]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch platform users.' });
    }
});

app.get('/api/admin/users/:id', requireSuperAdmin, async (req, res) => {
    try {
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        const userObj = user.toJSON();
        delete userObj.passwordHash;

        const properties = await Property.findAll({ where: { partnerId: user.id } });
        const bookings = await Booking.findAll({
            where: {
                [Op.or]: [
                    { guestEmail: user.email },
                    { guestId: `guest-${user.id}` },
                    { partnerId: user.id }
                ]
            },
            order: [['createdAt', 'DESC']]
        });

        res.json({ success: true, user: userObj, properties, bookings });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/admin/users/:id/toggle-status', requireSuperAdmin, async (req, res) => {
    try {
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

        if (user.id === req.adminUser.id) {
            return res.status(400).json({ success: false, message: 'Cannot suspend your own super administrator account.' });
        }

        user.status = user.status === 'active' ? 'suspended' : 'active';
        await user.save();

        if (user.status === 'suspended') {
            await AdminSession.destroy({ where: { userId: user.id } });
        }

        res.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                status: user.status
            },
            message: `User ${user.name} has been ${user.status === 'active' ? 'activated' : 'suspended'}.`
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// 5. Admin Property Listings Management
app.get(['/api/admin/listings', '/api/admin/properties'], requireSuperAdmin, async (req, res) => {
    try {
        const { status, city, search } = req.query;
        const where = {};
        if (status && status !== 'all') where.status = status;
        if (city && city !== 'all') where.city = city;
        if (search) {
            const q = `%${search.trim()}%`;
            where[Op.or] = [
                { propertyName: { [getLikeOp()]: q } },
                { title: { [getLikeOp()]: q } },
                { listingId: { [getLikeOp()]: q } },
                { city: { [getLikeOp()]: q } }
            ];
        }

        const rawProps = await Property.findAll({
            where,
            order: [['updatedAt', 'DESC']]
        });

        const listings = await Promise.all(rawProps.map(async (p) => {
            const obj = p.toJSON();
            const partner = await User.findByPk(p.partnerId) || await PartnerProfile.findOne({ where: { partnerId: p.partnerId } });
            obj.partnerName = partner ? (partner.name || partner.legalName || partner.displayName) : 'Rahul Varma';
            obj.partnerEmail = partner ? (partner.email || 'partner@pausehour.in') : 'partner@pausehour.in';
            return obj;
        }));

        const stats = {
            total: await Property.count(),
            active: await Property.count({ where: { status: 'Active' } }),
            pending: await Property.count({ where: { status: 'Pending' } }),
            draft: await Property.count({ where: { status: { [Op.in]: ['Draft', 'Rejected'] } } })
        };

        res.json({ success: true, listings, stats });
    } catch (err) {
        console.error('[Admin Listings Error]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch property listings.' });
    }
});

app.post('/api/admin/listings/:listingId/approve', requireSuperAdmin, async (req, res) => {
    try {
        const { listingId } = req.params;
        const prop = await Property.findOne({ where: { listingId } });
        if (!prop) return res.status(404).json({ success: false, message: 'Property listing not found.' });

        prop.status = 'Active';
        await prop.save();

        await Listing.update({ status: 'Active' }, { where: { listingId } });

        res.json({ success: true, message: `Listing "${prop.propertyName}" (${listingId}) approved and published live.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

app.post('/api/admin/listings/:listingId/reject', requireSuperAdmin, async (req, res) => {
    try {
        const { listingId } = req.params;
        const prop = await Property.findOne({ where: { listingId } });
        if (!prop) return res.status(404).json({ success: false, message: 'Property listing not found.' });

        prop.status = 'Draft';
        await prop.save();

        await Listing.update({ status: 'Draft' }, { where: { listingId } });

        res.json({ success: true, message: `Listing "${prop.propertyName}" (${listingId}) rejected / marked as draft.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// 6. Admin Bookings Ledger
app.get('/api/admin/bookings', requireSuperAdmin, async (req, res) => {
    try {
        const { status, search } = req.query;
        const where = {};
        if (status && status !== 'all') where.bookingStatus = status;
        if (search) {
            const q = `%${search.trim()}%`;
            where[Op.or] = [
                { orderId: { [getLikeOp()]: q } },
                { bookingId: { [getLikeOp()]: q } },
                { guestName: { [getLikeOp()]: q } },
                { guestEmail: { [getLikeOp()]: q } },
                { listingName: { [getLikeOp()]: q } }
            ];
        }

        const rawBookings = await Booking.findAll({
            where,
            order: [['createdAt', 'DESC']]
        });

        const bookings = await Promise.all(rawBookings.map(async (b) => {
            const bObj = b.toJSON();
            const prop = await Property.findOne({ where: { listingId: b.listingId } });
            const partner = await User.findByPk(b.partnerId) || await PartnerProfile.findOne({ where: { partnerId: b.partnerId } });
            bObj.propertyImage = prop ? prop.image : null;
            bObj.propertyCity = prop ? prop.city : b.listingLocation;
            bObj.partnerName = partner ? (partner.name || partner.legalName || partner.displayName) : 'Rahul Varma';
            bObj.partnerEmail = partner ? partner.email : 'partner@pausehour.in';
            return bObj;
        }));

        const stats = {
            total: await Booking.count(),
            confirmed: await Booking.count({ where: { bookingStatus: 'confirmed' } }),
            completed: await Booking.count({ where: { bookingStatus: 'completed' } }),
            cancelled: await Booking.count({ where: { bookingStatus: 'cancelled' } }),
            totalRevenue: await Booking.sum('totalAmount', { where: { bookingStatus: { [Op.in]: ['confirmed', 'completed'] } } }) || 0
        };

        res.json({ success: true, bookings, stats });
    } catch (err) {
        console.error('[Admin Bookings Error]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch platform bookings.' });
    }
});

// 7. Admin Transactions & Financial Ledger
app.get('/api/admin/transactions', requireSuperAdmin, async (req, res) => {
    try {
        const { search } = req.query;
        const where = {};
        if (search) {
            const q = `%${search.trim()}%`;
            where[Op.or] = [
                { bookingId: { [getLikeOp()]: q } }
            ];
        }

        const rawTxs = await Transaction.findAll({
            where,
            order: [['date', 'DESC'], ['id', 'DESC']],
            limit: 200
        });

        const transactions = await Promise.all(rawTxs.map(async (t) => {
            const tObj = t.toJSON();
            const booking = await Booking.findOne({ where: { [Op.or]: [{ bookingId: t.bookingId }, { orderId: t.bookingId }] } });
            const partner = await User.findByPk(t.partnerId) || await PartnerProfile.findOne({ where: { partnerId: t.partnerId } });
            tObj.guestName = booking ? booking.guestName : 'Guest Customer';
            tObj.listingName = booking ? booking.listingName : 'PauseHour Stay';
            tObj.partnerName = partner ? (partner.name || partner.legalName) : 'Space Partner';
            tObj.status = 'Completed';
            return tObj;
        }));

        const allTxs = await Transaction.findAll();
        let grossVolume = 0;
        let totalFees = 0;
        let netDisbursed = 0;
        allTxs.forEach(tx => {
            grossVolume += (tx.grossAmount || 0);
            totalFees += (tx.platformFee || 0);
            netDisbursed += (tx.netAmount || 0);
        });

        res.json({
            success: true,
            transactions,
            stats: {
                grossVolume,
                totalFees,
                netDisbursed,
                count: allTxs.length
            }
        });
    } catch (err) {
        console.error('[Admin Transactions Error]', err);
        res.status(500).json({ success: false, message: 'Failed to fetch financial transactions.' });
    }
});

app.get(['/pages/index.html', '/pages/index'], (req, res) => {
    res.redirect(301, '/');
});

app.use(express.static(path.join(__dirname), { extensions: ['html'] }));

function listenWithFallback(port) {
    const server = app.listen(port, () => {
        console.log(`PauseHour Server listening on http://localhost:${port}`);
    });
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            const nextPort = port === 3000 ? 3002 : port + 1;
            console.log(`Port ${port} in use, trying http://localhost:${nextPort}...`);
            listenWithFallback(nextPort);
        } else {
            console.error('Server error:', err);
        }
    });
}

// Only start the HTTP listener when executed directly (not in Vercel serverless or when imported as a module)
if (!isVercel && require.main === module) {
    const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 3000;
    listenWithFallback(DEFAULT_PORT);
}

module.exports = app;
module.exports.app = app;
module.exports.sequelize = sequelize;
module.exports.initDatabase = initDatabase;
module.exports.runInitialSeeds = runInitialSeeds;
module.exports.models = {
    TaxProfile,
    Transaction,
    UserProfile,
    PartnerProfile,
    PayoutAccount,
    NotificationPreference,
    Listing,
    Location,
    Property,
    ListingPhoto,
    ListingAvailability,
    Booking,
    Review,
    Conversation,
    Message,
    Session,
    AccountSecurity,
    User,
    AdminSession
};
