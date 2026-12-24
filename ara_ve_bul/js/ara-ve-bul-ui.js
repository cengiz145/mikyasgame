/**
 * Mikyas Studio — Ara ve Bul Bağımsız Web Arayüzü Kontrolcüsü (NVDA / TalkBack Tam Uyumlu)
 */
(function () {
    'use strict';

    const core = window.MikyasAraVeBul;
    if (!core) return;

    const dom = {
        form: document.getElementById('search-form'),
        input: document.getElementById('product-search-input'),
        btnVoice: document.getElementById('btn-voice-query'),
        btnToggleTts: document.getElementById('btn-toggle-tts'),
        sortSelect: document.getElementById('sort-mode-select'),
        minRatingSelect: document.getElementById('min-rating-select'),
        accFilterSelect: document.getElementById('accessory-filter-select'),
        statusBanner: document.getElementById('search-status-banner'),
        resultsHeading: document.getElementById('results-heading'),
        offersList: document.getElementById('offers-list'),
        gatewayList: document.getElementById('store-gateway-list'),
        btnSpeakBest: document.getElementById('btn-speak-best-offer'),
        btnStopAudio: document.getElementById('btn-stop-audio'),
        cartBanner: document.getElementById('cart-summary-banner'),
        cartList: document.getElementById('cart-items-list'),
        btnSpeakCart: document.getElementById('btn-speak-cart'),
        btnClearCart: document.getElementById('btn-clear-cart'),
        apiKeyInput: document.getElementById('gemini-api-key-input'),
        btnSaveApiKey: document.getElementById('btn-save-api-key'),
        srPolite: document.getElementById('sr-live-polite'),
        srAssertive: document.getElementById('sr-live-assertive')
    };

    let autoTtsEnabled = false; // NVDA ile üst üste binmemesi için varsayılan kapalı; isteğe bağlı düğmelerde konuşur
    let latestSearchResult = null;

    function stopSpeech() {
        try {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        } catch (_) {}
    }

    function speakText(text, forceSpeech) {
        const clean = String(text || '').trim();
        if (!clean) return;
        if (dom.srPolite) {
            dom.srPolite.textContent = '';
            setTimeout(() => {
                if (dom.srPolite) dom.srPolite.textContent = clean;
            }, 35);
        }
        if (!forceSpeech && !autoTtsEnabled) return;
        try {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(clean);
                u.lang = 'tr-TR';
                u.rate = 1.05;
                window.speechSynthesis.speak(u);
            }
        } catch (_) {}
    }

    function renderGatewayLinks(links, query) {
        if (!dom.gatewayList) return;
        dom.gatewayList.innerHTML = '';
        const list = (links && links.length)
            ? links
            : core.STORES.map(s => ({ id: s.id, name: s.name, badge: s.badge, url: s.buildUrl(query || 'bilgisayar', 'price_asc') }));
        list.forEach((st) => {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = st.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'btn';
            a.style.width = '100%';
            a.style.justifyContent = 'flex-start';
            const qLabel = query ? `"${query}" ürününü ` : '';
            a.setAttribute('aria-label', `${qLabel}${st.name} mağazasında fiyat sıralı olarak yeni sekmede aç (${st.badge})`);
            a.textContent = `🏪 ${st.name} (${st.badge})`;
            li.appendChild(a);
            dom.gatewayList.appendChild(li);
        });
    }

    function renderCart() {
        const summary = core.getCartSummary();
        if (dom.cartBanner) {
            dom.cartBanner.textContent = summary.count > 0
                ? `Sepetinizde ${summary.count} ürün kayıtlı. Genel Toplam: ${core.formatTl(summary.totalTl)}.`
                : 'Alışveriş sepetiniz şu an boş.';
        }
        if (!dom.cartList) return;
        dom.cartList.innerHTML = '';
        summary.items.forEach((item, idx) => {
            const li = document.createElement('li');
            li.className = 'offer-card';
            const h3 = document.createElement('h3');
            h3.textContent = `${idx + 1}. ${item.title} — ${core.formatTl(item.priceTl)} (${item.store})`;
            li.appendChild(h3);

            const actions = document.createElement('div');
            actions.className = 'offer-actions';

            if (item.url) {
                const openLink = document.createElement('a');
                openLink.href = item.url;
                openLink.target = '_blank';
                openLink.rel = 'noopener noreferrer';
                openLink.className = 'btn btn-primary';
                openLink.setAttribute('aria-label', `${item.title} ürününü ${item.store} resmi sayfasında aç`);
                openLink.textContent = '🌐 Mağazada Aç';
                actions.appendChild(openLink);
            }

            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.className = 'btn btn-danger';
            rmBtn.setAttribute('aria-label', `${item.title} ürününü sepetten çıkar`);
            rmBtn.textContent = '🗑️ Sepetten Çıkar';
            rmBtn.addEventListener('click', () => {
                const updated = core.removeFromCart(item.uid);
                renderCart();
                speakText(`${item.title} sepetten çıkarıldı. Yeni sepet toplamı ${core.formatTl(updated.totalTl)}.`, false);
            });
            actions.appendChild(rmBtn);

            li.appendChild(actions);
            dom.cartList.appendChild(li);
        });
    }

    function renderOffers(result) {
        latestSearchResult = result;
        if (!dom.offersList) return;
        dom.offersList.innerHTML = '';
        renderGatewayLinks(result.storeLinks, result.query);

        const elimParts = [];
        if (result.eliminatedAccessories > 0) {
            elimParts.push(`${result.eliminatedAccessories} alakasız kablo veya kılıf aksesuarı otomatik elendi`);
        }
        if (result.eliminatedLowRating > 0) {
            elimParts.push(`${result.eliminatedLowRating} düşük puanlı riskli satıcı güvenlik barajıyla gizlendi`);
        }
        const elimNote = elimParts.length ? ` (${elimParts.join(', ')}.)` : '';

        if (!result.items.length) {
            const msg = `"${result.query}" için seçili puan barajında hazır katalog kaydı bulunamadı${elimNote} Hemen aşağıdaki 12 resmi mağaza bağlantısından herhangi birine Enter tuşuyla basarak "${result.query}" ürününü doğrudan en ucuzdan sıralanmış şekilde açabilirsiniz.`;
            if (dom.statusBanner) dom.statusBanner.textContent = msg;
            speakText(msg, false);
            return;
        }

        const best = result.items[0];
        const summaryText = `"${result.query}" araması için ${result.items.length} güvenilir teklif listelendi.${elimNote} İlk sıradaki teklif: ${best.store} mağazasında ${core.formatTl(best.priceTl)}, mağaza puanı 5 üzerinden ${best.rating.toLocaleString('tr-TR')}, ${best.title}. NVDA ile H harfine basarak teklif başlıkları arasında gezebilirsiniz.`;
        if (dom.statusBanner) dom.statusBanner.textContent = summaryText;
        speakText(summaryText, false);

        result.items.forEach((offer, idx) => {
            const li = document.createElement('li');
            const isRisky = Number(offer.rating) < 4.0 || offer.priceHistoryStatus === 'fake_discount';
            li.className = 'offer-card ' + (isRisky ? 'risky-seller' : 'high-trust');

            const h3 = document.createElement('h3');
            const ratingLabel = Number(offer.rating).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
            h3.textContent = `${idx + 1}. ${offer.store} — ${core.formatTl(offer.priceTl)} (Puan: ${ratingLabel}/5) — ${offer.title}`;
            li.appendChild(h3);

            const ul = document.createElement('ul');
            ul.className = 'offer-details';

            const bullets = [
                `Fiyat ve Birim Hesabı: ${core.formatTl(offer.priceTl)} (${offer.unitPriceText || offer.unitLabel})`,
                `Mağaza ve Satıcı Puanı: ${offer.store} / ${offer.seller || offer.store} — 5 üzerinden ${ratingLabel} puan (${offer.reviewCount || 0} yorum)`,
                `Son 30 Gün Fiyat Geçmişi: ${
                    offer.priceHistoryStatus === 'real_discount'
                        ? 'Gerçek İndirim — Önceki fiyat ' + core.formatTl(offer.prev30DayMinTl)
                        : (offer.priceHistoryStatus === 'fake_discount'
                            ? 'DİKKAT Şişirilmiş Fiyat — Geçen hafta ' + core.formatTl(offer.prev30DayMinTl) + ' seviyesindeydi!'
                            : 'Normal piyasa fiyatı (' + core.formatTl(offer.prev30DayMinTl) + ')')
                }`,
                `Yapay Zeka Satıcı ve Yorum Müfettişi: ${offer.aiSellerAudit}`,
                `Teslimat ve Kutu Bilgisi: ${offer.shippingText}`
            ];
            if (offer.visualDesc) {
                bullets.push(`Görsel Kutu ve Ürün Betimlemesi: ${offer.visualDesc}`);
            }

            bullets.forEach((bText) => {
                const detailLi = document.createElement('li');
                detailLi.textContent = bText;
                ul.appendChild(detailLi);
            });
            li.appendChild(ul);

            const actions = document.createElement('div');
            actions.className = 'offer-actions';

            const auditBtn = document.createElement('button');
            auditBtn.type = 'button';
            auditBtn.className = 'btn btn-amber';
            auditBtn.setAttribute('aria-label', `${idx + 1}. teklif olan ${offer.title} için tam yapay zeka satıcı ve fiyat raporunu sesli dinle`);
            auditBtn.textContent = '🔊 Satıcı Denetimini Dinle';
            auditBtn.addEventListener('click', () => {
                speakText(core.buildSpokenAuditReport(offer), true);
            });
            actions.appendChild(auditBtn);

            const addCartBtn = document.createElement('button');
            addCartBtn.type = 'button';
            addCartBtn.className = 'btn btn-success';
            addCartBtn.setAttribute('aria-label', `${offer.title} (${core.formatTl(offer.priceTl)}) ürününü canlı alışveriş sepetime ekle`);
            addCartBtn.textContent = `🛒 Sepete Ekle (${core.formatTl(offer.priceTl)})`;
            addCartBtn.addEventListener('click', () => {
                const cartSum = core.addToCart(offer);
                renderCart();
                speakText(`Sepete eklendi: ${offer.title}, ${core.formatTl(offer.priceTl)}. Sepette ${cartSum.count} ürün var, genel toplam ${core.formatTl(cartSum.totalTl)}.`, false);
            });
            actions.appendChild(addCartBtn);

            const storeLink = document.createElement('a');
            storeLink.href = offer.resolvedUrl;
            storeLink.target = '_blank';
            storeLink.rel = 'noopener noreferrer';
            storeLink.className = 'btn btn-primary';
            storeLink.setAttribute('aria-label', `${offer.title} ürününü ${offer.store} resmi sayfasında yeni sekmede aç`);
            storeLink.textContent = `🌐 ${offer.store} Sayfasına Git`;
            actions.appendChild(storeLink);

            li.appendChild(actions);
            dom.offersList.appendChild(li);
        });
    }

    async function executeSearch(customQuery) {
        const q = String(customQuery !== undefined ? customQuery : (dom.input ? dom.input.value : '')).trim();
        if (!q) {
            speakText('Lütfen aramak istediğiniz ürünün adını yazın veya Sesle Söyle düğmesine basın.', false);
            if (dom.input) dom.input.focus();
            return;
        }
        if (dom.input && dom.input.value !== q) dom.input.value = q;
        if (dom.statusBanner) {
            dom.statusBanner.textContent = `"${q}" için mağazalar, birim fiyatlar ve satıcı güvenlik puanları taranıyor...`;
        }
        const res = await core.searchProducts(q, {
            sortMode: dom.sortSelect ? dom.sortSelect.value : 'smart_trust',
            minRating: dom.minRatingSelect ? Number(dom.minRatingSelect.value) : 4.5,
            excludeAccessories: dom.accFilterSelect ? dom.accFilterSelect.value !== 'include' : true
        });
        renderOffers(res);
    }

    if (dom.form) {
        dom.form.addEventListener('submit', (e) => {
            e.preventDefault();
            executeSearch();
        });
    }

    [dom.sortSelect, dom.minRatingSelect, dom.accFilterSelect].forEach((sel) => {
        if (sel) {
            sel.addEventListener('change', () => {
                if (dom.input && dom.input.value.trim()) {
                    executeSearch();
                }
            });
        }
    });

    document.querySelectorAll('[data-quick-query]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const q = btn.getAttribute('data-quick-query') || '';
            executeSearch(q);
        });
    });

    if (dom.btnToggleTts) {
        dom.btnToggleTts.addEventListener('click', () => {
            autoTtsEnabled = !autoTtsEnabled;
            dom.btnToggleTts.setAttribute('aria-pressed', autoTtsEnabled ? 'true' : 'false');
            dom.btnToggleTts.textContent = autoTtsEnabled
                ? '🔊 Oto Spiker: Açık'
                : '🔊 Oto Spiker: Kapalı (NVDA Uyumlu)';
            dom.btnToggleTts.setAttribute(
                'aria-label',
                autoTtsEnabled
                    ? 'Otomatik Sesli Spikeri Aç veya Kapat — Şu An: Açık'
                    : 'Otomatik Sesli Spikeri Aç veya Kapat — Şu An: Kapalı (NVDA Ekran Okuyucu Öncelikli)'
            );
            if (!autoTtsEnabled) stopSpeech();
            else speakText('Otomatik sesli spiker açıldı.', true);
        });
    }

    if (dom.btnSpeakBest) {
        dom.btnSpeakBest.addEventListener('click', () => {
            if (!latestSearchResult || !latestSearchResult.items || !latestSearchResult.items.length) {
                speakText('Henüz listelenmiş bir ürün teklifi yok. Önce yukarıdan bir ürün aratın.', true);
                return;
            }
            speakText('En uygun güvenli teklif özeti: ' + core.buildSpokenAuditReport(latestSearchResult.items[0]), true);
        });
    }

    if (dom.btnStopAudio) {
        dom.btnStopAudio.addEventListener('click', stopSpeech);
    }

    if (dom.btnSpeakCart) {
        dom.btnSpeakCart.addEventListener('click', () => {
            speakText(core.getCartSummary().spokenText, true);
        });
    }

    if (dom.btnClearCart) {
        dom.btnClearCart.addEventListener('click', () => {
            core.clearCart();
            renderCart();
            speakText('Alışveriş sepetiniz tamamen temizlendi.', false);
        });
    }

    if (dom.apiKeyInput) {
        dom.apiKeyInput.value = core.getSavedGeminiKey();
    }
    if (dom.btnSaveApiKey) {
        dom.btnSaveApiKey.addEventListener('click', () => {
            const val = dom.apiKeyInput ? dom.apiKeyInput.value.trim() : '';
            core.setSavedGeminiKey(val);
            speakText(val ? 'Gemini canlı Google arama anahtarı cihazınıza kaydedildi.' : 'Anahtar temizlendi, yerleşik hızlı katalog ve 12 mağaza geçidi aktif.', true);
        });
    }

    if (dom.btnVoice) {
        dom.btnVoice.addEventListener('click', () => {
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
                speakText('Tarayıcınız sesle yazdırmayı desteklemiyor; arama kutusuna klavyeyle yazabilirsiniz.', true);
                if (dom.input) dom.input.focus();
                return;
            }
            stopSpeech();
            const rec = new SpeechRec();
            rec.lang = 'tr-TR';
            rec.interimResults = false;
            rec.maxAlternatives = 1;
            dom.btnVoice.textContent = '🎙️ Dinleniyor...';
            rec.onresult = (ev) => {
                const transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
                dom.btnVoice.textContent = '🎤 Sesle Söyle';
                if (transcript) executeSearch(transcript);
            };
            rec.onerror = () => {
                dom.btnVoice.textContent = '🎤 Sesle Söyle';
                speakText('Ses algılanamadı, tekrar deneyebilir veya arama kutusuna yazabilirsiniz.', false);
            };
            rec.onend = () => {
                dom.btnVoice.textContent = '🎤 Sesle Söyle';
            };
            try { rec.start(); } catch (_) { dom.btnVoice.textContent = '🎤 Sesle Söyle'; }
        });
    }

    // NVDA & Klavye Kısayolları
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            stopSpeech();
            return;
        }
        if (e.altKey) {
            const k = e.key.toLowerCase();
            if (k === 'a') {
                e.preventDefault();
                if (dom.input) { dom.input.focus(); dom.input.select(); }
            } else if (k === '1' && dom.sortSelect) {
                e.preventDefault();
                dom.sortSelect.value = 'price_asc';
                executeSearch();
            } else if (k === '2' && dom.sortSelect) {
                e.preventDefault();
                dom.sortSelect.value = 'price_desc';
                executeSearch();
            } else if (k === '3' && dom.sortSelect) {
                e.preventDefault();
                dom.sortSelect.value = 'rating_desc';
                executeSearch();
            } else if (k === '4' && dom.sortSelect) {
                e.preventDefault();
                dom.sortSelect.value = 'smart_trust';
                executeSearch();
            } else if (k === 'o' && dom.btnSpeakBest) {
                e.preventDefault();
                dom.btnSpeakBest.click();
            } else if (k === 's' && dom.btnSpeakCart) {
                e.preventDefault();
                dom.btnSpeakCart.click();
            }
        }
    });

    // URL ?q=... parametresi ile doğrudan arama desteği (VoiceLens'ten gelen ürün aktarımları için)
    renderGatewayLinks([], '');
    renderCart();
    try {
        const params = new URLSearchParams(window.location.search);
        const initialQ = params.get('q');
        if (initialQ && initialQ.trim()) {
            executeSearch(initialQ.trim());
        }
    } catch (_) {}
})();
