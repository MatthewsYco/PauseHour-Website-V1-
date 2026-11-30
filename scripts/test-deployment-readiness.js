#!/usr/bin/env node
/**
 * PauseHour - Comprehensive Production & Deployment Readiness Test Suite
 * Validates backend architecture, database operations, API routes, RBAC,
 * frontend asset integrity, and Vercel configuration.
 */

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const http = require('http');

const RESULTS = {
    passed: 0,
    failed: 0,
    warnings: 0,
    tests: []
};

function recordTest(category, name, passed, details = '') {
    if (passed) {
        RESULTS.passed++;
        console.log(`  [PASS] ${name}${details ? ' - ' + details : ''}`);
    } else {
        RESULTS.failed++;
        console.error(`  [FAIL] ${name} ${details ? '(' + details + ')' : ''}`);
    }
    RESULTS.tests.push({ category, name, passed, details });
}

// Mock Request/Response helper for Express in-memory invocation using native Node HTTP classes
function invokeExpress(app, method, url, headers = {}, body = null) {
    return new Promise((resolve) => {
        const req = new http.IncomingMessage();
        req.method = method;
        req.url = url;
        req.originalUrl = url;
        req.headers = { host: 'localhost', ...headers };
        req.query = {};
        req.body = body || {};

        if (url.includes('?')) {
            const qs = url.split('?')[1];
            req.query = Object.fromEntries(new URLSearchParams(qs));
        }

        const res = new http.ServerResponse(req);
        let responseBody = '';

        res.write = (chunk, encoding, callback) => {
            if (chunk) responseBody += chunk.toString();
            if (typeof encoding === 'function') encoding();
            if (typeof callback === 'function') callback();
            return true;
        };

        res.end = (chunk, encoding, callback) => {
            if (chunk) responseBody += chunk.toString();
            if (typeof encoding === 'function') encoding();
            if (typeof callback === 'function') callback();
            let json = null;
            try {
                json = JSON.parse(responseBody);
            } catch (e) {
                // Not JSON
            }
            resolve({
                statusCode: res.statusCode,
                headers: res.getHeaders(),
                body: responseBody,
                json
            });
        };

        app(req, res);
    });
}

