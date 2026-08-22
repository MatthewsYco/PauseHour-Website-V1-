// PauseHour Property Media Management System
// A robust frontend architecture for managing dynamic rooms, photos, and videos.

window.MediaManager = {
    state: {
        sections: [
            { id: 's1', name: 'Property Overview', type: 'overview', isExpanded: true, tips: 'Upload a bright, horizontal photo that shows off your space from the outside. The first photo here will be your cover photo.' },
            { id: 's2', name: 'Living Room', type: 'living', isExpanded: true, tips: 'Show comfortable seating and natural light.' },
            { id: 's3', name: 'Bedroom 1', type: 'bedroom', isExpanded: true, tips: 'Capture the bed, windows, and overall room layout.' }
        ],
        media: [],
    },

    init() {
        this.loadState();
        this.render();
        document.addEventListener('keydown', this.handleKeydown.bind(this));
    },

    loadState() {
        const urlParams = new URLSearchParams(window.location.search);
        const currentListingId = urlParams.get('id');
        const isDraft = urlParams.get('draft') === 'true';

        let targetData = null;

        if (currentListingId !== null && !isDraft) {
            try {
                const publishedArray = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]');
                targetData = publishedArray[parseInt(currentListingId)];
            } catch(e) {}
        } else if (isDraft) {
            try {
                targetData = JSON.parse(localStorage.getItem('pausehour_partner_draft') || '{}');
            } catch(e) {}
        }

        if (targetData) {
            if (targetData.mediaState) {
                this.state = targetData.mediaState;
            } else {
                this.state = { sections: [], media: [] };
                this.migrateOnboardingPhotos(targetData.uploadedPhotos || []);
            }
        } else {
            // Fallback for standalone/empty states
            const stored = localStorage.getItem('ph_media_state');
            if (stored) {
                this.state = JSON.parse(stored);
            } else {
                this.state = { sections: [], media: [] };
                this.migrateOnboardingPhotos([]);
            }
        }
    },

    migrateOnboardingPhotos(photos) {
        this.state.sections = [];
        this.state.media = [];

        this.state.sections.push({
            id: 'c-cover',
            name: 'Cover Gallery',
            type: 'photo',
            isExpanded: true,
            tips: 'These photos are shown first to guests across PauseHour.'
        });

        this.state.sections.push({
            id: 's1',
            name: 'Property Overview',
            type: 'overview',
            isExpanded: true,
            tips: 'Showcase the main living areas and general layout.'
        });

        if (photos && photos.length > 0) {
            photos.forEach((url, i) => {
                this.state.media.push({
                    id: 'm' + Date.now() + i,
                    sectionId: 'c-cover',
                    sectionName: 'Cover Gallery',
                    type: 'photo',
                    url: url,
                    isCoverGallery: true,
                    isHeroImage: i === 0,
                    displayOrder: i,
                    uploadedAt: new Date().toISOString()
                });
            });
        }
        this.saveState();
    },

    saveState() {
        const urlParams = new URLSearchParams(window.location.search);
        const currentListingId = urlParams.get('id');
        const isDraft = urlParams.get('draft') === 'true';

        // Update global listingData if it exists
        if (typeof window.listingData !== 'undefined') {
            window.listingData.mediaState = this.state;
            // Trigger auto-save via EDITOR object
            if (typeof window.EDITOR !== 'undefined' && typeof window.EDITOR.performSave === 'function') {
                window.EDITOR.performSave();
            }
        }

        // Always ensure true backend localStorage is updated
        if (currentListingId !== null && !isDraft) {
            let publishedArray = JSON.parse(localStorage.getItem('pausehour_published_listings') || '[]');
            if (publishedArray[parseInt(currentListingId)]) {
                publishedArray[parseInt(currentListingId)].mediaState = this.state;
                localStorage.setItem('pausehour_published_listings', JSON.stringify(publishedArray));
            }
        } else if (isDraft) {
            let draft = JSON.parse(localStorage.getItem('pausehour_partner_draft') || '{}');
            draft.mediaState = this.state;
            localStorage.setItem('pausehour_partner_draft', JSON.stringify(draft));
        } else {
            // Fallback
            localStorage.setItem('ph_media_state', JSON.stringify(this.state));
        }
    },

    render() {
        const root = document.getElementById('media-manager-root');
        if (!root) return;

        let html = `
            <div class="flex justify-between items-end mb-8">
                <div>
                    <h2 class="form-title mb-1">Property Media</h2>
                    <p class="form-sub">Manage all photos and videos for your property. Drag and drop to upload.</p>
                </div>
            </div>
        `;
        
        // 1. Cover Gallery Level
        html += this.renderCoverGallery();

        // 2. Detailed Property Media Level
        html += `
            <div class="mt-14 mb-8">
                <div class="border-t border-gray-200 mb-8 relative">
                    <div class="absolute -top-[11px] left-1/2 -translate-x-1/2 bg-[#fcfcfc] px-6">
                        <span class="material-symbols-outlined text-gray-300">image</span>
                    </div>
                </div>
                <div class="flex justify-between items-end">
                    <div>
                        <h3 class="text-[20px] font-bold text-gray-900 mb-1">Detailed Property Media</h3>
                        <p class="text-[14px] text-gray-500">Organize additional photos and videos room by room so guests can explore every part of your property.</p>
                    </div>
                    <button onclick="MediaManager.openAddSectionModal()" class="bg-white border border-gray-200 hover:border-gray-900 text-gray-900 px-5 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 shadow-sm transition-colors shrink-0">
                        <span class="material-symbols-outlined text-[18px]">add</span> Add New Section
                    </button>
                </div>
            </div>
            
            <div id="media-sections-container" class="space-y-6">
        `;

        this.state.sections.forEach(section => {
            html += this.renderSection(section);
        });

        html += `</div>`;
        root.innerHTML = html;
        
        if(window.lucide) lucide.createIcons();
    },

    renderCoverGallery() {
        const coverMedia = this.state.media.filter(m => m.isCoverGallery || m.sectionId === 'c-cover').sort((a, b) => a.displayOrder - b.displayOrder);

        let html = `
            <div class="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden mb-8" id="section-c-cover"
                 ondragover="MediaManager.handleSectionDragOver(event)" ondrop="MediaManager.handleSectionDrop(event, 'c-cover')" ondragend="MediaManager.handleSectionDragEnd(event)">
                <div class="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h3 class="text-lg font-bold text-gray-900">Cover Gallery</h3>
                        <p class="text-[13px] text-gray-500 mt-0.5">These photos are shown first to guests across PauseHour.</p>
                    </div>
                    <div class="flex items-center gap-3" onclick="event.stopPropagation()">
                        <input type="file" id="upload-c-cover" multiple accept="image/*,video/*" class="hidden" onchange="MediaManager.handleUpload(event, 'c-cover')">
                        <button class="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-full text-sm font-semibold hover:border-[#F57C28] hover:text-[#F57C28] hover:bg-[#fff8f3] hover:shadow-sm transition-all flex items-center gap-1.5" onclick="document.getElementById('upload-c-cover').click()">
                            <span class="material-symbols-outlined text-[18px]">upload</span> Upload Photos
                        </button>
                        <span class="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded tracking-wide">REQUIRED</span>
                    </div>
                </div>
        `;
        
        const count = coverMedia.length;
        if (count === 0) {
            html += `
                <div class="p-10 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center bg-gray-50 transition-colors hover:border-[#F57C28] hover:bg-[#fff8f3] cursor-pointer mx-6 my-6" 
                     ondragover="MediaManager.handleDragOver(event)" ondragleave="MediaManager.handleDragLeave(event)" ondrop="MediaManager.handleDrop(event, 'c-cover')"
                     onclick="document.getElementById('upload-c-cover').click()">
                    <span class="material-symbols-outlined text-4xl text-gray-300 mb-3">add_photo_alternate</span>
                    <p class="text-sm font-semibold text-gray-900 mb-1">No cover photos yet</p>
                    <p class="text-xs text-gray-500">Drag & drop photos or click to browse</p>
                </div>
            `;
        } else {
            let gridHtml = `<div class="p-6 h-auto md:h-[45vh] md:min-h-[350px] md:max-h-[500px] grid gap-2 `;
            
            if (count === 1) {
                gridHtml += `grid-cols-1 grid-rows-1">`;
            } else if (count === 2) {
                gridHtml += `grid-cols-2 grid-rows-1">`;
            } else if (count === 3) {
                gridHtml += `grid-cols-3 grid-rows-2">`;
            } else if (count === 4) {
                gridHtml += `grid-cols-4 grid-rows-2">`;
            } else {
                gridHtml += `grid-cols-5 grid-rows-2">`; // 3 cols for Hero (60%), 2 cols for thumbs (40%)
            }

            for(let i = 0; i < Math.min(count, 5); i++) {
                const media = coverMedia[i];
                let classes = "relative group overflow-hidden bg-gray-100 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:z-10 cursor-grab ";
                let imgClasses = "w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ";
                
                if (count === 1) {
                    classes += "rounded-2xl aspect-[16/9] md:aspect-auto ";
                } else if (count === 2) {
                    if (i === 0) classes += "rounded-l-2xl aspect-[4/3] md:aspect-auto ";
                    if (i === 1) classes += "rounded-r-2xl aspect-[4/3] md:aspect-auto ";
                } else if (count === 3) {
                    if (i === 0) classes += "col-span-2 row-span-2 rounded-l-2xl aspect-[4/3] md:aspect-auto ";
                    if (i === 1) classes += "rounded-tr-2xl aspect-[4/3] md:aspect-auto ";
                    if (i === 2) classes += "rounded-br-2xl aspect-[4/3] md:aspect-auto ";
                } else if (count === 4) {
                    if (i === 0) classes += "col-span-2 row-span-2 rounded-l-2xl aspect-[4/3] md:aspect-auto ";
                    if (i === 1) classes += "col-span-2 rounded-tr-2xl aspect-[4/3] md:aspect-auto "; // Top right spans 2
                    if (i === 2) classes += "rounded-bl-none aspect-[4/3] md:aspect-auto ";
                    if (i === 3) classes += "rounded-br-2xl aspect-[4/3] md:aspect-auto ";
                } else {
                    if (i === 0) classes += "col-span-3 row-span-2 rounded-l-2xl aspect-[4/3] md:aspect-auto "; // Hero 60%
                    else if (i === 1) classes += "rounded-none aspect-[4/3] md:aspect-auto ";
                    else if (i === 2) classes += "rounded-tr-2xl aspect-[4/3] md:aspect-auto ";
                    else if (i === 3) classes += "rounded-none aspect-[4/3] md:aspect-auto ";
                    else if (i === 4) classes += "rounded-br-2xl aspect-[4/3] md:aspect-auto ";
                }

                gridHtml += `
                <div class="${classes}"
                     draggable="true" 
                     onclick="MediaManager.openLightbox('${media.id}')"
                     ondragstart="event.stopPropagation(); MediaManager.handleSortDragStart(event, '${media.id}')"
                     ondragover="event.stopPropagation(); MediaManager.handleSortDragOver(event)"
                     ondrop="event.stopPropagation(); MediaManager.handleSortDrop(event, '${media.id}')"
                     ondragend="event.stopPropagation(); MediaManager.handleSortDragEnd(event)">
                     
                    ${media.type === 'video' 
                        ? `<video src="${media.url}" class="${imgClasses}" muted playsinline></video>`
                        : `<img src="${media.url}" class="${imgClasses}">`
                    }
                    <div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none"></div>
                    
                    ${i === 0 ? `
                        <div class="absolute top-4 left-4 bg-[#F57C28] text-white text-[12px] font-bold px-3 py-1.5 rounded shadow-md flex items-center gap-1.5 z-20">
                            <span class="material-symbols-outlined text-[16px]">star</span> HERO IMAGE
                        </div>
                    ` : ''}

                    <div class="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1.5 z-20">
                        <button class="w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center text-gray-700 hover:text-red-500 shadow-sm transition-colors" onclick="event.stopPropagation(); MediaManager.deleteMedia('${media.id}')" title="Delete">
                            <span class="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                    </div>
                </div>
                `;
            }
            gridHtml += `</div>`;

            if (count > 5) {
                gridHtml += `<div class="px-6 pb-6 grid grid-cols-2 md:grid-cols-5 gap-3" id="grid-overflow-c-cover">`;
                for(let i = 5; i < count; i++) {
                    gridHtml += this.renderMediaCard(coverMedia[i], true);
                }
                gridHtml += `</div>`;
            }
            html += gridHtml;
        }
        
        html += `</div>`;
        return html;
    },

    renderSection(section) {
        const sectionMedia = this.state.media.filter(m => m.sectionId === section.id).sort((a, b) => a.displayOrder - b.displayOrder);
        const photosCount = sectionMedia.filter(m => m.type === 'photo').length;
        const videosCount = sectionMedia.filter(m => m.type === 'video').length;
        
        let headerHtml = `
            <div class="flex justify-between items-center bg-white p-5 border border-gray-200 rounded-t-2xl cursor-pointer select-none transition-colors hover:bg-gray-50" onclick="MediaManager.toggleSection('${section.id}')">
                <div class="flex items-center gap-3">
                    ${section.id !== 'c-cover' ? `<span class="material-symbols-outlined text-gray-300 cursor-grab active:cursor-grabbing hover:text-gray-500 transition-colors" title="Drag to reorder" onclick="event.stopPropagation()">drag_indicator</span>` : ''}
                    <span class="material-symbols-outlined text-gray-400 transition-transform duration-300 ${section.isExpanded ? 'rotate-180' : ''}">expand_more</span>
                    <h3 class="text-[17px] font-bold text-gray-900">${section.name}</h3>
                    <div class="flex gap-2">
                        ${photosCount > 0 ? `<span class="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-gray-200">${photosCount} Photo${photosCount>1?'s':''}</span>` : ''}
                        ${videosCount > 0 ? `<span class="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-gray-200">${videosCount} Video${videosCount>1?'s':''}</span>` : ''}
                    </div>
                </div>
                <div class="flex items-center gap-3" onclick="event.stopPropagation()">
                    <input type="file" id="upload-${section.id}" multiple accept="image/*,video/*" class="hidden" onchange="MediaManager.handleUpload(event, '${section.id}')">
                    <button class="bg-white border border-gray-200 text-gray-700 px-4 py-1.5 rounded-full text-sm font-semibold hover:border-gray-300 hover:shadow-sm transition-all flex items-center gap-1.5" onclick="event.stopPropagation(); document.getElementById('upload-${section.id}').click()">
                        <span class="material-symbols-outlined text-[18px]">upload</span> Upload
                    </button>
                    ${(section.id === 'c-cover') ? `
                    <span class="text-xs font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded">REQUIRED</span>
                    ` : `
                    <button class="text-gray-400 hover:text-red-500 transition-colors w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-50" onclick="event.stopPropagation(); MediaManager.deleteSection('${section.id}')" title="Delete Section">
                        <span class="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                    `}
                </div>
            </div>
        `;

        let bodyHtml = `<div class="bg-white border border-t-0 border-gray-200 rounded-b-2xl p-6 transition-all duration-300 ${section.isExpanded ? 'block' : 'hidden'}">`;
        
        if (section.tips) {
            bodyHtml += `
                <div class="flex items-start gap-2 bg-[#fff8f3] border border-[#fed7aa] p-3 rounded-xl mb-6">
                    <span class="material-symbols-outlined text-[#F57C28] text-[18px] mt-0.5">lightbulb</span>
                    <p class="text-[13px] text-gray-800 font-medium">${section.tips}</p>
                </div>
            `;
        }

        if (sectionMedia.length === 0) {
            // Empty state
            bodyHtml += `
                <div class="p-10 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center bg-gray-50 transition-colors hover:border-[#F57C28] hover:bg-[#fff8f3] cursor-pointer" 
                     ondragover="MediaManager.handleDragOver(event)" ondragleave="MediaManager.handleDragLeave(event)" ondrop="MediaManager.handleDrop(event, '${section.id}')"
                     onclick="document.getElementById('upload-${section.id}').click()">
                    <span class="material-symbols-outlined text-4xl text-gray-300 mb-3">add_photo_alternate</span>
                    <p class="text-sm font-semibold text-gray-900 mb-1">No media uploaded yet</p>
                    <p class="text-xs text-gray-500">Drag & drop photos or videos here, or click to browse</p>
                </div>
            `;
        } else {
            // Grid
            bodyHtml += `<div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" id="grid-${section.id}">`;
            sectionMedia.forEach(media => {
                bodyHtml += this.renderMediaCard(media);
            });
            // Add small upload zone at the end
            bodyHtml += `
                <label class="cursor-pointer flex flex-col items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl aspect-[4/3] hover:border-[#F57C28] hover:bg-[#fff8f3] transition-colors"
                     ondragover="MediaManager.handleDragOver(event)" ondragleave="MediaManager.handleDragLeave(event)" ondrop="MediaManager.handleDrop(event, '${section.id}')"
                     onclick="document.getElementById('upload-${section.id}').click()">
                    <span class="material-symbols-outlined text-gray-400 mb-2">add</span>
                    <span class="text-[13px] font-semibold text-gray-600">Add more</span>
                </label>
            `;
            bodyHtml += `</div>`;
        }

        bodyHtml += `</div>`; // end body

        return `<div class="media-section shadow-sm rounded-2xl" id="section-${section.id}" draggable="${section.id !== 'c-cover' ? 'true' : 'false'}" ondragstart="MediaManager.handleSectionDragStart(event, '${section.id}')" ondragover="MediaManager.handleSectionDragOver(event)" ondrop="MediaManager.handleSectionDrop(event, '${section.id}')" ondragend="MediaManager.handleSectionDragEnd(event)">${headerHtml}${bodyHtml}</div>`;
    },

    renderMediaCard(media, isCoverGallery = false) {
        return `
            <div class="relative group aspect-[4/3] rounded-xl overflow-hidden bg-gray-100 border border-gray-200 transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-grab"
                 draggable="true" 
                 onclick="MediaManager.openLightbox('${media.id}')"
                 ondragstart="event.stopPropagation(); MediaManager.handleSortDragStart(event, '${media.id}')"
                 ondragover="event.stopPropagation(); MediaManager.handleSortDragOver(event)"
                 ondrop="event.stopPropagation(); MediaManager.handleSortDrop(event, '${media.id}')"
                 ondragend="event.stopPropagation(); MediaManager.handleSortDragEnd(event)">
                ${media.type === 'video' 
                    ? `<video src="${media.url}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" muted playsinline></video>`
                    : `<img src="${media.url}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105">`
                }
                
                <div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none"></div>

                ${(!isCoverGallery && media.isCover) ? `
                    <div class="absolute top-2 left-2 bg-[#F57C28] text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm flex items-center gap-1">
                        <span class="material-symbols-outlined text-[12px]">done</span> COVER
                    </div>
                ` : ''}

                ${media.type === 'video' ? `
                    <div class="absolute bottom-2 left-2 bg-black/70 backdrop-blur text-white text-[11px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1.5 shadow-sm pointer-events-none">
                        <span class="material-symbols-outlined text-[14px]">play_circle</span> Video
                    </div>
                ` : ''}
                
                <div class="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1.5">
                    <button class="w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center text-gray-700 hover:text-red-500 shadow-sm transition-colors" onclick="event.stopPropagation(); MediaManager.deleteMedia('${media.id}')" title="Delete">
                        <span class="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                    ${isCoverGallery ? `
                    <button class="w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center text-gray-700 hover:text-[#F57C28] shadow-sm transition-colors" onclick="event.stopPropagation(); MediaManager.setAsHero('${media.id}')" title="Set as Hero Image">
                        <span class="material-symbols-outlined text-[16px]">star</span>
                    </button>
                    ` : `
                    <button class="w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center text-gray-700 hover:text-[#F57C28] shadow-sm transition-colors" onclick="event.stopPropagation(); MediaManager.setAsCover('${media.id}')" title="Set as Cover">
                        <span class="material-symbols-outlined text-[16px]">star</span>
                    </button>
                    `}
                </div>
            </div>
        `;
    },

    toggleSection(id) {
        const sec = this.state.sections.find(s => s.id === id);
        if (sec) {
            sec.isExpanded = !sec.isExpanded;
            this.saveState();
            this.render();
        }
    },
    
    handleUpload(event, sectionId, isCoverGallery = false) {
        const files = Array.from(event.target.files);
        if(!files.length) return;
        this.processFiles(files, sectionId, isCoverGallery);
    },
    
    handleDrop(event, sectionId, isCoverGallery = false) {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.remove('border-[#F57C28]', 'bg-[#fff8f3]');
        
        if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
            const files = Array.from(event.dataTransfer.files);
            this.processFiles(files, sectionId, isCoverGallery);
        }
    },
    
    handleDragOver(event) {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.add('border-[#F57C28]', 'bg-[#fff8f3]');
    },
    
    handleDragLeave(event) {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.classList.remove('border-[#F57C28]', 'bg-[#fff8f3]');
    },

    processFiles(files, sectionId, isCoverGallery = false) {
        // Show saving toast
        if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
            window.EDITOR.showNotification(`Uploading ${files.length} file(s)...`);
        }

        files.forEach(file => {
            const isVideo = file.type.startsWith('video/');
            const reader = new FileReader();
            
            reader.onload = async (e) => {
                const dataUrl = e.target.result;
                let warnings = [];
                
                // Image Quality Check
                if (!isVideo) {
                    warnings = await this.checkImageQuality(dataUrl);
                }

                // Determine if this should be Hero/Cover based on context
                const isFirstImage = this.state.media.filter(m => m.isCoverGallery === isCoverGallery).length === 0 && !isVideo;
                
                const sectionName = isCoverGallery ? 'Cover Gallery' : (this.state.sections.find(s => s.id === sectionId)?.name || 'Unknown');
                
                const newMedia = {
                    id: 'm' + Date.now() + Math.floor(Math.random() * 1000),
                    listingId: this.state.media[0]?.listingId || 'NEW-LISTING',
                    sectionId: sectionId,
                    sectionName: sectionName,
                    type: isVideo ? 'video' : 'photo',
                    url: dataUrl,
                    thumbnail: dataUrl, // Simplified for local demo
                    isCoverGallery: isCoverGallery,
                    isHeroImage: isCoverGallery && isFirstImage,
                    isCover: !isCoverGallery && isFirstImage, // Legacy fallback for Detailed Media
                    displayOrder: this.state.media.filter(m => m.sectionId === sectionId).length,
                    uploadedAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    caption: '',
                    altText: '',
                    createdBy: 'current-host',
                    filename: file.name
                };
                
                this.state.media.push(newMedia);
                this.saveState();
                this.render();
                
                if (warnings.length > 0) {
                    if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
                        window.EDITOR.showNotification(`Saved ${file.name}, but: ${warnings[0]}`);
                    } else {
                        alert(`Warning for ${file.name}: ${warnings[0]}`);
                    }
                } else {
                    if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
                        window.EDITOR.showNotification(`Saved ${file.name}`);
                    }
                }
            };
            
            if (file.size < 5000000) { // Limit size for localstorage to prevent blowing it up
                reader.readAsDataURL(file);
            } else {
                alert(`File ${file.name} is too large for local preview (max 5MB).`);
            }
        });
    },

    checkImageQuality(dataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const warnings = [];
                const width = img.width;
                const height = img.height;
                
                // 1. Resolution Check
                if (width < 800 || height < 600) {
                    warnings.push('Low resolution. Consider uploading higher quality.');
                }
                
                // 2. Orientation Check
                if (height > width) {
                    warnings.push('Portrait image. Landscape is preferred for properties.');
                }
                
                // 3. Brightness Check (simplified)
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                
                // Sample some pixels to check average brightness
                try {
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const data = imageData.data;
                    let r,g,b, avg;
                    let colorSum = 0;
                    
                    // Sample every 400th pixel to save CPU
                    for(let x = 0, len = data.length; x < len; x+=400) {
                        r = data[x];
                        g = data[x+1];
                        b = data[x+2];
                        avg = Math.floor((r+g+b)/3);
                        colorSum += avg;
                    }
                    
                    const brightness = Math.floor(colorSum / (data.length/400));
                    
                    if (brightness < 60) {
                        warnings.push('Image appears very dark. Guests prefer bright photos.');
                    }
                } catch(e) {
                    // Ignore canvas errors (e.g. cross-origin if dealing with external URLs)
                }

                resolve(warnings);
            };
            img.onerror = () => resolve([]);
            img.src = dataUrl;
        });
    },

    // ==========================================
    // MEDIA CRUD
    // ==========================================
    deleteMedia(id) {
        this.state.mediaToDelete = id;
        this.renderDeleteMediaModal();
    },

    cancelDeleteMedia() {
        this.state.mediaToDelete = null;
        const modal = document.getElementById('ph-delete-media-modal');
        if (modal) {
            modal.classList.add('opacity-0');
            modal.children[0].classList.add('scale-95', 'opacity-0');
            setTimeout(() => modal.remove(), 200);
        }
    },

    confirmDeleteMedia() {
        const id = this.state.mediaToDelete;
        if (!id) return;
        
        this.state.media = this.state.media.filter(m => m.id !== id);
        
        // Ensure hero image exists if cover gallery is not empty
        const coverMedia = this.state.media.filter(m => m.sectionId === 'c-cover').sort((a, b) => a.displayOrder - b.displayOrder);
        if (coverMedia.length > 0 && !coverMedia.some(m => m.isHeroImage)) {
            coverMedia[0].isHeroImage = true;
        }

        this.cancelDeleteMedia();
        this.saveState();
        this.render();
    },

    renderDeleteMediaModal() {
        const html = `
            <div id="ph-delete-media-modal" class="fixed inset-0 z-[100] bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-200" onclick="MediaManager.cancelDeleteMedia()">
                <div class="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all duration-200" onclick="event.stopPropagation()">
                    <div class="p-6 pb-5">
                        <div class="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mb-4">
                            <span class="material-symbols-outlined text-2xl">delete</span>
                        </div>
                        <h3 class="text-xl font-bold text-gray-900">Delete Media?</h3>
                    </div>
                    <div class="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
                        <button onclick="MediaManager.cancelDeleteMedia()" class="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200">
                            Cancel
                        </button>
                        <button onclick="MediaManager.confirmDeleteMedia()" class="px-5 py-2.5 text-sm font-semibold text-white bg-[#F57C28] rounded-lg hover:bg-[#E56A15] transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F57C28]/50">
                            Delete Media
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', html);
        
        setTimeout(() => {
            const modal = document.getElementById('ph-delete-media-modal');
            if (modal) {
                modal.classList.remove('opacity-0');
                modal.children[0].classList.remove('scale-95', 'opacity-0');
            }
        }, 10);
    },

    setAsCover(id) {
        const item = this.state.media.find(m => m.id === id);
        if (!item) return;
        if (item.type === 'video') {
            alert("Only photos can be set as the cover photo.");
            return;
        }

        // Unset all others
        this.state.media.forEach(m => m.isCover = false);
        item.isCover = true;
        this.saveState();
        this.render();
        
        if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
            window.EDITOR.showNotification(`Cover photo updated.`);
        }
    },
    
    setAsHero(id) {
        const item = this.state.media.find(m => m.id === id);
        if (!item || !item.isCoverGallery) return;
        if (item.type === 'video') {
            alert("Only photos can be set as the Hero image.");
            return;
        }

        // Unset all others in Cover Gallery
        this.state.media.filter(m => m.isCoverGallery).forEach(m => m.isHeroImage = false);
        item.isHeroImage = true;
        this.saveState();
        this.render();
        
        if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
            window.EDITOR.showNotification(`Hero Image updated.`);
        }
    },
    
    openAddSectionModal() {
        const modalHtml = `
            <div id="add-section-modal" class="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 backdrop-blur-sm" onclick="MediaManager.closeAddSectionModal()">
                <div class="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col" onclick="event.stopPropagation()" style="animation: phFadeInUp 0.3s ease forwards;">
                    <div class="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-white sticky top-0 z-10">
                        <div>
                            <h3 class="text-xl font-bold text-gray-900">Add New Section</h3>
                            <p class="text-sm text-gray-500 mt-1">Organize your media perfectly</p>
                        </div>
                        <button onclick="MediaManager.closeAddSectionModal()" class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition-colors">
                            <span class="material-symbols-outlined text-[20px]">close</span>
                        </button>
                    </div>
                    
                    <div class="p-6 pb-2">
                        <div class="relative mb-6">
                            <span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-[20px]">search</span>
                            <input type="text" id="section-search-input" placeholder="Search rooms (e.g. Living Room, Balcony)..." class="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-900 focus:border-[#F57C28] focus:bg-white focus:ring-2 focus:ring-[#fff8f3] outline-none transition-all placeholder-gray-400" onkeyup="MediaManager.filterSections(this.value)">
                        </div>
                        
                        <div class="max-h-[320px] overflow-y-auto custom-scrollbar pr-2 mb-4" id="section-preset-list">
                            <!-- Populated by JS -->
                        </div>
                    </div>
                        
                    <div class="p-6 pt-4 border-t border-gray-100 bg-gray-50/50">
                        <label class="block text-sm font-semibold text-gray-900 mb-2">Create Custom Section</label>
                        <div class="flex gap-3">
                            <input type="text" id="custom-section-input" placeholder="e.g. Music Room" class="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium focus:border-[#F57C28] outline-none transition-all">
                            <button onclick="MediaManager.addCustomSection()" class="bg-[#F57C28] hover:bg-[#e0691c] text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors flex items-center gap-1.5">
                                Add
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <style>
                @keyframes phFadeInUp {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            </style>
        `;
        
        let modalContainer = document.getElementById('ph-modal-container');
        if (!modalContainer) {
            modalContainer = document.createElement('div');
            modalContainer.id = 'ph-modal-container';
            document.body.appendChild(modalContainer);
        }
        modalContainer.innerHTML = modalHtml;
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
        
        // Populate predefined list
        const listContainer = document.getElementById('section-preset-list');
        const categories = [
            "Property Overview", "Exterior", "Front Entrance", "Lobby", "Reception", 
            "Living Room", "Family Room", "Dining Room", "Kitchen", "Pantry", "Utility Room", 
            "Laundry Room", "Workspace", "Office", "Study Room", "Reading Room", "TV Room", 
            "Entertainment Room", "Gaming Room", "Home Theatre", "Bar Area", "Prayer Room", 
            "Kids Room", "Baby Room", "Master Bedroom", "Bedroom 1", "Bedroom 2", "Bedroom 3", 
            "Bedroom 4", "Bedroom 5", "Master Bathroom", "Bathroom 1", "Bathroom 2", "Bathroom 3", 
            "Walk-in Closet", "Wardrobe", "Balcony", "Private Balcony", "Terrace", "Roof Top", 
            "Garden", "Backyard", "Courtyard", "Swimming Pool", "Private Pool", "Jacuzzi", "Spa", 
            "Sauna", "Gym", "Yoga Room", "BBQ Area", "Fire Pit", "Bonfire Area", "Outdoor Seating", 
            "Patio", "Deck", "Parking", "Garage", "Driveway", "Elevator", "Staircase", "Hallway", 
            "Corridor", "Store Room", "Basement", "Wine Cellar", "Pet Area", "Kids Play Area", 
            "Sports Area", "Tennis Court", "Basketball Court", "Cricket Ground", "Beach Access", 
            "Lake View", "Mountain View", "River View", "City View", "Sunset View", "Common Area", 
            "Community Pool", "Club House", "Cafe", "Restaurant", "Event Hall", "Wedding Lawn", 
            "Conference Hall", "Banquet", "Resort Activities", "Nearby Attractions", "Drone Shots", 
            "Night View", "Miscellaneous"
        ];
        
        listContainer.innerHTML = categories.map(cat => `
            <div class="section-preset-item flex justify-between items-center p-3.5 hover:bg-[#fff8f3] rounded-xl cursor-pointer border border-transparent hover:border-[#fed7aa] transition-colors mb-1.5 group" onclick="MediaManager.addPredefinedSection('${cat}')">
                <span class="text-[14px] font-semibold text-gray-700 group-hover:text-[#F57C28] transition-colors">${cat}</span>
                <span class="material-symbols-outlined text-gray-300 group-hover:text-[#F57C28] text-[20px]">add_circle</span>
            </div>
        `).join('');
        
        // Focus search automatically
        setTimeout(() => {
            const search = document.getElementById('section-search-input');
            if (search) search.focus();
        }, 50);
    },

    closeAddSectionModal() {
        const modalContainer = document.getElementById('ph-modal-container');
        if (modalContainer) modalContainer.innerHTML = '';
        document.body.style.overflow = '';
    },
    
    filterSections(query) {
        query = query.toLowerCase();
        const items = document.querySelectorAll('.section-preset-item');
        items.forEach(item => {
            const text = item.querySelector('span').innerText.toLowerCase();
            if (text.includes(query)) {
                item.style.display = 'flex';
            } else {
                item.style.display = 'none';
            }
        });
    },

    addPredefinedSection(name) {
        this.addSectionInternal(name);
        this.closeAddSectionModal();
    },
    
    addCustomSection() {
        const input = document.getElementById('custom-section-input');
        if (input && input.value.trim() !== '') {
            this.addSectionInternal(input.value.trim());
            this.closeAddSectionModal();
        }
    },
    
    addSectionInternal(name, type, tips) {
        if (!name) return;
        
        // Duplicate Protection
        if (this.state.sections.some(s => s.name.toLowerCase() === name.toLowerCase())) {
            if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
                window.EDITOR.showNotification(`Section "${name}" is already added.`, 'error');
            } else {
                alert(`Section "${name}" is already added.`);
            }
            return;
        }

        const id = 's' + Date.now();
        this.state.sections.push({
            id: id,
            name: name,
            type: type,
            isExpanded: true,
            tips: tips
        });
        this.saveState();
        this.render();
        this.closeAddSectionModal();
        
        // Scroll to new section
        setTimeout(() => {
            const el = document.getElementById('section-' + id);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    },

    // ==========================================
    // SECTION DRAG & DROP REORDERING
    // ==========================================
    handleSectionDragStart(e, id) {
        if (id === 'c-cover') {
            e.preventDefault();
            return;
        }
        this.state.draggedSectionId = id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
        
        setTimeout(() => {
            const el = document.getElementById(`section-${id}`);
            if (el) el.classList.add('opacity-40', 'scale-[0.98]', 'shadow-xl', 'rotate-1', 'z-50');
        }, 0);
    },

    handleSectionDragOver(e) {
        if (!this.state.draggedSectionId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    },

    handleSectionDrop(e, targetId) {
        e.preventDefault();
        e.stopPropagation();
        
        const draggedId = this.state.draggedSectionId;
        if (!draggedId || draggedId === targetId || targetId === 'c-cover') {
            this.state.draggedSectionId = null;
            return;
        }

        const draggedIndex = this.state.sections.findIndex(s => s.id === draggedId);
        const targetIndex = this.state.sections.findIndex(s => s.id === targetId);

        if (draggedIndex > -1 && targetIndex > -1) {
            const [draggedItem] = this.state.sections.splice(draggedIndex, 1);
            this.state.sections.splice(targetIndex, 0, draggedItem);
            
            this.saveState();
            this.render();
        }
        this.state.draggedSectionId = null;
    },

    handleSectionDragEnd(e) {
        const el = document.getElementById(`section-${this.state.draggedSectionId}`);
        if (el) el.classList.remove('opacity-40', 'scale-[0.98]', 'shadow-xl', 'rotate-1', 'z-50');
        this.state.draggedSectionId = null;
    },

    // ==========================================
    // UI INTERACTIONS
    // ==========================================
    handleKeydown(e) {
        if (this.state.sectionToDelete && e.key === 'Escape') this.cancelDelete();
        if (this.state.sectionToDelete && e.key === 'Enter') this.confirmDelete();

        if (this.state.mediaToDelete && e.key === 'Escape') this.cancelDeleteMedia();
        if (this.state.mediaToDelete && e.key === 'Enter') this.confirmDeleteMedia();

        if (!this.state.lightbox?.isOpen) return;
        if (e.key === 'Escape') this.closeLightbox();
        if (e.key === 'ArrowRight') this.lightboxNext();
        if (e.key === 'ArrowLeft') this.lightboxPrev();
    },

    deleteSection(id) {
        if (id === 'c-cover') {
            if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
                window.EDITOR.showNotification('Cover Gallery cannot be deleted.', 'error');
            }
            return;
        }
        
        this.state.sectionToDelete = id;
        this.renderDeleteModal();
    },

    cancelDelete() {
        this.state.sectionToDelete = null;
        const modal = document.getElementById('ph-delete-modal');
        if (modal) {
            modal.classList.add('opacity-0');
            modal.children[0].classList.add('scale-95', 'opacity-0');
            setTimeout(() => modal.remove(), 200);
        }
    },

    confirmDelete() {
        const id = this.state.sectionToDelete;
        if (!id) return;

        // Remove section
        const index = this.state.sections.findIndex(s => s.id === id);
        if (index > -1) {
            this.state.sections.splice(index, 1);
        }
        
        // Deep Delete: Remove all associated media
        this.state.media = this.state.media.filter(m => m.sectionId !== id);
        
        this.cancelDelete();
        this.saveState();
        this.render();

        if (window.EDITOR && typeof window.EDITOR.showNotification === 'function') {
            window.EDITOR.showNotification('Section deleted successfully', 'success');
        }
    },

    renderDeleteModal() {
        const html = `
            <div id="ph-delete-modal" class="fixed inset-0 z-[100] bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-200" onclick="MediaManager.cancelDelete()">
                <div class="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all duration-200" onclick="event.stopPropagation()">
                    <div class="p-6 pb-5">
                        <div class="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mb-4">
                            <span class="material-symbols-outlined text-2xl">delete</span>
                        </div>
                        <h3 class="text-xl font-bold text-gray-900">Delete Section?</h3>
                    </div>
                    <div class="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
                        <button onclick="MediaManager.cancelDelete()" class="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200">
                            Cancel
                        </button>
                        <button onclick="MediaManager.confirmDelete()" class="px-5 py-2.5 text-sm font-semibold text-white bg-[#F57C28] rounded-lg hover:bg-[#E56A15] transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F57C28]/50">
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', html);
        
        setTimeout(() => {
            const modal = document.getElementById('ph-delete-modal');
            if (modal) {
                modal.classList.remove('opacity-0');
                modal.children[0].classList.remove('scale-95', 'opacity-0');
            }
        }, 10);
    },

    openLightbox(mediaId) {
        const item = this.state.media.find(m => m.id === mediaId);
        if (!item) return;

        let mediaList = [];
        if (item.isCoverGallery) {
            mediaList = this.state.media.filter(m => m.isCoverGallery).sort((a, b) => a.displayOrder - b.displayOrder);
        } else {
            mediaList = this.state.media.filter(m => m.sectionId === item.sectionId).sort((a, b) => a.displayOrder - b.displayOrder);
        }

        const index = mediaList.findIndex(m => m.id === mediaId);
        
        this.state.lightbox = { isOpen: true, mediaList, currentIndex: index };
        this.renderLightbox();
    },

    closeLightbox() {
        if (this.state.lightbox) this.state.lightbox.isOpen = false;
        const el = document.getElementById('ph-lightbox');
        if (el) {
            el.classList.add('opacity-0');
            setTimeout(() => el.remove(), 200);
        }
    },

    lightboxNext() {
        if (!this.state.lightbox?.isOpen) return;
        this.state.lightbox.currentIndex = (this.state.lightbox.currentIndex + 1) % this.state.lightbox.mediaList.length;
        this.renderLightbox(true);
    },

    lightboxPrev() {
        if (!this.state.lightbox?.isOpen) return;
        this.state.lightbox.currentIndex = (this.state.lightbox.currentIndex - 1 + this.state.lightbox.mediaList.length) % this.state.lightbox.mediaList.length;
        this.renderLightbox(true);
    },

    renderLightbox(updateOnly = false) {
        const lb = this.state.lightbox;
        if (!lb || !lb.isOpen) return;

        const currentItem = lb.mediaList[lb.currentIndex];
        
        let contentHtml = '';
        if (currentItem.type === 'video') {
            contentHtml = `<video src="${currentItem.url}" class="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl transition-all duration-300" controls autoplay></video>`;
        } else {
            contentHtml = `<img src="${currentItem.url}" class="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl transition-all duration-300">`;
        }

        const headerHtml = `
            <div class="absolute top-0 left-0 right-0 p-6 flex justify-between items-center z-10 bg-gradient-to-b from-black/60 to-transparent">
                <div class="text-white">
                    <p class="text-sm font-semibold opacity-90">${currentItem.isCoverGallery ? 'Cover Gallery' : currentItem.sectionName}</p>
                    <p class="text-[11px] font-medium tracking-wide opacity-70 mt-0.5 uppercase">${lb.currentIndex + 1} OF ${lb.mediaList.length}</p>
                </div>
                <button onclick="MediaManager.closeLightbox()" class="text-white hover:text-white transition-colors w-10 h-10 flex items-center justify-center rounded-full bg-black/40 hover:bg-black/60 backdrop-blur">
                    <span class="material-symbols-outlined text-xl">close</span>
                </button>
            </div>
        `;

        const navHtml = lb.mediaList.length > 1 ? `
            <button onclick="MediaManager.lightboxPrev(); event.stopPropagation();" class="absolute left-6 top-1/2 -translate-y-1/2 text-white hover:text-[#F57C28] transition-colors w-12 h-12 flex items-center justify-center rounded-full bg-black/20 hover:bg-black/40 backdrop-blur">
                <span class="material-symbols-outlined text-3xl">chevron_left</span>
            </button>
            <button onclick="MediaManager.lightboxNext(); event.stopPropagation();" class="absolute right-6 top-1/2 -translate-y-1/2 text-white hover:text-[#F57C28] transition-colors w-12 h-12 flex items-center justify-center rounded-full bg-black/20 hover:bg-black/40 backdrop-blur">
                <span class="material-symbols-outlined text-3xl">chevron_right</span>
            </button>
        ` : '';

        if (updateOnly) {
            const container = document.getElementById('lightbox-content-container');
            if (container) container.innerHTML = contentHtml;
            const header = document.getElementById('lightbox-header-container');
            if (header) header.innerHTML = headerHtml;
            return;
        }

        const html = `
            <div id="ph-lightbox" class="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex items-center justify-center transition-opacity duration-300 select-none" onclick="MediaManager.closeLightbox()">
                <div id="lightbox-header-container" class="contents" onclick="event.stopPropagation()">${headerHtml}</div>
                ${navHtml}
                <div id="lightbox-content-container" class="max-w-[90vw] max-h-[90vh] flex items-center justify-center p-8" onclick="event.stopPropagation()">
                    ${contentHtml}
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', html);
    },

};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Only init if we are on a page with media-manager-root
    if (document.getElementById('media-manager-root')) {
        MediaManager.init();
    }
});
