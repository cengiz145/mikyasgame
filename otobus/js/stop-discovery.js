/* ==========================================================================
   DURAK KEŞİF ALBÜMÜ VE ŞEHİR HAFIZASI SİSTEMİ (STOP DISCOVERY CODEX)
   Mikyas Simülasyon Dünyası - Şoförlük Durak Hafızası ve Keşif Sistemi
   %100 Ekran Okuyucu (NVDA) Uyumlu, Sesli Anonslu, Prim Ödüllü
   ========================================================================== */

const StopDiscovery = {
    STORAGE_KEY: 'tekulas_discovered_stops_v1',
    currentTab: 'Süleymanpaşa',

    knownStops: {
        "Süleymanpaşa": [],
        "Saray": [],
        "Velimeşe": []
    },

    escapeHtml: function (str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    initKnownStops: function () {
        if (typeof SuleymanpasaNavigasyon !== 'undefined') {
            if (Array.isArray(SuleymanpasaNavigasyon.sokaklar)) {
                this.knownStops["Süleymanpaşa"] = Array.from(new Set(SuleymanpasaNavigasyon.sokaklar.filter(s => s && s.name).map(s => String(s.name).trim())));
            } else if (SuleymanpasaNavigasyon.veritabani && SuleymanpasaNavigasyon.veritabani.mahalleler) {
                const spSet = new Set();
                Object.values(SuleymanpasaNavigasyon.veritabani.mahalleler).forEach(m => {
                    if (m && Array.isArray(m.sokaklar)) {
                        m.sokaklar.forEach(s => { if (s && s.name) spSet.add(String(s.name).trim()); });
                    }
                });
                this.knownStops["Süleymanpaşa"] = Array.from(spSet);
            }
        }
        if (typeof SarayNavigasyon !== 'undefined' && Array.isArray(SarayNavigasyon.sokaklar)) {
            this.knownStops["Saray"] = Array.from(new Set(SarayNavigasyon.sokaklar.filter(s => s && s.name).map(s => String(s.name).trim())));
        }
        if (typeof VelimeseNavigasyon !== 'undefined' && Array.isArray(VelimeseNavigasyon.sokaklar)) {
            this.knownStops["Velimeşe"] = Array.from(new Set(VelimeseNavigasyon.sokaklar.filter(s => s && s.name).map(s => String(s.name).trim())));
        }

        // Keşfedilen duraklardan (TEKULAŞ / Kariyer hatları dahil) ilgili ilçede olanları listeye dahil et
        const discovered = this.getDiscoveredData();
        Object.values(discovered).forEach(d => {
            if (d && d.district && d.name) {
                const cleanDist = String(d.district).trim();
                const cleanStop = String(d.name).trim();
                if (!this.knownStops[cleanDist]) this.knownStops[cleanDist] = [];
                if (!this.knownStops[cleanDist].includes(cleanStop)) {
                    this.knownStops[cleanDist].push(cleanStop);
                }
            }
        });
    },

    getDiscoveredData: function () {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            return data ? JSON.parse(data) : {};
        } catch (e) {
            return {};
        }
    },

    getDiscoveredStops: function () {
        return Object.keys(this.getDiscoveredData());
    },

    saveDiscoveredData: function (data) {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        } catch (e) { }
        if (typeof Game !== 'undefined' && typeof Game.saveData === 'function') {
            Game.saveData();
        }
    },

    onReachStop: function (stopName, district) {
        if (!stopName) return;
        this.initKnownStops();

        const activeDist = district || (typeof Game !== 'undefined' && Game.activeDistrict ? Game.activeDistrict : "Süleymanpaşa");
        const data = this.getDiscoveredData();
        const cleanName = stopName.trim();
        const storageKey = (data[cleanName] && (!data[cleanName].district || data[cleanName].district === activeDist))
            ? cleanName
            : (!data[cleanName] ? cleanName : `${activeDist}::${cleanName}`);

        const isNew = !data[storageKey];

        if (isNew) {
            data[storageKey] = {
                name: cleanName,
                district: activeDist,
                firstDiscoveredAt: Date.now(),
                visitCount: 1
            };
            this.saveDiscoveredData(data);
            this.initKnownStops();

            const districtKnown = this.knownStops[activeDist] || [];
            const districtDiscoveredCount = Object.values(data).filter(d => d.district === activeDist).length;
            const totalCount = districtKnown.length > 0 ? districtKnown.length : 25;

            const isEmptyTraining = !!(typeof Game !== 'undefined' && (Game.isTrainingRoute || (Game.activeRouteData && (Game.activeRouteData.isTraining || Game.activeRouteData.emptyBus))));

            // Sesli kutlama ve anons (Durak varış anonsunu kesmemek için ekran okuyucu canlı bölgesi ve görsel bildirim öncelikli)
            if (typeof audio !== 'undefined' && audio.playSuccess) {
                try { audio.playSuccess(); } catch (e) { }
            }

            const speechText = `Yeni durak keşfedildi: ${cleanName}! ${activeDist} keşfi: ${districtDiscoveredCount} / ${totalCount}.`;
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
                audio.updateNvdaLiveRegion(speechText);
            }

            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(`✨ YENİ DURAK KEŞFEDİLDİ: ${cleanName} (${districtDiscoveredCount}/${totalCount})`, "success");
            }

            // Keşif Primi (+50 ₺ ve +25 XP tecrübe; boş eğitim seferlerinde nakit verilmez)
            if (typeof Game !== 'undefined') {
                if (!isEmptyTraining && Game.addMoney) Game.addMoney(50, true);
                if (Game.addXP) Game.addXP(25, "Yeni Durak Keşfi");
            }

            // Rozet kontrolleri
            const totalDiscovered = Object.keys(data).length;
            if (totalDiscovered >= 5 && typeof DriverBadges !== 'undefined' && (DriverBadges.unlockBadge || DriverBadges.unlock)) {
                (DriverBadges.unlockBadge || DriverBadges.unlock).call(DriverBadges, 'mahalle_kasifi', true, 'Mahalle Kâşifi (5 Durak Keşfi)');
            }
            if (districtDiscoveredCount >= Math.round(totalCount * 0.8) && typeof DriverBadges !== 'undefined' && (DriverBadges.unlockBadge || DriverBadges.unlock)) {
                (DriverBadges.unlockBadge || DriverBadges.unlock).call(DriverBadges, 'hat_hakimi', true, 'Hat Hâkimi (%80 Durak Keşfi)');
            }
            if (typeof DriverBadges !== 'undefined' && typeof DriverBadges.checkBadges === 'function') {
                DriverBadges.checkBadges({});
            }
        } else {
            data[storageKey].visitCount = (data[storageKey].visitCount || 1) + 1;
            this.saveDiscoveredData(data);

            if (data[storageKey].visitCount === 3 && typeof audio !== 'undefined' && audio.speak) {
                audio.speak(`${cleanName} durağına 3. seferiniz. Hat hakimiyeti pekişti!`);
            }
        }
    },

    getStats: function (district) {
        this.initKnownStops();
        const data = this.getDiscoveredData();
        const activeDist = district || this.currentTab;
        const allKnown = this.knownStops[activeDist] || [];
        const discovered = Object.values(data).filter(d => d.district === activeDist);

        const total = Math.max(allKnown.length, 1);
        const count = discovered.length;
        const percent = Math.min(100, Math.round((count / total) * 100));

        return {
            district: activeDist,
            discoveredCount: count,
            totalCount: total,
            percent: percent,
            discoveredList: discovered,
            allKnown: allKnown
        };
    },

    renderModal: function (tabDistrict) {
        const modal = document.getElementById('stop-collection-modal');
        if (!modal) return;

        this.initKnownStops();
        if (tabDistrict) this.currentTab = tabDistrict;
        modal.classList.remove('hidden');

        const stats = this.getStats(this.currentTab);

        // Özet başlığı
        const summaryEl = document.getElementById('stop-collection-summary');
        if (summaryEl) {
            summaryEl.innerText = `📍 ${stats.district}: ${stats.discoveredCount} / ${stats.totalCount} Durak Keşfedildi (%${stats.percent} Hat Hakimiyeti)`;
        }

        // İlerleme çubuğu
        const progressFill = document.getElementById('stop-collection-progress-fill');
        if (progressFill) {
            progressFill.style.width = `${stats.percent}%`;
        }

        // Sekme butonları stili
        ['Süleymanpaşa', 'Saray', 'Velimeşe'].forEach(d => {
            const btn = document.getElementById('tab-collect-' + (d === 'Süleymanpaşa' ? 'spasa' : (d === 'Saray' ? 'saray' : 'velimese')));
            if (!btn) return;
            const isAct = (d === this.currentTab);
            btn.style.background = isAct ? 'rgba(56,189,248,0.3)' : 'rgba(255,255,255,0.06)';
            btn.style.borderColor = isAct ? '#38bdf8' : 'rgba(255,255,255,0.2)';
            btn.style.color = isAct ? '#fff' : '#94a3b8';
            btn.style.fontWeight = isAct ? 'bold' : 'normal';
        });

        // Durak listesi oluştur
        const listEl = document.getElementById('stop-collection-list');
        if (listEl) {
            listEl.innerHTML = '';
            const discoveredMap = {};
            stats.discoveredList.forEach(d => { discoveredMap[d.name] = d; });

            stats.allKnown.forEach((stopName, idx) => {
                const isDisc = !!discoveredMap[stopName];
                const info = discoveredMap[stopName];

                const li = document.createElement('li');
                li.className = 'nav-item';
                li.style.padding = '12px 14px';
                li.style.marginBottom = '8px';
                li.style.borderRadius = '8px';
                li.style.border = isDisc ? '1px solid rgba(34, 197, 94, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)';
                li.style.background = isDisc ? 'rgba(34, 197, 94, 0.12)' : 'rgba(0, 0, 0, 0.4)';
                li.style.display = 'flex';
                li.style.justifyContent = 'space-between';
                li.style.alignItems = 'center';

                const ariaTxt = isDisc
                    ? `Keşfedildi: ${stopName}. ${info.visitCount || 1} kez sefer yapıldı.`
                    : `Henüz keşfedilmedi: ${idx + 1}. durak. Sürüş esnasında keşfedin.`;
                li.setAttribute('tabindex', '0');
                li.setAttribute('aria-label', ariaTxt);

                const safeStopHtml = this.escapeHtml(stopName);
                li.innerHTML = isDisc ? `
                    <div>
                        <div style="font-weight: bold; color: #22c55e; font-size: 1.05rem;">✅ ${safeStopHtml}</div>
                        <div style="font-size: 0.85rem; color: #cbd5e1; margin-top: 3px;">🏆 ${info.visitCount || 1} kez sefer yapıldı • Hafızaya kaydedildi</div>
                    </div>
                    <span style="font-size: 0.9rem; color: #facc15; font-weight: bold;">+50 ₺ Alındı</span>
                ` : `
                    <div>
                        <div style="color: #94a3b8; font-size: 1rem;">🔒 ${idx + 1}. Keşfedilmemiş Durak</div>
                        <div style="font-size: 0.82rem; color: #64748b; margin-top: 3px;">Bu durağa henüz sefer düzenlenmedi. Sürüş sırasında keşfedin.</div>
                    </div>
                    <span style="font-size: 0.85rem; color: #64748b;">+50 ₺ Prim Bekliyor</span>
                `;

                listEl.appendChild(li);
            });
        }

        const speechNotice = `Durak Keşif Albümü açıldı. ${stats.district} bölgesinde toplam ${stats.totalCount} duraktan ${stats.discoveredCount} tanesi keşfedildi. Yüzde ${stats.percent} hat hakimiyeti. Kapatmak için Esc tuşuna basınız.`;
        if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak(speechNotice);
        }

        if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },

    closeModal: function () {
        const modal = document.getElementById('stop-collection-modal');
        if (modal) modal.classList.add('hidden');
        if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },

    init: function () {
        if (this._initialized) return;
        this._initialized = true;

        const btnOpen = document.getElementById('btn-open-stop-collection');
        if (btnOpen) {
            btnOpen.addEventListener('click', () => {
                const activeDist = (typeof Game !== 'undefined' && Game.activeDistrict) ? Game.activeDistrict : "Süleymanpaşa";
                this.renderModal(activeDist);
            });
        }

        const btnClose = document.getElementById('btn-stop-collection-close');
        if (btnClose) {
            btnClose.addEventListener('click', () => this.closeModal());
        }

        // Sekme dinleyicileri
        const tabSpasa = document.getElementById('tab-collect-spasa');
        if (tabSpasa) tabSpasa.addEventListener('click', () => this.renderModal('Süleymanpaşa'));

        const tabSaray = document.getElementById('tab-collect-saray');
        if (tabSaray) tabSaray.addEventListener('click', () => this.renderModal('Saray'));

        const tabVelimese = document.getElementById('tab-collect-velimese');
        if (tabVelimese) tabVelimese.addEventListener('click', () => this.renderModal('Velimeşe'));

        // Klavye kısayolu: [K] tuşu ile albümü açma (Metin kutularında yazı yazarken veya başka bir modal açıkken devreye girmez!)
        window.addEventListener('keydown', (e) => {
            const targetTag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
            if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT' || (e.target && e.target.isContentEditable)) {
                return;
            }
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;

            if (e.key === 'k' || e.key === 'K') {
                const titleScreen = document.getElementById('title-screen');
                const baseScreen = document.getElementById('base-selection-menu');
                const canOpenHere = (titleScreen && !titleScreen.classList.contains('hidden')) || (baseScreen && !baseScreen.classList.contains('hidden'));
                if (canOpenHere) {
                    const anyOpenModal = document.querySelector('.modal:not(.hidden), .modal-overlay:not(.hidden)');
                    if (anyOpenModal) return;
                    const modal = document.getElementById('stop-collection-modal');
                    if (modal && modal.classList.contains('hidden')) {
                        e.preventDefault();
                        const activeDist = (typeof Game !== 'undefined' && Game.activeDistrict) ? Game.activeDistrict : "Süleymanpaşa";
                        this.renderModal(activeDist);
                    }
                }
            } else if (e.key === 'Escape') {
                const modal = document.getElementById('stop-collection-modal');
                if (modal && !modal.classList.contains('hidden')) {
                    this.closeModal();
                }
            }
        });
    }
};

if (typeof window !== 'undefined') {
    window.StopDiscovery = StopDiscovery;
    document.addEventListener('DOMContentLoaded', () => {
        StopDiscovery.init();
    });
}
