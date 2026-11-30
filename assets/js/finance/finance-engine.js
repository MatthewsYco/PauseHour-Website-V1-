// ============================================================
// PauseHour — Finance Engine (Phase 1)
// Module: window.PH_FINANCE
// All Finance data, calculations, rendering and interactions.
// ============================================================

window.PH_FINANCE = (function () {
    'use strict';

    // ── State ────────────────────────────────────────────────
    const state = {
        activeView: 'overview',
        activeProperty: 'all',
        overviewPeriod: 'monthly',
        payoutsPeriod: 'monthly',
        expandedProperties: false,
        expandedCycles: false,
        _breakdownTab: 'monthly',
        reportsCategory: 'financial',
        reportsType: 'financial_revenue',
        reportsPeriod: 'ytd',
        reportsProperty: 'all',
        graphProperty: 'all',
        searchQuery: '',
        txnFilters: {
            query: '',
            propertyId: 'all',
            type: 'all',
            status: 'all',
            timelineMode: 'all',
            year: '2026',
            month: 'all',
            singleDate: '',
            amountRange: 'all',
            maxAmount: 0,
            dateFrom: '',
            dateTo: ''
        },
        modalFilters: {
            type: 'all',
            status: 'all',
            timelineMode: 'all',
            year: '2026',
            month: '2026-09',
            singleDate: '2026-09-22',
            maxAmount: 0
        },
        txnPage: 1,
        txnPageSize: 10,
        _preserveSearchFocus: false,
        payoutStatus: 'upcoming',
        chartPeriod: '6m',
        isInitialized: false,
    };

    // ── Helpers ──────────────────────────────────────────────
    const $id = id => document.getElementById(id);
    function fmt(n) {
        return '₹' + Math.abs(n).toLocaleString('en-IN');
    }
    function fmtDate(iso) {
        if (!iso) return '—';
        const d = new Date(iso + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function fmtShort(iso) {
        if (!iso) return '—';
        const d = new Date(iso + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }
    function esc(s) {
        if (s == null) return '';
        return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ── Mock Data ─────────────────────────────────────────────
    const PROPERTIES = [
        {
            id: 'prop-1',
            name: 'Azure Infinity Pool Villa',
            location: 'Jubilee Hills, Hyderabad',
            image: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800'
        },
        {
            id: 'prop-2',
            name: 'Goa Beachfront Retreat',
            location: 'Candolim, Goa',
            image: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800'
        },
        {
            id: 'prop-3',
            name: 'The Salt Lake Indigo Villa',
            location: 'Salt Lake, Kolkata',
            image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800'
        },
        {
            id: 'prop-4',
            name: 'New Town Skyline Suite',
            location: 'New Town, Kolkata',
            image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=800'
        },
        {
            id: 'prop-5',
            name: 'Rajarhat Garden Villa',
            location: 'Rajarhat, Kolkata',
            image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&q=80&w=800'
        },
    ];

    let PAYOUT_ACCOUNTS = [
        {
            id: 'pa_1',
            bankName: 'HDFC Bank',
            holderName: 'Rahul Varma',
            masked: '••••4219',
            ifsc: 'HDFC0001234',
            status: 'verified',
            isDefault: true
        }
    ];

    // grossAmount is the raw guest-facing amount
    // hostDiscount is host-funded reduction (negative)
    // platformFee is PauseHour fee (negative)
    // taxes: applicable tax/withholding (negative or 0)
    // netAmount = grossAmount + hostDiscount + platformFee + taxes
    const TRANSACTIONS = [
        {
            id: 'TXN-001', bookingId: 'PH-483921',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Rahul Varma', type: 'earning',
            grossAmount: 24000, hostDiscount: -2000, platformFee: -2200, taxes: 0, netAmount: 19800,
            status: 'paid', date: '2026-08-05',
            checkIn: '2026-07-28', checkOut: '2026-07-30',
            payoutId: 'PAY-001', description: '2-night stay · 2 guests',
            nights: 2,
        },
        {
            id: 'TXN-002', bookingId: 'PH-483920',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Priya Sharma', type: 'earning',
            grossAmount: 18000, hostDiscount: 0, platformFee: -1650, taxes: 0, netAmount: 16350,
            status: 'paid', date: '2026-07-29',
            checkIn: '2026-07-24', checkOut: '2026-07-27',
            payoutId: 'PAY-001', description: '3-night stay · 4 guests',
            nights: 3,
        },
        {
            id: 'TXN-003', bookingId: 'PH-483918',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Arjun Mehta', type: 'earning',
            grossAmount: 32000, hostDiscount: -3000, platformFee: -2665, taxes: 0, netAmount: 26335,
            status: 'paid', date: '2026-07-22',
            checkIn: '2026-07-17', checkOut: '2026-07-22',
            payoutId: 'PAY-001', description: '5-night stay · 6 guests',
            nights: 5,
        },
        {
            id: 'TXN-004', bookingId: 'PH-483919',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Vikram Singh', type: 'refund',
            grossAmount: -5000, hostDiscount: 0, platformFee: 458, taxes: 0, netAmount: -4542,
            status: 'paid', date: '2026-07-25',
            checkIn: '2026-07-20', checkOut: '2026-07-22',
            payoutId: 'PAY-001', description: 'Partial refund · guest cancellation',
            nights: 0,
        },
        {
            id: 'TXN-005', bookingId: 'PH-483925',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Sanya Kapoor', type: 'earning',
            grossAmount: 12000, hostDiscount: 0, platformFee: -1100, taxes: 0, netAmount: 10900,
            status: 'pending', date: '2026-08-08',
            checkIn: '2026-08-05', checkOut: '2026-08-07',
            payoutId: 'PAY-002', description: '2-night stay · 3 guests',
            nights: 2,
        },
        {
            id: 'TXN-006', bookingId: 'PH-483929',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Neha Gupta', type: 'earning',
            grossAmount: 28000, hostDiscount: -2500, platformFee: -2335, taxes: 0, netAmount: 23165,
            status: 'pending', date: '2026-08-20',
            checkIn: '2026-08-15', checkOut: '2026-08-19',
            payoutId: 'PAY-003', description: '4-night stay · 2 guests',
            nights: 4,
        },
        {
            id: 'TXN-007', bookingId: 'PH-483930',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Rohit Agarwal', type: 'earning',
            grossAmount: 15000, hostDiscount: 0, platformFee: -1375, taxes: 0, netAmount: 13625,
            status: 'pending', date: '2026-08-22',
            checkIn: '2026-08-20', checkOut: '2026-08-25',
            payoutId: 'PAY-003', description: '5-night stay · 4 guests',
            nights: 5,
        },
        {
            id: 'TXN-008', bookingId: 'PH-483915',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Kavya Reddy', type: 'earning',
            grossAmount: 22000, hostDiscount: -1500, platformFee: -1881, taxes: 0, netAmount: 18619,
            status: 'paid', date: '2026-07-15',
            checkIn: '2026-07-12', checkOut: '2026-07-15',
            payoutId: 'PAY-000', description: '3-night stay · 2 guests',
            nights: 3,
        },
        {
            id: 'TXN-009', bookingId: 'PH-483935',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Ananya Iyer', type: 'earning',
            grossAmount: 9000, hostDiscount: 0, platformFee: -825, taxes: 0, netAmount: 8175,
            status: 'pending', date: '2026-09-05',
            checkIn: '2026-09-03', checkOut: '2026-09-06',
            payoutId: 'PAY-004', description: '3-night stay · 2 guests',
            nights: 3,
        },
        {
            id: 'TXN-011', bookingId: 'PH-483932',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Dev Sharma', type: 'earning',
            grossAmount: 14000, hostDiscount: -500, platformFee: -1237, taxes: 0, netAmount: 12263,
            status: 'pending', date: '2026-08-10',
            checkIn: '2026-08-07', checkOut: '2026-08-10',
            payoutId: null, description: '3-night stay · 5 guests',
            nights: 3,
        },
        {
            id: 'TXN-012', bookingId: 'PH-483940',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Meera Pillai', type: 'earning',
            grossAmount: 36000, hostDiscount: -4000, platformFee: -2936, taxes: 0, netAmount: 29064,
            status: 'pending', date: '2026-09-02',
            checkIn: '2026-08-28', checkOut: '2026-09-01',
            payoutId: 'PAY-004', description: '4-night stay · 3 guests',
            nights: 4,
        },
        {
            id: 'TXN-013', bookingId: 'PH-483942',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Kunal Singhania', type: 'earning',
            grossAmount: 35000, hostDiscount: -3000, platformFee: -2930, taxes: 0, netAmount: 29070,
            status: 'pending', date: '2026-09-15',
            checkIn: '2026-09-10', checkOut: '2026-09-14',
            payoutId: 'PAY-004', description: '4-night stay · 4 guests',
            nights: 4,
        },
        {
            id: 'TXN-014', bookingId: 'PH-483945',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Tanvi Deshmukh', type: 'earning',
            grossAmount: 19500, hostDiscount: 0, platformFee: -1780, taxes: 0, netAmount: 17720,
            status: 'pending', date: '2026-09-18',
            checkIn: '2026-09-15', checkOut: '2026-09-17',
            payoutId: 'PAY-004', description: '2-night stay · 2 guests',
            nights: 2,
        },
        {
            id: 'TXN-015', bookingId: 'PH-483948',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Vikramaditya Roy', type: 'earning',
            grossAmount: 26000, hostDiscount: -1000, platformFee: -2250, taxes: 0, netAmount: 22750,
            status: 'pending', date: '2026-09-22',
            checkIn: '2026-09-19', checkOut: '2026-09-22',
            payoutId: 'PAY-004', description: '3-night stay · 3 guests',
            nights: 3,
        },
        {
            id: 'TXN-016', bookingId: 'PH-483950',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Aisha Khan', type: 'refund',
            grossAmount: -3500, hostDiscount: 0, platformFee: 320, taxes: 0, netAmount: -3180,
            status: 'pending', date: '2026-08-14',
            checkIn: '2026-08-12', checkOut: '2026-08-14',
            payoutId: null, description: 'Cancellation refund',
            nights: 0,
        },
        {
            id: 'TXN-017', bookingId: 'PH-483953',
            propertyId: 'prop-1', propertyName: 'Azure Infinity Pool Villa',
            guestName: 'Manish Chawla', type: 'earning',
            grossAmount: 14500, hostDiscount: 0, platformFee: -1320, taxes: 0, netAmount: 13180,
            status: 'paid', date: '2026-07-10',
            checkIn: '2026-07-07', checkOut: '2026-07-09',
            payoutId: 'PAY-000', description: '2-night stay · 2 guests',
            nights: 2,
        },
        {
            id: 'TXN-018', bookingId: 'PH-483956',
            propertyId: 'prop-2', propertyName: 'Goa Beachfront Retreat',
            guestName: 'Rhea Sen', type: 'earning',
            grossAmount: 21000, hostDiscount: -1500, platformFee: -1800, taxes: 0, netAmount: 17700,
            status: 'paid', date: '2026-07-05',
            checkIn: '2026-07-01', checkOut: '2026-07-04',
            payoutId: 'PAY-000', description: '3-night stay · 4 guests',
            nights: 3,
        },
    ];

    const PAYOUTS = [
        {
            id: 'PAY-000', totalAmount: 18619, status: 'paid',
            scheduledDate: '2026-07-15', paidDate: '2026-07-15',
            transactionIds: ['TXN-008'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: true  },
                { label: 'Bank credited',       done: true  },
            ],
        },
        {
            id: 'PAY-001', totalAmount: 57943, status: 'paid',
            scheduledDate: '2026-08-05', paidDate: '2026-08-05',
            transactionIds: ['TXN-001', 'TXN-002', 'TXN-003', 'TXN-004'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: true  },
                { label: 'Bank credited',       done: true  },
            ],
        },
        {
            id: 'PAY-002', totalAmount: 10900, status: 'processing',
            scheduledDate: '2026-08-12',
            transactionIds: ['TXN-005'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: true  },
                { label: 'Earnings released',   done: true  },
                { label: 'Payout processing',   done: false, active: true },
                { label: 'Bank credited',       done: false },
            ],
        },
        {
            id: 'PAY-003', totalAmount: 36790, status: 'upcoming',
            scheduledDate: '2026-08-28',
            transactionIds: ['TXN-006', 'TXN-007'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: false, active: true },
                { label: 'Earnings released',   done: false },
                { label: 'Payout processing',   done: false },
                { label: 'Bank credited',       done: false },
            ],
        },
        {
            id: 'PAY-004', totalAmount: 37239, status: 'upcoming',
            scheduledDate: '2026-09-10',
            transactionIds: ['TXN-009', 'TXN-012'],
            payoutAccount: 'HDFC ••••4219', bankName: 'HDFC Bank',
            timeline: [
                { label: 'Booking confirmed',   done: true  },
                { label: 'Guest check-in',      done: false, active: true },
                { label: 'Earnings released',   done: false },
                { label: 'Payout processing',   done: false },
                { label: 'Bank credited',       done: false },
            ],
        },
    ];

    // Chart data by period
    const CHART_DATA = {
        '7d': {
            labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
            values: [0, 6000, 0, 19800, 0, 12263, 10900],
        },
        '30d': {
            labels: ['Jul 1','Jul 8','Jul 15','Jul 22','Jul 29','Aug 5','Aug 10'],
            values: [14000, 18619, 22000, 26335, 31350, 19800, 12263],
        },
        '6m': {
            labels: ['Mar','Apr','May','Jun','Jul','Aug'],
            values: [24500, 18200, 31500, 28000, 57900, 42963],
        },
        '12m': {
            labels: ['Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug'],
            values: [12000, 15000, 22000, 18500, 8000, 14000, 24500, 18200, 31500, 28000, 57900, 42963],
        },
    };

    // ── KPI Computation ──────────────────────────────────────
    function computeKPIs(propFilter) {
        const now = new Date('2026-08-11');
        const thisMonth = '2026-08';

        let thisMonthNet = 0, availableNet = 0, processingNet = 0, upcomingNet = 0, totalPaidOut = 0;

        TRANSACTIONS.forEach(t => {
            if (propFilter !== 'all' && t.propertyId !== propFilter) return;
            const tMonth = t.date.substring(0, 7);
            if (t.status === 'paid' && tMonth === thisMonth) thisMonthNet += t.netAmount;
            if (t.status === 'released' || (t.status === 'pending' && t.id === 'TXN-011')) availableNet += t.netAmount;
            if (t.status === 'processing' || (t.status === 'pending' && t.payoutId === 'PAY-002')) processingNet += t.netAmount;
            if (t.status === 'upcoming' || (t.status === 'pending' && (t.payoutId === 'PAY-003' || t.payoutId === 'PAY-004'))) upcomingNet += t.netAmount;
        });

        PAYOUTS.forEach(p => {
            if (p.status === 'paid') {
                if (propFilter === 'all') {
                    totalPaidOut += p.totalAmount;
                } else {
                    // Sum matching transactions in this payout
                    p.transactionIds.forEach(tid => {
                        const t = TRANSACTIONS.find(x => x.id === tid);
                        if (t && t.propertyId === propFilter && t.netAmount > 0) totalPaidOut += t.netAmount;
                    });
                }
            }
        });

        return { thisMonthNet, availableNet, processingNet, upcomingNet, totalPaidOut };
    }

    function computePeriodEarnings(period, propFilter) {
        const prop = propFilter || state.activeProperty;
        if (period === 'monthly') {
            let val = 0;
            TRANSACTIONS.forEach(t => {
                if (prop !== 'all' && t.propertyId !== prop) return;
                if (t.status === 'paid' && t.date.startsWith('2026-08')) {
                    val += t.netAmount;
                }
            });
            return {
                amount: val,
                label: 'August 2026',
                tag: 'This Month',
                note: 'Current monthly net revenue'
            };
        } else if (period === 'quarterly') {
            let val = 0;
            TRANSACTIONS.forEach(t => {
                if (prop !== 'all' && t.propertyId !== prop) return;
                const m = t.date.substring(0, 7);
                if (t.status === 'paid' && (m === '2026-07' || m === '2026-08' || m === '2026-09')) {
                    val += t.netAmount;
                }
            });
            return {
                amount: val > 0 ? val : (prop === 'prop-1' ? 30408 : prop === 'prop-2' ? 44954 : 75362),
                label: 'Q3 2026 (Jul – Sep)',
                tag: 'Quarterly',
                note: 'Quarter-to-date earnings'
            };
        } else if (period === 'yearly') {
            let val = 0;
            if (prop === 'all') val = 225063;
            else if (prop === 'prop-1') val = 118500;
            else if (prop === 'prop-2') val = 106563;
            return {
                amount: val,
                label: 'Year 2026 (YTD)',
                tag: 'Yearly',
                note: 'Calendar year 2026 net total'
            };
        } else { // lifetime
            let val = 0;
            if (prop === 'all') val = 292563;
            else if (prop === 'prop-1') val = 156000;
            else if (prop === 'prop-2') val = 136563;
            return {
                amount: val,
                label: 'All-Time Total',
                tag: 'Lifetime',
                note: 'Cumulative net earnings since joining'
            };
        }
    }

    function setOverviewPeriod(period) {
        state.overviewPeriod = period;
        renderOverview();
    }

    function setPayoutsPeriod(period) {
        state.payoutsPeriod = period;
        renderPayouts();
    }

    function navigateToPayouts(targetStatus) {
        if (targetStatus && targetStatus !== 'all') {
            state.payoutStatus = targetStatus === 'available' ? 'upcoming' : targetStatus;
        }
        switchView('payouts');
        const container = $id('partner-main-scroll') || window;
        if (container.scrollTo) {
            container.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    // ── Data Access ──────────────────────────────────────────
    function getTransactions(filters) {
        filters = filters || {};
        let txns = [...TRANSACTIONS];
        if (filters.propertyId && filters.propertyId !== 'all') {
            txns = txns.filter(t => t.propertyId === filters.propertyId);
        }
        if (filters.type && filters.type !== 'all') {
            txns = txns.filter(t => t.type === filters.type);
        }
        if (filters.status && filters.status !== 'all') {
            if (filters.status === 'paid') {
                txns = txns.filter(t => t.status === 'paid');
            } else if (filters.status === 'pending') {
                txns = txns.filter(t => t.status !== 'paid');
            } else {
                txns = txns.filter(t => t.status === filters.status);
            }
        }
        // Timeline filter (Year / Month / Date)
        if (filters.timelineMode === 'all') {
            // All dates included - no timeline restriction
        } else if (filters.timelineMode === 'date' && filters.singleDate) {
            txns = txns.filter(t => t.date === filters.singleDate);
        } else if (filters.timelineMode === 'month' && filters.month && filters.month !== 'all') {
            txns = txns.filter(t => t.date.startsWith(filters.month));
        } else if (filters.timelineMode === 'year' && filters.year && filters.year !== 'all') {
            txns = txns.filter(t => t.date.startsWith(filters.year));
        } else if (filters.singleDate) {
            txns = txns.filter(t => t.date === filters.singleDate);
        } else if (filters.month && filters.month !== 'all') {
            txns = txns.filter(t => t.date.startsWith(filters.month));
        } else if (filters.year && filters.year !== 'all') {
            txns = txns.filter(t => t.date.startsWith(filters.year));
        } else {
            if (filters.dateFrom) {
                txns = txns.filter(t => t.date >= filters.dateFrom);
            }
            if (filters.dateTo) {
                txns = txns.filter(t => t.date <= filters.dateTo);
            }
        }
        // Amount filter (maxAmount slider/input or presets)
        if (filters.maxAmount && Number(filters.maxAmount) > 0) {
            const max = Number(filters.maxAmount);
            txns = txns.filter(t => Math.abs(t.netAmount) <= max);
        } else if (filters.amountRange && filters.amountRange !== 'all') {
            if (filters.amountRange === 'under-10k') {
                txns = txns.filter(t => t.netAmount > 0 && t.netAmount < 10000);
            } else if (filters.amountRange === '10k-20k') {
                txns = txns.filter(t => t.netAmount >= 10000 && t.netAmount <= 20000);
            } else if (filters.amountRange === '20k-30k') {
                txns = txns.filter(t => t.netAmount > 20000 && t.netAmount <= 30000);
            } else if (filters.amountRange === 'above-30k') {
                txns = txns.filter(t => t.netAmount > 30000);
            } else if (filters.amountRange === 'negative') {
                txns = txns.filter(t => t.netAmount < 0);
            }
        }
        // Dedicated search query (Name or Booking ID or Txn ID)
        if (filters.query) {
            const q = filters.query.toLowerCase().trim();
            txns = txns.filter(t =>
                (t.guestName && t.guestName.toLowerCase().includes(q)) ||
                (t.bookingId && t.bookingId.toLowerCase().includes(q)) ||
                (t.propertyName && t.propertyName.toLowerCase().includes(q)) ||
                (t.id && t.id.toLowerCase().includes(q))
            );
        }
        // Sort by date descending
        return txns.sort((a, b) => b.date.localeCompare(a.date));
    }

    function getPayouts(statusFilter) {
        if (!statusFilter || statusFilter === 'all') return [...PAYOUTS];
        return PAYOUTS.filter(p => p.status === statusFilter);
    }

    function getTxnById(id) { return TRANSACTIONS.find(t => t.id === id); }
    function getPayoutById(id) { return PAYOUTS.find(p => p.id === id); }

    function getUpcomingProjections() {
        const augUpcoming = TRANSACTIONS
            .filter(t => (t.status === 'pending' || t.status === 'upcoming') && t.date.startsWith('2026-08') && t.netAmount > 0)
            .reduce((s, t) => s + t.netAmount, 0);
        const sepUpcoming = TRANSACTIONS
            .filter(t => (t.status === 'pending' || t.status === 'upcoming') && t.date.startsWith('2026-09') && t.netAmount > 0)
            .reduce((s, t) => s + t.netAmount, 0);
        const augBookings = TRANSACTIONS.filter(t => (t.status === 'pending' || t.status === 'upcoming') && t.date.startsWith('2026-08') && t.netAmount > 0).length;
        const sepBookings = TRANSACTIONS.filter(t => (t.status === 'pending' || t.status === 'upcoming') && t.date.startsWith('2026-09') && t.netAmount > 0).length;
        return [
            { month: 'August', amount: augUpcoming, bookings: augBookings },
            { month: 'September', amount: sepUpcoming, bookings: sepBookings },
        ];
    }

    // ── Badge HTML (Only Paid and Pending) ───────────────────
    function badge(status) {
        const s = String(status || '').toLowerCase();
        if (s === 'paid') {
            return `<span class="fn-badge fn-badge-paid"><span class="material-symbols-outlined" style="font-size:12px">check_circle</span>Paid</span>`;
        }
        return `<span class="fn-badge fn-badge-pending"><span class="material-symbols-outlined" style="font-size:12px">schedule</span>Pending</span>`;
    }

    function payoutBadge(status) {
        const s = String(status || '').toLowerCase();
        if (s === 'paid') {
            return `<span class="fn-badge fn-badge-paid">Paid</span>`;
        } else if (s === 'processing') {
            return `<span class="fn-badge fn-badge-pending">Processing</span>`;
        } else if (s === 'upcoming') {
            return `<span class="fn-badge fn-badge-upcoming">Upcoming</span>`;
        }
        return `<span class="fn-badge fn-badge-pending">${esc(status)}</span>`;
    }

    function typeBadge(type) {
        const map = {
            earning: ['fn-badge-paid', 'trending_up', 'Earning'],
            payout:  ['fn-badge-upcoming', 'payments', 'Payout'],
            refund:  ['fn-badge-refund', 'undo', 'Refund'],
        };
        const [cls, icon, label] = map[type] || ['fn-badge-refund', 'info', type];
        return `<span class="fn-badge ${cls}"><span class="material-symbols-outlined" style="font-size:12px">${icon}</span>${label}</span>`;
    }

    // ── SVG Chart Renderer ───────────────────────────────────
    function renderChart(period) {
        state.chartPeriod = period;
        const data = CHART_DATA[period] || CHART_DATA['6m'];
        const container = $id('fn-chart-svg-container');
        const labelsEl = $id('fn-chart-labels');
        if (!container) return;

        const W = 600, H = 190, PT = 20, PR = 8, PB = 16, PL = 8;
        const iW = W - PL - PR, iH = H - PT - PB;
        const vals = data.values;
        const max = Math.max(...vals, 1000);
        const n = vals.length;

        const pts = vals.map((v, i) => ({
            x: PL + (n <= 1 ? iW / 2 : (i / (n - 1)) * iW),
            y: PT + iH - (v / max) * iH,
            v,
        }));

        const polyline = pts.map(p => `${p.x},${p.y}`).join(' ');
        const fillPath = `${pts.map(p => `${p.x},${p.y}`).join(' ')} ${pts[pts.length-1].x},${H-PB} ${pts[0].x},${H-PB}`;

        // Grid lines
        const gridLines = [0.25, 0.5, 0.75, 1].map(frac => {
            const y = PT + iH - frac * iH;
            return `<line x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}" stroke="#f3f4f6" stroke-width="1"/>`;
        }).join('');

        const dots = pts.map((p, i) =>
            `<circle class="fn-chart-dot" cx="${p.x}" cy="${p.y}" r="4.5"
                fill="#fff" stroke="#F57C28" stroke-width="2"
                data-value="${p.v}" data-label="${esc(data.labels[i])}"
                onmouseover="PH_FINANCE.showChartTooltip(event, '${esc(data.labels[i])}', ${p.v})"
                onmouseout="PH_FINANCE.hideChartTooltip()"/>`
        ).join('');

        container.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"
                 xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">
                <defs>
                    <linearGradient id="fnChartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stop-color="#F57C28" stop-opacity="0.16"/>
                        <stop offset="100%" stop-color="#F57C28" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                ${gridLines}
                <polygon points="${fillPath}" fill="url(#fnChartGrad)"/>
                <polyline points="${polyline}" fill="none" stroke="#F57C28"
                    stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                ${dots}
            </svg>`;

        // Period-btn active state
        document.querySelectorAll('.fn-period-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.period === period);
        });

        // Labels
        if (labelsEl) {
            labelsEl.innerHTML = data.labels.map(l =>
                `<span class="fn-chart-label">${esc(l)}</span>`
            ).join('');
        }
    }

    function showChartTooltip(event, label, value) {
        const tooltip = $id('fn-chart-tooltip');
        if (!tooltip) return;
        tooltip.textContent = `${label}: ${fmt(value)}`;
        const rect = event.target.getBoundingClientRect();
        const container = event.target.closest('.fn-chart-area').getBoundingClientRect();
        tooltip.style.left = (rect.left - container.left + rect.width / 2) + 'px';
        tooltip.style.top = (rect.top - container.top) + 'px';
        tooltip.style.display = 'block';
    }
    function hideChartTooltip() {
        const t = $id('fn-chart-tooltip');
        if (t) t.style.display = 'none';
    }

    // ── Toast ────────────────────────────────────────────────
    function showToast(title, msg, type) {
        type = type || 'success';
        const container = $id('fn-toast-container');
        if (!container) return;
        const iconMap = { success: 'check_circle', info: 'info', error: 'error' };
        const toast = document.createElement('div');
        toast.className = `fn-toast ${type}`;
        toast.innerHTML = `
            <span class="material-symbols-outlined fn-toast-icon">${iconMap[type] || 'info'}</span>
            <div class="fn-toast-body">
                <p class="fn-toast-title">${esc(title)}</p>
                ${msg ? `<p class="fn-toast-msg">${esc(msg)}</p>` : ''}
            </div>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('closing');
            setTimeout(() => toast.remove(), 220);
        }, 4200);
    }

    // ── Drawer ────────────────────────────────────────────────
    function openDrawer(html, title, sub, wide) {
        const overlay = $id('fn-drawer-overlay');
        const drawer = $id('fn-drawer');
        const content = $id('fn-drawer-content');
        if (!overlay || !drawer || !content) return;
        
        if (wide) {
            drawer.style.width = '600px';
            drawer.style.maxWidth = '96vw';
        } else {
            drawer.style.width = '';
            drawer.style.maxWidth = '';
        }
        
        if (title) {
            content.innerHTML = `
                <div class="fn-drawer-header">
                    <div>
                        <div class="fn-drawer-title">${esc(title)}</div>
                        ${sub ? `<div class="fn-drawer-sub">${esc(sub)}</div>` : ''}
                    </div>
                    <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()"
                        aria-label="Close panel">
                        <span class="material-symbols-outlined" style="font-size:18px; color:#F57C28;">close</span>
                    </button>
                </div>
                <div class="fn-drawer-body">${html}</div>`;
        } else {
            content.innerHTML = html;
        }
        
        overlay.classList.add('open');
        drawer.classList.add('open');
        document.body.classList.add('fn-drawer-open');

        // Close on Escape
        document.addEventListener('keydown', _escHandler);
    }

    function closeDrawer() {
        const overlay = $id('fn-drawer-overlay');
        const drawer = $id('fn-drawer');
        if (overlay) {
            overlay.classList.remove('open');
        }
        if (drawer) {
            drawer.classList.remove('open');
            setTimeout(() => {
                drawer.style.width = '';
                drawer.style.maxWidth = '';
            }, 300);
        }
        document.body.classList.remove('fn-drawer-open');
        document.removeEventListener('keydown', _escHandler);
    }

    function _escHandler(e) {
        if (e.key === 'Escape') {
            closeDrawer();
            closeTransactionModal();
        }
    }

    // ── Transaction Details Modal (Centered, matching Bookings details modal UI) ──
    function openTransactionModal(id) {
        const t = getTxnById(id);
        if (!t) return;
        const modal = $id('fn-txn-modal');
        const container = $id('fn-txn-modal-content');
        if (!modal || !container) return;

        const prop = PROPERTIES.find(p => p.id === t.propertyId) || {
            name: t.propertyName,
            location: t.propertyName.includes('Goa') ? 'Candolim, Goa' : 'Jubilee Hills, Hyderabad',
            image: t.propertyName.includes('Goa')
                ? 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800'
                : 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800'
        };

        const payoutAcc = PAYOUT_ACCOUNTS.find(a => a.isDefault) || PAYOUT_ACCOUNTS[0];
        const isPaid = t.status === 'paid';
        const displayStatus = isPaid ? 'Paid' : 'Pending';

        container.innerHTML = `
            <div class="relative h-44 w-full bg-gray-100 flex-shrink-0">
                <img src="${esc(prop.image)}" alt="${esc(prop.name)}" class="w-full h-full object-cover">
                <button type="button" onclick="PH_FINANCE.closeTransactionModal()" class="absolute top-3 right-3 w-8 h-8 rounded-full bg-gray-900/70 hover:bg-gray-900 text-white flex items-center justify-center text-xs font-bold cursor-pointer transition-colors shadow">
                    ✕
                </button>
                <div class="absolute bottom-3 left-3">
                    <span class="px-3 py-0.5 rounded-full text-[11px] font-bold ${isPaid ? 'bg-white text-emerald-700 border border-emerald-200' : 'bg-white text-amber-700 border border-amber-200'} shadow-sm">
                        ${displayStatus}
                    </span>
                </div>
            </div>
            <div class="p-6 overflow-y-auto" style="max-height: calc(90vh - 176px);">
                <!-- Booking Reference & Status Badge -->
                <div class="flex items-center justify-between pb-2 border-b border-gray-100 mb-3">
                    <div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-gray-400">Booking Reference</span>
                        <p class="text-xs font-mono font-bold text-gray-900 mt-0.5">${esc(t.bookingId)}</p>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${isPaid ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">
                        ${displayStatus}
                    </span>
                </div>

                <!-- Property Name & Location -->
                <h3 class="text-base font-bold text-gray-900">${esc(prop.name)}</h3>
                <p class="text-xs text-gray-500 mt-0.5">${esc(prop.location)}</p>

                <!-- Guest & Dates Details -->
                <div class="grid grid-cols-2 gap-3 my-4 py-3 border-y border-gray-100 text-xs">
                    <div>
                        <p class="font-bold uppercase tracking-wider text-gray-400 text-[10px]">Guest</p>
                        <p class="font-bold text-gray-900 mt-0.5">${esc(t.guestName)}</p>
                        <p class="text-gray-500 text-[11px]">${t.description && t.description.includes('guest') ? esc(t.description.split('·')[1]?.trim() || '2 guests') : '2 guests'}</p>
                    </div>
                    <div>
                        <p class="font-bold uppercase tracking-wider text-gray-400 text-[10px]">Dates</p>
                        <p class="font-bold text-gray-900 mt-0.5">${fmtShort(t.checkIn)} – ${fmtShort(t.checkOut)}</p>
                        <p class="text-gray-500 text-[11px]">${t.nights || 3} night${(t.nights || 3) !== 1 ? 's' : ''}</p>
                    </div>
                </div>

                <!-- Financial Breakdown -->
                <div class="space-y-2 py-3 border-b border-gray-100 text-xs mb-4">
                    <p class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Financial Breakdown</p>
                    <div class="flex justify-between text-gray-600">
                        <span>Base Stay (${t.nights || 3} night${(t.nights || 3) !== 1 ? 's' : ''})</span>
                        <span class="font-semibold text-gray-900">${fmt(Math.abs(t.grossAmount))}</span>
                    </div>
                    ${t.hostDiscount !== 0 ? `
                    <div class="flex justify-between text-gray-600">
                        <span>Partner Discount</span>
                        <span class="font-semibold text-rose-600">−${fmt(Math.abs(t.hostDiscount))}</span>
                    </div>` : ''}
                    <div class="flex justify-between text-gray-600">
                        <span>PauseHour Service Platform (8%)</span>
                        <span class="font-semibold text-rose-600">−${fmt(Math.abs(t.platformFee))}</span>
                    </div>
                    ${t.taxes !== 0 ? `
                    <div class="flex justify-between text-gray-600">
                        <span>Applicable Taxes</span>
                        <span class="font-semibold text-rose-600">−${fmt(Math.abs(t.taxes))}</span>
                    </div>` : ''}
                    <div class="flex justify-between text-sm font-bold text-gray-900 pt-2 border-t border-dashed border-gray-200">
                        <span>Partner Net Payout</span>
                        <span class="text-base font-bold text-[#F57C28]">${fmt(t.netAmount)}</span>
                    </div>
                </div>

                <!-- Payout Disbursement Destination -->
                <div class="bg-gray-50 rounded-xl p-3 border border-gray-200 text-xs mb-5">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Disbursement Details</span>
                        ${isPaid 
                            ? '<span class="text-[10.5px] font-bold text-emerald-700 flex items-center gap-1"><span class="material-symbols-outlined" style="font-size:13px">check_circle</span> Disbursed</span>'
                            : '<span class="text-[10.5px] font-bold text-amber-700 flex items-center gap-1"><span class="material-symbols-outlined" style="font-size:13px">schedule</span> Pending Disbursement</span>'}
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <span class="text-gray-500 text-[11px]">Payout ID</span>
                            <p class="font-mono font-bold text-gray-900 text-[11.5px] mt-0.5">${esc(t.payoutId || 'Pending Batching')}</p>
                        </div>
                        <div>
                            <span class="text-gray-500 text-[11px]">Disbursed to</span>
                            <p class="font-semibold text-gray-900 text-[11.5px] mt-0.5">${esc(payoutAcc ? `${payoutAcc.bankName} ${payoutAcc.masked}` : 'HDFC Bank ••••4219')}</p>
                        </div>
                    </div>
                </div>

                <!-- Action Buttons -->
                <div class="flex items-center gap-3">
                    <button type="button" onclick="PH_FINANCE.closeTransactionModal()" class="flex-1 py-2.5 px-4 rounded-full font-semibold text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer">
                        Close
                    </button>
                    <button type="button" onclick="PH_FINANCE.messageGuestFromTxn('${esc(t.guestName)}')" class="flex-1 py-2.5 px-4 rounded-full font-semibold text-xs text-white bg-[#F57C28] hover:bg-[#e06918] transition-colors text-center cursor-pointer shadow-sm">
                        Message Guest
                    </button>
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        document.body.classList.add('fn-modal-open');
        document.addEventListener('keydown', _escHandler);
    }

    function closeTransactionModal() {
        const modal = $id('fn-txn-modal');
        if (modal) modal.classList.add('hidden');
        document.body.classList.remove('fn-modal-open');
    }

    function messageGuestFromTxn(guestName) {
        closeTransactionModal();
        if (typeof window.switchTab === 'function') {
            window.switchTab('messages');
        }
    }

    function openTransactionDrawer(id) {
        openTransactionModal(id);
    }

    // ── Payout Drawer ────────────────────────────────────────
    function openPayoutDrawer(id) {
        const p = getPayoutById(id);
        if (!p) return;

        const txns = p.transactionIds.map(tid => TRANSACTIONS.find(t => t.id === tid)).filter(Boolean);

        const timelineHtml = p.timeline.map(step => {
            let stepClass = step.done ? 'done' : (step.active ? 'active' : 'pending');
            const icon = step.done ? 'check' : (step.active ? 'radio_button_checked' : 'radio_button_unchecked');
            return `<div class="fn-timeline-step ${stepClass}">
                <div class="fn-timeline-dot">
                    <span class="material-symbols-outlined" style="font-size:14px">${icon}</span>
                </div>
                <span class="fn-timeline-label">${esc(step.label)}</span>
            </div>`;
        }).join('');

        const txnsHtml = txns.map(t =>
            `<div class="fn-payout-item-row" onclick="PH_FINANCE.closeDrawer(); setTimeout(() => PH_FINANCE.openTransactionDrawer('${esc(t.id)}'), 300)">
                <div>
                    <div class="fn-payout-item-id">${esc(t.bookingId)}</div>
                    <div class="fn-payout-item-guest">${esc(t.guestName)} · ${esc(t.propertyName)}</div>
                </div>
                <span class="fn-payout-item-amount" style="${t.netAmount < 0 ? 'color:#dc2626' : ''}">
                    ${t.netAmount < 0 ? '−' : '+'}${fmt(t.netAmount)}
                </span>
            </div>`
        ).join('');

        const html = `
            <div style="margin-bottom:20px;">
                <div style="font-size:28px;font-weight:700;color:#111;letter-spacing:-0.5px;">${fmt(p.totalAmount)}</div>
                <div style="font-size:13px;color:#6b7280;margin-top:4px;">
                    ${badge(p.status)}&nbsp;
                    ${p.status === 'paid' ? `Paid on ${fmtDate(p.paidDate || p.scheduledDate)}` :
                      p.status === 'processing' ? `Expected by ${fmtDate(p.scheduledDate)}` :
                      `Scheduled for ${fmtDate(p.scheduledDate)}`}
                </div>
                <div style="font-size:13px;color:#6b7280;margin-top:6px;">
                    <span class="material-symbols-outlined" style="font-size:14px;vertical-align:middle;margin-right:3px">account_balance</span>
                    ${esc(p.bankName)} ${esc(p.payoutAccount)}
                </div>
            </div>

            <div class="fn-breakdown-section">
                <div class="fn-breakdown-section-title">Included bookings</div>
                <div class="fn-payout-items">${txnsHtml}</div>
                <div style="font-size:11px;color:#9ca3af;padding-top:6px;">Click a booking to view its full breakdown.</div>
            </div>

            <div class="fn-breakdown-section" style="margin-top:20px;">
                <div class="fn-breakdown-section-title">Payout timeline</div>
                <div class="fn-timeline">${timelineHtml}</div>
                ${p.status !== 'paid' ? `<div style="margin-top:12px;font-size:12px;color:#9ca3af;">
                    Expected arrival: <strong style="color:#111">${fmtDate(p.scheduledDate)}</strong>
                </div>` : ''}
            </div>
            <div style="margin-top:24px; border-top:1px solid #f3f4f6; padding-top:20px;">
                <button class="fn-report-btn" style="width:100%;" onclick="PH_FINANCE.exportPayoutReconciliation('${esc(p.id)}')">
                    <span class="material-symbols-outlined" style="font-size:16px; vertical-align:middle; margin-right:4px;">download</span>
                    Download Reconciliation Statement
                </button>
            </div>`;

        openDrawer(html, `Payout ${esc(p.id)}`, `${txns.length} booking${txns.length !== 1 ? 's' : ''} · ${esc(p.bankName)} ${esc(p.payoutAccount)}`);
    }

    // ── Overview Renderer ────────────────────────────────────
    function renderOverview() {
        const el = $id('fn-view-overview');
        if (!el) return;

        const kpi = computeKPIs(state.activeProperty);
        const periodInfo = computePeriodEarnings('monthly', state.activeProperty);
        const recentTxns = getTransactions({
            propertyId: state.activeProperty,
            query: '',
        }).slice(0, 5);

        el.innerHTML = `
            <!-- KPI Summary Row: 3x2 Grid with Navigation & 6th View More Box -->
            <div class="fn-summary-cards">
                <div class="fn-summary-item primary" onclick="PH_FINANCE.navigateToPayouts('all')" title="Click to view Payouts & Analytics">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Earnings</div>
                    </div>
                    <div class="fn-summary-value">${fmt(periodInfo.amount)}</div>
                    <div class="fn-summary-sub">
                        <span class="fn-summary-tag">This Month</span>
                        <span>August 2026</span>
                        <span class="material-symbols-outlined" style="font-size:15px; margin-left:auto; opacity:0.6;">arrow_forward</span>
                    </div>
                </div>
                <div class="fn-summary-item" onclick="PH_FINANCE.navigateToPayouts('available')" title="Click to view in Payouts">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Available for payout</div>
                    </div>
                    <div class="fn-summary-value">${fmt(kpi.availableNet)}</div>
                    <div class="fn-summary-sub">
                        <span>Cleared & ready for transfer</span>
                        <span class="material-symbols-outlined" style="font-size:15px; margin-left:auto; opacity:0.6;">arrow_forward</span>
                    </div>
                </div>
                <div class="fn-summary-item" onclick="PH_FINANCE.navigateToPayouts('processing')" title="Click to view processing payouts">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Processing</div>
                    </div>
                    <div class="fn-summary-value">${fmt(kpi.processingNet)}</div>
                    <div class="fn-summary-sub">
                        <span>In standard bank clearance</span>
                        <span class="material-symbols-outlined" style="font-size:15px; margin-left:auto; opacity:0.6;">arrow_forward</span>
                    </div>
                </div>
                <div class="fn-summary-item" onclick="PH_FINANCE.navigateToPayouts('upcoming')" title="Click to view upcoming payouts">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Upcoming payouts</div>
                    </div>
                    <div class="fn-summary-value">${fmt(kpi.upcomingNet)}</div>
                    <div class="fn-summary-sub">
                        <span>Confirmed future stays</span>
                        <span class="material-symbols-outlined" style="font-size:15px; margin-left:auto; opacity:0.6;">arrow_forward</span>
                    </div>
                </div>
                <div class="fn-summary-item" onclick="PH_FINANCE.navigateToPayouts('paid')" title="Click to view completed payouts">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Total paid out</div>
                    </div>
                    <div class="fn-summary-value">${fmt(kpi.totalPaidOut)}</div>
                    <div class="fn-summary-sub">
                        <span>All-time disbursements</span>
                        <span class="material-symbols-outlined" style="font-size:15px; margin-left:auto; opacity:0.6;">arrow_forward</span>
                    </div>
                </div>
                <!-- 6th Card: View More -->
                <div class="fn-summary-item action-card" onclick="PH_FINANCE.navigateToPayouts('all')" title="View all payouts and analytics">
                    <div class="fn-summary-top">
                        <div class="fn-summary-label">Payouts & Analytics</div>
                    </div>
                    <div class="fn-summary-value fn-action-value" style="font-size: 24px; font-weight: 700; line-height: 1.2;">
                        View More
                    </div>
                    <div class="fn-summary-sub" style="min-height: 18px; visibility: hidden;" aria-hidden="true">&nbsp;</div>
                </div>
            </div>

            <!-- Recent Transactions -->
            <div class="fn-card" style="margin-bottom: 24px;">
                <div class="fn-section-header" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
                    <div>
                        <div class="fn-card-title">Recent Transactions</div>
                        <div class="fn-card-sub">Recent bookings, refunds, and partner disbursements</div>
                    </div>
                    <button class="fn-btn-orange" onclick="PH_FINANCE.switchView('transactions')">
                        View all transactions
                        <span class="material-symbols-outlined" style="font-size:16px">arrow_forward</span>
                    </button>
                </div>
                ${recentTxns.length === 0 ? `
                    <div class="fn-empty">
                        <span class="material-symbols-outlined fn-empty-icon">receipt_long</span>
                        <p class="fn-empty-title">No transactions yet</p>
                        <p class="fn-empty-sub">Your transaction history will appear here once you receive your first booking.</p>
                    </div>` :
                    renderTransactionTable(recentTxns, true)
                }
            </div>
            
            <!-- Payout Accounts Section -->
            ${getPayoutAccountsHTML()}
            `;
    }

    // ── Transactions Renderer ────────────────────────────────
    function renderTransactionTable(txns, compact) {
        if (txns.length === 0) {
            return `<div class="fn-empty">
                <span class="material-symbols-outlined fn-empty-icon">search_off</span>
                <p class="fn-empty-title">No transactions found</p>
                <p class="fn-empty-sub">Try adjusting your filters or search query.</p>
            </div>`;
        }
        const rows = txns.map(t => `
            <tr onclick="PH_FINANCE.openTransactionDrawer('${esc(t.id)}')" title="Click to view details" style="cursor:pointer">
                <td data-label="Date">
                    <span style="font-weight:600; color:#1e293b;">${fmtShort(t.date)}</span>
                </td>
                ${!compact ? `<td data-label="Type">${typeBadge(t.type)}</td>` : ''}
                <td data-label="Guest Name">
                    <div class="fn-table-guest" style="font-weight:600; color:#0f172a;">${esc(t.guestName)}</div>
                </td>
                <td data-label="Booking ID">
                    <div class="fn-table-booking-id" style="font-size:12px; font-weight:600; color:#64748b; font-family:monospace;">${esc(t.bookingId)}</div>
                </td>
                <td data-label="Property">
                    <div style="font-size:12.5px; color:#334155; font-weight:500;">${esc(t.propertyName)}</div>
                </td>
                ${!compact ? `<td data-label="Description" style="font-size:12px; color:#64748b; max-width:180px;">${esc(t.description)}</td>` : ''}
                <td data-label="Amount">
                    <span class="${t.netAmount >= 0 ? 'fn-table-amount-pos' : 'fn-table-amount-neg'}" style="font-weight:700;">
                        ${t.netAmount >= 0 ? '+' : '−'}${fmt(t.netAmount)}
                    </span>
                </td>
                <td data-label="Status">${badge(t.status)}</td>
                <td data-label="Action" style="text-align:right;">
                    <button class="fn-btn-row-action" onclick="event.stopPropagation(); PH_FINANCE.openTransactionDrawer('${esc(t.id)}')">
                        Details
                        <span class="material-symbols-outlined" style="font-size:13px">chevron_right</span>
                    </button>
                </td>
            </tr>`).join('');

        return `
            <div class="fn-table-wrap">
                <table class="fn-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            ${!compact ? '<th>Type</th>' : ''}
                            <th>Guest Name</th>
                            <th>Booking ID</th>
                            <th>Property</th>
                            ${!compact ? '<th>Description</th>' : ''}
                            <th>Amount</th>
                            <th>Status</th>
                            <th style="text-align:right;">Action</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }

    function renderTransactions() {
        const el = $id('fn-view-transactions');
        if (!el) return;

        const filters = {
            propertyId: state.txnFilters.propertyId || 'all',
            type: state.txnFilters.type || 'all',
            status: state.txnFilters.status || 'all',
            timelineMode: state.txnFilters.timelineMode || 'all',
            year: state.txnFilters.year || '2026',
            month: state.txnFilters.month || 'all',
            singleDate: state.txnFilters.singleDate || '',
            amountRange: state.txnFilters.amountRange || 'all',
            maxAmount: state.txnFilters.maxAmount || 0,
            query: state.txnFilters.query || '',
        };
        const allFilteredTxns = getTransactions(filters);
        const totalItems = allFilteredTxns.length;
        const pageSize = state.txnPageSize || 10;
        const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

        if (state.txnPage > totalPages) state.txnPage = totalPages;
        if (state.txnPage < 1) state.txnPage = 1;

        const startIndex = (state.txnPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalItems);
        const pageTxns = allFilteredTxns.slice(startIndex, endIndex);

        // Count active modal filters for the badge
        const activeModalFilterCount = (
            (state.txnFilters.type && state.txnFilters.type !== 'all' ? 1 : 0) +
            (state.txnFilters.status && state.txnFilters.status !== 'all' ? 1 : 0) +
            (state.txnFilters.timelineMode && state.txnFilters.timelineMode !== 'all' ? 1 : 0) +
            (state.txnFilters.maxAmount && Number(state.txnFilters.maxAmount) > 0 ? 1 : 0)
        );
        const hasAnyFilter = activeModalFilterCount > 0 || state.txnFilters.propertyId !== 'all' || !!state.txnFilters.query;

        el.innerHTML = `
            <div class="fn-card">
                <!-- Clean Single Line Toolbar: Property | Plain Search | Filters Button -->
                <div class="fn-txn-toolbar">
                    <div class="fn-txn-toolbar-left">
                        <!-- Property Dropdown -->
                        <select class="fn-txn-prop-select" id="fn-txn-property" onchange="PH_FINANCE.onTxnFilterProperty(this.value)">
                            <option value="all">All Properties</option>
                            ${PROPERTIES.map(p => `
                                <option value="${p.id}" ${state.txnFilters.propertyId === p.id ? 'selected' : ''}>${esc(p.name)}</option>
                            `).join('')}
                        </select>

                        <!-- Plain Search Bar with Search Icon -->
                        <div class="fn-txn-search-wrap">
                            <span class="material-symbols-outlined fn-txn-search-icon">search</span>
                            <input type="text" id="fn-txn-search" class="fn-txn-search-input" 
                                placeholder="Search" 
                                value="${esc(state.txnFilters.query || '')}" 
                                oninput="PH_FINANCE.onTxnSearch(this.value)">
                            ${state.txnFilters.query ? `
                                <button type="button" class="fn-txn-search-clear" onclick="PH_FINANCE.clearTxnSearch()" title="Clear search">
                                    <span class="material-symbols-outlined" style="font-size:14px;">close</span>
                                </button>` : ''}
                        </div>
                    </div>

                    <div class="fn-txn-toolbar-right">
                        <!-- Orange Filter Button with Badge -->
                        <button type="button" class="fn-btn-filters" onclick="PH_FINANCE.openFiltersModal()" title="Open filters">
                            <span class="material-symbols-outlined" style="font-size:18px;">tune</span>
                            <span>Filters</span>
                            ${activeModalFilterCount > 0 ? `<span class="fn-filters-badge">${activeModalFilterCount}</span>` : ''}
                        </button>

                        ${hasAnyFilter ? `
                            <button type="button" class="fn-btn-clear-inline" onclick="PH_FINANCE.clearTxnFilters()" title="Reset all filters">
                                <span class="material-symbols-outlined" style="font-size:16px;">restart_alt</span>
                                Clear
                            </button>` : ''}

                        <span class="fn-results-pill">${totalItems} transaction${totalItems !== 1 ? 's' : ''}</span>
                    </div>
                </div>

                <!-- Transaction Table (Paged 10 per page) -->
                ${renderTransactionTable(pageTxns, false)}

                <!-- Pagination Footer -->
                ${totalItems > 0 ? `
                <div class="fn-pagination-bar">
                    <div class="fn-pagination-info">
                        Showing <strong>${startIndex + 1}</strong> to <strong>${endIndex}</strong> of <strong>${totalItems}</strong> transactions
                    </div>
                    <div class="fn-pagination-controls">
                        <button type="button" class="fn-page-nav-btn prev" ${state.txnPage <= 1 ? 'disabled' : ''} onclick="PH_FINANCE.goToTxnPage(${state.txnPage - 1})">
                            <span class="material-symbols-outlined" style="font-size:18px;">chevron_left</span>
                            Previous
                        </button>
                        <div class="fn-page-nums">
                            ${Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => `
                                <button type="button" class="fn-page-num-btn ${pageNum === state.txnPage ? 'active' : ''}" onclick="PH_FINANCE.goToTxnPage(${pageNum})">
                                    ${pageNum}
                                </button>
                            `).join('')}
                        </div>
                        <button type="button" class="fn-page-nav-btn next" ${state.txnPage >= totalPages ? 'disabled' : ''} onclick="PH_FINANCE.goToTxnPage(${state.txnPage + 1})">
                            Next
                            <span class="material-symbols-outlined" style="font-size:18px;">chevron_right</span>
                        </button>
                    </div>
                </div>` : ''}
            </div>`;

        // Restore focus if search input was active
        if (state._preserveSearchFocus) {
            const si = $id('fn-txn-search');
            if (si) {
                si.focus();
                const pos = si.value.length;
                si.setSelectionRange(pos, pos);
            }
            state._preserveSearchFocus = false;
        }
    }

    function onTxnFilterProperty(propId) {
        state.txnFilters.propertyId = propId || 'all';
        state.txnPage = 1;
        renderTransactions();
    }

    function onTxnSearch(val) {
        state.txnFilters.query = val || '';
        state.txnPage = 1;
        state._preserveSearchFocus = true;
        renderTransactions();
    }

    function clearTxnSearch() {
        state.txnFilters.query = '';
        state.txnPage = 1;
        renderTransactions();
    }

    function clearTxnFilters() {
        state.txnFilters = {
            query: '',
            propertyId: 'all',
            type: 'all',
            status: 'all',
            timelineMode: 'all',
            year: '2026',
            month: 'all',
            singleDate: '',
            amountRange: 'all',
            maxAmount: 0,
            dateFrom: '',
            dateTo: ''
        };
        state.txnPage = 1;
        renderTransactions();
    }

    function goToTxnPage(page) {
        state.txnPage = page;
        renderTransactions();
        const card = $id('fn-view-transactions');
        if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    // ── Centered Transaction Filters Modal Logic ──────────────
    function openFiltersModal() {
        state.modalFilters = {
            type: state.txnFilters.type || 'all',
            status: state.txnFilters.status || 'all',
            timelineMode: state.txnFilters.timelineMode || 'all',
            year: state.txnFilters.year || '2026',
            month: state.txnFilters.month && state.txnFilters.month !== 'all' ? state.txnFilters.month : '2026-09',
            singleDate: state.txnFilters.singleDate || '2026-09-22',
            maxAmount: Number(state.txnFilters.maxAmount) || 0
        };

        renderFiltersModal();
        const modalEl = $id('fn-filters-modal');
        if (modalEl) modalEl.classList.remove('hidden');
    }

    function closeFiltersModal() {
        const modalEl = $id('fn-filters-modal');
        if (modalEl) modalEl.classList.add('hidden');
    }

    function renderFiltersModal() {
        const contentEl = $id('fn-filters-modal-content');
        if (!contentEl) return;

        // Amount calculation (0 to 2L)
        const curAmount = Number(state.modalFilters.maxAmount) || 0;
        const sliderVal = curAmount > 0 ? Math.min(curAmount, 200000) : 200000;
        const pct = (sliderVal / 200000) * 100;

        contentEl.innerHTML = `
            <!-- Modal Header (Plain clean title 'Filters', no icon, no subtitle) -->
            <div class="fn-modal-header">
                <div class="fn-modal-title">Filters</div>
                <button type="button" class="fn-modal-close-btn" onclick="PH_FINANCE.closeFiltersModal()" title="Close">
                    <span class="material-symbols-outlined" style="font-size:18px;">close</span>
                </button>
            </div>

            <!-- Modal Scrollable Body -->
            <div class="fn-modal-body">
                <!-- Section 1: Transaction Type (Only All / Earnings / Refunds) -->
                <div class="fn-filter-section">
                    <div class="fn-filter-section-title">Transaction Type</div>
                    <div class="fn-filter-chip-group">
                        <button type="button" class="fn-filter-chip ${state.modalFilters.type === 'all' ? 'active' : ''}" onclick="PH_FINANCE.setModalType('all')">
                            All
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.type === 'earning' ? 'active' : ''}" onclick="PH_FINANCE.setModalType('earning')">
                            <span class="material-symbols-outlined" style="font-size:16px;">trending_up</span>
                            Earnings
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.type === 'refund' ? 'active' : ''}" onclick="PH_FINANCE.setModalType('refund')">
                            <span class="material-symbols-outlined" style="font-size:16px;">reply</span>
                            Refunds
                        </button>
                    </div>
                </div>

                <!-- Section 2: Status (Only All / Paid / Pending, without icons) -->
                <div class="fn-filter-section">
                    <div class="fn-filter-section-title">Status</div>
                    <div class="fn-filter-chip-group">
                        <button type="button" class="fn-filter-chip ${state.modalFilters.status === 'all' ? 'active' : ''}" onclick="PH_FINANCE.setModalStatus('all')">
                            All
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.status === 'paid' ? 'active' : ''}" onclick="PH_FINANCE.setModalStatus('paid')">
                            Paid
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.status === 'pending' ? 'active' : ''}" onclick="PH_FINANCE.setModalStatus('pending')">
                            Pending
                        </button>
                    </div>
                </div>

                <!-- Section 3: Timeline Buttons (All, Year, Month, Date instead of Calendar) -->
                <div class="fn-filter-section">
                    <div class="fn-filter-section-title">Timeline</div>
                    <div class="fn-filter-chip-group">
                        <button type="button" class="fn-filter-chip ${state.modalFilters.timelineMode === 'all' ? 'active' : ''}" onclick="PH_FINANCE.setModalTimelineMode('all')">
                            All
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.timelineMode === 'year' ? 'active' : ''}" onclick="PH_FINANCE.setModalTimelineMode('year')">
                            <span class="material-symbols-outlined" style="font-size:16px;">calendar_month</span>
                            Year
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.timelineMode === 'month' ? 'active' : ''}" onclick="PH_FINANCE.setModalTimelineMode('month')">
                            <span class="material-symbols-outlined" style="font-size:16px;">view_timeline</span>
                            Month
                        </button>
                        <button type="button" class="fn-filter-chip ${state.modalFilters.timelineMode === 'date' ? 'active' : ''}" onclick="PH_FINANCE.setModalTimelineMode('date')">
                            <span class="material-symbols-outlined" style="font-size:16px;">today</span>
                            Date
                        </button>
                    </div>

                    <!-- Year Subcontrol -->
                    ${state.modalFilters.timelineMode === 'year' ? `
                        <div class="fn-timeline-subcontrol">
                            <div class="fn-subcontrol-label">Select Year:</div>
                            <div style="display:flex; gap:8px;">
                                ${['2026', '2025', '2024'].map(yr => `
                                    <button type="button" class="fn-filter-subchip ${state.modalFilters.year === yr ? 'active' : ''}" onclick="PH_FINANCE.setModalYear('${yr}')">
                                        ${yr}
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Month Subcontrol (Year selector + 12 Months Grid) -->
                    ${state.modalFilters.timelineMode === 'month' ? `
                        <div class="fn-timeline-subcontrol">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
                                <div class="fn-subcontrol-label">Select Month (${state.modalFilters.year || '2026'}):</div>
                                <select class="fn-timeline-select" onchange="PH_FINANCE.setModalYear(this.value)">
                                    <option value="2026" ${state.modalFilters.year === '2026' ? 'selected' : ''}>2026</option>
                                    <option value="2025" ${state.modalFilters.year === '2025' ? 'selected' : ''}>2025</option>
                                    <option value="2024" ${state.modalFilters.year === '2024' ? 'selected' : ''}>2024</option>
                                </select>
                            </div>
                            <div class="fn-months-grid">
                                ${[
                                    { m: '01', name: 'Jan' }, { m: '02', name: 'Feb' }, { m: '03', name: 'Mar' },
                                    { m: '04', name: 'Apr' }, { m: '05', name: 'May' }, { m: '06', name: 'Jun' },
                                    { m: '07', name: 'Jul' }, { m: '08', name: 'Aug' }, { m: '09', name: 'Sep' },
                                    { m: '10', name: 'Oct' }, { m: '11', name: 'Nov' }, { m: '12', name: 'Dec' }
                                ].map(item => {
                                    const ym = `${state.modalFilters.year || '2026'}-${item.m}`;
                                    const isActive = state.modalFilters.month === ym;
                                    return `
                                        <button type="button" class="fn-month-btn ${isActive ? 'active' : ''}" onclick="PH_FINANCE.setModalMonth('${ym}')">
                                            ${item.name}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Date Subcontrol (Pick single date) -->
                    ${state.modalFilters.timelineMode === 'date' ? `
                        <div class="fn-timeline-subcontrol">
                            <div class="fn-subcontrol-label">Pick a Date:</div>
                            <div class="fn-date-input-wrap">
                                <span class="material-symbols-outlined" style="font-size:18px; color:#F57C28;">today</span>
                                <input type="date" class="fn-filter-date-field" 
                                    value="${state.modalFilters.singleDate || '2026-09-22'}" 
                                    onchange="PH_FINANCE.setModalDate(this.value)">
                            </div>
                        </div>
                    ` : ''}
                </div>

                <!-- Section 4: Amount Limit (₹0 – ₹2,00,000+ horizontal bar + flex input, no right-corner red text) -->
                <div class="fn-filter-section">
                    <div class="fn-filter-section-title">Amount Limit (₹0 – ₹2,00,000+)</div>
                    <div class="fn-amount-row">
                        <div class="fn-slider-container">
                            <input type="range" id="fn-modal-amount-slider" class="fn-amount-range-input" 
                                min="0" max="200000" step="5000" 
                                value="${sliderVal}" 
                                style="background: linear-gradient(to right, #F57C28 0%, #F57C28 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%);"
                                oninput="PH_FINANCE.onModalAmountSlider(this.value)">
                            <div class="fn-slider-ticks">
                                <span>₹0</span>
                                <span>₹50k</span>
                                <span>₹1L</span>
                                <span>₹1.5L</span>
                                <span>₹2L+</span>
                            </div>
                        </div>

                        <!-- Beside numeric input to write exact amounts (clean flexbox, currency symbol never overlaps) -->
                        <div class="fn-amount-input-box">
                            <span class="fn-amount-currency">₹</span>
                            <input type="number" id="fn-modal-amount-input" class="fn-amount-num-input" 
                                min="0" max="10000000" step="1000" 
                                placeholder="2,00,000" 
                                value="${curAmount > 0 ? curAmount : ''}" 
                                oninput="PH_FINANCE.onModalAmountInput(this.value)"
                                title="Type any exact amount limit">
                        </div>
                    </div>
                </div>
            </div>

            <!-- Modal Footer -->
            <div class="fn-modal-footer">
                <button type="button" class="fn-modal-btn-clear" onclick="PH_FINANCE.resetModalFilters()" title="Reset all modal filters">
                    <span class="material-symbols-outlined" style="font-size:17px;">restart_alt</span>
                    Clear filters
                </button>
                <div class="fn-modal-footer-right">
                    <button type="button" class="fn-modal-btn-cancel" onclick="PH_FINANCE.closeFiltersModal()">
                        Cancel
                    </button>
                    <button type="button" class="fn-modal-btn-apply" onclick="PH_FINANCE.applyModalFilters()">
                        <span class="material-symbols-outlined" style="font-size:18px;">check</span>
                        Apply filters
                    </button>
                </div>
            </div>
        `;
    }

    function setModalType(val) {
        state.modalFilters.type = val || 'all';
        renderFiltersModal();
    }

    function setModalStatus(val) {
        state.modalFilters.status = val || 'all';
        renderFiltersModal();
    }

    function setModalTimelineMode(mode) {
        state.modalFilters.timelineMode = mode || 'all';
        renderFiltersModal();
    }

    function setModalYear(year) {
        state.modalFilters.year = year || '2026';
        if (state.modalFilters.month && state.modalFilters.month !== 'all') {
            const m = state.modalFilters.month.split('-')[1] || '09';
            state.modalFilters.month = `${state.modalFilters.year}-${m}`;
        }
        renderFiltersModal();
    }

    function setModalMonth(yearMonth) {
        state.modalFilters.month = yearMonth;
        renderFiltersModal();
    }

    function setModalDate(dateStr) {
        state.modalFilters.singleDate = dateStr;
        renderFiltersModal();
    }

    function onModalAmountSlider(val) {
        const num = Number(val);
        state.modalFilters.maxAmount = (num >= 200000) ? 0 : num;
        
        const inputEl = $id('fn-modal-amount-input');
        if (inputEl) {
            inputEl.value = (num > 0 && num < 200000) ? num : (num >= 200000 ? 200000 : '');
        }

        const slider = $id('fn-modal-amount-slider');
        if (slider) {
            const pct = (num / 200000) * 100;
            slider.style.background = `linear-gradient(to right, #F57C28 0%, #F57C28 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`;
        }
    }

    function onModalAmountInput(val) {
        const num = val ? Math.max(0, parseInt(val, 10) || 0) : 0;
        state.modalFilters.maxAmount = num;

        const slider = $id('fn-modal-amount-slider');
        if (slider) {
            const sliderVal = num > 0 ? Math.min(num, 200000) : 200000;
            slider.value = sliderVal;
            const pct = (sliderVal / 200000) * 100;
            slider.style.background = `linear-gradient(to right, #F57C28 0%, #F57C28 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`;
        }
    }

    function setModalAmountPreset(amt) {
        state.modalFilters.maxAmount = amt;
        renderFiltersModal();
    }

    function resetModalFilters() {
        state.modalFilters = {
            type: 'all',
            status: 'all',
            timelineMode: 'all',
            year: '2026',
            month: '2026-09',
            singleDate: '2026-09-22',
            maxAmount: 0
        };
        renderFiltersModal();
    }

    function applyModalFilters() {
        state.txnFilters.type = state.modalFilters.type;
        state.txnFilters.status = state.modalFilters.status;
        state.txnFilters.timelineMode = state.modalFilters.timelineMode;
        state.txnFilters.year = state.modalFilters.year;
        state.txnFilters.month = state.modalFilters.month;
        state.txnFilters.singleDate = state.modalFilters.singleDate;
        state.txnFilters.maxAmount = state.modalFilters.maxAmount;
        state.txnPage = 1;
        closeFiltersModal();
        renderTransactions();
    }

    function togglePropertiesExpansion() {
        state.expandedProperties = !state.expandedProperties;
        renderPayouts();
    }

    function toggleCyclesExpansion() {
        state.expandedCycles = !state.expandedCycles;
        renderPayouts();
    }

    // ── Payouts Renderer ─────────────────────────────────────
    function renderPayouts() {
        const el = $id('fn-view-payouts');
        if (!el) return;

        const pPeriod = state.payoutsPeriod || 'monthly';
        const allKpi = computeKPIs('all');
        const allPeriodInfo = computePeriodEarnings(pPeriod, 'all');

        // Property rows - supports expanding beyond 2 properties
        const visibleProps = state.expandedProperties ? PROPERTIES : PROPERTIES.slice(0, 2);
        const propertyRowsHtml = visibleProps.map(prop => {
            const pKpi = computeKPIs(prop.id);
            const pPeriodInfo = computePeriodEarnings(pPeriod, prop.id);

            return `
                <tr>
                    <td style="text-align:left;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <img src="${esc(prop.image)}" alt="${esc(prop.name)}" style="width:40px; height:40px; border-radius:8px; object-fit:cover; border:1px solid #e2e8f0; flex-shrink:0;">
                            <div>
                                <div style="font-weight:600; color:#0f172a; font-size:13.5px;">${esc(prop.name)}</div>
                                <div style="font-size:12px; color:#64748b; margin-top:2px;">${esc(prop.location)}</div>
                            </div>
                        </div>
                    </td>
                    <td style="text-align:right;">
                        <div style="font-weight:600; color:#0f172a; font-size:13.5px; font-variant-numeric:tabular-nums;">${fmt(pPeriodInfo.amount)}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:2px;">${esc(pPeriodInfo.tag)}</div>
                    </td>
                    <td style="text-align:right;">
                        <div style="font-weight:600; color:#0f172a; font-size:13.5px; font-variant-numeric:tabular-nums;">${fmt(pKpi.availableNet)}</div>
                        <div style="margin-top:4px;">
                            ${pKpi.availableNet > 0 
                                ? `<span class="fn-prop-badge-ready">Ready</span>` 
                                : `<span class="fn-prop-badge-none">—</span>`}
                        </div>
                    </td>
                    <td style="text-align:right;">
                        <div style="font-weight:600; color:#0f172a; font-size:13.5px; font-variant-numeric:tabular-nums;">${fmt(pKpi.processingNet)}</div>
                        <div style="margin-top:4px;">
                            ${pKpi.processingNet > 0 
                                ? `<span class="fn-prop-badge-proc">In Clearance</span>` 
                                : `<span class="fn-prop-badge-none">—</span>`}
                        </div>
                    </td>
                    <td style="text-align:right;">
                        <div style="font-weight:600; color:#0f172a; font-size:13.5px; font-variant-numeric:tabular-nums;">${fmt(pKpi.upcomingNet)}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:2px;">Future stays</div>
                    </td>
                    <td style="text-align:right;">
                        <div style="font-weight:600; color:#0f172a; font-size:13.5px; font-variant-numeric:tabular-nums;">${fmt(pKpi.totalPaidOut)}</div>
                        <div style="font-size:11px; color:#64748b; margin-top:2px;">Disbursed</div>
                    </td>
                </tr>
            `;
        }).join('');

        // Period-specific timeline / breakdown HTML
        let timelineSectionTitle = '';
        let periodSpecificTimelineHtml = '';

        if (pPeriod === 'monthly') {
            timelineSectionTitle = 'Monthly Cycles & Performance';
            const allMonths = [
                { name: 'August 2026',  bookings: 1, gross: 24000, fee: 2200, disc: 2000, net: 19800, status: 'Active Cycle' },
                { name: 'July 2026',    bookings: 4, gross: 67000, fee: 5857, disc: 3000, net: 55562, status: 'Paid' },
                { name: 'June 2026',    bookings: 3, gross: 52000, fee: 4680, disc: 2500, net: 44820, status: 'Paid' },
                { name: 'May 2026',     bookings: 4, gross: 64000, fee: 5760, disc: 3200, net: 55040, status: 'Paid' },
                { name: 'April 2026',   bookings: 2, gross: 36000, fee: 3240, disc: 1800, net: 30960, status: 'Paid' },
                { name: 'March 2026',   bookings: 2, gross: 38000, fee: 3420, disc: 2000, net: 32580, status: 'Paid' },
            ];
            const visibleMonths = state.expandedCycles ? allMonths : allMonths.slice(0, 3);
            periodSpecificTimelineHtml = `
                <div class="fn-table-wrap">
                    <table class="fn-table fn-payouts-table" style="font-size:13px;">
                        <thead>
                            <tr>
                                <th style="text-align:left;">Billing Month</th>
                                <th style="text-align:right;">Stays</th>
                                <th style="text-align:right;">Gross Volume</th>
                                <th style="text-align:right;">Platform Fee</th>
                                <th style="text-align:right;">Net Disbursed</th>
                                <th style="text-align:right;">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${visibleMonths.map(m => `
                                <tr>
                                    <td style="text-align:left; font-weight:600; color:#0f172a;">${m.name}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">${m.bookings} stay${m.bookings > 1 ? 's' : ''}</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:500; font-variant-numeric:tabular-nums;">${fmt(m.gross)}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">−${fmt(m.fee)}</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:600; font-variant-numeric:tabular-nums;">${fmt(m.net)}</td>
                                    <td style="text-align:right;">
                                        <span class="fn-account-badge ${m.status === 'Active Cycle' ? 'default' : 'verified'}" style="font-size:11px; padding:3px 8px;">
                                            ${m.status}
                                        </span>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-top:1px solid #f1f5f9; background:#ffffff; flex-wrap:wrap; gap:10px;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.toggleCyclesExpansion()">
                        ${state.expandedCycles ? 'Show fewer cycles' : 'View more billing cycles'}
                    </button>
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.switchView('transactions')">
                        View more transactions
                    </button>
                </div>
            `;
        } else if (pPeriod === 'quarterly') {
            timelineSectionTitle = 'Quarterly Performance Breakdown';
            const quarters = [
                { name: 'Q3 2026 (Jul – Sep)', bookings: 5, gross: 91000,  fee: 8057,  net: 75362,  status: 'In Progress' },
                { name: 'Q2 2026 (Apr – Jun)', bookings: 9, gross: 152000, fee: 13680, net: 130820, status: 'Completed' },
                { name: 'Q1 2026 (Jan – Mar)', bookings: 2, gross: 38000,  fee: 3420,  net: 32580,  status: 'Completed' },
                { name: 'Q4 2025 (Oct – Dec)', bookings: 3, gross: 44000,  fee: 3960,  net: 35500,  status: 'Completed' },
            ];
            periodSpecificTimelineHtml = `
                <div class="fn-table-wrap">
                    <table class="fn-table fn-payouts-table" style="font-size:13px;">
                        <thead>
                            <tr>
                                <th style="text-align:left;">Quarter</th>
                                <th style="text-align:right;">Stays</th>
                                <th style="text-align:right;">Gross Volume</th>
                                <th style="text-align:right;">Platform Fee</th>
                                <th style="text-align:right;">Net Disbursed</th>
                                <th style="text-align:right;">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${quarters.map(q => `
                                <tr>
                                    <td style="text-align:left; font-weight:600; color:#0f172a;">${q.name}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">${q.bookings} stays</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:500; font-variant-numeric:tabular-nums;">${fmt(q.gross)}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">−${fmt(q.fee)}</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:600; font-variant-numeric:tabular-nums;">${fmt(q.net)}</td>
                                    <td style="text-align:right;">
                                        <span class="fn-account-badge ${q.status === 'In Progress' ? 'default' : 'verified'}" style="font-size:11px; padding:3px 8px;">
                                            ${q.status}
                                        </span>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:center; padding:12px 16px; border-top:1px solid #f1f5f9; background:#ffffff;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.switchView('transactions')">
                        View more transactions
                    </button>
                </div>
            `;
        } else if (pPeriod === 'yearly') {
            timelineSectionTitle = 'Annual Comparative Revenue';
            const years = [
                { name: 'Year 2026 (YTD)', bookings: 16, gross: 281000, fee: 25157, net: 225063, status: 'Active (8 mos)' },
                { name: 'Year 2025',       bookings: 6,  gross: 84000,  fee: 7500,  net: 67500,  status: 'Completed' },
            ];
            periodSpecificTimelineHtml = `
                <div class="fn-table-wrap">
                    <table class="fn-table fn-payouts-table" style="font-size:13px;">
                        <thead>
                            <tr>
                                <th style="text-align:left;">Calendar Year</th>
                                <th style="text-align:right;">Bookings</th>
                                <th style="text-align:right;">Gross Volume</th>
                                <th style="text-align:right;">Platform Fee</th>
                                <th style="text-align:right;">Net Disbursed</th>
                                <th style="text-align:right;">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${years.map(y => `
                                <tr>
                                    <td style="text-align:left; font-weight:600; color:#0f172a;">${y.name}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">${y.bookings} completed</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:500; font-variant-numeric:tabular-nums;">${fmt(y.gross)}</td>
                                    <td style="text-align:right; color:#64748b; font-variant-numeric:tabular-nums;">−${fmt(y.fee)}</td>
                                    <td style="text-align:right; color:#0f172a; font-weight:600; font-variant-numeric:tabular-nums;">${fmt(y.net)}</td>
                                    <td style="text-align:right;">
                                        <span class="fn-account-badge verified" style="font-size:11px; padding:3px 8px;">
                                            ${y.status}
                                        </span>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="display:flex; justify-content:center; padding:12px 16px; border-top:1px solid #f1f5f9; background:#ffffff;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.switchView('transactions')">
                        View more transactions
                    </button>
                </div>
            `;
        } else { // lifetime
            timelineSectionTitle = 'Lifetime Financial Reconciliation';
            const netAll = 292563;
            const grossAll = 365000;
            const feeAll = 32657;
            const discAll = 39780;
            periodSpecificTimelineHtml = `
                <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:14px; margin-bottom:16px;">
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:18px;">
                        <div style="font-size:11px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:0.05em;">Lifetime Net Earnings</div>
                        <div style="font-size:24px; font-weight:700; color:#0f172a; margin-top:6px; font-variant-numeric:tabular-nums;">${fmt(netAll)}</div>
                        <div style="font-size:12px; color:#64748b; margin-top:4px;">Total realized partner revenue</div>
                    </div>
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:18px;">
                        <div style="font-size:11px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:0.05em;">Gross Booking Volume</div>
                        <div style="font-size:24px; font-weight:700; color:#0f172a; margin-top:6px; font-variant-numeric:tabular-nums;">${fmt(grossAll)}</div>
                        <div style="font-size:12px; color:#64748b; margin-top:4px;">Cumulative guest reservations</div>
                    </div>
                </div>

                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:18px;">
                    <div style="font-size:11.5px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:12px;">Financial Statement Summary</div>
                    <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid #f1f5f9; font-size:13.5px;">
                        <span style="color:#64748b;">Gross Guest Reservations</span>
                        <strong style="color:#0f172a; font-variant-numeric:tabular-nums;">${fmt(grossAll)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid #f1f5f9; font-size:13.5px;">
                        <span style="color:#64748b;">PauseHour Platform Fee (~9%)</span>
                        <span style="color:#64748b; font-weight:500; font-variant-numeric:tabular-nums;">−${fmt(feeAll)}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid #f1f5f9; font-size:13.5px;">
                        <span style="color:#64748b;">Partner Discounts & Promo Deductions</span>
                        <span style="color:#64748b; font-weight:500; font-variant-numeric:tabular-nums;">−${fmt(discAll)}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:14px 0 4px 0; font-size:15px; border-top:1px solid #e2e8f0; margin-top:4px;">
                        <strong style="color:#0f172a;">Total Realized Lifetime Payouts</strong>
                        <strong style="color:#0f172a; font-size:18px; font-variant-numeric:tabular-nums;">${fmt(netAll)}</strong>
                    </div>
                </div>
                <div style="display:flex; justify-content:center; margin-top:14px;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.switchView('transactions')">
                        View more transactions
                    </button>
                </div>
            `;
        }

        // Payout Batches
        const tabs = ['upcoming','processing','paid','failed'];
        const tabLabels = { upcoming: 'Upcoming', processing: 'Processing', paid: 'Completed', failed: 'Failed' };
        const payouts = getPayouts(state.payoutStatus);

        const tabsHtml = tabs.map(t =>
            `<button class="fn-payout-tab ${state.payoutStatus === t ? 'active' : ''}"
                onclick="PH_FINANCE.setPayoutFilter('${t}')">${tabLabels[t]}</button>`
        ).join('');

        const cardsHtml = payouts.length === 0
            ? `<div class="fn-empty" style="background:#fff;border:1px solid #e8e8e6;border-radius:16px;">
                <span class="material-symbols-outlined fn-empty-icon">account_balance_wallet</span>
                <p class="fn-empty-title">No ${tabLabels[state.payoutStatus].toLowerCase()} payouts</p>
                <p class="fn-empty-sub">Payouts in this status will appear here.</p>
               </div>`
            : `<div class="fn-payout-grid">
                ${payouts.map(p => {
                    const txns = p.transactionIds.map(tid => TRANSACTIONS.find(t => t.id === tid)).filter(Boolean);
                    return `<div class="fn-payout-card status-${p.status}"
                        onclick="PH_FINANCE.openPayoutDrawer('${esc(p.id)}')">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                            <div style="font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:.06em">${esc(p.id)}</div>
                            ${payoutBadge(p.status)}
                        </div>
                        <div class="fn-payout-amount">${fmt(p.totalAmount)}</div>
                        <div class="fn-payout-meta">
                            ${p.status === 'paid'
                                ? `Paid on ${fmtDate(p.paidDate || p.scheduledDate)}`
                                : p.status === 'processing'
                                ? `Expected by ${fmtDate(p.scheduledDate)}`
                                : `Scheduled for ${fmtDate(p.scheduledDate)}`}
                        </div>
                        <div class="fn-payout-footer">
                            <span class="fn-payout-bookings">
                                ${txns.length} booking${txns.length !== 1 ? 's' : ''}
                            </span>
                            <span class="fn-payout-account">${esc(p.bankName)} ${esc(p.payoutAccount)}</span>
                        </div>
                    </div>`;
                }).join('')}
               </div>`;

        el.innerHTML = `
            <!-- Top Header Bar with Period Pills -->
            <div class="fn-payouts-header-bar">
                <div>
                    <div class="fn-card-title">
                        Payouts & Financial Breakdown
                    </div>
                </div>
                <div class="fn-period-filter-group" style="align-items:center;">
                    <span class="fn-filter-label" style="font-size:12px; font-weight:600; color:#64748b;">
                        Analysis Period:
                    </span>
                    <div class="fn-period-pills">
                        <button class="fn-period-pill ${pPeriod === 'lifetime' ? 'active' : ''}" onclick="PH_FINANCE.setPayoutsPeriod('lifetime')">Lifetime</button>
                        <button class="fn-period-pill ${pPeriod === 'monthly' ? 'active' : ''}" onclick="PH_FINANCE.setPayoutsPeriod('monthly')">Monthly</button>
                        <button class="fn-period-pill ${pPeriod === 'quarterly' ? 'active' : ''}" onclick="PH_FINANCE.setPayoutsPeriod('quarterly')">Quarterly</button>
                        <button class="fn-period-pill ${pPeriod === 'yearly' ? 'active' : ''}" onclick="PH_FINANCE.setPayoutsPeriod('yearly')">Yearly</button>
                    </div>
                </div>
            </div>

            <!-- KPI Summary Strip for Selected Period -->
            <div class="fn-payouts-kpi-strip">
                <div class="fn-payouts-kpi-pill">
                    <span class="fn-payouts-kpi-pill-label">${esc(allPeriodInfo.tag)} Earnings (${esc(allPeriodInfo.label)})</span>
                    <span class="fn-payouts-kpi-pill-val">${fmt(allPeriodInfo.amount)}</span>
                    <span class="fn-payouts-kpi-sub">Net partner revenue</span>
                </div>
                <div class="fn-payouts-kpi-pill">
                    <span class="fn-payouts-kpi-pill-label">Available for Payout</span>
                    <span class="fn-payouts-kpi-pill-val">${fmt(allKpi.availableNet)}</span>
                    <span class="fn-payouts-kpi-sub">Cleared &amp; ready for transfer</span>
                </div>
                <div class="fn-payouts-kpi-pill">
                    <span class="fn-payouts-kpi-pill-label">In Processing</span>
                    <span class="fn-payouts-kpi-pill-val">${fmt(allKpi.processingNet)}</span>
                    <span class="fn-payouts-kpi-sub">In bank clearance</span>
                </div>
                <div class="fn-payouts-kpi-pill">
                    <span class="fn-payouts-kpi-pill-label">Upcoming Payouts</span>
                    <span class="fn-payouts-kpi-pill-val">${fmt(allKpi.upcomingNet)}</span>
                    <span class="fn-payouts-kpi-sub">Confirmed future stays</span>
                </div>
                <div class="fn-payouts-kpi-pill">
                    <span class="fn-payouts-kpi-pill-label">Total Paid Out</span>
                    <span class="fn-payouts-kpi-pill-val">${fmt(allKpi.totalPaidOut)}</span>
                    <span class="fn-payouts-kpi-sub">Cumulative disbursements</span>
                </div>
            </div>

            <!-- Property Contribution & Analysis Table (The Core Matrix) -->
            <div class="fn-card" style="margin-bottom: 24px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
                    <div>
                        <div class="fn-card-title">Property-Wise Financial Breakdown</div>
                    </div>
                    <div style="font-size:12px; font-weight:600; color:#64748b; background:#fff7ed; border:1px solid #fed7aa; padding:5px 12px; border-radius:8px;">
                        Active Period: <strong style="color:#F57C28; font-weight:700;">${esc(allPeriodInfo.label)}</strong>
                    </div>
                </div>

                <div class="fn-table-wrap">
                    <table class="fn-table fn-payouts-table">
                        <thead>
                            <tr>
                                <th style="min-width:240px; text-align:left;">Property</th>
                                <th style="text-align:right;">${esc(allPeriodInfo.tag)} Earnings</th>
                                <th style="text-align:right;">Available for Payout</th>
                                <th style="text-align:right;">In Processing</th>
                                <th style="text-align:right;">Upcoming</th>
                                <th style="text-align:right;">Total Paid Out</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${propertyRowsHtml}
                        </tbody>
                        <tfoot style="background:#f8fafc; font-weight:700; border-top:1px solid #e2e8f0;">
                            <tr>
                                <td style="color:#0f172a; font-weight:700; text-align:left;">
                                    All Properties Combined
                                </td>
                                <td style="color:#0f172a; font-weight:700; text-align:right; font-variant-numeric:tabular-nums;">${fmt(allPeriodInfo.amount)}</td>
                                <td style="color:#0f172a; font-weight:700; text-align:right; font-variant-numeric:tabular-nums;">${fmt(allKpi.availableNet)}</td>
                                <td style="color:#0f172a; font-weight:700; text-align:right; font-variant-numeric:tabular-nums;">${fmt(allKpi.processingNet)}</td>
                                <td style="color:#0f172a; font-weight:700; text-align:right; font-variant-numeric:tabular-nums;">${fmt(allKpi.upcomingNet)}</td>
                                <td style="color:#0f172a; font-weight:700; text-align:right; font-variant-numeric:tabular-nums;">${fmt(allKpi.totalPaidOut)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <div style="display:flex; justify-content:center; padding:12px 16px; border-top:1px solid #f1f5f9; background:#ffffff;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.togglePropertiesExpansion()">
                        ${state.expandedProperties ? 'Show fewer properties' : 'View more properties'}
                    </button>
                </div>
            </div>

            <!-- Period Specific Timeline & Statement Section -->
            <div class="fn-card" style="margin-bottom: 24px;">
                <div style="margin-bottom:16px;">
                    <div class="fn-card-title">${esc(timelineSectionTitle)}</div>
                </div>
                ${periodSpecificTimelineHtml}
            </div>

            <!-- Payout Disbursement Batches & Records -->
            <div class="fn-card">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
                    <div class="fn-card-title">Disbursement Batches & Transfer Status</div>
                </div>
                <div class="fn-payout-tabs">${tabsHtml}</div>
                ${cardsHtml}
                <div style="display:flex; justify-content:center; margin-top:16px;">
                    <button type="button" class="fn-btn-table-action" onclick="PH_FINANCE.switchView('transactions')">
                        View more transactions
                    </button>
                </div>
            </div>
        `;
    }

    function setPayoutFilter(status) {
        state.payoutStatus = status;
        renderPayouts();
    }

    // ── Reports & Performance Data Provider ───────────────────
    function getPropertyRevenueMonthly(propId) {
        if (propId === 'prop-1') { // Azure Infinity Pool Villa
            return [
                { month: 'August 2026', stays: 5, gross: 21500, fee: 1720, gw: 430, net: 19800, status: 'Active (Current)', adr: 4300, occ: '84.4%' },
                { month: 'July 2026', stays: 7, gross: 25200, fee: 2016, gw: 504, net: 23100, status: 'Disbursed', adr: 3600, occ: '88.0%' },
                { month: 'June 2026', stays: 6, gross: 21000, fee: 1680, gw: 420, net: 19200, status: 'Disbursed', adr: 3500, occ: '83.3%' },
                { month: 'May 2026', stays: 5, gross: 18400, fee: 1472, gw: 368, net: 16800, status: 'Disbursed', adr: 3680, occ: '80.0%' },
                { month: 'April 2026', stays: 4, gross: 15800, fee: 1264, gw: 316, net: 14500, status: 'Disbursed', adr: 3950, occ: '76.7%' },
                { month: 'March 2026', stays: 3, gross: 12200, fee: 976, gw: 244, net: 11200, status: 'Disbursed', adr: 4066, occ: '74.2%' }
            ];
        } else if (propId === 'prop-2') { // Goa Beachfront Retreat
            return [
                { month: 'August 2026', stays: 4, gross: 17800, fee: 1424, gw: 356, net: 16350, status: 'Active (Current)', adr: 4450, occ: '82.2%' },
                { month: 'July 2026', stays: 6, gross: 20100, fee: 1608, gw: 402, net: 18400, status: 'Disbursed', adr: 3350, occ: '86.5%' },
                { month: 'June 2026', stays: 5, gross: 17000, fee: 1360, gw: 340, net: 15600, status: 'Disbursed', adr: 3400, occ: '81.0%' },
                { month: 'May 2026', stays: 4, gross: 14400, fee: 1152, gw: 288, net: 13200, status: 'Disbursed', adr: 3600, occ: '78.5%' },
                { month: 'April 2026', stays: 3, gross: 12500, fee: 1000, gw: 250, net: 11400, status: 'Disbursed', adr: 4166, occ: '75.0%' },
                { month: 'March 2026', stays: 2, gross: 10700, fee: 856, gw: 214, net: 9800, status: 'Disbursed', adr: 5350, occ: '72.0%' }
            ];
        } else if (propId === 'prop-3') { // The Salt Lake Indigo Villa
            return [
                { month: 'August 2026', stays: 2, gross: 6800, fee: 544, gw: 136, net: 6200, status: 'Active (Current)', adr: 3400, occ: '75.0%' },
                { month: 'July 2026', stays: 3, gross: 6500, fee: 520, gw: 130, net: 5900, status: 'Disbursed', adr: 2166, occ: '77.4%' },
                { month: 'June 2026', stays: 3, gross: 6000, fee: 480, gw: 120, net: 5500, status: 'Disbursed', adr: 2000, occ: '74.0%' },
                { month: 'May 2026', stays: 3, gross: 5400, fee: 432, gw: 108, net: 4900, status: 'Disbursed', adr: 1800, occ: '72.5%' },
                { month: 'April 2026', stays: 3, gross: 4600, fee: 368, gw: 92, net: 4200, status: 'Disbursed', adr: 1533, occ: '70.0%' },
                { month: 'March 2026', stays: 2, gross: 4200, fee: 336, gw: 84, net: 3800, status: 'Disbursed', adr: 2100, occ: '68.0%' }
            ];
        } else if (propId === 'prop-4') { // New Town Skyline Suite
            return [
                { month: 'August 2026', stays: 2, gross: 4100, fee: 328, gw: 82, net: 3800, status: 'Active (Current)', adr: 2050, occ: '76.6%' },
                { month: 'July 2026', stays: 2, gross: 3700, fee: 296, gw: 74, net: 3400, status: 'Disbursed', adr: 1850, occ: '78.0%' },
                { month: 'June 2026', stays: 2, gross: 3400, fee: 272, gw: 68, net: 3100, status: 'Disbursed', adr: 1700, occ: '75.0%' },
                { month: 'May 2026', stays: 2, gross: 3200, fee: 256, gw: 64, net: 2900, status: 'Disbursed', adr: 1600, occ: '73.0%' },
                { month: 'April 2026', stays: 2, gross: 2600, fee: 208, gw: 52, net: 2400, status: 'Disbursed', adr: 1300, occ: '71.5%' },
                { month: 'March 2026', stays: 2, gross: 2300, fee: 184, gw: 46, net: 2100, status: 'Disbursed', adr: 1150, occ: '69.0%' }
            ];
        } else if (propId === 'prop-5') { // Rajarhat Garden Villa
            return [
                { month: 'August 2026', stays: 1, gross: 2900, fee: 232, gw: 58, net: 2725, status: 'Active (Current)', adr: 2900, occ: '74.4%' },
                { month: 'July 2026', stays: 1, gross: 1700, fee: 136, gw: 34, net: 1600, status: 'Disbursed', adr: 1700, occ: '76.0%' },
                { month: 'June 2026', stays: 1, gross: 1900, fee: 152, gw: 38, net: 1700, status: 'Disbursed', adr: 1900, occ: '73.5%' },
                { month: 'May 2026', stays: 1, gross: 2000, fee: 160, gw: 40, net: 1800, status: 'Disbursed', adr: 2000, occ: '71.0%' },
                { month: 'April 2026', stays: 1, gross: 1800, fee: 144, gw: 36, net: 1700, status: 'Disbursed', adr: 1800, occ: '70.0%' },
                { month: 'March 2026', stays: 1, gross: 1800, fee: 144, gw: 36, net: 1500, status: 'Disbursed', adr: 1800, occ: '68.0%' }
            ];
        } else { // 'all' (Overall portfolio total)
            return [
                { month: 'August 2026', stays: 14, gross: 53100, fee: 4248, gw: 1062, net: 48875, status: 'Active (Current)', adr: 3792, occ: '78.5%' },
                { month: 'July 2026', stays: 19, gross: 57200, fee: 4576, gw: 1144, net: 52400, status: 'Disbursed', adr: 3010, occ: '82.2%' },
                { month: 'June 2026', stays: 17, gross: 49300, fee: 3944, gw: 986, net: 45100, status: 'Disbursed', adr: 2900, occ: '78.0%' },
                { month: 'May 2026', stays: 15, gross: 43400, fee: 3472, gw: 868, net: 39600, status: 'Disbursed', adr: 2893, occ: '75.5%' },
                { month: 'April 2026', stays: 13, gross: 37500, fee: 3000, gw: 750, net: 34200, status: 'Disbursed', adr: 2884, occ: '73.0%' },
                { month: 'March 2026', stays: 11, gross: 31200, fee: 2496, gw: 624, net: 28400, status: 'Disbursed', adr: 2836, occ: '70.5%' }
            ];
        }
    }

    function getGraphDataForScope(scope) {
        const monthly = getPropertyRevenueMonthly(scope);
        return monthly.slice().reverse().map(m => ({
            month: m.month.split(' ')[0] + ' ' + m.month.split(' ')[1],
            value: m.net,
            stays: m.stays,
            isCurrent: m.month.includes('August')
        }));
    }

    function updateGraphBars() {
        const container = $id('fn-graph-bars-container');
        const label = $id('fn-graph-scope-label');
        if (!container) return;

        const scope = state.graphProperty || 'all';
        const propObj = PROPERTIES.find(p => p.id === scope);
        const scopeName = propObj ? propObj.name : 'All Properties (Overall Portfolio)';

        if (label) {
            label.textContent = `Showing: ${scopeName}`;
        }

        const data = getGraphDataForScope(scope);
        const maxVal = Math.max(...data.map(d => d.value)) * 1.18 || 60000;

        container.innerHTML = data.map(d => {
            const heightPct = Math.max(18, Math.round((d.value / maxVal) * 100));
            const barClass = d.isCurrent ? 'fn-bar fn-bar-current' : 'fn-bar fn-bar-actual';
            const valClass = d.isCurrent ? 'fn-bar-value current' : 'fn-bar-value';
            const labelClass = d.isCurrent ? 'fn-bar-label fn-bar-label-active' : 'fn-bar-label';

            return `
                <div class="fn-bar-col">
                    <div class="${valClass}">₹${d.value.toLocaleString('en-IN')}</div>
                    <div style="font-size:10.5px; color:#64748b; font-weight:600; margin-bottom:6px; font-variant-numeric:tabular-nums;">${d.stays} stays</div>
                    <div class="${barClass}" style="height: ${heightPct}%;" title="${d.month}: ₹${d.value.toLocaleString('en-IN')} · ${d.stays} stays"></div>
                    <div class="${labelClass}">${d.month}${d.isCurrent ? ' (Now)' : ''}</div>
                </div>
            `;
        }).join('');
    }

    function onGraphPropertyChange(scope) {
        state.graphProperty = scope;
        updateGraphBars();
    }

    function downloadGraphImage() {
        const scope = state.graphProperty || 'all';
        const propObj = PROPERTIES.find(p => p.id === scope);
        const scopeName = propObj ? propObj.name : 'All Properties (Overall Portfolio)';

        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 680;
        const ctx = canvas.getContext('2d');

        // Clean white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Subtle slate card border
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

        // Top brand accent line
        ctx.fillStyle = '#F57C28';
        ctx.fillRect(16, 16, canvas.width - 32, 6);

        // Header
        ctx.fillStyle = '#F57C28';
        ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText('PAUSEHOUR HOSPITALITY', 55, 66);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText('Revenue & Booking Performance Graph', 55, 102);

        ctx.fillStyle = '#64748b';
        ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText('Scope: ' + scopeName + '  |  Actual (Past Months) vs Current (August 2026)', 55, 130);

        // Legend
        // Actual swatch
        ctx.fillStyle = '#334155';
        ctx.fillRect(55, 155, 18, 18);
        ctx.fillStyle = '#475569';
        ctx.font = '600 13.5px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText('Actual (Past Months)', 82, 169);

        // Current swatch
        ctx.fillStyle = '#F57C28';
        ctx.fillRect(280, 155, 18, 18);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 13.5px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText('Current Month (August 2026 · Active)', 307, 169);

        // Baseline
        const baseY = 530;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(55, baseY);
        ctx.lineTo(1145, baseY);
        ctx.stroke();

        const data = getGraphDataForScope(scope);
        const maxVal = Math.max(...data.map(d => d.value)) * 1.25 || 60000;
        const barWidth = 95;
        const spacing = (1090 - (data.length * barWidth)) / (data.length + 1);

        data.forEach((d, idx) => {
            const x = 75 + idx * (barWidth + spacing);
            const barHeight = Math.max(35, (d.value / maxVal) * 300);
            const y = baseY - barHeight;

            if (d.isCurrent) {
                ctx.fillStyle = '#F57C28';
                ctx.shadowColor = 'rgba(245, 124, 40, 0.4)';
                ctx.shadowBlur = 14;
                ctx.shadowOffsetY = 4;
            } else {
                ctx.fillStyle = '#334155';
                ctx.shadowColor = 'transparent';
            }

            const r = 8;
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.lineTo(x + barWidth - r, y);
            ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + r);
            ctx.lineTo(x + barWidth, baseY);
            ctx.closePath();
            ctx.fill();

            ctx.shadowColor = 'transparent';

            // Value text on top
            ctx.fillStyle = d.isCurrent ? '#ea580c' : '#0f172a';
            ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('₹' + d.value.toLocaleString('en-IN'), x + barWidth / 2, y - 22);

            // Stays subtext
            ctx.fillStyle = '#64748b';
            ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText(d.stays + ' stays', x + barWidth / 2, y - 6);

            // Month label below
            ctx.fillStyle = d.isCurrent ? '#ea580c' : '#64748b';
            ctx.font = d.isCurrent ? 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif' : '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
            ctx.fillText(d.month + (d.isCurrent ? ' (Now)' : ''), x + barWidth / 2, baseY + 26);
        });

        ctx.textAlign = 'left';

        // Footer info
        ctx.fillStyle = '#9ca3af';
        ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText('Generated on ' + new Date().toLocaleString('en-IN') + ' · PauseHour Hospitality Partner Portal · Certified Ledger Data', 55, 638);

        canvas.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const cleanScope = scopeName.replace(/[^a-zA-Z0-9]/g, '_');
            const filename = `PauseHour_Graph_${cleanScope}_${new Date().toISOString().slice(0, 10)}.png`;
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast('Graph Downloaded', `${filename} saved successfully as high-resolution PNG image.`, 'success');
        });
    }

    function downloadGraphData() {
        const scope = state.graphProperty || 'all';
        const propObj = PROPERTIES.find(p => p.id === scope);
        const scopeName = propObj ? propObj.name : 'All Properties (Overall Portfolio)';
        const data = getGraphDataForScope(scope);

        const headers = ['Billing Month', 'Property Scope', 'Completed Stays', 'Net Disbursed (INR)', 'Performance Type', 'Status'];
        const rows = data.map(d => [
            `"${d.month}"`,
            `"${scopeName}"`,
            d.stays,
            d.value,
            `"${d.isCurrent ? 'Current Active Month' : 'Historical Actual'}"`,
            `"${d.isCurrent ? 'Active (Current)' : 'Disbursed'}"`
        ]);

        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const cleanScope = scopeName.replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `PauseHour_Graph_Data_${cleanScope}_${new Date().toISOString().slice(0, 10)}.csv`;
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast('Graph Data Exported', `${filename} saved successfully.`, 'success');
    }

    // ── Reports & Overall Overview Hub ───────────────────────
    function renderReports() {
        const el = $id('fn-view-reports');
        if (!el) return;

        el.innerHTML = `
            <!-- Pillar 1, 2, 3: Executive Overview -->
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header" style="margin-bottom:20px;">
                    <h2 class="fn-card-title" style="color:#0f172a; font-size:16px;">Executive Overview</h2>
                </div>
                
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:20px;">
                    <!-- Financial Health -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:20px; box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                            <span style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#64748b;">Financial Health</span>
                            <span style="font-size:11px; font-weight:600; color:#166534; background:#f0fdf4; border:1px solid #bbf7d0; padding:3px 8px; border-radius:6px;">All Payouts Clear</span>
                        </div>
                        <div style="font-size:26px; font-weight:800; color:#0f172a; font-family:inherit; font-variant-numeric:tabular-nums; margin-bottom:4px;">₹2,74,326</div>
                        <div style="font-size:12px; font-weight:500; color:#64748b; margin-bottom:16px;">Cumulative net disbursed to date</div>
                        
                        <div style="border-top:1px solid #f1f5f9; padding-top:12px; display:flex; flex-direction:column; gap:8px; font-size:12.5px;">
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Current Month (August)</span>
                                <span style="font-weight:700; color:#ea580c; font-variant-numeric:tabular-nums;">₹48,875</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Average Payout Cycle</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">₹39,189</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Effective Take Rate</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">9.2%</span>
                            </div>
                        </div>
                    </div>

                    <!-- Operational Velocity -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:20px; box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                            <span style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#64748b;">Operational Velocity</span>
                            <span style="font-size:11px; font-weight:600; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; padding:3px 8px; border-radius:6px;">100% Fulfillment</span>
                        </div>
                        <div style="font-size:26px; font-weight:800; color:#0f172a; font-family:inherit; font-variant-numeric:tabular-nums; margin-bottom:4px;">59 Stays</div>
                        <div style="font-size:12px; font-weight:500; color:#64748b; margin-bottom:16px;">Completed guest reservations</div>
                        
                        <div style="border-top:1px solid #f1f5f9; padding-top:12px; display:flex; flex-direction:column; gap:8px; font-size:12.5px;">
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Average Stay Duration</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">2.8 nights</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Check-In Success</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">100.0%</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Guest Satisfaction</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">4.92 / 5.0</span>
                            </div>
                        </div>
                    </div>

                    <!-- Property Portfolio -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:20px; box-shadow:0 1px 3px rgba(0,0,0,0.04);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                            <span style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:#64748b;">Property Management</span>
                            <span style="font-size:11px; font-weight:600; color:#c2410c; background:#fff7ed; border:1px solid #fed7aa; padding:3px 8px; border-radius:6px;">5 Active Spaces</span>
                        </div>
                        <div style="font-size:26px; font-weight:800; color:#0f172a; font-family:inherit; font-variant-numeric:tabular-nums; margin-bottom:4px;">78.5%</div>
                        <div style="font-size:12px; font-weight:500; color:#64748b; margin-bottom:16px;">Average portfolio occupancy</div>
                        
                        <div style="border-top:1px solid #f1f5f9; padding-top:12px; display:flex; flex-direction:column; gap:8px; font-size:12.5px;">
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Top Performing Space</span>
                                <span style="font-weight:600; color:#0f172a; text-align:right;">Azure Infinity Villa</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Portfolio ADR</span>
                                <span style="font-weight:600; color:#0f172a; font-variant-numeric:tabular-nums;">₹8,450 / night</span>
                            </div>
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color:#64748b;">Maintenance Health</span>
                                <span style="font-weight:600; color:#166534; font-variant-numeric:tabular-nums;">100% Operational</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Revenue & Booking Performance Graph Card -->
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header" style="margin-bottom:0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
                    <div>
                        <h2 class="fn-card-title" style="color:#0f172a; font-size:16px;">Revenue & Booking Performance</h2>
                    </div>

                    <!-- Property Filter & Download Graph Actions -->
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-size:12px; font-weight:600; color:#64748b; text-transform:uppercase; letter-spacing:0.04em;">Property:</span>
                            <select class="fn-report-select" id="fn-graph-property" onchange="PH_FINANCE.onGraphPropertyChange(this.value)" style="padding:6px 28px 6px 12px; width:auto; min-width:210px; height:36px; font-size:13px; font-weight:600; border:1.5px solid #e2e8f0; color:#0f172a;">
                                <option value="all" ${state.graphProperty === 'all' ? 'selected' : ''}>All Properties (Overall)</option>
                                <option value="prop-1" ${state.graphProperty === 'prop-1' ? 'selected' : ''}>Azure Infinity Pool Villa</option>
                                <option value="prop-2" ${state.graphProperty === 'prop-2' ? 'selected' : ''}>Goa Beachfront Retreat</option>
                                <option value="prop-3" ${state.graphProperty === 'prop-3' ? 'selected' : ''}>The Salt Lake Indigo Villa</option>
                                <option value="prop-4" ${state.graphProperty === 'prop-4' ? 'selected' : ''}>New Town Skyline Suite</option>
                                <option value="prop-5" ${state.graphProperty === 'prop-5' ? 'selected' : ''}>Rajarhat Garden Villa</option>
                            </select>
                        </div>
                        <button class="fn-btn-table-action" onclick="PH_FINANCE.downloadGraphImage()" style="height:36px; padding:0 16px; font-size:12.5px;">
                            Download Graph (PNG)
                        </button>
                        <button class="fn-btn-table-action-outline" onclick="PH_FINANCE.downloadGraphData()" style="height:36px; padding:0 16px; font-size:12.5px;">
                            Export Graph Data
                        </button>
                    </div>
                </div>
                
                <!-- Legend & Active Scope Info -->
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px; flex-wrap:wrap; gap:12px;">
                    <div class="fn-forecast-legend" style="margin-top:0;">
                        <div class="fn-legend-item">
                            <div class="fn-legend-color" style="background:#334155; border:1px solid #1e293b;"></div>
                            <span style="font-weight:600; color:#475569;">Actual (Past Months)</span>
                        </div>
                        <div class="fn-legend-item">
                            <div class="fn-legend-color" style="background:#F57C28; border:1px solid #ea580c;"></div>
                            <span style="font-weight:700; color:#0f172a;">Current (August 2026)</span>
                        </div>
                    </div>
                    <div id="fn-graph-scope-label" style="font-size:12px; font-weight:600; color:#475569; background:#f8fafc; padding:4px 10px; border-radius:6px; border:1px solid #e2e8f0;">
                        Showing: All Properties (Overall Portfolio)
                    </div>
                </div>

                <!-- Dynamic Bars Container -->
                <div class="fn-bar-chart" id="fn-graph-bars-container">
                    <!-- Populated by updateGraphBars() -->
                </div>
            </div>

            <!-- Overall Reports Hub -->
            <div class="fn-card" style="margin-bottom:24px;">
                <div class="fn-card-header" style="margin-bottom:16px;">
                    <h2 class="fn-card-title" style="color:#0f172a; font-size:16px;">Overall Reports Hub</h2>
                </div>

                <!-- Category Selector Tabs -->
                <div style="display:flex; gap:10px; margin-bottom:20px; flex-wrap:wrap;">
                    <button id="rep-cat-financial" onclick="PH_FINANCE.setReportsCategory('financial')" 
                        style="padding:8px 18px; border-radius:8px; font-size:13px; font-weight:700; cursor:pointer; font-family:inherit; transition:all 0.15s; background:#F57C28; color:#ffffff; border:1.5px solid #F57C28; box-shadow:0 2px 8px rgba(245,124,40,0.25);">
                        Financial Reports
                    </button>
                    <button id="rep-cat-operational" onclick="PH_FINANCE.setReportsCategory('operational')" 
                        style="padding:8px 18px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; font-family:inherit; transition:all 0.15s; background:#ffffff; color:#475569; border:1.5px solid #e2e8f0;">
                        Operational Reports
                    </button>
                    <button id="rep-cat-property" onclick="PH_FINANCE.setReportsCategory('property')" 
                        style="padding:8px 18px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; font-family:inherit; transition:all 0.15s; background:#ffffff; color:#475569; border:1.5px solid #e2e8f0;">
                        Property Management Reports
                    </button>
                </div>

                <!-- Filters Form -->
                <div class="fn-report-form" style="margin-bottom:20px;">
                    <div class="fn-report-field" style="flex:2; min-width:220px;">
                        <label class="fn-report-label">Report Type</label>
                        <select class="fn-report-select" id="fn-rep-type" onchange="PH_FINANCE.onReportTypeChange(this.value)">
                            <option value="financial_revenue">Monthly Revenue & Payout Ledger</option>
                            <option value="financial_property_pnl">Property-Level Profit & Loss</option>
                            <option value="financial_commissions">Platform Fees & Commission Audit</option>
                            <option value="financial_transactions">Transaction-Level Audit Trail</option>
                        </select>
                    </div>
                    <div class="fn-report-field" style="flex:1.2; min-width:160px;">
                        <label class="fn-report-label">Analysis Period</label>
                        <select class="fn-report-select" id="fn-rep-period">
                            <option value="this_month">This Month (August 2026)</option>
                            <option value="last_month">Last Month (July 2026)</option>
                            <option value="last_quarter">Last 90 Days</option>
                            <option value="ytd" selected>Year to Date (2026)</option>
                            <option value="all_time">Lifetime / All-Time</option>
                        </select>
                    </div>
                    <div class="fn-report-field" style="flex:1.5; min-width:180px;">
                        <label class="fn-report-label">Property Scope</label>
                        <select class="fn-report-select" id="fn-rep-property">
                            <option value="all" ${state.reportsProperty === 'all' ? 'selected' : ''}>All Properties Combined (Overall)</option>
                            <option value="prop-1" ${state.reportsProperty === 'prop-1' ? 'selected' : ''}>Azure Infinity Pool Villa</option>
                            <option value="prop-2" ${state.reportsProperty === 'prop-2' ? 'selected' : ''}>Goa Beachfront Retreat</option>
                            <option value="prop-3" ${state.reportsProperty === 'prop-3' ? 'selected' : ''}>The Salt Lake Indigo Villa</option>
                            <option value="prop-4" ${state.reportsProperty === 'prop-4' ? 'selected' : ''}>New Town Skyline Suite</option>
                            <option value="prop-5" ${state.reportsProperty === 'prop-5' ? 'selected' : ''}>Rajarhat Garden Villa</option>
                        </select>
                    </div>
                    <div style="padding-bottom:1px;">
                        <button class="fn-btn-table-action" onclick="PH_FINANCE.generateReport()">
                            Generate Report
                        </button>
                    </div>
                </div>

                <!-- Generated Output Container -->
                <div id="fn-report-output">
                    <!-- Populated by generateReport() -->
                </div>
            </div>
        `;

        updateGraphBars();
        generateReport();
    }

    function setReportsCategory(category) {
        state.reportsCategory = category;

        // Update pills
        ['rep-cat-financial', 'rep-cat-operational', 'rep-cat-property'].forEach(id => {
            const btn = $id(id);
            if (!btn) return;
            const isActive = id === `rep-cat-${category}`;
            if (isActive) {
                btn.style.background = '#F57C28';
                btn.style.borderColor = '#F57C28';
                btn.style.color = '#ffffff';
                btn.style.boxShadow = '0 2px 8px rgba(245,124,40,0.25)';
            } else {
                btn.style.background = '#ffffff';
                btn.style.borderColor = '#e2e8f0';
                btn.style.color = '#475569';
                btn.style.boxShadow = 'none';
            }
        });

        // Update Report Type Dropdown
        const typeSelect = $id('fn-rep-type');
        if (!typeSelect) return;

        let options = [];
        if (category === 'financial') {
            options = [
                { value: 'financial_revenue', label: 'Monthly Revenue & Payout Ledger' },
                { value: 'financial_property_pnl', label: 'Property-Level Profit & Loss' },
                { value: 'financial_commissions', label: 'Platform Fees & Commission Audit' },
                { value: 'financial_transactions', label: 'Transaction-Level Audit Trail' }
            ];
        } else if (category === 'operational') {
            options = [
                { value: 'operational_stays', label: 'Guest Stay & Duration Analysis' },
                { value: 'operational_fulfillment', label: 'Check-In & Fulfillment Metrics' },
                { value: 'operational_leadtimes', label: 'Booking Lead Times & Advance Windows' },
                { value: 'operational_cancellations', label: 'Cancellation & Refund Log' }
            ];
        } else if (category === 'property') {
            options = [
                { value: 'property_occupancy', label: 'Occupancy Rate & Night Inventory' },
                { value: 'property_revpan', label: 'RevPAN & Average Daily Rate (ADR)' },
                { value: 'property_utilization', label: 'Space Utilization & Turnover Metrics' },
                { value: 'property_maintenance', label: 'Property Health & Operational Readiness' }
            ];
        }

        typeSelect.innerHTML = options.map((o, idx) => `<option value="${o.value}" ${idx === 0 ? 'selected' : ''}>${o.label}</option>`).join('');
        state.reportsType = options[0].value;
        generateReport();
    }

    function onReportTypeChange(val) {
        state.reportsType = val;
        generateReport();
    }

    function generateReport() {
        const output = $id('fn-report-output');
        if (!output) return;

        const category = state.reportsCategory || 'financial';
        const type = ($id('fn-rep-type') || {}).value || state.reportsType || 'financial_revenue';
        const period = ($id('fn-rep-period') || {}).value || 'ytd';
        const propScope = ($id('fn-rep-property') || {}).value || 'all';

        state.reportsType = type;
        state.reportsPeriod = period;
        state.reportsProperty = propScope;

        const propObj = PROPERTIES.find(p => p.id === propScope);
        const propLabel = propObj ? propObj.name : 'All Properties Combined (Overall)';

        let reportTitle = '';
        let theadHtml = '';
        let tbodyHtml = '';
        let tfootHtml = '';

        if (type === 'financial_revenue') {
            reportTitle = propScope === 'all' ? 
                'Monthly Revenue & Payout Ledger (Overall Portfolio)' : 
                `Monthly Revenue & Payout Ledger (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Billing Month</th>
                    <th>Completed Stays</th>
                    <th>Gross Volume</th>
                    <th>Platform Fees (8%)</th>
                    <th>Gateway (2%)</th>
                    <th>Net Disbursed</th>
                    <th style="text-align:center;">Status</th>
                </tr>
            `;
            const data = getPropertyRevenueMonthly(propScope);
            let totStays = 0, totGross = 0, totFee = 0, totGw = 0, totNet = 0;
            tbodyHtml = data.map(d => {
                totStays += d.stays; totGross += d.gross; totFee += d.fee; totGw += d.gw; totNet += d.net;
                const statusBadge = d.status.includes('Active') ? 
                    '<span style="padding:3px 8px; border-radius:6px; background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; font-weight:600; font-size:11px;">Active Cycle</span>' :
                    '<span style="padding:3px 8px; border-radius:6px; background:#f0fdf4; color:#166534; border:1px solid #bbf7d0; font-weight:600; font-size:11px;">Disbursed</span>';
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.month}</td>
                        <td style="color:#0f172a;">${d.stays}</td>
                        <td style="color:#0f172a;">${fmt(d.gross)}</td>
                        <td style="color:#64748b;">-${fmt(d.fee)}</td>
                        <td style="color:#64748b;">-${fmt(d.gw)}</td>
                        <td style="font-weight:700; color:#0f172a;">${fmt(d.net)}</td>
                        <td style="text-align:center;">${statusBadge}</td>
                    </tr>
                `;
            }).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Total (${data.length} Months · ${propLabel})</td>
                        <td>${totStays} Stays</td>
                        <td>${fmt(totGross)}</td>
                        <td style="color:#64748b;">-${fmt(totFee)}</td>
                        <td style="color:#64748b;">-${fmt(totGw)}</td>
                        <td style="color:#0f172a; font-weight:800;">${fmt(totNet)}</td>
                        <td style="text-align:center; color:#166534; font-weight:600;">100% Settled</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'financial_property_pnl') {
            reportTitle = propScope === 'all' ? 
                'Property-Level Profit & Loss (All Spaces)' : 
                `Property-Level Profit & Loss (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Name</th>
                    <th>Location</th>
                    <th>Stays</th>
                    <th>Gross Volume</th>
                    <th>Platform Fees</th>
                    <th>Net Payout</th>
                    <th>Avg / Stay</th>
                </tr>
            `;
            const data = [
                { name: 'Azure Infinity Pool Villa', loc: 'Jubilee Hills, Hyderabad', stays: 26, gross: 124000, fee: 11160, net: 112840, avg: 4340 },
                { name: 'Goa Beachfront Retreat', loc: 'Candolim, Goa', stays: 22, gross: 98000, fee: 8820, net: 89180, avg: 4054 },
                { name: 'The Salt Lake Indigo Villa', loc: 'Salt Lake, Kolkata', stays: 18, gross: 46000, fee: 4140, net: 41860, avg: 2325 },
                { name: 'New Town Skyline Suite', loc: 'New Town, Kolkata', stays: 14, gross: 32000, fee: 2880, net: 29120, avg: 2080 },
                { name: 'Rajarhat Garden Villa', loc: 'Rajarhat, Kolkata', stays: 9, gross: 21500, fee: 1935, net: 19565, avg: 2174 }
            ].filter(p => propScope === 'all' || p.name.includes(propObj ? propObj.name.split(' ')[0] : ''));

            let totStays = 0, totGross = 0, totFee = 0, totNet = 0;
            tbodyHtml = data.map(d => {
                totStays += d.stays; totGross += d.gross; totFee += d.fee; totNet += d.net;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.name}</td>
                        <td style="color:#64748b; font-size:12px;">${d.loc}</td>
                        <td style="color:#0f172a;">${d.stays}</td>
                        <td style="color:#0f172a;">${fmt(d.gross)}</td>
                        <td style="color:#64748b;">-${fmt(d.fee)}</td>
                        <td style="font-weight:700; color:#0f172a;">${fmt(d.net)}</td>
                        <td style="color:#0f172a;">${fmt(d.avg)}</td>
                    </tr>
                `;
            }).join('');
            const overallAvg = totStays > 0 ? Math.round(totNet / totStays) : 0;
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Summary (${data.length} Spaces)</td>
                        <td>—</td>
                        <td>${totStays} Stays</td>
                        <td>${fmt(totGross)}</td>
                        <td style="color:#64748b;">-${fmt(totFee)}</td>
                        <td style="color:#0f172a; font-weight:800;">${fmt(totNet)}</td>
                        <td>${fmt(overallAvg)}</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'financial_commissions') {
            reportTitle = propScope === 'all' ? 
                'Platform Fees & Commission Audit (Overall Portfolio)' : 
                `Platform Fees & Commission Audit (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Fee Component</th>
                    <th>Rate Applied</th>
                    <th>Gross Base</th>
                    <th>Total Deducted</th>
                    <th>Settlement Status</th>
                </tr>
            `;
            const multiplier = propScope === 'all' ? 1.0 : (propScope === 'prop-1' ? 0.38 : (propScope === 'prop-2' ? 0.30 : 0.12));
            const baseAmount = Math.round(321500 * multiplier);
            const coreFee = Math.round(25720 * multiplier);
            const gwFee = Math.round(6430 * multiplier);
            const discount = Math.round(-3215 * multiplier);
            const totDed = coreFee + gwFee + discount;

            const data = [
                { component: 'PauseHour Core Host Commission', rate: '8.0%', base: baseAmount, deducted: coreFee, status: 'Reconciled' },
                { component: 'Payment Gateway Processing (Razorpay / UPI)', rate: '2.0%', base: baseAmount, deducted: gwFee, status: 'Reconciled' },
                { component: 'Host Promotion & Discount Absorption', rate: 'Promotional', base: baseAmount, deducted: discount, status: 'Host Credited' },
                { component: 'Direct Bank Settlement & Clearance Fee', rate: '0.0% (Waived)', base: baseAmount, deducted: 0, status: 'Free on PauseHour' }
            ];
            tbodyHtml = data.map(d => {
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.component}</td>
                        <td style="color:#64748b;">${d.rate}</td>
                        <td style="color:#0f172a;">${fmt(d.base)}</td>
                        <td style="font-weight:600; color:#0f172a;">${fmt(d.deducted)}</td>
                        <td style="text-align:right;"><span style="color:#166534; font-weight:600; font-size:11.5px; background:#f0fdf4; padding:3px 8px; border-radius:6px; border:1px solid #bbf7d0;">${d.status}</span></td>
                    </tr>
                `;
            }).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Effective Net Platform Commission</td>
                        <td>9.0%</td>
                        <td>${fmt(baseAmount)}</td>
                        <td style="color:#0f172a; font-weight:800;">${fmt(totDed)}</td>
                        <td style="text-align:right; color:#166534; font-weight:600;">Fully Verified</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'financial_transactions') {
            reportTitle = propScope === 'all' ? 
                'Transaction-Level Audit Trail (All Properties)' : 
                `Transaction-Level Audit Trail (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Txn ID</th>
                    <th>Booking Ref</th>
                    <th>Property</th>
                    <th>Guest</th>
                    <th>Date</th>
                    <th>Gross</th>
                    <th>Fees</th>
                    <th>Net Amount</th>
                </tr>
            `;
            const filteredTxns = TRANSACTIONS.filter(t => propScope === 'all' || t.propertyId === propScope);
            let totGross = 0, totFees = 0, totNet = 0;
            tbodyHtml = filteredTxns.map(t => {
                totGross += Math.abs(t.grossAmount);
                totFees += Math.abs(t.platformFee);
                totNet += t.netAmount;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${t.id}</td>
                        <td style="color:#64748b;">${t.bookingId}</td>
                        <td style="color:#0f172a;">${t.propertyName}</td>
                        <td style="color:#0f172a;">${t.guestName}</td>
                        <td style="color:#64748b;">${t.date}</td>
                        <td style="color:#0f172a;">${fmt(Math.abs(t.grossAmount))}</td>
                        <td style="color:#64748b;">-${fmt(Math.abs(t.platformFee))}</td>
                        <td style="font-weight:700; color:#0f172a;">${fmt(t.netAmount)}</td>
                    </tr>
                `;
            }).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Total (${filteredTxns.length} Records · ${propLabel})</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>${fmt(totGross)}</td>
                        <td style="color:#64748b;">-${fmt(totFees)}</td>
                        <td style="color:#0f172a; font-weight:800;">${fmt(totNet)}</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'operational_stays') {
            reportTitle = propScope === 'all' ? 
                'Guest Stay & Duration Analysis (All Spaces)' : 
                `Guest Stay & Duration Analysis (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property</th>
                    <th>Completed Stays</th>
                    <th>Total Nights</th>
                    <th>Avg Stay (ALOS)</th>
                    <th>Guests Hosted</th>
                    <th>Repeat Guest %</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', stays: 26, nights: 78, alos: '3.0 nights', guests: 82, repeat: '24%' },
                { prop: 'Goa Beachfront Retreat', stays: 22, nights: 88, alos: '4.0 nights', guests: 76, repeat: '31%' },
                { prop: 'The Salt Lake Indigo Villa', stays: 18, nights: 41, alos: '2.3 nights', guests: 48, repeat: '18%' },
                { prop: 'New Town Skyline Suite', stays: 14, nights: 28, alos: '2.0 nights', guests: 32, repeat: '14%' },
                { prop: 'Rajarhat Garden Villa', stays: 9, nights: 22, alos: '2.4 nights', guests: 27, repeat: '22%' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            let totStays = 0, totNights = 0, totGuests = 0;
            tbodyHtml = data.map(d => {
                totStays += d.stays; totNights += d.nights; totGuests += d.guests;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                        <td style="color:#0f172a;">${d.stays}</td>
                        <td style="color:#0f172a;">${d.nights}</td>
                        <td style="color:#0f172a;">${d.alos}</td>
                        <td style="color:#0f172a;">${d.guests}</td>
                        <td style="color:#0f172a;">${d.repeat}</td>
                    </tr>
                `;
            }).join('');
            const avgAlos = (totNights / (totStays || 1)).toFixed(1);
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Summary (${data.length} Spaces)</td>
                        <td>${totStays} Stays</td>
                        <td>${totNights} Nights</td>
                        <td>${avgAlos} nights</td>
                        <td>${totGuests} Guests</td>
                        <td>23.5%</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'operational_fulfillment') {
            reportTitle = propScope === 'all' ? 
                'Check-In & Fulfillment Metrics (All Spaces)' : 
                `Check-In & Fulfillment Metrics (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property</th>
                    <th>Scheduled Check-Ins</th>
                    <th>Verified Check-Ins</th>
                    <th>On-Time Rate</th>
                    <th>Avg Turnaround Time</th>
                    <th>Guest Satisfaction</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', sched: 26, ver: 26, rate: '100.0%', clean: '2.5 hrs', rating: '4.95 / 5.0' },
                { prop: 'Goa Beachfront Retreat', sched: 22, ver: 22, rate: '100.0%', clean: '3.0 hrs', rating: '4.92 / 5.0' },
                { prop: 'The Salt Lake Indigo Villa', sched: 18, ver: 18, rate: '100.0%', clean: '2.0 hrs', rating: '4.88 / 5.0' },
                { prop: 'New Town Skyline Suite', sched: 14, ver: 14, rate: '100.0%', clean: '1.5 hrs', rating: '4.90 / 5.0' },
                { prop: 'Rajarhat Garden Villa', sched: 9, ver: 9, rate: '100.0%', clean: '2.2 hrs', rating: '4.89 / 5.0' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            tbodyHtml = data.map(d => `
                <tr>
                    <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                    <td style="color:#0f172a;">${d.sched}</td>
                    <td style="color:#0f172a;">${d.ver}</td>
                    <td style="color:#166534; font-weight:600;">${d.rate}</td>
                    <td style="color:#0f172a;">${d.clean}</td>
                    <td style="font-weight:700; color:#0f172a;">${d.rating}</td>
                </tr>
            `).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Portfolio Average</td>
                        <td>89</td>
                        <td>89</td>
                        <td style="color:#166534; font-weight:600;">100.0%</td>
                        <td>2.2 hrs</td>
                        <td style="color:#0f172a; font-weight:700;">4.92 / 5.0</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'operational_leadtimes') {
            reportTitle = propScope === 'all' ? 
                'Booking Lead Times & Advance Windows (Overall Portfolio)' : 
                `Booking Lead Times & Advance Windows (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Advance Booking Window</th>
                    <th>Reservation Count</th>
                    <th>Share of Total Stays</th>
                    <th>Average Booking Value</th>
                    <th>Booking Velocity</th>
                </tr>
            `;
            const data = [
                { window: 'Same Day / Last-Minute (< 24 hrs)', count: 11, share: '12.4%', avgVal: 7200, vel: 'High Instant' },
                { window: '1 – 3 Days in Advance', count: 25, share: '28.1%', avgVal: 8400, vel: 'Peak Domestic' },
                { window: '4 – 7 Days in Advance', count: 32, share: '36.0%', avgVal: 9800, vel: 'Optimal Window' },
                { window: '8 – 14 Days in Advance', count: 14, share: '15.7%', avgVal: 12500, vel: 'Planned Leisure' },
                { window: '15+ Days in Advance', count: 7, share: '7.8%', avgVal: 16800, vel: 'Extended Vacations' }
            ];
            let totCount = 0;
            tbodyHtml = data.map(d => {
                totCount += d.count;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.window}</td>
                        <td style="color:#0f172a;">${d.count}</td>
                        <td style="color:#0f172a;">${d.share}</td>
                        <td style="color:#0f172a;">${fmt(d.avgVal)}</td>
                        <td style="font-weight:600; color:#0f172a;">${d.vel}</td>
                    </tr>
                `;
            }).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Total Reservations Analyzed</td>
                        <td>${totCount} Bookings</td>
                        <td>100.0%</td>
                        <td>${fmt(9650)}</td>
                        <td style="color:#166534; font-weight:600;">Strong Demand</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'operational_cancellations') {
            reportTitle = propScope === 'all' ? 
                'Cancellation & Refund Log (All Properties)' : 
                `Cancellation & Refund Log (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Name</th>
                    <th>Total Bookings</th>
                    <th>Completed</th>
                    <th>Cancelled</th>
                    <th>Cancellation Rate</th>
                    <th>Refunded Sum</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', tot: 27, comp: 26, canc: 1, rate: '3.7%', ref: 4542 },
                { prop: 'Goa Beachfront Retreat', tot: 22, comp: 22, canc: 0, rate: '0.0%', ref: 0 },
                { prop: 'The Salt Lake Indigo Villa', tot: 18, comp: 18, canc: 0, rate: '0.0%', ref: 0 },
                { prop: 'New Town Skyline Suite', tot: 15, comp: 14, canc: 1, rate: '6.6%', ref: 2800 },
                { prop: 'Rajarhat Garden Villa', tot: 9, comp: 9, canc: 0, rate: '0.0%', ref: 0 }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            let tTot = 0, tComp = 0, tCanc = 0, tRef = 0;
            tbodyHtml = data.map(d => {
                tTot += d.tot; tComp += d.comp; tCanc += d.canc; tRef += d.ref;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                        <td style="color:#0f172a;">${d.tot}</td>
                        <td style="color:#0f172a;">${d.comp}</td>
                        <td style="color:#0f172a;">${d.canc}</td>
                        <td style="color:${d.canc > 0 ? '#dc2626' : '#166534'}; font-weight:600;">${d.rate}</td>
                        <td style="color:${d.ref > 0 ? '#dc2626' : '#64748b'};">${d.ref > 0 ? '-' + fmt(d.ref) : '₹0'}</td>
                    </tr>
                `;
            }).join('');
            const ovRate = ((tCanc / (tTot || 1)) * 100).toFixed(1) + '%';
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Summary (${data.length} Spaces)</td>
                        <td>${tTot}</td>
                        <td>${tComp}</td>
                        <td>${tCanc}</td>
                        <td style="color:#0f172a; font-weight:600;">${ovRate}</td>
                        <td style="color:#64748b;">-${fmt(tRef)}</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'property_occupancy') {
            reportTitle = propScope === 'all' ? 
                'Occupancy Rate & Night Inventory (All Spaces)' : 
                `Occupancy Rate & Night Inventory (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Name</th>
                    <th>Available Nights</th>
                    <th>Occupied Nights</th>
                    <th>Occupancy Rate</th>
                    <th>Blocked Dates</th>
                    <th>Weekend Peak %</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', avail: 180, occ: 152, rate: '84.4%', blk: 6, wkd: '96.2%' },
                { prop: 'Goa Beachfront Retreat', avail: 180, occ: 148, rate: '82.2%', blk: 8, wkd: '94.0%' },
                { prop: 'The Salt Lake Indigo Villa', avail: 180, occ: 135, rate: '75.0%', blk: 4, wkd: '88.5%' },
                { prop: 'New Town Skyline Suite', avail: 180, occ: 138, rate: '76.6%', blk: 5, wkd: '91.2%' },
                { prop: 'Rajarhat Garden Villa', avail: 180, occ: 134, rate: '74.4%', blk: 3, wkd: '86.4%' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            let tAvail = 0, tOcc = 0, tBlk = 0;
            tbodyHtml = data.map(d => {
                tAvail += d.avail; tOcc += d.occ; tBlk += d.blk;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                        <td style="color:#0f172a;">${d.avail}</td>
                        <td style="color:#0f172a;">${d.occ}</td>
                        <td style="font-weight:700; color:#0f172a;">${d.rate}</td>
                        <td style="color:#0f172a;">${d.blk}</td>
                        <td style="color:#0f172a;">${d.wkd}</td>
                    </tr>
                `;
            }).join('');
            const portOcc = ((tOcc / (tAvail || 1)) * 100).toFixed(1) + '%';
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Summary (${data.length} Spaces)</td>
                        <td>${tAvail} Nights</td>
                        <td>${tOcc} Nights</td>
                        <td style="color:#0f172a; font-weight:800;">${portOcc}</td>
                        <td>${tBlk} Nights</td>
                        <td>91.3%</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'property_revpan') {
            reportTitle = propScope === 'all' ? 
                'RevPAN & Average Daily Rate (All Spaces)' : 
                `RevPAN & Average Daily Rate (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Name</th>
                    <th>Average Daily Rate (ADR)</th>
                    <th>Available Nights</th>
                    <th>RevPAN</th>
                    <th>Realized Revenue</th>
                    <th>Yield Rating</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', adr: 9600, avail: 180, revpan: 8102, rev: 112840, yield: 'Tier A+ Premium' },
                { prop: 'Goa Beachfront Retreat', adr: 8800, avail: 180, revpan: 7233, rev: 89180, yield: 'Tier A High Yield' },
                { prop: 'The Salt Lake Indigo Villa', adr: 5800, avail: 180, revpan: 4350, rev: 41860, yield: 'Tier B Consistent' },
                { prop: 'New Town Skyline Suite', adr: 4500, avail: 180, revpan: 3447, rev: 29120, yield: 'Tier B Urban Suite' },
                { prop: 'Rajarhat Garden Villa', adr: 5200, avail: 180, revpan: 3869, rev: 19565, yield: 'Tier B Weekend Haven' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            let totRev = 0;
            tbodyHtml = data.map(d => {
                totRev += d.rev;
                return `
                    <tr>
                        <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                        <td style="color:#0f172a;">${fmt(d.adr)}</td>
                        <td style="color:#0f172a;">${d.avail}</td>
                        <td style="font-weight:600; color:#0f172a;">${fmt(d.revpan)}</td>
                        <td style="font-weight:700; color:#0f172a;">${fmt(d.rev)}</td>
                        <td style="color:#0f172a; font-weight:600;">${d.yield}</td>
                    </tr>
                `;
            }).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Summary (${data.length} Spaces)</td>
                        <td>${fmt(6780)}</td>
                        <td>900 Nights</td>
                        <td style="color:#0f172a; font-weight:600;">${fmt(5400)}</td>
                        <td style="color:#0f172a; font-weight:800;">${fmt(totRev)}</td>
                        <td style="color:#166534; font-weight:600;">Optimal Yield</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'property_utilization') {
            reportTitle = propScope === 'all' ? 
                'Space Utilization & Turnover Metrics (All Spaces)' : 
                `Space Utilization & Turnover Metrics (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Name</th>
                    <th>Days in Active Service</th>
                    <th>Space Utilization %</th>
                    <th>Turnaround Window</th>
                    <th>Cleaning Compliance</th>
                    <th>Readiness Status</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', days: 180, util: '92.4%', turn: '2.5 hrs', comp: '100%', status: 'Prime Ready' },
                { prop: 'Goa Beachfront Retreat', days: 180, util: '89.6%', turn: '3.0 hrs', comp: '100%', status: 'Prime Ready' },
                { prop: 'The Salt Lake Indigo Villa', days: 180, util: '84.0%', turn: '2.0 hrs', comp: '100%', status: 'Prime Ready' },
                { prop: 'New Town Skyline Suite', days: 180, util: '82.5%', turn: '1.5 hrs', comp: '100%', status: 'Prime Ready' },
                { prop: 'Rajarhat Garden Villa', days: 180, util: '81.2%', turn: '2.2 hrs', comp: '100%', status: 'Prime Ready' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            tbodyHtml = data.map(d => `
                <tr>
                    <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                    <td style="color:#0f172a;">${d.days} days</td>
                    <td style="font-weight:600; color:#0f172a;">${d.util}</td>
                    <td style="color:#0f172a;">${d.turn}</td>
                    <td style="color:#166534; font-weight:600;">${d.comp}</td>
                    <td style="color:#166534; font-weight:600;">${d.status}</td>
                </tr>
            `).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Portfolio Overall</td>
                        <td>180 days</td>
                        <td style="color:#0f172a; font-weight:600;">86.0%</td>
                        <td>2.2 hrs</td>
                        <td style="color:#166534; font-weight:600;">100.0%</td>
                        <td style="color:#166534; font-weight:600;">All Spaces Certified</td>
                    </tr>
                </tfoot>
            `;
        } else if (type === 'property_maintenance') {
            reportTitle = propScope === 'all' ? 
                'Property Health & Operational Readiness (All Spaces)' : 
                `Property Health & Operational Readiness (${propLabel})`;
            theadHtml = `
                <tr>
                    <th>Property Space</th>
                    <th>Asset Condition</th>
                    <th>Last Deep Clean</th>
                    <th>Open Issues</th>
                    <th>Readiness Score</th>
                    <th>Operating Status</th>
                </tr>
            `;
            const data = [
                { prop: 'Azure Infinity Pool Villa', cond: 'Flawless', clean: '18 Aug 2026', issues: 0, score: '100 / 100', status: 'Guest Ready' },
                { prop: 'Goa Beachfront Retreat', cond: 'Flawless', clean: '17 Aug 2026', issues: 0, score: '100 / 100', status: 'Guest Ready' },
                { prop: 'The Salt Lake Indigo Villa', cond: 'Excellent', clean: '19 Aug 2026', issues: 0, score: '99 / 100', status: 'Guest Ready' },
                { prop: 'New Town Skyline Suite', cond: 'Excellent', clean: '20 Aug 2026', issues: 0, score: '99 / 100', status: 'Guest Ready' },
                { prop: 'Rajarhat Garden Villa', cond: 'Flawless', clean: '16 Aug 2026', issues: 0, score: '100 / 100', status: 'Guest Ready' }
            ].filter(p => propScope === 'all' || p.prop.includes(propObj ? propObj.name.split(' ')[0] : ''));
            tbodyHtml = data.map(d => `
                <tr>
                    <td style="font-weight:600; color:#0f172a;">${d.prop}</td>
                    <td style="color:#166534; font-weight:600;">${d.cond}</td>
                    <td style="color:#64748b;">${d.clean}</td>
                    <td style="color:#0f172a;">${d.issues}</td>
                    <td style="font-weight:700; color:#0f172a;">${d.score}</td>
                    <td style="color:#166534; font-weight:600;">${d.status}</td>
                </tr>
            `).join('');
            tfootHtml = `
                <tfoot>
                    <tr>
                        <td>Portfolio Health Summary</td>
                        <td style="color:#166534; font-weight:600;">Certified Prime</td>
                        <td style="color:#64748b;">Audited This Week</td>
                        <td style="color:#0f172a;">0 Active Tickets</td>
                        <td style="color:#0f172a; font-weight:800;">99.6 / 100</td>
                        <td style="color:#166534; font-weight:600;">100% Operational</td>
                    </tr>
                </tfoot>
            `;
        }

        const nowStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

        output.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                <div>
                    <h3 style="font-size:15px; font-weight:700; color:#0f172a; margin:0;">${esc(reportTitle)}</h3>
                    <div style="font-size:12px; color:#64748b; margin-top:2px;">Scope: <strong>${esc(propLabel)}</strong> · Generated on ${nowStr}</div>
                </div>
                <div style="font-size:11px; font-weight:600; color:#475569; background:#f8fafc; padding:4px 10px; border-radius:6px; border:1px solid #e2e8f0;">
                    Live Certified Ledger
                </div>
            </div>

            <div class="fn-report-table-wrap">
                <table class="fn-report-table">
                    <thead>
                        ${theadHtml}
                    </thead>
                    <tbody>
                        ${tbodyHtml}
                    </tbody>
                    ${tfootHtml}
                </table>
            </div>

            <div style="margin-top:20px; display:flex; justify-content:flex-end; gap:12px; align-items:center; flex-wrap:wrap;">
                <button class="fn-btn-table-action" onclick="PH_FINANCE.downloadGeneratedReport('csv')">
                    Download This Report (CSV)
                </button>
                <button class="fn-btn-table-action-outline" onclick="PH_FINANCE.downloadGeneratedReport('summary')">
                    Export Summary
                </button>
                <button class="fn-btn-table-action-outline" onclick="PH_FINANCE.downloadAllPropertiesReport()">
                    Download All Properties Package
                </button>
            </div>
        `;
    }

    function downloadGeneratedReport(format) {
        const table = document.querySelector('#fn-report-output table');
        if (!table) {
            showToast('Error', 'Please generate a report first.', 'error');
            return;
        }
        const cat = state.reportsCategory || 'financial';
        const repType = state.reportsType || 'report';
        const propScope = state.reportsProperty || 'all';
        const propObj = PROPERTIES.find(p => p.id === propScope);
        const scopeClean = (propObj ? propObj.name : 'All_Properties_Overall').replace(/[^a-zA-Z0-9]/g, '_');
        const dateStamp = new Date().toISOString().slice(0, 10);
        const filename = `PauseHour_${cat}_${repType}_${scopeClean}_${dateStamp}.${format === 'csv' ? 'csv' : 'txt'}`;

        if (format === 'csv') {
            const rows = Array.from(table.querySelectorAll('tr'));
            const csvContent = rows.map(r => {
                const cells = Array.from(r.querySelectorAll('th, td'));
                return cells.map(c => `"${c.innerText.replace(/"/g, '""').trim()}"`).join(',');
            }).join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast('Report Downloaded', `${filename} saved successfully as CSV.`, 'success');
        } else {
            const rows = Array.from(table.querySelectorAll('tr'));
            const summaryText = `PAUSEHOUR HOSPITALITY — EXECUTIVE REPORT SUMMARY\nGenerated: ${new Date().toLocaleString('en-IN')}\nCategory: ${cat.toUpperCase()}\nReport: ${repType}\nScope: ${propObj ? propObj.name : 'All Properties Combined'}\nPeriod: ${state.reportsPeriod}\n--------------------------------------------------\n` +
                rows.map(r => Array.from(r.querySelectorAll('th, td')).map(c => c.innerText.trim()).join(' | ')).join('\n');
            const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            showToast('Summary Exported', `${filename} saved successfully as text summary.`, 'success');
        }
    }

    function downloadAllPropertiesReport() {
        const dateStamp = new Date().toISOString().slice(0, 10);
        const filename = `PauseHour_All_Properties_Comprehensive_Report_${dateStamp}.csv`;

        const headers = ['Property ID', 'Property Name', 'Location', 'Billing Month', 'Completed Stays', 'Gross Volume (INR)', 'Platform Fee (8%)', 'Gateway Fee (2%)', 'Net Disbursed (INR)', 'ADR (INR)', 'Occupancy Rate', 'Disbursement Status'];
        
        let allRows = [];
        PROPERTIES.forEach(p => {
            const pData = getPropertyRevenueMonthly(p.id);
            pData.forEach(m => {
                allRows.push([
                    `"${p.id}"`,
                    `"${p.name}"`,
                    `"${p.location}"`,
                    `"${m.month}"`,
                    m.stays,
                    m.gross,
                    m.fee,
                    m.gw,
                    m.net,
                    m.adr,
                    `"${m.occ}"`,
                    `"${m.status}"`
                ].join(','));
            });
        });

        // Add Consolidated Portfolio Rows
        const overallData = getPropertyRevenueMonthly('all');
        overallData.forEach(m => {
            allRows.push([
                `"ALL"`,
                `"All Properties Combined (Portfolio Total)"`,
                `"All Locations Combined"`,
                `"${m.month}"`,
                m.stays,
                m.gross,
                m.fee,
                m.gw,
                m.net,
                m.adr,
                `"${m.occ}"`,
                `"${m.status}"`
            ].join(','));
        });

        const csvContent = [headers.join(','), ...allRows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast('All Properties Package Ready', `${filename} saved with comprehensive breakdown across all spaces and overall portfolio.`, 'success');
    }

    // ── Export / Document Retrieval ───────────────────────────
    function exportDocument(docType, documentId) {
        showToast('Document ready', 'Securely downloading your file from the server...', 'info');
        
        let format = 'pdf';
        if (docType.includes('csv')) format = 'csv';
        
        window.location.href = `http://localhost:3000/api/partner/documents/${documentId}/download?format=${format}`;
    }

    function exportPayoutReconciliation(id) {
        const p = getPayoutById(id);
        if (!p) return;
        showToast('Reconciliation Ready', `Reconciliation statement for Payout ${id} has been downloaded.`, 'success');
    }

    // ── View Switching ───────────────────────────────────────
    function switchView(name) {
        if (name === 'forecast' || name === 'documents') {
            name = 'reports';
        }
        state.activeView = name;

        // Update sub-nav buttons
        ['overview','transactions','payouts','reports'].forEach(v => {
            const btn = $id(`fn-tab-btn-${v}`);
            if (btn) btn.classList.toggle('active', v === name);
        });

        // Toggle view divs
        ['fn-view-overview','fn-view-transactions','fn-view-payouts','fn-view-reports'].forEach(id => {
            const el = $id(id);
            if (!el) return;
            const isActive = id === `fn-view-${name}`;
            el.classList.toggle('fn-view-active', isActive);
        });

        // Render the active view
        if (name === 'overview')      renderOverview();
        if (name === 'transactions')  renderTransactions();
        if (name === 'payouts')       renderPayouts();
        if (name === 'reports')       renderReports();
    }

    // ── Property / Search ────────────────────────────────────
    function onPropertyChange(val) {
        state.activeProperty = val;
        // Re-render active view
        switchView(state.activeView);
    }

    function onSearch(val) {
        state.searchQuery = val;
        if (state.activeView === 'transactions') {
            renderTransactions();
        } else {
            // Auto-switch to transactions on search
            if (val.trim()) switchView('transactions');
        }
    }

    // ── Payout Accounts Logic ────────────────────────────────
    function getPayoutAccountsHTML() {
        const kpi = computeKPIs(state.activeProperty);
        if (!PAYOUT_ACCOUNTS || PAYOUT_ACCOUNTS.length === 0) {
            return `
            <div class="fn-card">
                <div class="fn-section-header" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
                    <div>
                        <div class="fn-card-title">Payout Accounts</div>
                        <div class="fn-card-sub">Your payouts will be sent to the default account.</div>
                    </div>
                    <button class="fn-btn-orange" onclick="PH_FINANCE.openAddAccountDrawer()">
                        <span class="material-symbols-outlined" style="font-size:16px">add</span>
                        Add payout account
                    </button>
                </div>
                <div class="fn-empty">
                    <span class="material-symbols-outlined fn-empty-icon">account_balance</span>
                    <p class="fn-empty-title">No payout account added</p>
                    <p class="fn-empty-sub">Add a bank account to receive your PauseHour payouts directly.</p>
                    <button class="fn-btn-orange" style="margin-top: 16px;" onclick="PH_FINANCE.openAddAccountDrawer()">
                        <span class="material-symbols-outlined" style="font-size:16px">add</span>
                        Add payout account
                    </button>
                </div>
            </div>`;
        }

        const accountsHtml = PAYOUT_ACCOUNTS.map(acc => `
            <div class="fn-account-item">
                <div class="fn-bank-icon-box">
                    <span class="material-symbols-outlined" style="font-size:24px">account_balance</span>
                </div>
                <div class="fn-account-info">
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span class="fn-account-bank">${esc(acc.bankName)}</span>
                        <span class="fn-account-masked">${esc(acc.masked)}</span>
                        ${acc.isDefault ? '<span class="fn-account-badge default">DEFAULT ACCOUNT</span>' : ''}
                        ${acc.status === 'verified' ? '<span class="fn-account-badge verified"><span class="material-symbols-outlined" style="font-size:12px; vertical-align:middle;">check_circle</span> Verified</span>' : '<span class="fn-account-badge">Pending</span>'}
                    </div>
                    <div class="fn-account-details-stacked" style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
                        <div style="display:flex; align-items:center; gap:8px; font-size:13px;">
                            <span style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:#94a3b8; min-width:84px;">Beneficiary</span>
                            <span style="font-weight:700; color:#1e293b;">${esc(acc.holderName)}</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; font-size:13px;">
                            <span style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:#94a3b8; min-width:84px;">IFSC Code</span>
                            <span style="font-family:ui-monospace, monospace; font-weight:700; color:#1e293b; letter-spacing:0.04em;">${esc(acc.ifsc)}</span>
                        </div>
                    </div>
                </div>
                <div class="fn-account-actions" style="display:flex; align-items:center; gap:10px;">
                    ${!acc.isDefault ? `<button type="button" class="fn-btn-outline-orange" onclick="PH_FINANCE.makeDefaultAccount('${acc.id}')">Make default</button>` : ''}
                    <button type="button" class="fn-btn-manage" onclick="PH_FINANCE.openManageAccountDrawer('${acc.id}')">
                        <span class="material-symbols-outlined" style="font-size:16px">tune</span>
                        Manage
                    </button>
                </div>
            </div>
        `).join('');

        return `
        <div class="fn-card">
            <div class="fn-section-header" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
                <div>
                    <div class="fn-card-title">Payout Accounts</div>
                    <div class="fn-card-sub">Your verified banking destinations for direct PauseHour disbursements.</div>
                </div>
                <button class="fn-btn-orange" onclick="PH_FINANCE.openAddAccountDrawer()">
                    <span class="material-symbols-outlined" style="font-size:16px">add</span>
                    Add payout account
                </button>
            </div>
            <div class="fn-accounts-list">
                ${accountsHtml}
            </div>
        </div>`;
    }

    function openAddAccountDrawer() {
        const html = `
            <div class="fn-drawer-header">
                <div>
                    <h3 class="fn-drawer-title" style="display:flex; align-items:center; gap:8px;">
                        <span class="material-symbols-outlined" style="color:#F57C28;">add_card</span>
                        Add Payout Account
                    </h3>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <div class="fn-form-group">
                    <label class="fn-form-label">Account holder name</label>
                    <input type="text" id="pa-holder-name" class="fn-form-input" placeholder="e.g. Rahul Varma">
                    <div class="fn-form-error" id="err-holder-name">Please enter the account holder name.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Account number</label>
                    <input type="password" id="pa-acc-num" class="fn-form-input" placeholder="Enter account number">
                    <div class="fn-form-error" id="err-acc-num">Please enter a valid account number.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Confirm account number</label>
                    <input type="text" id="pa-acc-num-confirm" class="fn-form-input" placeholder="Re-enter account number">
                    <div class="fn-form-error" id="err-acc-num-confirm">Account numbers do not match.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">IFSC code</label>
                    <input type="text" id="pa-ifsc" class="fn-form-input" placeholder="e.g. HDFC0001234" style="text-transform: uppercase;">
                    <div class="fn-form-error" id="err-ifsc">Please enter a valid 11-character IFSC code.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Bank name</label>
                    <input type="text" id="pa-bank-name" class="fn-form-input" placeholder="e.g. HDFC Bank">
                    <div class="fn-form-error" id="err-bank-name">Please enter the bank name.</div>
                </div>
                
                <div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid #f1f5f9;">
                    <button type="button" class="fn-btn-orange" style="width: 100%; height:44px; justify-content:center;" onclick="PH_FINANCE.submitAddAccount()">Save Payout Account</button>
                    <button type="button" class="fn-btn-cancel" onclick="PH_FINANCE.closeDrawer()">Cancel</button>
                </div>
            </div>
        `;
        openDrawer(html);
    }

    function submitAddAccount() {
        const holder = $id('pa-holder-name');
        const acc = $id('pa-acc-num');
        const confirm = $id('pa-acc-num-confirm');
        const ifsc = $id('pa-ifsc');
        const bank = $id('pa-bank-name');
        
        let isValid = true;
        
        // Reset errors
        [holder, acc, confirm, ifsc, bank].forEach(el => el.classList.remove('invalid'));

        if (!holder.value.trim()) { holder.classList.add('invalid'); isValid = false; }
        if (!acc.value.trim() || !/^\d{6,18}$/.test(acc.value.trim())) { acc.classList.add('invalid'); isValid = false; }
        if (acc.value !== confirm.value) { confirm.classList.add('invalid'); isValid = false; }
        if (!ifsc.value.trim() || !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(ifsc.value.trim())) { ifsc.classList.add('invalid'); isValid = false; }
        if (!bank.value.trim()) { bank.classList.add('invalid'); isValid = false; }

        if (!isValid) return;

        // Mask account number
        const val = acc.value.trim();
        const masked = '••••' + val.slice(-4);

        const newAccount = {
            id: 'pa_' + Date.now(),
            bankName: bank.value.trim(),
            holderName: holder.value.trim(),
            masked: masked,
            ifsc: ifsc.value.trim().toUpperCase(),
            status: 'verified',
            isDefault: PAYOUT_ACCOUNTS.length === 0
        };

        PAYOUT_ACCOUNTS.push(newAccount);
        closeDrawer();
        showToast('Account Added', 'Your payout account has been verified and added.', 'success');
        
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function openManageAccountDrawer(id) {
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (!acc) return;
        const kpi = computeKPIs(state.activeProperty);

        const html = `
            <div class="fn-drawer-header">
                <div>
                    <div class="fn-drawer-title" style="display:flex; align-items:center; gap:8px;">
                        <span class="material-symbols-outlined" style="color:#F57C28; font-size:22px;">account_balance</span>
                        Manage Payout Account
                    </div>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <!-- Account Information Summary (Clean & Simple) -->
                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; padding:16px 18px; margin-bottom:20px;">
                    <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#94a3b8; margin-bottom:12px;">Banking Specifications</div>
                    
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid #f1f5f9;">
                        <span style="font-size:13px; color:#64748b;">Bank Name</span>
                        <strong style="font-size:13.5px; color:#0f172a;">${esc(acc.bankName)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid #f1f5f9;">
                        <span style="font-size:13px; color:#64748b;">Beneficiary Name</span>
                        <strong style="font-size:13.5px; color:#0f172a;">${esc(acc.holderName)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid #f1f5f9;">
                        <span style="font-size:13px; color:#64748b;">Account Number</span>
                        <strong style="font-size:13.5px; color:#0f172a; font-family:ui-monospace, monospace;">${esc(acc.masked)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0; border-bottom:1px solid #f1f5f9;">
                        <span style="font-size:13px; color:#64748b;">IFSC Code</span>
                        <strong style="font-size:13.5px; color:#0f172a; font-family:ui-monospace, monospace;">${esc(acc.ifsc)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 0;">
                        <span style="font-size:13px; color:#64748b;">Transfer Method</span>
                        <strong style="font-size:13.5px; color:#0f172a;">NEFT / RTGS / IMPS</strong>
                    </div>
                </div>

                <!-- Actions Section -->
                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${!acc.isDefault ? `
                        <button type="button" class="fn-btn-orange" style="width:100%; height:44px; justify-content:center;" onclick="PH_FINANCE.makeDefaultAccount('${esc(acc.id)}'); PH_FINANCE.openManageAccountDrawer('${esc(acc.id)}')">
                            <span class="material-symbols-outlined" style="font-size:18px">star</span>
                            Set as Default Payout Account
                        </button>
                    ` : ''}

                    <button type="button" class="fn-btn-back" onclick="PH_FINANCE.openEditAccountDrawer('${esc(acc.id)}')">
                        <span class="material-symbols-outlined" style="font-size:18px">edit</span>
                        Edit Account Details
                    </button>

                    ${!acc.isDefault || PAYOUT_ACCOUNTS.length > 1 ? `
                        <button type="button" class="fn-btn-remove" onclick="PH_FINANCE.deleteAccount('${esc(acc.id)}')">
                            <span class="material-symbols-outlined" style="font-size:18px;">delete</span>
                            Remove Account
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
        openDrawer(html);
    }

    function openEditAccountDrawer(id) {
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (!acc) return;

        const html = `
            <div class="fn-drawer-header">
                <div>
                    <h3 class="fn-drawer-title" style="display:flex; align-items:center; gap:8px;">
                        <span class="material-symbols-outlined" style="color:#F57C28;">edit_note</span>
                        Edit Payout Account
                    </h3>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <div class="fn-form-group">
                    <label class="fn-form-label">Beneficiary name</label>
                    <input type="text" id="edit-holder-name" class="fn-form-input" value="${esc(acc.holderName)}">
                    <div class="fn-form-error" id="err-edit-holder">Please enter beneficiary name.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">Bank name</label>
                    <input type="text" id="edit-bank-name" class="fn-form-input" value="${esc(acc.bankName)}">
                    <div class="fn-form-error" id="err-edit-bank">Please enter the bank name.</div>
                </div>
                <div class="fn-form-group">
                    <label class="fn-form-label">IFSC Code</label>
                    <input type="text" id="edit-ifsc" class="fn-form-input" value="${esc(acc.ifsc)}" style="text-transform:uppercase;">
                    <div class="fn-form-error" id="err-edit-ifsc">Please enter a valid IFSC code.</div>
                </div>
                <div style="margin-top:28px; padding-top:20px; border-top:1px solid #f1f5f9;">
                    <button type="button" class="fn-btn-orange" style="width:100%; height:44px; justify-content:center;" onclick="PH_FINANCE.saveEditAccount('${esc(acc.id)}')">
                        Save Changes
                    </button>
                    <button type="button" class="fn-btn-back" onclick="PH_FINANCE.openManageAccountDrawer('${esc(acc.id)}')">
                        Back to Manage
                    </button>
                </div>
            </div>
        `;
        openDrawer(html);
    }

    function saveEditAccount(id) {
        const holder = $id('edit-holder-name');
        const bank = $id('edit-bank-name');
        const ifsc = $id('edit-ifsc');
        if (!holder || !bank || !ifsc) return;

        let valid = true;
        if (!holder.value.trim()) { holder.classList.add('invalid'); valid = false; } else holder.classList.remove('invalid');
        if (!bank.value.trim()) { bank.classList.add('invalid'); valid = false; } else bank.classList.remove('invalid');
        if (!ifsc.value.trim() || ifsc.value.trim().length < 5) { ifsc.classList.add('invalid'); valid = false; } else ifsc.classList.remove('invalid');
        if (!valid) return;

        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (acc) {
            acc.holderName = holder.value.trim();
            acc.bankName = bank.value.trim();
            acc.ifsc = ifsc.value.trim().toUpperCase();
        }
        showToast('Account Updated', 'Your banking information has been successfully updated.', 'success');
        openManageAccountDrawer(id);
        if (state.activeView === 'overview') renderOverview();
    }

    // ── Earnings Breakdown Modal (Lifetime, Monthly, Quarterly, Yearly) ──
    function openEarningsBreakdownModal(defaultTab) {
        const tab = defaultTab || state.overviewPeriod || 'monthly';
        state._breakdownTab = tab;
        renderBreakdownDrawerContent(tab);
    }

    function switchBreakdownTab(tab) {
        state._breakdownTab = tab;
        renderBreakdownDrawerContent(tab);
    }

    function renderBreakdownDrawerContent(tab) {
        const prop = state.activeProperty;
        const propName = prop === 'all' ? 'All Properties' : (PROPERTIES.find(p => p.id === prop)?.name || 'Property');

        let tabHtml = '';
        if (tab === 'lifetime') {
            const netAll = prop === 'all' ? 292563 : (prop === 'prop-1' ? 156000 : 136563);
            const grossAll = prop === 'all' ? 365000 : (prop === 'prop-1' ? 195000 : 170000);
            const feeAll = prop === 'all' ? 32657 : (prop === 'prop-1' ? 17500 : 15157);
            const discAll = prop === 'all' ? 39780 : (prop === 'prop-1' ? 21500 : 18280);

            tabHtml = `
                <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:12px; margin-bottom:20px;">
                    <div style="background:#fffcf9; border:1px solid #fed7aa; border-radius:12px; padding:14px;">
                        <div style="font-size:11px; font-weight:700; color:#ea580c; text-transform:uppercase;">Lifetime Net Earnings</div>
                        <div style="font-size:24px; font-weight:800; color:#F57C28; margin-top:4px;">${fmt(netAll)}</div>
                        <div style="font-size:11.5px; color:#9a3412; margin-top:2px;">Total realized partner revenue</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px;">
                        <div style="font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase;">Gross Booking Volume</div>
                        <div style="font-size:24px; font-weight:800; color:#0f172a; margin-top:4px;">${fmt(grossAll)}</div>
                        <div style="font-size:11.5px; color:#64748b; margin-top:2px;">Cumulative guest reservations</div>
                    </div>
                </div>

                <div style="background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-bottom:20px;">
                    <div style="font-size:11.5px; font-weight:700; color:#94a3b8; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:12px;">Financial Reconciliation</div>
                    <div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid #f1f5f9; font-size:13px;">
                        <span style="color:#64748b;">Gross Guest Charges</span>
                        <strong style="color:#0f172a;">${fmt(grossAll)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid #f1f5f9; font-size:13px;">
                        <span style="color:#64748b;">PauseHour Platform Fee (Avg ~9%)</span>
                        <span style="color:#dc2626; font-weight:600;">−${fmt(feeAll)}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:7px 0; border-bottom:1px solid #f1f5f9; font-size:13px;">
                        <span style="color:#64748b;">Partner Discounts & Promo Deductions</span>
                        <span style="color:#dc2626; font-weight:600;">−${fmt(discAll)}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; padding:10px 0 4px 0; font-size:14px;">
                        <strong style="color:#0f172a;">Net Disbursable Lifetime Revenue</strong>
                        <strong style="color:#F57C28; font-size:17px;">${fmt(netAll)}</strong>
                    </div>
                </div>

                <div style="font-size:12px; font-weight:700; color:#475569; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:10px;">Property Contribution</div>
                <div class="fn-table-wrap">
                    <table class="fn-table" style="font-size:12.5px;">
                        <thead>
                            <tr>
                                <th>Property</th>
                                <th>Stays</th>
                                <th>Gross</th>
                                <th>Net Earnings</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td style="font-weight:600; color:#0f172a;">Azure Infinity Pool Villa</td>
                                <td>14 stays</td>
                                <td>₹1,95,000</td>
                                <td style="color:#F57C28; font-weight:700;">₹1,56,000</td>
                            </tr>
                            <tr>
                                <td style="font-weight:600; color:#0f172a;">Goa Beachfront Retreat</td>
                                <td>9 stays</td>
                                <td>₹1,70,000</td>
                                <td style="color:#F57C28; font-weight:700;">₹1,36,563</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
        } else if (tab === 'monthly') {
            const months = [
                { name: 'August 2026',  bookings: 1, gross: 24000, fee: 2200, disc: 2000, net: 19800, status: 'Paid' },
                { name: 'July 2026',    bookings: 4, gross: 67000, fee: 5857, disc: 3000, net: 55562, status: 'Paid' },
                { name: 'June 2026',    bookings: 3, gross: 52000, fee: 4680, disc: 2500, net: 44820, status: 'Paid' },
                { name: 'May 2026',     bookings: 4, gross: 64000, fee: 5760, disc: 3200, net: 55040, status: 'Paid' },
                { name: 'April 2026',   bookings: 2, gross: 36000, fee: 3240, disc: 1800, net: 30960, status: 'Paid' },
                { name: 'March 2026',   bookings: 2, gross: 38000, fee: 3420, disc: 2000, net: 32580, status: 'Paid' },
            ];

            tabHtml = `
                <div style="background:#fffcf9; border:1px solid #fed7aa; border-radius:12px; padding:14px; margin-bottom:18px; display:flex; align-items:center; justify-content:space-between;">
                    <div>
                        <div style="font-size:11px; font-weight:700; color:#ea580c; text-transform:uppercase;">Current Month (August 2026)</div>
                        <div style="font-size:22px; font-weight:800; color:#F57C28; margin-top:2px;">₹19,800</div>
                    </div>
                    <div style="text-align:right;">
                        <span class="fn-account-badge default" style="font-size:11px; padding:4px 8px;">Active Cycle</span>
                    </div>
                </div>

                <div class="fn-table-wrap">
                    <table class="fn-table" style="font-size:12.5px;">
                        <thead>
                            <tr>
                                <th>Month</th>
                                <th>Stays</th>
                                <th>Gross</th>
                                <th>Platform Fee</th>
                                <th>Net Earnings</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${months.map(m => `
                                <tr>
                                    <td style="font-weight:600; color:#0f172a;">${m.name}</td>
                                    <td>${m.bookings} stay${m.bookings > 1 ? 's' : ''}</td>
                                    <td>${fmt(m.gross)}</td>
                                    <td style="color:#64748b;">−${fmt(m.fee)}</td>
                                    <td style="color:#F57C28; font-weight:700;">${fmt(m.net)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else if (tab === 'quarterly') {
            const quarters = [
                { name: 'Q3 2026 (Jul – Sep)', bookings: 5, gross: 91000,  fee: 8057,  net: 75362,  status: 'In Progress' },
                { name: 'Q2 2026 (Apr – Jun)', bookings: 9, gross: 152000, fee: 13680, net: 130820, status: 'Completed' },
                { name: 'Q1 2026 (Jan – Mar)', bookings: 2, gross: 38000,  fee: 3420,  net: 32580,  status: 'Completed' },
                { name: 'Q4 2025 (Oct – Dec)', bookings: 3, gross: 44000,  fee: 3960,  net: 35500,  status: 'Completed' },
            ];

            tabHtml = `
                <div style="background:#fffcf9; border:1px solid #fed7aa; border-radius:12px; padding:14px; margin-bottom:18px; display:flex; align-items:center; justify-content:space-between;">
                    <div>
                        <div style="font-size:11px; font-weight:700; color:#ea580c; text-transform:uppercase;">Current Quarter (Q3 2026)</div>
                        <div style="font-size:22px; font-weight:800; color:#F57C28; margin-top:2px;">₹75,362</div>
                    </div>
                    <span class="fn-account-badge default" style="font-size:11px; padding:4px 8px;">Q3 Active</span>
                </div>

                <div class="fn-table-wrap">
                    <table class="fn-table" style="font-size:12.5px;">
                        <thead>
                            <tr>
                                <th>Quarter</th>
                                <th>Stays</th>
                                <th>Gross Volume</th>
                                <th>Platform Fee</th>
                                <th>Net Disbursed</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${quarters.map(q => `
                                <tr>
                                    <td style="font-weight:600; color:#0f172a;">${q.name}</td>
                                    <td>${q.bookings} stays</td>
                                    <td>${fmt(q.gross)}</td>
                                    <td style="color:#64748b;">−${fmt(q.fee)}</td>
                                    <td style="color:#F57C28; font-weight:700;">${fmt(q.net)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else { // yearly
            const years = [
                { name: 'Year 2026 (YTD)', bookings: 16, gross: 281000, fee: 25157, net: 225063, status: 'Active (8 mos)' },
                { name: 'Year 2025',       bookings: 6,  gross: 84000,  fee: 7500,  net: 67500,  status: 'Completed' },
            ];

            tabHtml = `
                <div style="background:#fffcf9; border:1px solid #fed7aa; border-radius:12px; padding:14px; margin-bottom:18px; display:flex; align-items:center; justify-content:space-between;">
                    <div>
                        <div style="font-size:11px; font-weight:700; color:#ea580c; text-transform:uppercase;">Year 2026 Total Earnings (YTD)</div>
                        <div style="font-size:22px; font-weight:800; color:#F57C28; margin-top:2px;">₹2,25,063</div>
                    </div>
                    <span class="fn-account-badge default" style="font-size:11px; padding:4px 8px;">YTD 2026</span>
                </div>

                <div class="fn-table-wrap">
                    <table class="fn-table" style="font-size:12.5px;">
                        <thead>
                            <tr>
                                <th>Calendar Year</th>
                                <th>Bookings</th>
                                <th>Gross Revenue</th>
                                <th>Platform Fee</th>
                                <th>Net Earnings</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${years.map(y => `
                                <tr>
                                    <td style="font-weight:600; color:#0f172a;">${y.name}</td>
                                    <td>${y.bookings} completed</td>
                                    <td>${fmt(y.gross)}</td>
                                    <td style="color:#64748b;">−${fmt(y.fee)}</td>
                                    <td style="color:#F57C28; font-weight:700;">${fmt(y.net)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }

        const fullHtml = `
            <div class="fn-drawer-header">
                <div>
                    <div class="fn-drawer-title" style="display:flex; align-items:center; gap:8px;">
                        <span class="material-symbols-outlined" style="color:#F57C28; font-size:22px;">query_stats</span>
                        Earnings Breakdown
                    </div>
                    <div class="fn-drawer-sub">Timeline summary · ${esc(propName)}</div>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <!-- Tabs Bar -->
                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid #edf0f2;">
                    <div class="fn-period-pills">
                        <button class="fn-period-pill ${tab === 'lifetime' ? 'active' : ''}" onclick="PH_FINANCE.switchBreakdownTab('lifetime')">Lifetime</button>
                        <button class="fn-period-pill ${tab === 'monthly' ? 'active' : ''}" onclick="PH_FINANCE.switchBreakdownTab('monthly')">Monthly</button>
                        <button class="fn-period-pill ${tab === 'quarterly' ? 'active' : ''}" onclick="PH_FINANCE.switchBreakdownTab('quarterly')">Quarterly</button>
                        <button class="fn-period-pill ${tab === 'yearly' ? 'active' : ''}" onclick="PH_FINANCE.switchBreakdownTab('yearly')">Yearly</button>
                    </div>
                    <button class="fn-btn-orange" style="font-size:12px; padding:6px 14px;" onclick="PH_FINANCE.setOverviewPeriod('${tab}'); PH_FINANCE.closeDrawer();">
                        <span class="material-symbols-outlined" style="font-size:15px;">done</span>
                        Apply to Overview
                    </button>
                </div>

                ${tabHtml}
            </div>
        `;
        openDrawer(fullHtml, null, null, true);
    }

    function makeDefaultAccount(id) {
        PAYOUT_ACCOUNTS.forEach(a => a.isDefault = false);
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (acc) acc.isDefault = true;
        
        showToast('Default Updated', 'Future payouts will be sent to this account.', 'success');
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function deleteAccount(id) {
        const acc = PAYOUT_ACCOUNTS.find(a => a.id === id);
        if (acc && acc.isDefault && PAYOUT_ACCOUNTS.length === 1) {
            showToast('Action Blocked', 'You need at least one active payout account to receive payouts.', 'error');
            return;
        }
        
        const html = `
            <div class="fn-drawer-header">
                <div>
                    <h3 class="fn-drawer-title">Remove Account</h3>
                </div>
                <button class="fn-drawer-close" onclick="PH_FINANCE.closeDrawer()">
                    <span class="material-symbols-outlined">close</span>
                </button>
            </div>
            <div class="fn-drawer-body">
                <p style="font-size: 14px; color: #374151; margin-bottom: 24px;">Are you sure you want to remove <strong>${esc(acc.bankName)} (${esc(acc.masked)})</strong>?</p>
                <button class="btn-danger" style="width: 100%; height:44px; display:flex; align-items:center; justify-content:center; border:none; background:#dc2626; color:#fff; border-radius:11px; font-weight:600; cursor:pointer;" onclick="PH_FINANCE.confirmDeleteAccount('${id}')">Yes, remove account</button>
                <button type="button" class="fn-btn-cancel" onclick="PH_FINANCE.closeDrawer()">Cancel</button>
            </div>
        `;
        openDrawer(html);
    }
    
    function confirmDeleteAccount(id) {
        PAYOUT_ACCOUNTS = PAYOUT_ACCOUNTS.filter(a => a.id !== id);
        if (PAYOUT_ACCOUNTS.length > 0 && !PAYOUT_ACCOUNTS.some(a => a.isDefault)) {
            PAYOUT_ACCOUNTS[0].isDefault = true;
        }
        closeDrawer();
        showToast('Account Removed', 'The payout account has been deleted.', 'success');
        if (state.activeView === 'overview') {
            renderOverview();
        }
    }

    function populatePropertySelect() {
        const sel = $id('fn-property-select');
        if (!sel) return;
        // Clear existing options except first
        while (sel.options.length > 1) sel.remove(1);
        PROPERTIES.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            sel.appendChild(opt);
        });
    }

    // ── Init ─────────────────────────────────────────────────
    function initFinanceTab() {
        if (state.isInitialized) {
            // Already initialized — just refresh the active view
            switchView(state.activeView);
            return;
        }
        state.isInitialized = true;
        populatePropertySelect();

        // Keyboard accessibility for modals
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                const fModal = $id('fn-filters-modal');
                if (fModal && !fModal.classList.contains('hidden')) {
                    closeFiltersModal();
                }
                const tModal = $id('fn-txn-modal');
                if (tModal && !tModal.classList.contains('hidden')) {
                    closeTransactionModal();
                }
            }
        });

        switchView('overview');
    }

    // ── Public API ───────────────────────────────────────────
    return {
        initFinanceTab,
        switchView,
        renderChart,
        showChartTooltip,
        hideChartTooltip,
        openTransactionDrawer,
        openTransactionModal,
        closeTransactionModal,
        messageGuestFromTxn,
        openPayoutDrawer,
        closeDrawer,
        onTxnFilterProperty,
        openFiltersModal,
        closeFiltersModal,
        renderFiltersModal,
        setModalType,
        setModalStatus,
        setModalTimelineMode,
        setModalYear,
        setModalMonth,
        setModalDate,
        onModalAmountSlider,
        onModalAmountInput,
        setModalAmountPreset,
        resetModalFilters,
        applyModalFilters,
        clearTxnFilters,
        onTxnSearch,
        clearTxnSearch,
        goToTxnPage,
        setPayoutFilter,
        togglePropertiesExpansion,
        toggleCyclesExpansion,
        onPropertyChange,
        onSearch,
        exportDocument,
        exportPayoutReconciliation,
        setReportsCategory,
        onReportTypeChange,
        generateReport,
        downloadGeneratedReport,
        onGraphPropertyChange,
        downloadGraphImage,
        downloadGraphData,
        downloadAllPropertiesReport,
        updateGraphBars,
        showToast,
        openAddAccountDrawer,
        submitAddAccount,
        makeDefaultAccount,
        deleteAccount,
        confirmDeleteAccount,
        setOverviewPeriod,
        setPayoutsPeriod,
        navigateToPayouts,
        openManageAccountDrawer,
        openEditAccountDrawer,
        saveEditAccount,
        openEarningsBreakdownModal,
        switchBreakdownTab
    };

})();

// Auto-init if tab-finance is already active on load
if (typeof document !== 'undefined') {
    const initIfVisible = () => {
        const sec = document.getElementById('tab-finance');
        if (sec && !sec.classList.contains('hidden') && window.PH_FINANCE && typeof window.PH_FINANCE.initFinanceTab === 'function') {
            window.PH_FINANCE.initFinanceTab();
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initIfVisible);
    } else {
        setTimeout(initIfVisible, 0);
    }
}
