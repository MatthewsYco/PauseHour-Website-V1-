/* ──────────────────────────────────────────────────────────────────────────
   PauseHour Partner Dashboard — Bookings Engine
   Dedicated booking management console:
   - Status filters (All, Upcoming, Check-in Today, Completed, Cancelled)
   - Property & guest search
   - Enterprise reservation data table with status indicators
   - Reservation details drawer/modal with stay breakdown
   ──────────────────────────────────────────────────────────────────────────── */

const PH_BOOKINGS = (() => {
    'use strict';

    let _bookings = [];
    let _activeFilter = 'all';
    let _searchQuery = '';
    let _activeBooking = null;

    const fmtINR = (n) => {
        if (!n && n !== 0) return '—';
        return `₹${Number(n).toLocaleString('en-IN')}`;
    };

    const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const qs = (id) => document.getElementById(id);

    const API_BASE = 'http://localhost:3000/api';
    const token = () => localStorage.getItem('auth_token') || 'mock-session-token-12345';

    // ── Initializer ─────────────────────────────────────────────────────────
    async function init() {
        renderSkeleton();
        await loadBookings();
    }

    // ── Load Bookings ───────────────────────────────────────────────────────
    async function loadBookings() {
        try {
            const res = await fetch(`${API_BASE}/partner/overview`, {
                headers: { 'Authorization': `Bearer ${token()}`, 'Content-Type': 'application/json' }
            });
            if (res.ok) {
                const data = await res.json();
                processServerBookings(data.upcomingReservations, data.listings);
            } else {
                throw new Error('Server returned ' + res.status);
            }
        } catch (err) {
            console.warn('[Bookings] Falling back to local data:', err.message);
            loadFallbackBookings();
        }
        renderTable();
    }

    function processServerBookings(reservations, listings) {
        let localPub = [];
        try { localPub = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]'); } catch(e) {}

        const findPhoto = (listingName, listingId) => {
            if (localPub && localPub.length > 0) {
                const found = localPub.find(p => p.id === listingId || p.title === listingName);
                if (found && found.uploadedPhotos && found.uploadedPhotos.length > 0) return found.uploadedPhotos[0];
            }
            if (listings && listings.length > 0) {
                const found = listings.find(l => l.id === listingId || l.propertyName === listingName);
                if (found && found.coverImage) return found.coverImage;
            }
            return 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800';
        };

        if (Array.isArray(reservations) && reservations.length > 0) {
            _bookings = reservations.map(r => ({
                id: r.id || 'BK-' + Math.random().toString(36).substr(2, 8).toUpperCase(),
                guestName: r.guestName || 'Guest',
                guestAvatar: r.guestAvatar || '',
                listingName: r.listingName || 'Curated Space',
                listingLocation: r.listingLocation || 'Hyderabad',
                coverImage: r.coverImage || findPhoto(r.listingName, r.listingId),
                checkIn: r.checkIn || '5 Oct',
                checkOut: r.checkOut || '9 Oct',
                nights: r.nights || '4 nights',
                guests: r.guests || '2 guests',
                amount: r.amount || '₹57,490',
                status: r.status || 'Confirmed',
                createdAt: '2026-09-18'
            }));

            // Add sample past & completed bookings for comprehensive filter demo
            _bookings.push(
                {
                    id: 'BK-2026-PAST01',
                    guestName: 'Kavita Rao',
                    guestAvatar: '',
                    listingName: 'Azure Infinity Pool Villa',
                    listingLocation: 'Jubilee Hills, Hyderabad',
                    coverImage: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800',
                    checkIn: '22 Sep',
                    checkOut: '25 Sep',
                    nights: '3 nights',
                    guests: '4 guests',
                    amount: '₹54,000',
                    status: 'Completed',
                    createdAt: '2026-09-10'
                },
                {
                    id: 'BK-2026-PAST02',
                    guestName: 'Siddharth Jain',
                    guestAvatar: '',
                    listingName: 'Royal Falaknuma Luxury Estate',
                    listingLocation: 'Banjara Hills, Hyderabad',
                    coverImage: 'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&q=80&w=800',
                    checkIn: '10 Sep',
                    checkOut: '12 Sep',
                    nights: '2 nights',
                    guests: '2 guests',
                    amount: '₹49,000',
                    status: 'Completed',
                    createdAt: '2026-09-02'
                },
                {
                    id: 'BK-2026-CANC01',
                    guestName: 'Rohan Mehra',
                    guestAvatar: '',
                    listingName: 'Goa Beachfront Retreat',
                    listingLocation: 'Candolim, Goa',
                    coverImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800',
                    checkIn: '28 Sep',
                    checkOut: '30 Sep',
                    nights: '2 nights',
                    guests: '2 guests',
                    amount: '₹24,000',
                    status: 'Cancelled',
                    createdAt: '2026-09-12'
                }
            );
        } else {
            loadFallbackBookings();
        }
    }

    function loadFallbackBookings() {
        _bookings = [
            {
                id: 'BK-2026-0J76M4ZC',
                guestName: 'Ganesh Die',
                listingName: 'Somajiguda Executive Suite',
                listingLocation: 'Somajiguda, Hyderabad',
                coverImage: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800',
                checkIn: '5 Oct',
                checkOut: '9 Oct',
                nights: '4 nights',
                guests: '2 guests',
                amount: '₹57,490',
                status: 'Confirmed',
                createdAt: '2026-09-18'
            },
            {
                id: 'BK-2026-00QVFW9C',
                guestName: 'PauseHour Ltd',
                listingName: 'Somajiguda Executive Suite',
                listingLocation: 'Somajiguda, Hyderabad',
                coverImage: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800',
                checkIn: '13 Oct',
                checkOut: '15 Oct',
                nights: '2 nights',
                guests: '1 guest',
                amount: '₹28,745',
                status: 'Confirmed',
                createdAt: '2026-09-19'
            },
            {
                id: 'BK-2026-0HWGZBNH',
                guestName: 'Alex Morgan',
                listingName: 'The Azure Infinity Pool Villa',
                listingLocation: 'Jubilee Hills, Hyderabad',
                coverImage: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800',
                checkIn: '15 Oct',
                checkOut: '18 Oct',
                nights: '3 nights',
                guests: '2 guests',
                amount: '₹37,166',
                status: 'Confirmed',
                createdAt: '2026-09-20'
            },
            {
                id: 'BK-2026-PAST01',
                guestName: 'Kavita Rao',
                listingName: 'Azure Infinity Pool Villa',
                listingLocation: 'Jubilee Hills, Hyderabad',
                coverImage: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=800',
                checkIn: '22 Sep',
                checkOut: '25 Sep',
                nights: '3 nights',
                guests: '4 guests',
                amount: '₹54,000',
                status: 'Completed',
                createdAt: '2026-09-10'
            },
            {
                id: 'BK-2026-CANC01',
                guestName: 'Rohan Mehra',
                listingName: 'Goa Beachfront Retreat',
                listingLocation: 'Candolim, Goa',
                coverImage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=800',
                checkIn: '28 Sep',
                checkOut: '30 Sep',
                nights: '2 nights',
                guests: '2 guests',
                amount: '₹24,000',
                status: 'Cancelled',
                createdAt: '2026-09-12'
            }
        ];
    }

    // ── Skeleton Loader ─────────────────────────────────────────────────────
    function renderSkeleton() {
        const body = qs('bk-table-body');
        if (!body) return;
        body.innerHTML = [1, 2, 3, 4].map(() => `
            <tr class="border-b border-gray-100">
                <td class="p-4"><div class="h-4 w-28 bg-gray-200 rounded animate-pulse"></div></td>
                <td class="p-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-10 bg-gray-200 rounded-lg animate-pulse shrink-0"></div>
                        <div class="space-y-1.5 flex-1">
                            <div class="h-3.5 w-32 bg-gray-200 rounded animate-pulse"></div>
                            <div class="h-2.5 w-20 bg-gray-100 rounded animate-pulse"></div>
                        </div>
                    </div>
                </td>
                <td class="p-4"><div class="h-3.5 w-24 bg-gray-200 rounded animate-pulse"></div></td>
                <td class="p-4"><div class="h-3.5 w-28 bg-gray-200 rounded animate-pulse"></div></td>
                <td class="p-4"><div class="h-4 w-16 bg-gray-200 rounded animate-pulse"></div></td>
                <td class="p-4"><div class="h-5 w-20 bg-gray-100 rounded-full animate-pulse"></div></td>
                <td class="p-4 text-right"><div class="h-4 w-12 bg-gray-200 rounded animate-pulse ml-auto"></div></td>
            </tr>
        `).join('');
    }

    // ── Filters & Search ────────────────────────────────────────────────────
    function setFilter(filter) {
        _activeFilter = filter;
        document.querySelectorAll('.bk-filter-btn').forEach(btn => {
            const active = btn.dataset.filter === filter;
            btn.className = active
                ? 'bk-filter-btn px-4 py-1.5 text-xs font-semibold rounded-full bg-[#F57C28] text-white border border-[#F57C28] shadow-xs cursor-pointer transition-all'
                : 'bk-filter-btn px-4 py-1.5 text-xs font-semibold rounded-full bg-white text-gray-700 hover:text-[#F57C28] hover:border-orange-300 hover:bg-orange-50/20 border border-gray-200 cursor-pointer transition-all';
        });
        renderTable();
    }

    function setSearch(query) {
        _searchQuery = (query || '').toLowerCase().trim();
        renderTable();
    }

    // ── Render Enterprise Table ─────────────────────────────────────────────
    function renderTable() {
        const body = qs('bk-table-body');
        const countBadge = qs('bk-total-count');
        if (!body) return;

        let filtered = _bookings.filter(b => {
            if (_activeFilter === 'upcoming') {
                return b.status === 'Confirmed' || b.status === 'Check-in Today';
            }
            if (_activeFilter === 'completed') {
                return b.status === 'Completed';
            }
            if (_activeFilter === 'cancelled') {
                return b.status === 'Cancelled';
            }
            return true;
        });

        if (_searchQuery) {
            filtered = filtered.filter(b =>
                (b.guestName && b.guestName.toLowerCase().includes(_searchQuery)) ||
                (b.listingName && b.listingName.toLowerCase().includes(_searchQuery)) ||
                (b.id && b.id.toLowerCase().includes(_searchQuery))
            );
        }

        if (countBadge) {
            countBadge.textContent = `${filtered.length} reservation${filtered.length !== 1 ? 's' : ''}`;
        }

        if (filtered.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="7" class="p-10 text-center text-gray-500 text-xs">
                        No reservations match the selected filter.
                    </td>
                </tr>
            `;
            return;
        }

        const statusStyle = (status) => {
            switch ((status || '').toLowerCase()) {
                case 'confirmed':
                    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
                case 'completed':
                    return 'bg-gray-100 text-gray-700 border-gray-200';
                case 'cancelled':
                    return 'bg-red-50 text-red-700 border-red-200';
                default:
                    return 'bg-gray-50 text-gray-700 border-gray-200';
            }
        };

        body.innerHTML = filtered.map(b => {
            const initial = (b.guestName || 'G')[0].toUpperCase();
            return `
                <tr class="border-b border-gray-100 hover:bg-gray-50/80 transition-colors">
                    <td class="p-4 text-xs text-gray-600 font-medium">
                        ${esc(b.id)}
                    </td>
                    <td class="p-4">
                        <div class="flex items-center gap-3">
                            <img src="${esc(b.coverImage)}" alt="${esc(b.listingName)}"
                                 class="w-12 h-10 rounded-md object-cover bg-gray-100 shrink-0 border border-gray-200"
                                 onerror="this.src='https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800'">
                            <div class="min-w-0">
                                <p class="text-xs font-bold text-gray-900 truncate max-w-[200px]">${esc(b.listingName)}</p>
                                <p class="text-[11px] text-gray-500 truncate max-w-[200px]">${esc(b.listingLocation)}</p>
                            </div>
                        </div>
                    </td>
                    <td class="p-4">
                        <div class="flex items-center gap-2.5">
                            <div class="w-7 h-7 rounded-full bg-[#F57C28] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                                ${esc(initial)}
                            </div>
                            <div>
                                <p class="text-xs font-semibold text-gray-900">${esc(b.guestName)}</p>
                                <p class="text-[10px] text-gray-500">${esc(b.guests || '2 guests')}</p>
                            </div>
                        </div>
                    </td>
                    <td class="p-4 text-xs text-gray-700 font-medium">
                        <div>${esc(b.checkIn)} - ${esc(b.checkOut)}</div>
                        <div class="text-[10px] text-gray-400">${esc(b.nights || 'Stay')}</div>
                    </td>
                    <td class="p-4 text-xs font-bold text-gray-900">
                        ${esc(b.amount)}
                    </td>
                    <td class="p-4">
                        <span class="inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${statusStyle(b.status)}">
                            ${esc(b.status || 'Confirmed')}
                        </span>
                    </td>
                    <td class="p-4 text-center whitespace-nowrap">
                        <button type="button" onclick="PH_BOOKINGS.openBookingDetails('${esc(b.id)}')"
                                class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#F57C28] text-white hover:bg-[#e06918] transition-all duration-200 shadow-xs inline-flex items-center justify-center cursor-pointer">
                            View details
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // ── Booking Details Modal ───────────────────────────────────────────────
    function openBookingDetails(id) {
        const b = _bookings.find(item => item.id === id);
        if (!b) return;

        _activeBooking = b;
        const modal = qs('bk-detail-modal');
        if (!modal) return;

        const img = qs('bk-modal-image');
        const title = qs('bk-modal-title');
        const loc = qs('bk-modal-location');
        const resId = qs('bk-modal-id');
        const guest = qs('bk-modal-guest');
        const party = qs('bk-modal-party');
        const dates = qs('bk-modal-dates');
        const nights = qs('bk-modal-nights');
        const status = qs('bk-modal-status');
        const statusImg = qs('bk-modal-status-img');

        // Financial breakdown elements
        const rateCalc = qs('bk-modal-rate-calc');
        const baseAmount = qs('bk-modal-base-amount');
        const cleaningFee = qs('bk-modal-cleaning-fee');
        const platformFee = qs('bk-modal-platform-fee');
        const amount = qs('bk-modal-amount');

        if (img) img.src = b.coverImage || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800';
        if (title) title.textContent = b.listingName || 'Space Stay';
        if (loc) loc.textContent = b.listingLocation || 'Hyderabad';
        if (resId) resId.textContent = b.id || 'BK-2026-XXXX';
        if (guest) guest.textContent = b.guestName || 'Guest';
        if (party) party.textContent = b.guests || '2 guests';
        if (dates) dates.textContent = `${b.checkIn} - ${b.checkOut}`;
        if (nights) nights.textContent = b.nights || 'Stay';

        const isCanc = String(b.status || '').toLowerCase().includes('cancel');
        const displayStatus = isCanc ? 'Cancelled' : 'Confirmed';

        if (status) {
            status.textContent = displayStatus;
            status.className = isCanc
                ? 'px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-800 border border-rose-200'
                : 'px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200';
        }
        if (statusImg) {
            statusImg.textContent = displayStatus;
            statusImg.className = isCanc
                ? 'px-3 py-0.5 rounded-full text-[11px] font-bold bg-white text-rose-700 border border-rose-200 shadow-sm'
                : 'px-3 py-0.5 rounded-full text-[11px] font-bold bg-white text-emerald-700 border border-emerald-200 shadow-sm';
        }

        // Calculate and populate financial breakdown
        const totalNum = parseInt(String(b.amount || '').replace(/[^0-9]/g, ''), 10) || 45000;
        const cleaning = 1500;
        const platform = Math.round(totalNum * 0.05);
        const base = Math.max(0, totalNum - cleaning);

        if (rateCalc) rateCalc.textContent = `Base Stay (${b.nights || 'Stay'})`;
        if (baseAmount) baseAmount.textContent = `₹${base.toLocaleString('en-IN')}`;
        if (cleaningFee) cleaningFee.textContent = `₹${cleaning.toLocaleString('en-IN')}`;
        if (platformFee) platformFee.textContent = `₹${platform.toLocaleString('en-IN')}`;
        if (amount) amount.textContent = b.amount || `₹${totalNum.toLocaleString('en-IN')}`;

        modal.classList.remove('hidden');
    }

    function closeBookingDetails() {
        const modal = qs('bk-detail-modal');
        if (modal) modal.classList.add('hidden');
        _activeBooking = null;
    }

    function messageGuestFromModal() {
        closeBookingDetails();
        if (typeof window.switchTab === 'function') {
            window.switchTab('messages');
        }
    }

    window.PH_BOOKINGS = {
        init,
        loadBookings,
        setFilter,
        setSearch,
        openBookingDetails,
        closeBookingDetails,
        messageGuestFromModal,
        getBookings: () => [..._bookings]
    };

    return window.PH_BOOKINGS;
})();
