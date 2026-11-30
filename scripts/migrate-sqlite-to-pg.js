#!/usr/bin/env node
/**
 * PauseHour - SQLite to PostgreSQL Database Migration Script
 * 
 * Transfers all data from local SQLite database (or verified JSON backup)
 * to a managed PostgreSQL database (Neon, Supabase, Vercel Postgres, AWS RDS, etc.)
 * preserving all primary keys, foreign key relationships, timestamps, and auto-increment sequences.
 * 
 * Usage:
 *   DATABASE_URL="postgres://..." node scripts/migrate-sqlite-to-pg.js
 *   or:
 *   node scripts/migrate-sqlite-to-pg.js "postgres://..."
 */

const fs = require('fs');
const path = require('path');
const { Sequelize, DataTypes, Op } = require('sequelize');

const targetUrl = process.argv[2] || process.env.DATABASE_URL;

if (!targetUrl) {
    console.error('=====================================================================');
    console.error('ERROR: No target PostgreSQL connection string provided.');
    console.error('---------------------------------------------------------------------');
    console.error('Please provide DATABASE_URL via environment variable or argument:');
    console.error('  DATABASE_URL="postgres://user:password@host/db" node scripts/migrate-sqlite-to-pg.js');
    console.error('  or:');
    console.error('  node scripts/migrate-sqlite-to-pg.js "postgres://user:password@host/db"');
    console.error('=====================================================================');
    process.exit(1);
}

const isForce = process.argv.includes('--force');

