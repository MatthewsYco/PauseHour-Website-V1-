/* ──────────────────────────────────────────────────────────────────────────
   PauseHour Unified Resolution Desk & Ticketing Engine
   Empowers partners and guests to raise, track, and resolve support tickets:
   - Dual-role ticket management (Space Partner & Guest / Traveler)
   - Cohesive PauseHour brand orange color theme (#F57C28)
   - Clean professional neutral categories (no rainbow multi-color clutter)
   - Real-time search, role filtering, status filtering & detail resolution
   - Guaranteed 2-hour priority SLA backed by direct operations desk
   - Persistent synchronization with localStorage
   ──────────────────────────────────────────────────────────────────────────── */

const PH_TICKETS = (() => {
    'use strict';

    const STORAGE_KEY = 'pausehour_all_tickets';
    const LEGACY_PARTNER_KEY = 'pausehour_partner_tickets';
    const LEGACY_GUEST_KEY = 'pausehour_guest_tickets';

    let _tickets = [];
    let _activeRoleFilter = 'all';      // 'all' | 'partner' | 'guest'
    let _activeStatusFilter = 'all';    // 'all' | 'open' | 'resolved'
    let _searchQuery = '';
    let _activeTicketId = null;

    const qs = (id) => document.getElementById(id);
    const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

    // ── Predefined Issue Categories (Simple, No Sub-Explanations) ───────────
    const ROLE_CATEGORIES = {
        partner: [
            { id: 'payouts', label: 'Payouts & Bank Transfers' },
            { id: 'gst_taxes', label: 'GST Invoices & Statements' },
            { id: 'guest_stay', label: 'Guest Check-in & Stay Coordination' },
            { id: 'calendar_booking', label: 'Calendar & Reservation Management' },
            { id: 'listing_content', label: 'Listing Content & Photos' },
            { id: 'property_damage', label: 'Property Damage & Security Deposit' },
            { id: 'cancellation_policy', label: 'Cancellation & Refund Inquiry' },
            { id: 'platform_settings', label: 'Platform & Account Settings' },
            { id: 'other_partner', label: 'Other Partner Inquiry' }
        ],
        guest: [
            { id: 'booking_confirm', label: 'Booking Confirmation & Dates' },
            { id: 'checkin_access', label: 'Check-in Instructions & Access' },
            { id: 'payment_billing', label: 'Payment, Charges & Invoicing' },
            { id: 'cancellation_refund', label: 'Cancellation & Refund Request' },
            { id: 'space_amenities', label: 'Space Amenities & Cleanliness' },
            { id: 'host_communication', label: 'Partner Communication Issue' },
            { id: 'timing_request', label: 'Early Check-in / Late Checkout' },
            { id: 'safety_support', label: 'Safety & Urgent Stay Support' },
            { id: 'other_guest', label: 'Other Guest Inquiry' }
        ]
    };

    // ── Initializer ─────────────────────────────────────────────────────────
    function init() {
        loadTickets();
        renderTicketsList();
        updateOverviewBadge();
        renderCategoryOptions('partner');
    }

    // ── Load & Seed Realistic Unified Tickets ────────────────────────────────
    function loadTickets() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_PARTNER_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    _tickets = parsed;
                    // Ensure every ticket has a valid userRole
                    _tickets.forEach(t => {
                        if (!t.userRole) {
                            t.userRole = String(t.id).startsWith('GST-') ? 'guest' : 'partner';
                            t.userRoleLabel = t.userRole === 'partner' ? 'Space Partner' : 'Guest Customer';
                        }
                    });
                    saveTickets();
                    return;
                }
            }

            // Initial high-fidelity realistic seed for both Partner and Guest tickets
            _tickets = [
                {
                    id: 'TKT-2026-9041',
                    userRole: 'partner',
                    userRoleLabel: 'Space Partner',
                    category: 'payouts',
                    categoryLabel: 'Payouts & Bank Transfers',
                    subject: 'Monthly GST invoice breakdown for Somajiguda Suite',
                    reference: 'BK-2026-0J76M4ZC',
                    description: 'Kindly share the detailed GST tax deduction invoice for the September payouts so we can file our quarterly GST returns with our accountant.',
                    priority: 'high',
                    status: 'in_progress',
                    createdAt: '2026-09-21T10:30:00.000Z',
                    updatedAt: '2026-09-22T14:15:00.000Z',
                    assignedTo: 'Anjali Sharma (Finance Resolution Desk)',
                    messages: [
                        {
                            sender: 'partner',
                            senderName: 'Space Partner',
                            time: '21 Sep 2026, 10:30 AM',
                            text: 'Kindly share the detailed GST tax deduction invoice for the September payouts so we can file our quarterly GST returns with our accountant.'
                        },
                        {
                            sender: 'support',
                            senderName: 'Anjali Sharma · PauseHour Finance Desk',
                            time: '22 Sep 2026, 02:15 PM',
                            text: 'Hello! We have verified your account records. Your consolidated B2B GST tax invoice has been generated and sent to your registered email. Please verify and let us know if you require any adjustments.'
                        }
                    ]
                },
                {
                    id: 'GST-2026-4190',
                    userRole: 'guest',
                    userRoleLabel: 'Guest Customer',
                    category: 'timing_request',
                    categoryLabel: 'Early Check-in / Late Checkout',
                    subject: 'Early baggage drop request for Azure Infinity Pool Villa',
                    reference: 'BK-2026-0P99KL21',
                    description: 'Hi team, my flight arrives in Hyderabad at 10:00 AM on 25 Oct. Is it possible to drop our luggage with the caretaker before the standard 2:00 PM check-in?',
                    priority: 'standard',
                    status: 'open',
                    createdAt: '2026-09-22T08:15:00.000Z',
                    updatedAt: '2026-09-22T08:15:00.000Z',
                    assignedTo: 'Vikram Rao (Guest Experience Desk)',
                    messages: [
                        {
                            sender: 'guest',
                            senderName: 'Guest Customer (Rohan K.)',
                            time: '22 Sep 2026, 08:15 AM',
                            text: 'Hi team, my flight arrives in Hyderabad at 10:00 AM on 25 Oct. Is it possible to drop our luggage with the caretaker before the standard 2:00 PM check-in?'
                        }
                    ]
                },
                {
                    id: 'TKT-2026-8812',
                    userRole: 'partner',
                    userRoleLabel: 'Space Partner',
                    category: 'guest_stay',
                    categoryLabel: 'Guest Check-in & Stay Coordination',
                    subject: 'Late checkout request coordination for Alex Morgan stay',
                    reference: 'BK-2026-0HWGZBNH',
                    description: 'Guest requested a 2-hour late checkout at 1:00 PM on 18 Oct. Need confirmation whether calendar buffer allows same-day turnover cleaning.',
                    priority: 'standard',
                    status: 'resolved',
                    createdAt: '2026-09-19T08:00:00.000Z',
                    updatedAt: '2026-09-19T11:45:00.000Z',
                    assignedTo: 'Vikram Rao (Operations Coordinator)',
                    messages: [
                        {
                            sender: 'partner',
                            senderName: 'Space Partner',
                            time: '19 Sep 2026, 08:00 AM',
                            text: 'Guest requested a 2-hour late checkout at 1:00 PM on 18 Oct. Need confirmation whether calendar buffer allows same-day turnover cleaning.'
                        },
                        {
                            sender: 'support',
                            senderName: 'Vikram Rao · Partner Desk',
                            time: '19 Sep 2026, 11:45 AM',
                            text: 'Confirmed! We have adjusted the cleaning crew schedule with your on-site supervisor for 1:15 PM turnover. Late checkout approved and noted on reservation.'
                        }
                    ]
                },
                {
                    id: 'GST-2026-3821',
                    userRole: 'guest',
                    userRoleLabel: 'Guest Customer',
                    category: 'checkin_access',
                    categoryLabel: 'Check-in Instructions & Access',
                    subject: 'Keyless entry lock code confirmation for Candolim Retreat',
                    reference: 'BK-2026-0R43BN76',
                    description: 'Arriving tonight around 9:30 PM in Goa. Could you confirm the digital door passcode and caretaker contact number?',
                    priority: 'high',
                    status: 'resolved',
                    createdAt: '2026-09-18T14:20:00.000Z',
                    updatedAt: '2026-09-18T15:05:00.000Z',
                    assignedTo: 'PauseHour Goa Operations Desk',
                    messages: [
                        {
                            sender: 'guest',
                            senderName: 'Guest Customer (Deepak M.)',
                            time: '18 Sep 2026, 02:20 PM',
                            text: 'Arriving tonight around 9:30 PM in Goa. Could you confirm the digital door passcode and caretaker contact number?'
                        },
                        {
                            sender: 'support',
                            senderName: 'PauseHour Desk',
                            time: '18 Sep 2026, 03:05 PM',
                            text: 'Hello Deepak, your smart lock passcode is #8824. Caretaker Suresh (+91 98450 11223) has been briefed and will welcome you at the villa.'
                        }
                    ]
                }
            ];
            saveTickets();
        } catch(e) {
            console.error('[Tickets] Error loading tickets:', e);
            _tickets = [];
        }
    }

    function saveTickets() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(_tickets));
            // Keep legacy keys in sync for backward compatibility
            localStorage.setItem(LEGACY_PARTNER_KEY, JSON.stringify(_tickets));
            const guestOnly = _tickets.filter(t => t.userRole === 'guest');
            localStorage.setItem(LEGACY_GUEST_KEY, JSON.stringify(guestOnly));
        } catch(e) {}
    }

    // ── Category Option Renderer ────────────────────────────────────────────
    function renderCategoryOptions(role = 'partner', selectedCategory = null) {
        const container = qs('tkt-category-scroll-container');
        if (!container) return;

        const list = ROLE_CATEGORIES[role] || ROLE_CATEGORIES.partner;
        container.innerHTML = list.map((cat, idx) => {
            const isChecked = selectedCategory
                ? (cat.id === selectedCategory || cat.label === selectedCategory)
                : (idx === 0);

            return `
                <label class="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-transparent hover:bg-white hover:border-gray-200 cursor-pointer transition-all has-checked:bg-white has-checked:border-[#F57C28] has-checked:shadow-xs group">
                    <span class="text-xs font-semibold text-gray-800 group-hover:text-gray-900">${esc(cat.label)}</span>
                    <input type="radio" name="ticketCategory" value="${esc(cat.id)}" data-label="${esc(cat.label)}" ${isChecked ? 'checked' : ''} class="text-[#F57C28] focus:ring-[#F57C28]">
                </label>
            `;
        }).join('');
    }

    function onRoleChange(role) {
        renderCategoryOptions(role);
        const refLabel = qs('tkt-ref-label');
        if (refLabel) {
            refLabel.innerHTML = role === 'partner'
                ? 'Property or Booking Ref <span class="text-gray-400 text-[10px] font-normal">(Optional)</span>'
                : 'Booking Confirmation ID <span class="text-gray-400 text-[10px] font-normal">(Optional)</span>';
        }
    }

    // ── Open / Close Create Modal ───────────────────────────────────────────
    function openCreateModal(prefillCategory, prefillRole = 'partner') {
        const modal = qs('ph-ticket-modal');
        if (!modal) return;

        const form = qs('ph-ticket-form');
        if (form) form.reset();

        const roleRad = document.querySelector(`input[name="ticketRole"][value="${prefillRole}"]`);
        if (roleRad) roleRad.checked = true;

        renderCategoryOptions(prefillRole, prefillCategory);

        const refLabel = qs('tkt-ref-label');
        if (refLabel) {
            refLabel.innerHTML = prefillRole === 'partner'
                ? 'Property or Booking Ref <span class="text-gray-400 text-[10px] font-normal">(Optional)</span>'
                : 'Booking Confirmation ID <span class="text-gray-400 text-[10px] font-normal">(Optional)</span>';
        }

        modal.classList.remove('hidden');
    }

    function closeCreateModal() {
        const modal = qs('ph-ticket-modal');
        if (modal) modal.classList.add('hidden');
    }

    // ── Submit Ticket ───────────────────────────────────────────────────────
    function submitTicket(e) {
        if (e) e.preventDefault();

        const roleRad = document.querySelector('input[name="ticketRole"]:checked');
        const role = roleRad ? roleRad.value : 'partner';
        const roleLabel = role === 'partner' ? 'Space Partner' : 'Guest / Traveler';

        const catRad = document.querySelector('input[name="ticketCategory"]:checked');
        const subjectEl = qs('tkt-subject');
        const refEl = qs('tkt-reference');
        const prioEl = qs('tkt-priority');
        const descEl = qs('tkt-desc');

        if (!catRad) {
            alert('Please select an issue category.');
            return;
        }
        if (!subjectEl || !subjectEl.value.trim()) {
            alert('Please enter a ticket subject.');
            return;
        }
        if (!descEl || !descEl.value.trim()) {
            alert('Please describe your issue in detail.');
            return;
        }

        const categoryVal = catRad.value;
        const categoryLabel = catRad.dataset.label || categoryVal;

        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const ticketId = role === 'partner' ? `TKT-2026-${randomNum}` : `GST-2026-${randomNum}`;

        const newTicket = {
            id: ticketId,
            userRole: role,
            userRoleLabel: roleLabel,
            category: categoryVal,
            categoryLabel: categoryLabel,
            subject: subjectEl.value.trim(),
            reference: refEl ? refEl.value.trim() : '',
            description: descEl.value.trim(),
            priority: prioEl ? prioEl.value : 'standard',
            status: 'open',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            assignedTo: role === 'partner' ? 'PauseHour Partner Resolution Ops' : 'PauseHour Guest Experience Desk',
            messages: [
                {
                    sender: role,
                    senderName: role === 'partner' ? 'Space Partner' : 'Guest Customer',
                    time: new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                    text: descEl.value.trim()
                }
            ]
        };

        _tickets.unshift(newTicket);
        saveTickets();
        closeCreateModal();
        renderTicketsList();
        updateOverviewBadge();

        alert(`Your support ticket #${ticketId} has been submitted successfully.\n\nOur operations specialist has been assigned to your query.`);
    }

    // ── Filters & Search ────────────────────────────────────────────────────
    function setRoleFilter(role) {
        _activeRoleFilter = role;
        document.querySelectorAll('.tkt-role-btn').forEach(btn => {
            const active = btn.dataset.roleFilter === role;
            btn.className = active
                ? 'tkt-role-btn px-3 py-1 text-xs font-semibold rounded-full bg-[#F57C28] text-white shadow-xs cursor-pointer transition-colors'
                : 'tkt-role-btn px-3 py-1 text-xs font-semibold rounded-full text-gray-600 hover:text-gray-900 cursor-pointer transition-colors';
        });
        renderTicketsList();
    }

    function setStatusFilter(status) {
        _activeStatusFilter = status;
        document.querySelectorAll('.tkt-status-btn').forEach(btn => {
            const active = btn.dataset.statusFilter === status;
            btn.className = active
                ? 'tkt-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-[#F57C28] text-white cursor-pointer transition-colors'
                : 'tkt-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-white text-gray-600 hover:bg-gray-50 border border-gray-200 cursor-pointer transition-colors';
        });
        renderTicketsList();
    }

    // Legacy method for backward compatibility
    function setFilter(filter) {
        if (filter === 'all' || filter === 'open' || filter === 'resolved') {
            setStatusFilter(filter);
        }
    }

    function onSearch(query) {
        _searchQuery = (query || '').toLowerCase().trim();
        renderTicketsList();
    }

    // ── Clean & Unified Badge Stylers (No Rainbow Multi-Color Clutter) ───────
    function getRoleBadge(role) {
        if (role === 'guest') {
            return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-700 border border-slate-200">Guest</span>';
        }
        return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-orange-50 text-[#F57C28] border border-orange-200">Partner</span>';
    }

    function getCategoryBadge(label) {
        return `<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-gray-50 text-gray-700 border border-gray-200/80">${esc(label)}</span>`;
    }

    function getStatusBadge(st) {
        switch(st) {
            case 'open':
                return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-orange-50 text-[#ea580c] border border-orange-200">Open · Reviewing</span>';
            case 'in_progress':
                return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-800 border border-amber-200">In Progress</span>';
            case 'resolved':
            case 'closed':
                return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Resolved</span>';
            default:
                return '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-gray-100 text-gray-700 border border-gray-200">Active</span>';
        }
    }

    function getPriorityBadge(p) {
        if (p === 'urgent') return '<span class="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">Urgent</span>';
        if (p === 'high') return '<span class="text-[10px] font-bold text-[#ea580c] bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">High</span>';
        return '<span class="text-[10px] font-medium text-gray-500 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full">Standard</span>';
    }

    // ── Render Tickets List ─────────────────────────────────────────────────
    function renderTicketsList() {
        const container = qs('tkt-list-container');
        const countBadge = qs('tkt-active-count');
        if (!container) return;

        let filtered = _tickets.filter(t => {
            // Role filter
            if (_activeRoleFilter === 'partner' && t.userRole !== 'partner') return false;
            if (_activeRoleFilter === 'guest' && t.userRole !== 'guest') return false;

            // Status filter
            if (_activeStatusFilter === 'open' && (t.status === 'resolved' || t.status === 'closed')) return false;
            if (_activeStatusFilter === 'resolved' && (t.status !== 'resolved' && t.status !== 'closed')) return false;

            // Search query
            if (_searchQuery) {
                const q = _searchQuery;
                const matchId = String(t.id || '').toLowerCase().includes(q);
                const matchSub = String(t.subject || '').toLowerCase().includes(q);
                const matchRef = String(t.reference || '').toLowerCase().includes(q);
                const matchDesc = String(t.description || '').toLowerCase().includes(q);
                const matchCat = String(t.categoryLabel || '').toLowerCase().includes(q);
                if (!matchId && !matchSub && !matchRef && !matchDesc && !matchCat) return false;
            }

            return true;
        });

        if (countBadge) {
            const activeCount = _tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
            countBadge.textContent = `${activeCount} active ticket${activeCount !== 1 ? 's' : ''}`;
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="py-16 px-4 text-center bg-white border border-gray-200 rounded-2xl shadow-xs">
                    <div class="w-12 h-12 rounded-full bg-orange-50 text-[#F57C28] flex items-center justify-center mx-auto mb-3">
                        <span class="material-symbols-outlined text-2xl">support_agent</span>
                    </div>
                    <h3 class="text-sm font-bold text-gray-900 mb-1">No support tickets found</h3>
                    <p class="text-xs text-gray-500 max-w-sm mx-auto mb-5 leading-relaxed">
                        ${_searchQuery 
                            ? `No tickets match "${esc(_searchQuery)}". Try clearing your search or switching filters.`
                            : 'No tickets match the selected role or status filters. Our resolution desk is operational 24/7 to assist partners and guests.'}
                    </p>
                    <button type="button" onclick="PH_TICKETS.openCreateModal()" class="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#F57C28] text-white hover:bg-[#e06918] transition-all shadow-sm cursor-pointer">
                        Raise a Support Ticket
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="border-b border-gray-200 bg-gray-50/75 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                                <th class="p-4">Ticket ID</th>
                                <th class="p-4">User Type</th>
                                <th class="p-4">Category</th>
                                <th class="p-4">Subject &amp; Details</th>
                                <th class="p-4">Priority</th>
                                <th class="p-4">Status</th>
                                <th class="p-4">Created</th>
                                <th class="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-100 text-xs">
                            ${filtered.map(t => {
                                const d = new Date(t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                                return `
                                    <tr class="hover:bg-gray-50/80 transition-colors">
                                        <td class="p-4 font-mono font-bold text-gray-900">${esc(t.id)}</td>
                                        <td class="p-4">${getRoleBadge(t.userRole)}</td>
                                        <td class="p-4">${getCategoryBadge(t.categoryLabel || t.category)}</td>
                                        <td class="p-4 min-w-[240px]">
                                            <p class="font-bold text-gray-900">${esc(t.subject)}</p>
                                            <p class="text-[11px] text-gray-500 truncate max-w-sm mt-0.5">${esc(t.description)}</p>
                                            ${t.reference ? `<p class="text-[10px] text-gray-400 mt-0.5">Ref: ${esc(t.reference)}</p>` : ''}
                                        </td>
                                        <td class="p-4">${getPriorityBadge(t.priority)}</td>
                                        <td class="p-4">${getStatusBadge(t.status)}</td>
                                        <td class="p-4 text-gray-500">${esc(d)}</td>
                                        <td class="p-4 text-right">
                                            <button type="button" onclick="PH_TICKETS.viewTicket('${esc(t.id)}')"
                                                    class="text-xs font-semibold text-[#F57C28] hover:text-[#e06918] px-3 py-1 rounded-full hover:bg-orange-50 transition-colors cursor-pointer">
                                                View details →
                                            </button>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ── View Ticket Details Modal ───────────────────────────────────────────
    function viewTicket(id) {
        const ticket = _tickets.find(t => t.id === id);
        if (!ticket) return;

        _activeTicketId = id;
        const modal = qs('ph-ticket-detail-modal');
        if (!modal) return;

        const idEl = qs('td-modal-id');
        const roleEl = qs('td-modal-role');
        const catEl = qs('td-modal-category');
        const statusEl = qs('td-modal-status');
        const subjectEl = qs('td-modal-subject');
        const assignedEl = qs('td-modal-assigned');
        const createdEl = qs('td-modal-created');
        const toggleBtn = qs('td-status-toggle-btn');

        if (idEl) idEl.textContent = ticket.id;
        if (roleEl) {
            roleEl.textContent = ticket.userRole === 'guest' ? 'Guest' : 'Partner';
            roleEl.className = ticket.userRole === 'guest'
                ? 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200'
                : 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-[#F57C28] border border-orange-200';
        }
        if (catEl) catEl.textContent = ticket.categoryLabel || ticket.category;
        if (statusEl) {
            const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';
            statusEl.textContent = isResolved ? 'RESOLVED' : (ticket.status === 'in_progress' ? 'IN PROGRESS' : 'OPEN');
            statusEl.className = isResolved
                ? 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-[#ea580c] border border-orange-200';
        }
        if (subjectEl) subjectEl.textContent = ticket.subject;
        if (assignedEl) assignedEl.textContent = ticket.assignedTo || 'PauseHour Operations Desk';
        if (createdEl) createdEl.textContent = new Date(ticket.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

        if (toggleBtn) {
            const isResolved = ticket.status === 'resolved' || ticket.status === 'closed';
            toggleBtn.textContent = isResolved ? 'Reopen Ticket' : 'Mark as Resolved';
        }

        const messagesContainer = qs('td-modal-messages');
        if (messagesContainer) {
            messagesContainer.innerHTML = (ticket.messages || []).map(m => {
                const isSupport = m.sender === 'support';
                return `
                    <div class="p-3.5 rounded-xl border ${isSupport ? 'bg-orange-50/40 border-orange-100 text-gray-800' : 'bg-gray-50 border-gray-200/70 text-gray-800'}">
                        <div class="flex items-center justify-between mb-1.5 text-[11px]">
                            <span class="font-bold ${isSupport ? 'text-[#F57C28]' : 'text-gray-900'}">${esc(m.senderName)}</span>
                            <span class="text-gray-400">${esc(m.time)}</span>
                        </div>
                        <p class="text-xs leading-relaxed text-gray-700">${esc(m.text)}</p>
                    </div>
                `;
            }).join('');
        }

        modal.classList.remove('hidden');
    }

    function closeDetailModal() {
        const modal = qs('ph-ticket-detail-modal');
        if (modal) modal.classList.add('hidden');
        _activeTicketId = null;
    }

    // ── Toggle Active Ticket Status ──────────────────────────────────────────
    function toggleActiveTicketStatus() {
        if (!_activeTicketId) return;
        const ticket = _tickets.find(t => t.id === _activeTicketId);
        if (!ticket) return;

        const isCurrentlyResolved = ticket.status === 'resolved' || ticket.status === 'closed';
        ticket.status = isCurrentlyResolved ? 'open' : 'resolved';
        ticket.updatedAt = new Date().toISOString();

        if (!ticket.messages) ticket.messages = [];
        ticket.messages.push({
            sender: 'support',
            senderName: 'Resolution Specialist',
            time: new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            text: isCurrentlyResolved 
                ? 'Ticket has been reopened for further investigation.' 
                : 'Ticket marked as resolved by operations specialist.'
        });

        saveTickets();
        viewTicket(_activeTicketId);
        renderTicketsList();
        updateOverviewBadge();
    }

    // ── Reply to Ticket ─────────────────────────────────────────────────────
    function addReply() {
        if (!_activeTicketId) return;
        const replyInput = qs('td-reply-input');
        if (!replyInput || !replyInput.value.trim()) return;

        const ticket = _tickets.find(t => t.id === _activeTicketId);
        if (!ticket) return;

        const replyMsg = {
            sender: ticket.userRole || 'partner',
            senderName: ticket.userRole === 'guest' ? 'Guest Customer' : 'Space Partner',
            time: new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            text: replyInput.value.trim()
        };

        if (!ticket.messages) ticket.messages = [];
        ticket.messages.push(replyMsg);
        ticket.updatedAt = new Date().toISOString();
        if (ticket.status === 'resolved' || ticket.status === 'closed') {
            ticket.status = 'in_progress';
        }

        saveTickets();
        replyInput.value = '';
        viewTicket(_activeTicketId);
        renderTicketsList();
        updateOverviewBadge();
    }

    function updateOverviewBadge() {
        const badge = qs('ov-tickets-count-badge');
        if (!badge) return;
        const active = _tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
        badge.textContent = active > 0 ? `${active} active` : '0 active';
    }

    window.PH_TICKETS = {
        init,
        openCreateModal,
        closeCreateModal,
        onRoleChange,
        renderCategoryOptions,
        submitTicket,
        setRoleFilter,
        setStatusFilter,
        setFilter,
        onSearch,
        renderTicketsList,
        viewTicket,
        closeDetailModal,
        toggleActiveTicketStatus,
        addReply
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return window.PH_TICKETS;
})();
