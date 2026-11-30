/* ══════════════════════════════════════════════════════════════
   PauseHour Isolated Super Admin Dashboard — Controller
   ══════════════════════════════════════════════════════════════ */

const PH_ADMIN = (() => {
    'use strict';

    let _adminToken = null;
    let _adminUser = null;
    let _activeTab = 'overview';

    // State caches
    let _overviewData = null;
    let _usersData = [];
    let _listingsData = [];
    let _bookingsData = [];
    let _transactionsData = [];

    // Filter states
    let _userRoleFilter = 'all';
    let _userSearch = '';
    let _listingStatusFilter = 'all';
    let _listingSearch = '';
    let _bookingStatusFilter = 'all';
    let _bookingSearch = '';
    let _txSearch = '';

    const qs = (id) => document.getElementById(id);
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const formatINR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

    // ── Initializer ─────────────────────────────────────────
    async function init() {
        _adminToken = localStorage.getItem('ph_admin_token');
        if (!_adminToken) {
            window.location.replace('./login.html');
            return;
        }

        // Validate session with server
        try {
            const res = await fetch('/api/admin/auth/me', {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!res.ok || !data.success || data.user.role !== 'super_admin') {
                logout();
                return;
            }
            _adminUser = data.user;
            renderAdminIdentity();
        } catch (err) {
            console.error('Session validation error:', err);
            logout();
            return;
        }

        // Initial load
        switchTab('overview');
    }

    function renderAdminIdentity() {
        const emailEl = qs('admin-display-email');
        const initialEl = qs('admin-display-initial');
        if (emailEl && _adminUser) emailEl.textContent = _adminUser.email;
        if (initialEl && _adminUser) initialEl.textContent = (_adminUser.name || _adminUser.email).charAt(0).toUpperCase();
    }

    // ── Navigation ──────────────────────────────────────────
    function switchTab(tabName) {
        _activeTab = tabName;
        document.querySelectorAll('.nav-tab, .admin-nav-tab').forEach(btn => {
            const active = btn.dataset.tab === tabName;
            if (active) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        document.querySelectorAll('.tab-section').forEach(sec => {
            sec.classList.add('hidden');
        });

        const activeSec = qs(`tab-${tabName}`);
        if (activeSec) {
            activeSec.classList.remove('hidden');
            activeSec.classList.add('animate-fade-in');
        }

        // Load data on switch
        if (tabName === 'overview') loadOverview();
        else if (tabName === 'users') loadUsers();
        else if (tabName === 'listings') loadListings();
        else if (tabName === 'bookings') loadBookings();
        else if (tabName === 'transactions') loadTransactions();
    }

    // ── Module 1: Overview ──────────────────────────────────
    async function loadOverview() {
        try {
            const res = await fetch('/api/admin/overview', {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            _overviewData = data;
            const k = data.kpis;

            qs('kpi-revenue').textContent = formatINR(k.grossRevenue);
            qs('kpi-commission').textContent = formatINR(k.platformCommission);
            qs('kpi-listings').textContent = `${k.activeProperties} Active`;
            qs('kpi-listings-sub').textContent = `${k.pendingProperties} pending review • ${k.totalProperties} total`;
            qs('kpi-bookings').textContent = `${k.totalBookings} Total`;
            qs('kpi-bookings-sub').textContent = `${k.confirmedBookings} confirmed • ${k.completedBookings} completed`;
            qs('kpi-users').textContent = `${k.totalUsers} Registered`;
            qs('kpi-users-sub').textContent = `${k.guestCount} guests • ${k.partnerCount} partners`;

            // Recent Bookings List
            const recBookingsEl = qs('overview-recent-bookings');
            if (recBookingsEl && data.recentBookings) {
                if (data.recentBookings.length === 0) {
                    recBookingsEl.innerHTML = '<div class="p-6 text-center text-xs text-gray-400">No bookings recorded yet.</div>';
                } else {
                    recBookingsEl.innerHTML = data.recentBookings.map(b => `
                        <div class="flex items-center justify-between p-3.5 hover:bg-gray-50 rounded-xl transition-colors border border-gray-100/60">
                            <div class="min-w-0 pr-3">
                                <p class="text-xs font-bold text-gray-900 truncate">${esc(b.listingName)}</p>
                                <p class="text-[11px] text-gray-500 mt-0.5">Guest: <span class="font-semibold text-gray-700">${esc(b.guestName || b.guestEmail)}</span> &bull; ${esc(b.bookingId)}</p>
                            </div>
                            <div class="text-right shrink-0">
                                <p class="text-xs font-bold text-gray-900">${formatINR(b.totalAmount)}</p>
                                <span class="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${b.bookingStatus === 'confirmed' ? 'badge-active' : 'badge-guest'}">
                                    ${esc(b.bookingStatus.toUpperCase())}
                                </span>
                            </div>
                        </div>
                    `).join('');
                }
            }

            // Recent Transactions List
            const recTxsEl = qs('overview-recent-transactions');
            if (recTxsEl && data.recentTransactions) {
                if (data.recentTransactions.length === 0) {
                    recTxsEl.innerHTML = '<div class="p-6 text-center text-xs text-gray-400">No transactions recorded yet.</div>';
                } else {
                    recTxsEl.innerHTML = data.recentTransactions.map(t => `
                        <div class="flex items-center justify-between p-3.5 hover:bg-gray-50 rounded-xl transition-colors border border-gray-100/60">
                            <div>
                                <p class="text-xs font-mono font-bold text-gray-900">${esc(t.bookingId)}</p>
                                <p class="text-[11px] text-gray-500 mt-0.5">${new Date(t.date || t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                            </div>
                            <div class="text-right">
                                <p class="text-xs font-bold text-emerald-700">+${formatINR(t.platformFee)} (Fee)</p>
                                <p class="text-[11px] text-gray-400">Gross: ${formatINR(t.grossAmount)}</p>
                            </div>
                        </div>
                    `).join('');
                }
            }

        } catch (e) {
            console.error('Overview load error:', e);
        }
    }

    // ── Module 2: Users (Guests & Partners) ─────────────────
    async function loadUsers() {
        const container = qs('users-table-body');
        if (!container) return;
        container.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-xs text-gray-400">Loading users ledger...</td></tr>';

        try {
            const params = new URLSearchParams();
            if (_userRoleFilter !== 'all') params.append('role', _userRoleFilter);
            if (_userSearch) params.append('search', _userSearch);

            const res = await fetch(`/api/admin/users?${params.toString()}`, {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            _usersData = data.users;
            qs('users-count-badge').textContent = `${data.count} Users`;

            if (data.users.length === 0) {
                container.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-xs text-gray-400">No users match the selected role or search filter.</td></tr>';
                return;
            }

            container.innerHTML = data.users.map(u => {
                const joinDate = new Date(u.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                const isSuperAdmin = u.role === 'super_admin';
                const roleBadgeClass = isSuperAdmin ? 'badge-admin' : (u.role === 'partner' ? 'badge-partner' : 'badge-guest');
                const roleLabel = isSuperAdmin ? 'Super Admin' : (u.role === 'partner' ? 'Space Partner' : 'Guest Traveler');
                const statusBadge = u.status === 'active'
                    ? '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-active">Active</span>'
                    : '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-suspended">Suspended</span>';

                const activityMetric = u.role === 'partner'
                    ? `<span class="font-bold text-gray-900">${u.listingsCount}</span> spaces &bull; <span class="font-bold text-gray-900">${u.bookingsCount}</span> stays`
                    : `<span class="font-bold text-gray-900">${u.bookingsCount}</span> bookings`;

                return `
                    <tr class="hover:bg-gray-50/80 transition-colors">
                        <td class="font-mono text-gray-500 font-bold">#${u.id}</td>
                        <td>
                            <div class="flex items-center gap-2.5">
                                <div class="w-8 h-8 rounded-full ${isSuperAdmin ? 'bg-purple-100 text-purple-700' : 'bg-orange-50 text-[#F57C28]'} font-bold flex items-center justify-center shrink-0 text-xs">
                                    ${esc(u.name.charAt(0).toUpperCase())}
                                </div>
                                <div>
                                    <p class="font-bold text-gray-900">${esc(u.name)}</p>
                                    <p class="text-[11px] text-gray-400">${esc(u.city || 'India')}</p>
                                </div>
                            </div>
                        </td>
                        <td>
                            <p class="font-medium text-gray-800">${esc(u.email)}</p>
                            <p class="text-[11px] text-gray-400">${esc(u.phone || 'No phone')}</p>
                        </td>
                        <td>
                            <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${roleBadgeClass}">
                                ${roleLabel}
                            </span>
                        </td>
                        <td>${statusBadge}</td>
                        <td class="text-[11.5px] text-gray-600">${activityMetric}</td>
                        <td class="text-gray-500">${joinDate}</td>
                        <td class="text-right space-x-1 whitespace-nowrap">
                            <button type="button" onclick="PH_ADMIN.inspectUser(${u.id})"
                                    class="px-2.5 py-1 text-xs font-semibold text-[#F57C28] hover:bg-orange-50 rounded-lg transition-colors cursor-pointer">
                                Inspect
                            </button>
                            ${!isSuperAdmin ? `
                                <button type="button" onclick="PH_ADMIN.toggleUserStatus(${u.id}, '${esc(u.name)}', '${u.status}')"
                                        class="px-2.5 py-1 text-xs font-semibold ${u.status === 'active' ? 'text-red-600 hover:bg-red-50' : 'text-emerald-700 hover:bg-emerald-50'} rounded-lg transition-colors cursor-pointer">
                                    ${u.status === 'active' ? 'Suspend' : 'Activate'}
                                </button>
                            ` : ''}
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (e) {
            console.error('Users load error:', e);
        }
    }

    function setUserRoleFilter(role) {
        _userRoleFilter = role;
        document.querySelectorAll('.user-role-btn').forEach(btn => {
            const active = btn.dataset.role === role;
            btn.className = active
                ? 'user-role-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-[#F57C28] text-white shadow-xs cursor-pointer'
                : 'user-role-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-white text-gray-600 hover:bg-gray-100 border border-gray-200 cursor-pointer';
        });
        loadUsers();
    }

    function onUserSearch(val) {
        _userSearch = val;
        loadUsers();
    }

    async function toggleUserStatus(userId, userName, currentStatus) {
        const nextAction = currentStatus === 'active' ? 'suspend' : 'activate';
        if (!confirm(`Are you sure you want to ${nextAction} account for ${userName}?`)) return;

        try {
            const res = await fetch(`/api/admin/users/${userId}/toggle-status`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${_adminToken}`,
                    'Content-Type': 'application/json'
                }
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message);
                loadUsers();
            } else {
                alert(data.message || 'Operation failed');
            }
        } catch (e) {
            alert('Failed to update user status.');
        }
    }

    async function inspectUser(userId) {
        try {
            const res = await fetch(`/api/admin/users/${userId}`, {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            const u = data.user;
            qs('modal-user-id').textContent = `#${u.id}`;
            qs('modal-user-name').textContent = u.name;
            qs('modal-user-email').textContent = u.email;
            qs('modal-user-phone').textContent = u.phone || 'Not provided';
            qs('modal-user-role').textContent = u.role.toUpperCase();
            qs('modal-user-status').textContent = u.status.toUpperCase();
            qs('modal-user-joined').textContent = new Date(u.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

            // Render owned properties
            const propsEl = qs('modal-user-properties');
            if (propsEl) {
                if (data.properties.length === 0) {
                    propsEl.innerHTML = '<p class="text-xs text-gray-400 italic">No property listings owned by this account.</p>';
                } else {
                    propsEl.innerHTML = data.properties.map(p => `
                        <div class="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-xs">
                            <div>
                                <span class="font-bold text-gray-900">${esc(p.propertyName)}</span>
                                <span class="text-gray-400 block text-[11px]">${esc(p.city)} &bull; ${formatINR(p.nightlyPrice)}/night</span>
                            </div>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${p.status === 'Active' ? 'badge-active' : 'badge-pending'}">${esc(p.status)}</span>
                        </div>
                    `).join('');
                }
            }

            // Render bookings
            const booksEl = qs('modal-user-bookings');
            if (booksEl) {
                if (data.bookings.length === 0) {
                    booksEl.innerHTML = '<p class="text-xs text-gray-400 italic">No bookings associated with this account.</p>';
                } else {
                    booksEl.innerHTML = data.bookings.map(b => `
                        <div class="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-xs">
                            <div>
                                <span class="font-mono font-bold text-gray-900">${esc(b.bookingId)}</span>
                                <span class="text-gray-500 block text-[11px]">${esc(b.listingName)} &bull; ${formatINR(b.totalAmount)}</span>
                            </div>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${b.bookingStatus === 'confirmed' ? 'badge-active' : 'badge-guest'}">${esc(b.bookingStatus)}</span>
                        </div>
                    `).join('');
                }
            }

            qs('user-inspect-modal').classList.remove('hidden');
        } catch (e) {
            console.error('Inspect user error:', e);
        }
    }

    // ── Module 3: Property Listings ─────────────────────────
    async function loadListings() {
        const container = qs('listings-table-body');
        if (!container) return;
        container.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-xs text-gray-400">Loading master property directory...</td></tr>';

        try {
            const params = new URLSearchParams();
            if (_listingStatusFilter !== 'all') params.append('status', _listingStatusFilter);
            if (_listingSearch) params.append('search', _listingSearch);

            const res = await fetch(`/api/admin/listings?${params.toString()}`, {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            _listingsData = data.listings;
            qs('listings-count-badge').textContent = `${data.listings.length} Listings`;

            if (data.listings.length === 0) {
                container.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-xs text-gray-400">No property listings match the selected filters.</td></tr>';
                return;
            }

            container.innerHTML = data.listings.map(l => {
                const isActive = l.status === 'Active';
                const statusBadge = isActive
                    ? '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-active">Published</span>'
                    : '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-pending">Pending / Draft</span>';

                const thumb = l.image || 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&q=80&w=400';

                return `
                    <tr class="hover:bg-gray-50/80 transition-colors">
                        <td class="font-mono text-gray-500 font-bold">${esc(l.listingId)}</td>
                        <td>
                            <div class="flex items-center gap-3">
                                <img src="${thumb}" alt="${esc(l.propertyName)}" class="w-12 h-10 rounded-lg object-cover border border-gray-200 shrink-0">
                                <div class="min-w-0 max-w-xs">
                                    <p class="font-bold text-gray-900 truncate">${esc(l.propertyName)}</p>
                                    <p class="text-[11px] text-gray-400 truncate">${esc(l.title)}</p>
                                </div>
                            </div>
                        </td>
                        <td>
                            <p class="font-bold text-gray-800">${esc(l.partnerName)}</p>
                            <p class="text-[11px] text-gray-400">${esc(l.partnerEmail)}</p>
                        </td>
                        <td>
                            <p class="font-medium text-gray-800">${esc(l.city)}</p>
                            <p class="text-[11px] text-gray-400">${esc(l.locality || l.state)}</p>
                        </td>
                        <td class="font-bold text-gray-900">${formatINR(l.nightlyPrice)}<span class="text-[10px] text-gray-400 font-normal">/day</span></td>
                        <td>
                            <div class="flex items-center gap-1 font-bold text-xs text-gray-800">
                                <span>★</span> ${l.rating || '5.0'}
                                <span class="text-[10.5px] font-normal text-gray-400">(${l.reviewsCount || 0})</span>
                            </div>
                        </td>
                        <td>${statusBadge}</td>
                        <td class="text-right space-x-1 whitespace-nowrap">
                            <button type="button" onclick="PH_ADMIN.inspectListing('${esc(l.listingId)}')"
                                    class="px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer">
                                Details
                            </button>
                            ${!isActive ? `
                                <button type="button" onclick="PH_ADMIN.approveListing('${esc(l.listingId)}')"
                                        class="px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer shadow-2xs">
                                    Approve
                                </button>
                            ` : `
                                <button type="button" onclick="PH_ADMIN.rejectListing('${esc(l.listingId)}')"
                                        class="px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer">
                                    Unpublish
                                </button>
                            `}
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (e) {
            console.error('Listings load error:', e);
        }
    }

    function setListingStatusFilter(st) {
        _listingStatusFilter = st;
        document.querySelectorAll('.listing-status-btn').forEach(btn => {
            const active = btn.dataset.status === st;
            btn.className = active
                ? 'listing-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-[#F57C28] text-white shadow-xs cursor-pointer'
                : 'listing-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-white text-gray-600 hover:bg-gray-100 border border-gray-200 cursor-pointer';
        });
        loadListings();
    }

    function onListingSearch(val) {
        _listingSearch = val;
        loadListings();
    }

    async function approveListing(listingId) {
        try {
            const res = await fetch(`/api/admin/listings/${encodeURIComponent(listingId)}/approve`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message);
                loadListings();
            } else {
                alert(data.message);
            }
        } catch (e) {
            alert('Failed to approve listing.');
        }
    }

    async function rejectListing(listingId) {
        if (!confirm(`Are you sure you want to mark listing ${listingId} as Draft/Unpublished?`)) return;
        try {
            const res = await fetch(`/api/admin/listings/${encodeURIComponent(listingId)}/reject`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message);
                loadListings();
            }
        } catch (e) {
            alert('Failed to update listing.');
        }
    }

    function inspectListing(listingId) {
        const item = _listingsData.find(l => l.listingId === listingId);
        if (!item) return;

        qs('modal-listing-id').textContent = item.listingId;
        qs('modal-listing-title').textContent = item.propertyName;
        qs('modal-listing-tagline').textContent = item.title;
        qs('modal-listing-partner').textContent = `${item.partnerName} (${item.partnerEmail})`;
        qs('modal-listing-location').textContent = `${item.locality || ''}, ${item.city}, ${item.state}`;
        qs('modal-listing-price').textContent = `${formatINR(item.nightlyPrice)} / night`;
        qs('modal-listing-status').textContent = item.status;
        qs('modal-listing-image').src = item.image || '';

        let amenities = [];
        try {
            amenities = Array.isArray(item.amenities) ? item.amenities : JSON.parse(item.amenities || '[]');
        } catch (e) {
            amenities = [];
        }
        qs('modal-listing-amenities').innerHTML = amenities.length
            ? amenities.map(a => `<span class="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[11px] font-semibold">${esc(a)}</span>`).join('')
            : '<span class="text-xs text-gray-400 italic">No specific amenities listed</span>';

        qs('listing-inspect-modal').classList.remove('hidden');
    }

    // ── Module 4: Bookings Ledger ───────────────────────────
    async function loadBookings() {
        const container = qs('bookings-table-body');
        if (!container) return;
        container.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-xs text-gray-400">Loading master booking reservations ledger...</td></tr>';

        try {
            const params = new URLSearchParams();
            if (_bookingStatusFilter !== 'all') params.append('status', _bookingStatusFilter);
            if (_bookingSearch) params.append('search', _bookingSearch);

            const res = await fetch(`/api/admin/bookings?${params.toString()}`, {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            _bookingsData = data.bookings;
            qs('bookings-count-badge').textContent = `${data.bookings.length} Bookings`;

            if (data.bookings.length === 0) {
                container.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-xs text-gray-400">No booking reservations found.</td></tr>';
                return;
            }

            container.innerHTML = data.bookings.map(b => {
                const isConfirmed = b.bookingStatus === 'confirmed';
                const isCompleted = b.bookingStatus === 'completed';
                const statusBadge = isConfirmed
                    ? '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-active">Confirmed</span>'
                    : (isCompleted
                        ? '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200">Completed</span>'
                        : '<span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold badge-suspended">Cancelled</span>');

                return `
                    <tr class="hover:bg-gray-50/80 transition-colors">
                        <td>
                            <p class="font-mono font-bold text-gray-900">${esc(b.bookingId)}</p>
                            <p class="text-[10.5px] font-mono text-gray-400">${esc(b.orderId)}</p>
                        </td>
                        <td>
                            <p class="font-bold text-gray-900">${esc(b.listingName)}</p>
                            <p class="text-[11px] text-gray-400">${esc(b.propertyCity || b.listingLocation)}</p>
                        </td>
                        <td>
                            <p class="font-bold text-gray-800">${esc(b.guestName || 'Guest User')}</p>
                            <p class="text-[11px] text-gray-400">${esc(b.guestEmail)}</p>
                        </td>
                        <td>
                            <p class="font-medium text-gray-800">${esc(b.partnerName)}</p>
                            <p class="text-[11px] text-gray-400">Host Partner</p>
                        </td>
                        <td class="text-xs text-gray-700 whitespace-nowrap">
                            ${esc(b.checkIn)} &rarr; ${esc(b.checkOut)}
                            <p class="text-[10px] text-gray-400 font-semibold">${b.guestCount} Guest(s)</p>
                        </td>
                        <td class="font-bold text-gray-900 whitespace-nowrap">${formatINR(b.totalAmount)}</td>
                        <td>${statusBadge}</td>
                        <td class="text-right">
                            <button type="button" onclick="PH_ADMIN.inspectBooking('${esc(b.bookingId)}')"
                                    class="px-2.5 py-1 text-xs font-semibold text-[#F57C28] hover:bg-orange-50 rounded-lg transition-colors cursor-pointer">
                                View Order
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');
        } catch (e) {
            console.error('Bookings load error:', e);
        }
    }

    function setBookingStatusFilter(st) {
        _bookingStatusFilter = st;
        document.querySelectorAll('.booking-status-btn').forEach(btn => {
            const active = btn.dataset.status === st;
            btn.className = active
                ? 'booking-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-[#F57C28] text-white shadow-xs cursor-pointer'
                : 'booking-status-btn px-3 py-1.5 text-xs font-semibold rounded-full bg-white text-gray-600 hover:bg-gray-100 border border-gray-200 cursor-pointer';
        });
        loadBookings();
    }

    function onBookingSearch(val) {
        _bookingSearch = val;
        loadBookings();
    }

    function inspectBooking(bookingId) {
        const b = _bookingsData.find(x => x.bookingId === bookingId);
        if (!b) return;

        qs('modal-booking-id').textContent = b.bookingId;
        qs('modal-booking-order').textContent = b.orderId;
        qs('modal-booking-listing').textContent = b.listingName;
        qs('modal-booking-guest').textContent = `${b.guestName || 'Guest User'} (${b.guestEmail})`;
        qs('modal-booking-host').textContent = `${b.partnerName} (${b.partnerEmail || 'Partner'})`;
        qs('modal-booking-dates').textContent = `${b.checkIn} to ${b.checkOut} (${b.guestCount} guests)`;
        qs('modal-booking-amount').textContent = formatINR(b.totalAmount);
        qs('modal-booking-method').textContent = b.paymentMethod || 'Razorpay Online';
        qs('modal-booking-status').textContent = b.bookingStatus.toUpperCase();

        qs('booking-inspect-modal').classList.remove('hidden');
    }

    // ── Module 5: Transactions & Financial Ledger ───────────
    async function loadTransactions() {
        const container = qs('transactions-table-body');
        if (!container) return;
        container.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-xs text-gray-400">Loading master financial ledger...</td></tr>';

        try {
            const params = new URLSearchParams();
            if (_txSearch) params.append('search', _txSearch);

            const res = await fetch(`/api/admin/transactions?${params.toString()}`, {
                headers: { 'Authorization': `Bearer ${_adminToken}` }
            });
            const data = await res.json();
            if (!data.success) return;

            _transactionsData = data.transactions;
            const s = data.stats;

            qs('tx-stat-gross').textContent = formatINR(s.grossVolume);
            qs('tx-stat-fees').textContent = formatINR(s.totalFees);
            qs('tx-stat-net').textContent = formatINR(s.netDisbursed);
            qs('tx-count-badge').textContent = `${s.count} Transactions`;

            if (data.transactions.length === 0) {
                container.innerHTML = '<tr><td colspan="7" class="text-center py-12 text-xs text-gray-400">No transaction records found.</td></tr>';
                return;
            }

            container.innerHTML = data.transactions.map(t => {
                const dateStr = new Date(t.date || t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                return `
                    <tr class="hover:bg-gray-50/80 transition-colors">
                        <td class="font-mono text-gray-500 font-bold">#TX-${t.id}</td>
                        <td class="font-mono font-bold text-gray-900">${esc(t.bookingId)}</td>
                        <td class="text-gray-600">${dateStr}</td>
                        <td class="font-bold text-gray-900">${formatINR(t.grossAmount)}</td>
                        <td class="font-bold text-emerald-700">+${formatINR(t.platformFee)}</td>
                        <td class="text-gray-500 font-medium">${formatINR(t.taxWithheld || 0)}</td>
                        <td class="font-bold text-gray-800">${formatINR(t.netAmount)}</td>
                    </tr>
                `;
            }).join('');
        } catch (e) {
            console.error('Transactions load error:', e);
        }
    }

    function onTxSearch(val) {
        _txSearch = val;
        loadTransactions();
    }

    // ── Export Utility ──────────────────────────────────────
    function exportActiveLedgerCSV() {
        let headers = [];
        let rows = [];
        let filename = `PauseHour-Admin-${_activeTab}-${Date.now()}.csv`;

        if (_activeTab === 'users') {
            headers = ['ID', 'Name', 'Email', 'Phone', 'Role', 'Status', 'BookingsCount', 'ListingsCount', 'CreatedAt'];
            rows = _usersData.map(u => [u.id, u.name, u.email, u.phone, u.role, u.status, u.bookingsCount, u.listingsCount, u.createdAt]);
        } else if (_activeTab === 'listings') {
            headers = ['ListingID', 'PropertyTitle', 'PartnerOwner', 'City', 'Price', 'Rating', 'Status'];
            rows = _listingsData.map(l => [l.listingId, l.propertyName, l.partnerName, l.city, l.nightlyPrice, l.rating, l.status]);
        } else if (_activeTab === 'bookings') {
            headers = ['BookingID', 'OrderID', 'Property', 'Guest', 'GuestEmail', 'Host', 'CheckIn', 'CheckOut', 'Amount', 'Status'];
            rows = _bookingsData.map(b => [b.bookingId, b.orderId, b.listingName, b.guestName, b.guestEmail, b.partnerName, b.checkIn, b.checkOut, b.totalAmount, b.bookingStatus]);
        } else if (_activeTab === 'transactions') {
            headers = ['TransactionID', 'BookingID', 'Date', 'GrossAmount', 'PlatformCommission', 'Taxes', 'PartnerNetPayout'];
            rows = _transactionsData.map(t => [t.id, t.bookingId, t.date, t.grossAmount, t.platformFee, t.taxWithheld, t.netAmount]);
        } else {
            alert('Please switch to Users, Listings, Bookings, or Transactions to export a CSV ledger.');
            return;
        }

        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.map(field => `"${String(field || '').replace(/"/g, '""')}"`).join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // ── Logout ──────────────────────────────────────────────
    async function logout() {
        try {
            if (_adminToken) {
                await fetch('/api/admin/auth/logout', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${_adminToken}` }
                });
            }
        } catch (e) {}

        localStorage.removeItem('ph_admin_token');
        localStorage.removeItem('ph_admin_user');
        window.location.replace('./login.html');
    }

    // ── Modal Closer Helpers ────────────────────────────────
    function closeModal(id) {
        const el = qs(id);
        if (el) el.classList.add('hidden');
    }

    // Export interface
    window.PH_ADMIN = {
        init,
        switchTab,
        setUserRoleFilter,
        onUserSearch,
        inspectUser,
        toggleUserStatus,
        setListingStatusFilter,
        onListingSearch,
        approveListing,
        rejectListing,
        inspectListing,
        setBookingStatusFilter,
        onBookingSearch,
        inspectBooking,
        onTxSearch,
        exportActiveLedgerCSV,
        closeModal,
        logout
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return window.PH_ADMIN;
})();

