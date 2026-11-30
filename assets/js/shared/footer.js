const globalFooterHTML = `
    <footer class="bg-white border-t border-gray-200/80 pt-14 pb-10 text-gray-600 no-print">
        <div class="max-w-[1440px] mx-auto px-6 md:px-10">
            <div class="grid grid-cols-1 md:grid-cols-5 gap-10 mb-12">
                <!-- Official Brand Column -->
                <div class="md:col-span-2 space-y-4">
                    <a href="/" class="inline-block transition-opacity hover:opacity-80">
                        <img src="/assets/images/pausehour_logo.png" alt="PauseHour Logo" class="h-7 md:h-8 w-auto object-contain">
                    </a>
                    <div class="flex items-center gap-3 pt-2">
                        <a href="#" class="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:text-brand-orange hover:border-brand-orange transition-colors" title="Instagram">
                            <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                            </svg>
                        </a>
                        <a href="#" class="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:text-brand-orange hover:border-brand-orange transition-colors" title="Facebook">
                            <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.374 14.5 5 15.5 5H18V0h-3.808C10.592 0 9 1.583 9 4.615V8z" />
                            </svg>
                        </a>
                        <a href="#" class="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:text-brand-orange hover:border-brand-orange transition-colors" title="LinkedIn">
                            <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M4.98 3.5c0 1.381-1.11 2.5-2.48 2.5s-2.48-1.119-2.48-2.5c0-1.38 1.11-2.5 2.48-2.5s2.48 1.12 2.48 2.5zm.02 4.5h-5v16h5v-16zm7.982 0h-4.968v16h4.969v-8.399c0-4.67 6.029-5.052 6.029 0v8.399h4.988v-10.131c0-7.88-8.922-7.593-11.018-3.714v-2.155z" />
                            </svg>
                        </a>
                        <a href="#" class="w-9 h-9 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:text-brand-orange hover:border-brand-orange transition-colors" title="X (Twitter)">
                            <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                            </svg>
                        </a>
                    </div>
                </div>

                <!-- Links: Company -->
                <div>
                    <h5 class="font-bold text-xs text-gray-900 uppercase tracking-wider mb-4">Company</h5>
                    <ul class="space-y-2.5 text-xs">
                        <li><a href="#" class="hover:text-gray-900 transition-colors">About us</a></li>
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Careers</a></li>
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Press</a></li>
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Blog</a></li>
                    </ul>
                </div>

                <!-- Links: Support -->
                <div>
                    <h5 class="font-bold text-xs text-gray-900 uppercase tracking-wider mb-4">Support</h5>
                    <ul class="space-y-2.5 text-xs">
                        <li><a href="/pages/guest/help.html" onclick="if(window.location.pathname.includes('/partner/')){if(typeof switchTab==='function'){switchTab('support');return false;}window.location.href='/pages/partner/dashboard.html?tab=support';return false;}" class="hover:text-gray-900 transition-colors">Help Center</a></li>
                        <li><a href="javascript:void(0)" onclick="openSupportTicket()" class="font-bold text-[#F57C28] hover:text-[#e06918] transition-colors">Raise a Ticket</a></li>
                        <li><a href="/pages/guest/help.html#safety" class="hover:text-gray-900 transition-colors">Safety Information</a></li>
                        <li><a href="/pages/guest/help.html#cancellation" class="hover:text-gray-900 transition-colors">Cancellation Options</a></li>
                        <li><a href="/pages/guest/help.html#contact" class="hover:text-gray-900 transition-colors">Contact us</a></li>
                    </ul>
                </div>

                <!-- Links: Legal & Official Download Badges -->
                <div>
                    <h5 class="font-bold text-xs text-gray-900 uppercase tracking-wider mb-4">Legal</h5>
                    <ul class="space-y-2.5 text-xs mb-6">
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Terms of Service</a></li>
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Privacy Policy</a></li>
                        <li><a href="#" class="hover:text-gray-900 transition-colors">Cookie Settings</a></li>
                    </ul>
                    <h5 class="font-bold text-[11px] text-gray-900 uppercase tracking-wider mb-2.5">Get the app</h5>
                    <div class="flex items-center gap-3">
                        <a href="https://apps.apple.com/" target="_blank" rel="noopener noreferrer" class="w-12 h-12 bg-white rounded-2xl border border-gray-200/80 shadow-sm flex items-center justify-center hover:scale-110 hover:shadow-md transition-all shrink-0 p-2">
                            <img src="/assets/images/App store logo.svg" alt="App Store" class="w-full h-full object-contain">
                        </a>
                        <a href="https://play.google.com/store/apps" target="_blank" rel="noopener noreferrer" class="w-12 h-12 bg-white rounded-2xl border border-gray-200/80 shadow-sm flex items-center justify-center hover:scale-110 hover:shadow-md transition-all shrink-0 p-2">
                            <img src="/assets/images/play store logo.jpeg" alt="Google Play" class="w-full h-full object-contain rounded-lg">
                        </a>
                    </div>
                </div>
            </div>

            <div class="pt-8 border-t border-gray-100 flex justify-between items-center text-[11px] text-gray-400">
                <p>© 2026 PauseHour Hospitality. All rights reserved.</p>
                <div class="flex items-center gap-2">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>All systems operational</span>
                </div>
            </div>
        </div>
    </footer>
`;

window.openSupportTicket = function() {
    if (typeof PH_TICKETS !== 'undefined' && typeof PH_TICKETS.openCreateModal === 'function') {
        PH_TICKETS.openCreateModal();
    } else if (window.location.pathname.includes('/partner/')) {
        window.location.href = '/pages/partner/dashboard.html?tab=support';
    } else {
        window.location.href = '/pages/guest/help.html?action=new-ticket';
    }
};

class GlobalFooter extends HTMLElement {
    connectedCallback() {
        this.innerHTML = globalFooterHTML;
    }
}

customElements.define('global-footer', GlobalFooter);
