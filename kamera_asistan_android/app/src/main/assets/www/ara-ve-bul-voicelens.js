/**
 * VoiceLens (Kamera Asistanı) — 23. Bölüm: Ara ve Bul Modüler Köprüsü
 * VoiceLens içinden hem yazarak/sesle ürün ve mağaza karşılaştırması yapar,
 * hem de kameradan okutulan ürün/etiket metnini tek tuşla Ara ve Bul'da aratır.
 */
(function () {
    'use strict';

    function initVoiceLensAraVeBul() {
        const core = window.MikyasAraVeBul;
        const panel = document.getElementById('ara-ve-bul-panel');
        if (!core || !panel) return;

        const input = document.getElementById('vl-arabul-input');
        const btnSearch = document.getElementById('btn-vl-arabul-search');
        const btnVoice = document.getElementById('btn-vl-arabul-voice');
        const btnFromCam = document.getElementById('btn-vl-arabul-from-camera');
        const sortSel = document.getElementById('vl-arabul-sort');
        const ratingSel = document.getElementById('vl-arabul-rating');
        const accSel = document.getElementById('vl-arabul-acc');
        const statusBox = document.getElementById('vl-arabul-status');
        const listEl = document.getElementById('vl-arabul-results');
        const storesEl = document.getElementById('vl-arabul-stores');
        const btnSpeakBest = document.getElementById('btn-vl-arabul-speak-best');
        const btnSpeakCart = document.getElementById('btn-vl-arabul-speak-cart');
        const btnClearCart = document.getElementById('btn-vl-arabul-clear-cart');
        const cartInfoEl = document.getElementById('vl-arabul-cart-info');

        let lastResult = null;

        function announce(msg, forceVoice) {
            const clean = String(msg || '').trim();
            if (!clean) return;
            if (statusBox) statusBox.textContent = clean;
            if (typeof window.mikyasAnnounceAraVeBul === 'function') {
                window.mikyasAnnounceAraVeBul(clean, Boolean(forceVoice));
            }
        }

        function refreshCartBadge() {
            const sum = core.getCartSummary();
            if (cartInfoEl) {
                cartInfoEl.textContent = sum.count > 0
                    ? `${sum.count} Ürün — Toplam ${core.formatTl(sum.totalTl)}`
                    : 'Sepet Boş (0 TL)';
            }
        }

        function renderStoreGateways(links, query) {
            if (!storesEl) return;
            storesEl.innerHTML = '';
            const items = (links && links.length)
                ? links
                : core.STORES.map(s => ({ id: s.id, name: s.name, badge: s.badge, url: s.buildUrl(query || 'bilgisayar', 'price_asc') }));
            items.forEach((st) => {
                const a = document.createElement('a');
                a.href = st.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.className = 'secondary-btn';
                a.style.textDecoration = 'none';
                a.setAttribute('aria-label', `${query || 'Ürün'} için ${st.name} fiyat sıralı resmi arama sayfasını aç`);
                a.textContent = `🏪 ${st.name}`;
                storesEl.appendChild(a);
            });
        }

        async function runVlSearch(customQuery, speakAloud) {
            const q = String(customQuery !== undefined ? customQuery : (input ? input.value : '')).trim();
            if (!q) {
                announce('Lütfen aramak istediğiniz ürün adını kutuya yazın, sesle söyleyin veya kameradan ürün etiketi okutun.', true);
                if (input) input.focus();
                return;
            }
            if (input && input.value !== q) input.value = q;
            if (statusBox) statusBox.textContent = `"${q}" için mağazalar ve satıcı güvenlik puanları karşılaştırılıyor...`;

            const res = await core.searchProducts(q, {
                sortMode: sortSel ? sortSel.value : 'smart_trust',
                minRating: ratingSel ? Number(ratingSel.value) : 4.5,
                excludeAccessories: accSel ? accSel.value !== 'include' : true
            });
            lastResult = res;
            renderStoreGateways(res.storeLinks, res.query);

            if (listEl) listEl.innerHTML = '';

            const notes = [];
            if (res.eliminatedAccessories > 0) notes.push(`${res.eliminatedAccessories} kablo/kılıf aksesuarı elendi`);
            if (res.eliminatedLowRating > 0) notes.push(`${res.eliminatedLowRating} düşük puanlı satıcı gizlendi`);
            const noteStr = notes.length ? ` (${notes.join(', ')}.)` : '';

            if (!res.items.length) {
                announce(`"${res.query}" için seçili puan barajında hazır katalog kaydı yok.${noteStr} Alttaki 12 resmi mağaza düğmesinden birine dokunarak "${res.query}" ürününü doğrudan en ucuzdan sıralanmış şekilde açabilirsiniz.`, Boolean(speakAloud));
                return;
            }

            const best = res.items[0];
            const bestRating = Number(best.rating).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
            announce(`"${res.query}" için ${res.items.length} güvenilir teklif bulundu.${noteStr} En iyi teklif: ${best.store}, ${core.formatTl(best.priceTl)}, puan ${bestRating}/5, ${best.title}.`, Boolean(speakAloud));

            if (!listEl) return;
            res.items.forEach((offer, idx) => {
                const li = document.createElement('li');
                const risky = Number(offer.rating) < 4.0 || offer.priceHistoryStatus === 'fake_discount';
                li.style.cssText = `background:#0f172a; border:1px solid ${risky ? '#ef4444' : '#38bdf8'}; border-left:5px solid ${risky ? '#ef4444' : '#22c55e'}; border-radius:12px; padding:0.9rem; margin-bottom:0.75rem; list-style:none;`;

                const h3 = document.createElement('h3');
                h3.style.cssText = 'margin:0 0 0.45rem 0; font-size:1.05rem; color:#f8fafc;';
                const rStr = Number(offer.rating).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                h3.textContent = `${idx + 1}. ${offer.store} — ${core.formatTl(offer.priceTl)} (Puan: ${rStr}/5) — ${offer.title}`;
                li.appendChild(h3);

                const ul = document.createElement('ul');
                ul.style.cssText = 'margin:0 0 0.7rem 1.15rem; padding:0; color:#cbd5e1; font-size:0.94rem;';
                [
                    `Birim Fiyat: ${offer.unitPriceText || core.formatTl(offer.priceTl)}`,
                    `Satıcı Denetimi: ${offer.aiSellerAudit}`,
                    `Teslimat: ${offer.shippingText}`,
                    offer.visualDesc ? `Görsel Betimleme: ${offer.visualDesc}` : ''
                ].filter(Boolean).forEach((line) => {
                    const dLi = document.createElement('li');
                    dLi.textContent = line;
                    ul.appendChild(dLi);
                });
                li.appendChild(ul);

                const row = document.createElement('div');
                row.className = 'exam-nav-row';

                const btnAudit = document.createElement('button');
                btnAudit.type = 'button';
                btnAudit.className = 'secondary-btn';
                btnAudit.setAttribute('aria-label', `${offer.title} satıcı güvenlik ve fiyat geçmişi raporunu sesli dinle`);
                btnAudit.textContent = '🔊 Satıcı Denetimini Dinle';
                btnAudit.addEventListener('click', () => {
                    announce(core.buildSpokenAuditReport(offer), true);
                });
                row.appendChild(btnAudit);

                const btnCart = document.createElement('button');
                btnCart.type = 'button';
                btnCart.className = 'primary-btn dark-grad-btn';
                btnCart.style.background = 'linear-gradient(135deg, #16a34a, #15803d)';
                btnCart.setAttribute('aria-label', `${offer.title} (${core.formatTl(offer.priceTl)}) ürününü canlı alışveriş sepetine ekle`);
                btnCart.textContent = `🛒 Sepete Ekle (${core.formatTl(offer.priceTl)})`;
                btnCart.addEventListener('click', () => {
                    const sum = core.addToCart(offer);
                    refreshCartBadge();
                    announce(`Sepete eklendi: ${offer.title}. Sepet toplamınız ${sum.count} ürün, ${core.formatTl(sum.totalTl)}.`, true);
                });
                row.appendChild(btnCart);

                const link = document.createElement('a');
                link.href = offer.resolvedUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.className = 'primary-btn';
                link.style.textDecoration = 'none';
                link.setAttribute('aria-label', `${offer.title} ürününü ${offer.store} resmi sayfasında aç`);
                link.textContent = `🌐 ${offer.store}'da Aç`;
                row.appendChild(link);

                li.appendChild(row);
                listEl.appendChild(li);
            });
        }

        if (btnSearch) btnSearch.addEventListener('click', () => runVlSearch(undefined, true));
        if (input) {
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    runVlSearch(undefined, true);
                }
            });
        }
        [sortSel, ratingSel, accSel].forEach((s) => {
            if (s) s.addEventListener('change', () => {
                if (input && input.value.trim()) runVlSearch(undefined, true);
            });
        });

        document.querySelectorAll('[data-vl-arabul-quick]').forEach((b) => {
            b.addEventListener('click', () => {
                runVlSearch(b.getAttribute('data-vl-arabul-quick') || '', true);
            });
        });

        if (btnSpeakBest) {
            btnSpeakBest.addEventListener('click', () => {
                if (!lastResult || !lastResult.items || !lastResult.items.length) {
                    announce('Önce aramak istediğiniz ürünü yazın veya söyleyin.', true);
                    return;
                }
                announce('En uygun güvenli teklif: ' + core.buildSpokenAuditReport(lastResult.items[0]), true);
            });
        }

        if (btnSpeakCart) {
            btnSpeakCart.addEventListener('click', () => {
                announce(core.getCartSummary().spokenText, true);
            });
        }

        if (btnClearCart) {
            btnClearCart.addEventListener('click', () => {
                core.clearCart();
                refreshCartBadge();
                announce('Alışveriş sepetiniz sıfırlandı.', true);
            });
        }

        if (btnVoice) {
            btnVoice.addEventListener('click', () => {
                const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
                if (!SpeechRec) {
                    announce('Cihazınızda tarayıcı ses tanıma bulunamadı; ürün adını kutuya yazabilirsiniz.', true);
                    if (input) input.focus();
                    return;
                }
                const rec = new SpeechRec();
                rec.lang = 'tr-TR';
                rec.interimResults = false;
                btnVoice.textContent = '🎙️ Dinleniyor...';
                rec.onresult = (ev) => {
                    const txt = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
                    btnVoice.textContent = '🎤 Sesle Ürün Ara';
                    if (txt) runVlSearch(txt, true);
                };
                rec.onerror = () => {
                    btnVoice.textContent = '🎤 Sesle Ürün Ara';
                    announce('Ses algılanamadı, tekrar deneyebilirsiniz.', true);
                };
                rec.onend = () => { btnVoice.textContent = '🎤 Sesle Ürün Ara'; };
                try { rec.start(); } catch (_) { btnVoice.textContent = '🎤 Sesle Ürün Ara'; }
            });
        }

        if (btnFromCam) {
            btnFromCam.addEventListener('click', () => {
                if (typeof window.mikyasCaptureForAraVeBul === 'function') {
                    window.mikyasCaptureForAraVeBul();
                }
            });
        }

        window.runVoiceLensAraVeBulSearch = function (queryStr) {
            return runVlSearch(queryStr, true);
        };

        renderStoreGateways([], '');
        refreshCartBadge();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVoiceLensAraVeBul);
    } else {
        initVoiceLensAraVeBul();
    }
})();