async function runAudit() {
    console.log('=====================================================================');
    console.log('PAUSEHOUR - PRODUCTION DEPLOYMENT & ARCHITECTURE AUDIT');
    console.log('=====================================================================\n');

    // ─────────────────────────────────────────────────────────────────
    // SECTION A: RUNTIME PACKAGES & ENVIRONMENT
    // ─────────────────────────────────────────────────────────────────
    console.log('Section A: Package & Driver Dependencies');
    const requiredPackages = ['express', 'sequelize', 'pg', 'pg-hstore', 'pdfkit', 'csv-stringify', 'cors'];
    for (const pkg of requiredPackages) {
        try {
            require(pkg);
            recordTest('Dependencies', `Package '${pkg}' loads cleanly in Node.js runtime`, true);
        } catch (err) {
            recordTest('Dependencies', `Package '${pkg}' failed to load`, false, err.message);
        }
    }

    // ─────────────────────────────────────────────────────────────────
    // SECTION B: BACKEND SERVERLESS ARCHITECTURE & EXPORTS
    // ─────────────────────────────────────────────────────────────────
    console.log('\nSection B: Backend Architecture & Serverless Exports');
    let app, sequelize, models;
    try {
        const serverExport = require('../server');
        app = serverExport.app || serverExport;
        sequelize = serverExport.sequelize;
        models = serverExport.models;
        recordTest('Backend', 'server.js exports Express application for Vercel', typeof app === 'function');
        recordTest('Backend', 'server.js exports Sequelize database connection', !!sequelize);
        recordTest('Backend', 'server.js exports 19 unified Sequelize models', !!models && Object.keys(models).length >= 19, `Found ${Object.keys(models || {}).length} models`);
    } catch (err) {
        recordTest('Backend', 'Failed to load server.js module', false, err.message);
        process.exit(1);
    }

    try {
        const apiEntry = require('../api/index');
        recordTest('Backend', 'api/index.js exports function entrypoint for @vercel/node', typeof apiEntry === 'function');
    } catch (err) {
        recordTest('Backend', 'api/index.js failed to load', false, err.message);
    }

    // ─────────────────────────────────────────────────────────────────
    // SECTION C: DATABASE INITIALIZATION & CRUD VERIFICATION
    // ─────────────────────────────────────────────────────────────────
    console.log('\nSection C: Database Persistence & Relational Integrity');
    try {
        await sequelize.authenticate();
        recordTest('Database', `Sequelize dialect initialized successfully (${sequelize.getDialect()})`, true);
    } catch (err) {
        recordTest('Database', 'Sequelize authentication error', false, err.message);
    }

    // Verify User model and Super Admin presence
    try {
        const adminUser = await models.User.findOne({ where: { role: 'super_admin' } });
        recordTest('Database', 'Super Admin account exists in database', !!adminUser, adminUser ? adminUser.email : 'None found');
        
        const partnerUsers = await models.User.findAll({ where: { role: 'partner' } });
        recordTest('Database', 'Partner accounts exist in database', partnerUsers.length > 0, `Count: ${partnerUsers.length}`);

        const guestUsers = await models.User.findAll({ where: { role: 'guest' } });
        recordTest('Database', 'Guest accounts exist in database', guestUsers.length > 0, `Count: ${guestUsers.length}`);
    } catch (err) {
        recordTest('Database', 'User query verification failed', false, err.message);
    }

    // Verify Listings & Properties
    try {
        const propertyCount = await models.Property.count();
        recordTest('Database', 'Properties master table contains records', propertyCount > 0, `Count: ${propertyCount}`);

        const photosCount = await models.ListingPhoto.count();
        recordTest('Database', 'Listing photos table contains records', photosCount > 0, `Count: ${photosCount}`);

        const availCount = await models.ListingAvailability.count();
        recordTest('Database', 'Listing availability calendar table contains records', availCount > 0, `Count: ${availCount}`);
    } catch (err) {
        recordTest('Database', 'Property & listing query failed', false, err.message);
    }

    // Verify Bookings & Financial Transactions
    try {
        const bookingCount = await models.Booking.count();
        recordTest('Database', 'Bookings ledger contains active records', bookingCount > 0, `Count: ${bookingCount}`);

        const txCount = await models.Transaction.count();
        recordTest('Database', 'Financial transactions table contains records', txCount > 0, `Count: ${txCount}`);
    } catch (err) {
        recordTest('Database', 'Bookings & transactions query failed', false, err.message);
    }

    // ─────────────────────────────────────────────────────────────────
    // SECTION D: API ROUTING, RBAC & SECURITY VERIFICATION
    // ─────────────────────────────────────────────────────────────────
    console.log('\nSection D: API Routing, Diagnostics & RBAC Security');

    // 1. Health check
    const healthRes = await invokeExpress(app, 'GET', '/api/health');
    recordTest('API Routes', 'GET /api/health returns HTTP 200 with JSON status', healthRes.statusCode === 200 && healthRes.json?.status === 'ok', `Dialect: ${healthRes.json?.database}`);

    // 2. Public listings search
    const searchRes = await invokeExpress(app, 'GET', '/api/listings/search');
    recordTest('API Routes', 'GET /api/listings/search returns HTTP 200 with listings array', searchRes.statusCode === 200 && Array.isArray(searchRes.json?.results), `Found ${searchRes.json?.results?.length || 0} listings`);

    // 3. Location geocode endpoint
    const geoRes = await invokeExpress(app, 'GET', '/api/locations/geocode?q=Kolkata');
    recordTest('API Routes', 'GET /api/locations/geocode returns coordinates for locations', geoRes.statusCode === 200 && (geoRes.json?.lat !== undefined || geoRes.json?.displayName !== undefined), `Location: ${geoRes.json?.displayName || 'OK'}`);

    // 4. Partner Dashboard unauthorized block
    const partnerNoAuth = await invokeExpress(app, 'GET', '/api/partner/overview', { authorization: 'Bearer invalid-token-xyz' });
    recordTest('RBAC', 'GET /api/partner/overview rejects invalid tokens with HTTP 401', partnerNoAuth.statusCode === 401);

    // 5. Admin authentication: invalid login rejected
    const adminBadLogin = await invokeExpress(app, 'POST', '/api/admin/auth/login', {}, { email: 'hacker@pausehour.in', password: 'wrong' });
    recordTest('RBAC', 'POST /api/admin/auth/login rejects unauthorized emails with 401/403', adminBadLogin.statusCode === 401 || adminBadLogin.statusCode === 403);

    // 6. Admin authentication: valid super admin login
    const adminGoodLogin = await invokeExpress(app, 'POST', '/api/admin/auth/login', {}, { email: 'founder@pausehour.in', password: 'PauseHourPRCM@0526' });
    const adminToken = adminGoodLogin.json?.token;
    recordTest('RBAC', 'POST /api/admin/auth/login succeeds for company super_admin', adminGoodLogin.statusCode === 200 && !!adminToken);

    // 7. Admin endpoints protection
    const adminNoToken = await invokeExpress(app, 'GET', '/api/admin/users');
    recordTest('RBAC', 'GET /api/admin/users rejects requests without admin token with 401', adminNoToken.statusCode === 401);

    if (adminToken) {
        const adminUsers = await invokeExpress(app, 'GET', '/api/admin/users', { authorization: `Bearer ${adminToken}` });
        recordTest('Admin API', 'GET /api/admin/users returns user roster when authenticated', adminUsers.statusCode === 200 && Array.isArray(adminUsers.json?.users), `Users: ${adminUsers.json?.users?.length || 0}`);

        const adminProps = await invokeExpress(app, 'GET', '/api/admin/properties', { authorization: `Bearer ${adminToken}` });
        recordTest('Admin API', 'GET /api/admin/properties returns property inventory', adminProps.statusCode === 200 && Array.isArray(adminProps.json?.listings), `Listings: ${adminProps.json?.listings?.length || 0}`);

        const adminBookings = await invokeExpress(app, 'GET', '/api/admin/bookings', { authorization: `Bearer ${adminToken}` });
        recordTest('Admin API', 'GET /api/admin/bookings returns booking records', adminBookings.statusCode === 200 && Array.isArray(adminBookings.json?.bookings), `Bookings: ${adminBookings.json?.bookings?.length || 0}`);

        const adminTxs = await invokeExpress(app, 'GET', '/api/admin/transactions', { authorization: `Bearer ${adminToken}` });
        recordTest('Admin API', 'GET /api/admin/transactions returns financial ledger', adminTxs.statusCode === 200 && Array.isArray(adminTxs.json?.transactions), `Transactions: ${adminTxs.json?.transactions?.length || 0}`);
    }

    // ─────────────────────────────────────────────────────────────────
    // SECTION E: FRONTEND STATIC ASSETS & VERCEL ROUTING
    // ─────────────────────────────────────────────────────────────────
    console.log('\nSection E: Frontend Files & Vercel CDN Configuration');
    const coreFrontendFiles = [
        'index.html',
        'pages/guest/explore.html',
        'pages/guest/property.html',
        'pages/guest/checkout.html',
        'pages/guest/trips.html',
        'pages/guest/favourites.html',
        'pages/guest/messages.html',
        'pages/guest/profile.html',
        'pages/guest/settings.html',
        'pages/guest/bookings.html',
        'pages/guest/login.html',
        'pages/guest/help.html',
        'pages/partner/login.html',
        'pages/partner/dashboard.html',
        'pages/partner/listing-editor.html',
        'pages/partner/onboarding.html',
        'admin/index.html',
        'admin/login.html',
        'assets/css/global.css',
        'assets/css/homepage.css',
        'assets/css/finance.css',
        'assets/js/components/listing-property-components.js',
        'assets/js/explore/explore-page.js'
    ];

    for (const relPath of coreFrontendFiles) {
        const fullPath = path.join(__dirname, '..', relPath);
        const exists = fs.existsSync(fullPath);
        recordTest('Frontend', `Static asset exists: ${relPath}`, exists);
    }

    // Validate vercel.json
    try {
        const vercelJsonPath = path.join(__dirname, '..', 'vercel.json');
        const vercelContent = JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'));
        recordTest('Vercel Config', 'vercel.json parses as valid JSON', true);
        recordTest('Vercel Config', 'vercel.json defines version 2 routing', vercelContent.version === 2);
        
        const hasApiRewrite = vercelContent.rewrites?.some(r => r.source === '/api/(.*)' && r.destination === '/api/index.js');
        recordTest('Vercel Config', 'vercel.json rewrites /api/(.*) to /api/index.js', hasApiRewrite);
    } catch (err) {
        recordTest('Vercel Config', 'vercel.json validation failed', false, err.message);
    }

    // Validate .gitignore & .env.example
    const gitignorePath = path.join(__dirname, '..', '.gitignore');
    const gitignoreContent = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
    recordTest('Security', '.gitignore excludes .env files', gitignoreContent.includes('.env'));
    recordTest('Security', '.gitignore excludes .vercel folder', gitignoreContent.includes('.vercel'));

    const envExamplePath = path.join(__dirname, '..', '.env.example');
    const envExampleExists = fs.existsSync(envExamplePath);
    recordTest('Security', '.env.example template file is provided', envExampleExists);

    // ─────────────────────────────────────────────────────────────────
    // SUMMARY
    // ─────────────────────────────────────────────────────────────────
    console.log('\n=====================================================================');
    console.log(`AUDIT RESULTS: ${RESULTS.passed} PASSED, ${RESULTS.failed} FAILED`);
    console.log('=====================================================================');

    if (RESULTS.failed > 0) {
        console.error('Audit encountered failures. Please resolve before deployment.');
        process.exit(1);
    } else {
        console.log('All tests PASSED! The application is verified ready for PostgreSQL & Vercel deployment.\n');
        process.exit(0);
    }
}

runAudit().catch(err => {
    console.error('Unexpected audit failure:', err);
    process.exit(1);
});