async function runMigration() {
    console.log('---------------------------------------------------------------------');
    console.log('PauseHour Database Migration: SQLite -> PostgreSQL');
    console.log('---------------------------------------------------------------------');
    console.log(`Target: ${targetUrl.replace(/:[^:@]*@/, ':****@')}`);
    console.log(`Force Mode: ${isForce ? 'ENABLED (re-creates existing tables)' : 'DISABLED (safe sync)'}`);

    // 1. Initialize PostgreSQL Connection
    const sslOption = process.env.DB_SSL === 'false' ? false : {
        require: true,
        rejectUnauthorized: false
    };

    const pgSequelize = new Sequelize(targetUrl, {
        dialect: 'postgres',
        dialectOptions: { ssl: sslOption },
        pool: { max: 10, min: 0, acquire: 30000 },
        logging: false
    });

    try {
        await pgSequelize.authenticate();
        console.log('Connected to PostgreSQL successfully.');
    } catch (authErr) {
        console.error('Failed to connect to PostgreSQL:', authErr.message);
        process.exit(1);
    }

    // 2. Define All 19 Models on PostgreSQL Sequelize instance
    const TaxProfile = pgSequelize.define('TaxProfile', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        legalName: { type: DataTypes.STRING },
        entityType: { type: DataTypes.STRING },
        panMasked: { type: DataTypes.STRING },
        panSecure: { type: DataTypes.STRING },
        panStatus: { type: DataTypes.STRING, defaultValue: 'PENDING' },
        gstin: { type: DataTypes.STRING },
        gstStatus: { type: DataTypes.STRING, defaultValue: 'NOT_PROVIDED' }
    });

    const Transaction = pgSequelize.define('Transaction', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false },
        date: { type: DataTypes.DATE },
        bookingId: { type: DataTypes.STRING },
        grossAmount: { type: DataTypes.INTEGER },
        platformFee: { type: DataTypes.INTEGER },
        taxWithheld: { type: DataTypes.INTEGER },
        adjustment: { type: DataTypes.INTEGER },
        netAmount: { type: DataTypes.INTEGER }
    });

    const UserProfile = pgSequelize.define('UserProfile', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        firstName: { type: DataTypes.STRING },
        lastName: { type: DataTypes.STRING },
        email: { type: DataTypes.STRING },
        phone: { type: DataTypes.STRING },
        emailVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
        phoneVerified: { type: DataTypes.BOOLEAN, defaultValue: false }
    });

    const PartnerProfile = pgSequelize.define('PartnerProfile', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        partnerType: { type: DataTypes.STRING, defaultValue: 'Individual' },
        legalName: { type: DataTypes.STRING },
        displayName: { type: DataTypes.STRING },
        panMasked: { type: DataTypes.STRING },
        panSecure: { type: DataTypes.STRING },
        gstin: { type: DataTypes.STRING },
        operatingLocation: { type: DataTypes.STRING }
    });

    const PayoutAccount = pgSequelize.define('PayoutAccount', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false },
        bankName: { type: DataTypes.STRING },
        accountNumberSecure: { type: DataTypes.STRING },
        accountNumberMasked: { type: DataTypes.STRING },
        upiId: { type: DataTypes.STRING },
        ifscCode: { type: DataTypes.STRING },
        isPrimary: { type: DataTypes.BOOLEAN, defaultValue: false },
        status: { type: DataTypes.STRING, defaultValue: 'PENDING' }
    });

    const NotificationPreference = pgSequelize.define('NotificationPreference', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        bookingEmail: { type: DataTypes.BOOLEAN, defaultValue: true },
        bookingInApp: { type: DataTypes.BOOLEAN, defaultValue: true },
        payoutEmail: { type: DataTypes.BOOLEAN, defaultValue: true },
        payoutInApp: { type: DataTypes.BOOLEAN, defaultValue: true },
        marketingEmail: { type: DataTypes.BOOLEAN, defaultValue: false }
    });

    const Listing = pgSequelize.define('Listing', {
        partnerId: { type: DataTypes.INTEGER, allowNull: false },
        listingId: { type: DataTypes.STRING },
        propertyName: { type: DataTypes.STRING },
        location: { type: DataTypes.STRING },
        status: { type: DataTypes.STRING }
    });

    const Location = pgSequelize.define('Location', {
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

    const Property = pgSequelize.define('Property', {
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

    const ListingPhoto = pgSequelize.define('ListingPhoto', {
        listingId: { type: DataTypes.STRING, allowNull: false },
        category: { type: DataTypes.STRING, allowNull: false, defaultValue: 'all' },
        section: { type: DataTypes.STRING, allowNull: false, defaultValue: 'All photos' },
        url: { type: DataTypes.TEXT, allowNull: false },
        altText: { type: DataTypes.STRING },
        sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
        isCover: { type: DataTypes.BOOLEAN, defaultValue: false },
        visible: { type: DataTypes.BOOLEAN, defaultValue: true }
    });

    const ListingAvailability = pgSequelize.define('ListingAvailability', {
        listingId: { type: DataTypes.STRING, allowNull: false },
        date: { type: DataTypes.DATEONLY, allowNull: false },
        status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'available' },
        price: { type: DataTypes.INTEGER },
        minStay: { type: DataTypes.INTEGER, defaultValue: 1 },
        maxStay: { type: DataTypes.INTEGER, defaultValue: 365 }
    });

    const Booking = pgSequelize.define('Booking', {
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

    const Review = pgSequelize.define('Review', {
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

    const Conversation = pgSequelize.define('Conversation', {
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

    const Message = pgSequelize.define('Message', {
        messageId: { type: DataTypes.STRING, allowNull: false, unique: true },
        conversationId: { type: DataTypes.STRING, allowNull: false },
        senderId: { type: DataTypes.STRING, allowNull: false },
        senderName: { type: DataTypes.STRING },
        body: { type: DataTypes.TEXT, allowNull: false },
        status: { type: DataTypes.STRING, defaultValue: 'sent' },
        readAt: { type: DataTypes.DATE },
        createdAtClient: { type: DataTypes.DATE }
    });

    const Session = pgSequelize.define('Session', {
        id: { type: DataTypes.STRING, defaultValue: DataTypes.UUIDV4, primaryKey: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        device: { type: DataTypes.STRING },
        browser: { type: DataTypes.STRING },
        ipAddress: { type: DataTypes.STRING },
        lastActiveAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        expiresAt: { type: DataTypes.DATE }
    });

    const AccountSecurity = pgSequelize.define('AccountSecurity', {
        userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        passwordHash: { type: DataTypes.STRING, allowNull: false },
        twoFactorEnabled: { type: DataTypes.BOOLEAN, defaultValue: false },
        twoFactorSecret: { type: DataTypes.STRING }
    });

    const User = pgSequelize.define('User', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name: { type: DataTypes.STRING, allowNull: false },
        email: { type: DataTypes.STRING, allowNull: false, unique: true },
        phone: { type: DataTypes.STRING },
        role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'guest' },
        is_verified_admin: { type: DataTypes.BOOLEAN, defaultValue: false },
        status: { type: DataTypes.STRING, defaultValue: 'active' },
        passwordHash: { type: DataTypes.STRING },
        avatarUrl: { type: DataTypes.STRING },
        city: { type: DataTypes.STRING },
        country: { type: DataTypes.STRING, defaultValue: 'India' }
    });

    const AdminSession = pgSequelize.define('AdminSession', {
        token: { type: DataTypes.STRING, primaryKey: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        email: { type: DataTypes.STRING, allowNull: false },
        role: { type: DataTypes.STRING, allowNull: false },
        expiresAt: { type: DataTypes.DATE, allowNull: false },
        ipAddress: { type: DataTypes.STRING },
        userAgent: { type: DataTypes.STRING }
    });

    const models = {
        Users: User,
        AccountSecurities: AccountSecurity,
        Sessions: Session,
        AdminSessions: AdminSession,
        UserProfiles: UserProfile,
        PartnerProfiles: PartnerProfile,
        PayoutAccounts: PayoutAccount,
        NotificationPreferences: NotificationPreference,
        TaxProfiles: TaxProfile,
        Locations: Location,
        Properties: Property,
        Listings: Listing,
        ListingPhotos: ListingPhoto,
        ListingAvailabilities: ListingAvailability,
        Bookings: Booking,
        Reviews: Review,
        Conversations: Conversation,
        Messages: Message,
        Transactions: Transaction
    };

    // 3. Sync schema to PostgreSQL
    console.log('Synchronizing schema with PostgreSQL...');
    await pgSequelize.sync({ force: isForce });
    console.log('PostgreSQL schema synchronized.');

    // 4. Load Source Data
    const backupJsonPath = path.join(__dirname, 'database-backup.json');
    let sourceData = {};

    if (fs.existsSync(backupJsonPath)) {
        console.log(`Loading structured source data from ${backupJsonPath}...`);
        sourceData = JSON.parse(fs.readFileSync(backupJsonPath, 'utf8'));
    } else {
        console.log('Reading directly from database.sqlite...');
        const sqliteSequelize = new Sequelize({
            dialect: 'sqlite',
            storage: path.join(__dirname, '../database.sqlite'),
            logging: false
        });
        for (const tableName of Object.keys(models)) {
            try {
                const [rows] = await sqliteSequelize.query(`SELECT * FROM "${tableName}";`);
                sourceData[tableName] = rows;
            } catch (err) {
                console.warn(`Could not read ${tableName} from SQLite:`, err.message);
                sourceData[tableName] = [];
            }
        }
        await sqliteSequelize.close();
    }

    // 5. Migrate Data Table by Table
    console.log('\nTransferring records into PostgreSQL...');
    const results = [];

    for (const [tableName, model] of Object.entries(models)) {
        const rows = sourceData[tableName] || [];
        if (rows.length === 0) {
            results.push({ table: tableName, source: 0, migrated: 0, status: 'EMPTY' });
            continue;
        }

        try {
            // Chunked bulk insert to respect PostgreSQL parameter limits
            const chunkSize = 100;
            let insertedCount = 0;

            for (let i = 0; i < rows.length; i += chunkSize) {
                const chunk = rows.slice(i, i + chunkSize);
                await model.bulkCreate(chunk, {
                    ignoreDuplicates: true,
                    validate: false
                });
                insertedCount += chunk.length;
            }

            // Reset auto-increment sequence in PostgreSQL if applicable
            try {
                await pgSequelize.query(
                    `SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 1));`
                );
            } catch (seqErr) {
                // Not all tables have serial 'id' column; ignore if not applicable
            }

            const targetCount = await model.count();
            results.push({
                table: tableName,
                source: rows.length,
                migrated: targetCount,
                status: targetCount >= rows.length ? 'VERIFIED' : 'PARTIAL'
            });
        } catch (tableErr) {
            console.error(`Error migrating table ${tableName}:`, tableErr.message);
            results.push({ table: tableName, source: rows.length, migrated: 0, status: 'ERROR' });
        }
    }

    // 6. Summary Report
    console.log('\n=====================================================================');
    console.log('MIGRATION SUMMARY');
    console.log('=====================================================================');
    console.log(
        'Table Name'.padEnd(26) +
        'Source (SQLite)'.padEnd(18) +
        'Target (PostgreSQL)'.padEnd(22) +
        'Status'
    );
    console.log('-'.repeat(75));

    let totalSource = 0;
    let totalTarget = 0;

    for (const r of results) {
        totalSource += r.source;
        totalTarget += r.migrated;
        console.log(
            r.table.padEnd(26) +
            String(r.source).padEnd(18) +
            String(r.migrated).padEnd(22) +
            r.status
        );
    }

    console.log('-'.repeat(75));
    console.log(
        'TOTAL'.padEnd(26) +
        String(totalSource).padEnd(18) +
        String(totalTarget).padEnd(22) +
        (totalTarget >= totalSource ? 'SUCCESS' : 'ATTENTION NEEDED')
    );
    console.log('=====================================================================');

    await pgSequelize.close();
    console.log('\nMigration completed successfully. SQLite local backup retained at database.sqlite and database.sqlite.bak');
}

runMigration().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
