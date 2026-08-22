const PH_SETTINGS = (function() {
    const API_BASE = 'http://localhost:3000/api';

    async function apiFetch(endpoint, method = 'GET', body = null) {
        const token = localStorage.getItem('auth_token') || 'mock-session-token-12345';
        const options = { 
            method, 
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            } 
        };
        if (body) options.body = JSON.stringify(body);
        
        try {
            const res = await fetch(`${API_BASE}${endpoint}`, options);
            if (res.status === 401) {
                // If unauthorized, clear token and redirect unless already on login page
                localStorage.removeItem('auth_token');
                if (!window.location.pathname.includes('login.html')) {
                    window.location.href = 'login.html';
                }
                throw new Error('Unauthorized');
            }
            return await res.json();
        } catch (e) {
            console.error('API Fetch Error:', e);
            throw e;
        }
    }

    function showToast(title, message, type='info') {
        if(window.PH_FINANCE && PH_FINANCE.showToast) {
            PH_FINANCE.showToast(title, message, type);
        } else {
            alert(`${title}: ${message}`);
        }
    }

    function getLocalProfile() {
        return JSON.parse(localStorage.getItem('pausehour_partner_profile') || '{}');
    }

    function setLocalProfile(data) {
        localStorage.setItem('pausehour_partner_profile', JSON.stringify(data));
    }

    async function loadAllSettings() {
        // 1. Load Personal Information
        try {
            const p = getLocalProfile();
            document.getElementById('set-fname').value = p.firstName || localStorage.getItem('userName') || '';
            document.getElementById('set-lname').value = p.lastName || '';
            
            const email = p.email || localStorage.getItem('userEmail') || '';
            const phone = p.phone || localStorage.getItem('userPhone') || '';
            
            document.getElementById('set-email').value = email;
            document.getElementById('set-phone').value = phone;
            
            document.getElementById('set-email-status').innerHTML = email ? '<span style="color:#059669;">✓ Verified</span>' : '';
            document.getElementById('set-phone-status').innerHTML = phone ? '<span style="color:#059669;">✓ Verified</span>' : '';
        } catch (e) {
            console.error("Error loading profile from localStorage", e);
        }

        // 2. Load Tax Information (Backend)
        try {
            const t = await apiFetch('/partner/tax-profile');
            document.getElementById('set-tax-pan').value = t.panMasked || '';
            document.getElementById('set-tax-pan-status').textContent = t.panStatus === 'VERIFIED' ? '✓ Verified' : (t.panStatus === 'PENDING' ? 'Pending verification' : '');
            document.getElementById('set-tax-gst').value = t.gstin || '';
        } catch (e) {
            console.error("Error loading tax profile", e);
        }

        // 3. Load Active Sessions
        loadActiveSessions();
    }

    async function saveProfile() {
        const fname = document.getElementById('set-fname').value;
        const lname = document.getElementById('set-lname').value;
        const email = document.getElementById('set-email').value;
        const phone = document.getElementById('set-phone').value;

        // Save to global auth state
        localStorage.setItem('userName', fname);
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userPhone', phone);

        // Save to partner profile
        const p = getLocalProfile();
        p.firstName = fname;
        p.lastName = lname;
        p.email = email;
        p.phone = phone;
        setLocalProfile(p);

        // Update UI immediately (Header)
        if (typeof initAuthUI === 'function') {
            initAuthUI();
        } else {
            const nameEl = document.getElementById('host-welcome-name');
            const initEl = document.getElementById('profile-initial');
            if (nameEl) nameEl.textContent = fname;
            if (initEl) initEl.textContent = fname.charAt(0).toUpperCase();
        }
        showToast('Success', 'Personal information updated successfully!', 'success');
    }

    async function saveTaxProfile() {
        const body = {
            pan: document.getElementById('set-tax-pan').value,
            gstin: document.getElementById('set-tax-gst').value
        };

        try {
            await apiFetch('/partner/tax-profile', 'POST', body);
            showToast('Success', 'Tax information saved successfully!', 'success');
            // Reload to get the masked PAN from backend
            loadAllSettings();
        } catch(e) {
            showToast('Error', 'Unable to save tax information.', 'error');
        }
    }

    // Modal Helpers
    function openModal(modalId) {
        document.getElementById(modalId).classList.remove('hidden');
    }

    function closeModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
        // Reset forms if applicable
        const form = document.querySelector(`#${modalId} form`);
        if (form) form.reset();
        if (modalId === 'modal-change-password') {
            document.getElementById('cp-error').classList.add('hidden');
        }
        if (modalId === 'modal-delete-account') {
            checkDeleteInput();
        }
    }

    // Security Features
    async function submitChangePassword(e) {
        e.preventDefault();
        const current = document.getElementById('cp-current').value;
        const newPass = document.getElementById('cp-new').value;
        const confirmPass = document.getElementById('cp-confirm').value;
        const errEl = document.getElementById('cp-error');

        if (newPass !== confirmPass) {
            errEl.textContent = "New passwords do not match.";
            errEl.classList.remove('hidden');
            return;
        }

        try {
            await apiFetch('/auth/change-password', 'POST', { currentPassword: current, newPassword: newPass });
            closeModal('modal-change-password');
            showToast('Success', 'Password updated successfully.', 'success');
        } catch(e) {
            errEl.textContent = "Unable to change password.";
            errEl.classList.remove('hidden');
        }
    }

    async function submitEnable2FA() {
        try {
            await apiFetch('/auth/2fa/enable', 'POST');
            closeModal('modal-enable-2fa');
            showToast('Success', 'Two-factor authentication enabled.', 'success');
            document.querySelector('#set-2fa-btn').textContent = 'Disable 2FA';
            document.querySelector('#set-2fa-btn').onclick = async () => {
                await apiFetch('/auth/2fa/disable', 'POST');
                showToast('Success', '2FA Disabled.', 'success');
                document.querySelector('#set-2fa-btn').textContent = 'Enable 2FA';
                document.querySelector('#set-2fa-btn').onclick = () => openModal('modal-enable-2fa');
            };
        } catch(e) {
            showToast('Error', 'Unable to enable 2FA.', 'error');
        }
    }

    async function loadActiveSessions() {
        const container = document.getElementById('set-active-sessions');
        if (!container) return;
        
        try {
            const res = await apiFetch('/auth/sessions');
            let html = '';
            res.sessions.forEach(s => {
                const isCurrent = s.id === res.currentSessionId;
                const date = new Date(s.lastActiveAt).toLocaleString();
                html += `
                    <div class="flex items-center gap-2 mb-1">
                        <span class="w-2 h-2 rounded-full ${isCurrent ? 'bg-green-500' : 'bg-gray-300'}"></span>
                        <p class="text-xs text-gray-700 font-medium">${s.device} / ${s.browser} • ${isCurrent ? 'Active now' : date}</p>
                    </div>
                `;
            });
            container.innerHTML = html;
        } catch(e) {
            container.innerHTML = '<p class="text-xs text-red-500">Failed to load sessions.</p>';
        }
    }

    async function submitLogoutOthers() {
        try {
            await apiFetch('/auth/sessions/logout-others', 'POST');
            closeModal('modal-logout-others');
            showToast('Success', 'Logged out of all other devices.', 'success');
            loadActiveSessions();
        } catch (e) {
            showToast('Error', 'Unable to logout other devices.', 'error');
        }
    }

    async function handleExplicitLogout() {
        try {
            await apiFetch('/auth/logout', 'POST');
        } catch(e) {}
        
        localStorage.clear();
        window.location.href = 'login.html';
    }

    // Danger Zone
    async function submitDeactivate() {
        try {
            await apiFetch('/account/deactivate', 'POST');
            closeModal('modal-deactivate-account');
            showToast('Success', 'Account deactivated. Logging out...', 'success');
            setTimeout(handleExplicitLogout, 2000);
        } catch(e) {
            showToast('Error', 'Unable to deactivate account.', 'error');
        }
    }

    function checkDeleteInput() {
        const input = document.getElementById('delete-confirm-input');
        const btn = document.getElementById('delete-submit-btn');
        if (!input || !btn) return;
        if (input.value === 'DELETE') {
            btn.disabled = false;
            btn.classList.remove('opacity-50', 'cursor-not-allowed');
        } else {
            btn.disabled = true;
            btn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    }

    async function submitDelete(e) {
        e.preventDefault();
        try {
            await apiFetch('/account', 'DELETE');
            closeModal('modal-delete-account');
            showToast('Success', 'Account permanently deleted.', 'success');
            setTimeout(handleExplicitLogout, 2000);
        } catch(e) {
            showToast('Error', 'Unable to delete account.', 'error');
        }
    }

    return {
        loadAllSettings,
        saveProfile,
        saveTaxProfile,
        openModal,
        closeModal,
        submitChangePassword,
        submitEnable2FA,
        submitLogoutOthers,
        handleExplicitLogout,
        submitDeactivate,
        checkDeleteInput,
        submitDelete
    };
})();
