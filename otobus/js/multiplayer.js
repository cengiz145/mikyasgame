/**
 * multiplayer.js - Canlı Çok Oyunculu Kaptan Ağı, Konvoy & Telsiz Sistemi (Kanal 19)
 * Firebase Realtime Database üzerinden çalışan, tam erişilebilir canlı karşılaşma motoru.
 * Geliştirici: Ümit Ekrem Mikyas
 */

(function () {
    'use strict';

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normTr(str) {
        return String(str ?? '')
            .replace(/İ/g, 'i')
            .replace(/I/g, 'ı')
            .toLowerCase()
            .trim();
    }

    function safeGetStorage(key) {
        try {
            if (typeof localStorage !== 'undefined' && localStorage) {
                return localStorage.getItem(key);
            }
        } catch (e) {}
        return null;
    }

    function safeSetStorage(key, val) {
        try {
            if (typeof localStorage !== 'undefined' && localStorage) {
                localStorage.setItem(key, val);
            }
        } catch (e) {}
    }

    const Multiplayer = {
        isOnline: false,
        _initialized: false,
        driverId: null,
        profile: {
            name: "Kaptan",
            plate: "59 TKL 183",
            company: "Tekirdağ Seyahat",
            bus: "Mercedes Travego 15 SHD"
        },
        otherDrivers: {},
        lastSyncTimestamp: 0,
        syncTimer: null,
        proximityAnnounceCooldown: {},
        lastHornCooldown: 0,
        myRef: null,

        refreshProfileFromState: function () {
            if (typeof window !== 'undefined' && typeof window.getDriverPoliceIdentity === 'function') {
                const id = window.getDriverPoliceIdentity();
                if (id && id.driverName) this.profile.name = id.driverName;
                if (id && id.plate) this.profile.plate = id.plate;
            } else {
                const savedUsername = (typeof Game !== 'undefined' && Game.username) ? Game.username : safeGetStorage('otobusUsername');
                if (savedUsername && String(savedUsername).trim()) {
                    this.profile.name = String(savedUsername).trim();
                }
                const savedPlate = safeGetStorage('otobusPlate');
                if (savedPlate && String(savedPlate).trim()) {
                    this.profile.plate = String(savedPlate).trim();
                }
            }
            if (typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.companyName) {
                this.profile.company = CompanySystem.data.companyName;
            } else {
                const savedCompany = safeGetStorage('otobusCompany');
                if (savedCompany && String(savedCompany).trim()) {
                    this.profile.company = String(savedCompany).trim();
                }
            }
        },

        init: function () {
            if (this.isOnline) return;
            try {
                if (!this._domInitialized) {
                    this._domInitialized = true;
                    // 1. Oyuncu Kimliği ve Profil Yükleme
                    this.driverId = safeGetStorage('otobusDriverId');
                    if (!this.driverId) {
                        this.driverId = 'drv_' + Math.random().toString(36).slice(2, 11) + '_' + Date.now();
                        safeSetStorage('otobusDriverId', this.driverId);
                    }

                    const savedUsername = safeGetStorage('otobusUsername');
                    if (savedUsername && savedUsername.trim()) {
                        this.profile.name = savedUsername.trim();
                    } else {
                        this.profile.name = "Kaptan " + (Math.floor(10 + Math.random() * 90));
                    }

                    const savedPlate = safeGetStorage('otobusPlate');
                    if (savedPlate && savedPlate.trim()) {
                        this.profile.plate = savedPlate.trim();
                    } else {
                        this.profile.plate = "59 TEK " + (Math.floor(100 + Math.random() * 900));
                        safeSetStorage('otobusPlate', this.profile.plate);
                    }

                    const savedCompany = safeGetStorage('otobusCompany');
                    if (savedCompany && savedCompany.trim()) {
                        this.profile.company = savedCompany.trim();
                    }
                    this.refreshProfileFromState();

                    // Modal bileşenini her durumda (çevrimdışı da dahil) hazırla
                    if (typeof document !== 'undefined' && document.body) {
                        this.injectModals();
                    }
                }

                // 2. Firebase Veritabanı Kontrolü
                if (!window.db || typeof firebase === 'undefined') {
                    console.log("[Multiplayer] Çevrimdışı mod: Firebase bağlantısı henüz yok, yerel radar aktif.");
                    this.updateHudBadge(1);
                    if (!this._onlineReconnectBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                        this._onlineReconnectBound = true;
                        window.addEventListener('online', () => {
                            setTimeout(() => this.init(), 800);
                        });
                    }
                    return;
                }

                this.isOnline = true;
                this.myRef = window.db.ref('online_drivers/' + this.driverId);

                // Oyundan çıkıldığında veya sekme kapandığında otomatik sil
                this.myRef.onDisconnect().remove();

                window.addEventListener('beforeunload', () => {
                    if (this.myRef) this.myRef.remove();
                });

                // 3. Çevrimiçi Kaptanları Dinle
                const driversRef = window.db.ref('online_drivers');
                driversRef.on('value', (snapshot) => {
                    const data = snapshot.val() || {};
                    const now = Date.now();
                    const active = {};

                    Object.keys(data).forEach(id => {
                        if (id !== this.driverId) {
                            const d = data[id];
                            // Son 25 saniye içinde aktif olanları kabul et
                            if (d && d.lastSeen && (now - d.lastSeen < 25000)) {
                                active[id] = d;
                            }
                        }
                    });

                    this.otherDrivers = active;
                    const totalOnline = Object.keys(active).length + 1; // Biz + diğerleri
                    this.updateHudBadge(totalOnline);
                });

                // 4. Canlı Korna ve Selektör Olaylarını Dinle
                const eventsRef = window.db.ref('driver_events');
                eventsRef.limitToLast(5).on('child_added', (snapshot) => {
                    const ev = snapshot.val();
                    if (!ev || ev.driverId === this.driverId) return;

                    const now = Date.now();
                    if (ev.timestamp && (now - ev.timestamp < 3500)) {
                        this.handleRemoteEvent(ev);
                    }
                });

                // 5. Canlı Telsiz Mesajlarını Dinle (Kanal 19)
                const radioRef = window.db.ref('radio_chatter');
                radioRef.limitToLast(1).on('child_added', (snapshot) => {
                    const msg = snapshot.val();
                    if (!msg || msg.driverId === this.driverId) return;

                    const now = Date.now();
                    if (msg.timestamp && (now - msg.timestamp < 4500)) {
                        this.handleRemoteRadio(msg);
                    }
                });

                // 6. Düzenli Kalp Atışı (Adaptif Kota Korumalı Heartbeat)
                this.syncTimer = setInterval(() => {
                    const isDriving = (typeof Game !== 'undefined' && Game.isDriving);
                    const speed = (typeof Game !== 'undefined') ? (Game.speed || 0) : 0;
                    // Araç dururken veya menüdeyken gereksiz Firebase yazmasını frenle
                    if (!isDriving) {
                        const now = Date.now();
                        if (!this._lastIdleSync || now - this._lastIdleSync >= 8000) {
                            this._lastIdleSync = now;
                            this.syncMyState();
                        }
                    } else {
                        this.syncMyState();
                    }
                }, 2500);

                // İlk eşitlemeyi hemen yap
                this.syncMyState();
                console.log("[Multiplayer] Canlı Kaptan Ağı hazır. Kaptan:", this.profile.name, "Plaka:", this.profile.plate);

                // Modal bileşenini DOM'a bağla
                this.injectModals();

            } catch (err) {
                console.warn("[Multiplayer] Başlatma uyarısı:", err);
            }
        },

        // Kendi konum ve sürüş bilgilerimizi buluta gönder
        syncMyState: function () {
            if (!this.isOnline || !this.myRef) return;

            try {
                this.refreshProfileFromState();
                const currentBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
                const busName = currentBus ? currentBus.name : this.profile.bus;
                const isDriving = typeof Game !== 'undefined' ? !!Game.isDriving : false;
                const currentCity = typeof Game !== 'undefined' ? (Game.currentCity || "Tekirdağ") : "Tekirdağ";
                const currentDistrict = typeof Game !== 'undefined' ? (Game.activeDistrict || "Süleymanpaşa") : "Süleymanpaşa";
                const activeRouteId = typeof Game !== 'undefined' ? (Game.activeRouteId || "") : "";
                const routeName = (typeof Game !== 'undefined' && Game.activeRouteData) ? Game.activeRouteData.name : "Garaj";
                const speed = typeof Game !== 'undefined' ? Math.round(Game.speed || 0) : 0;
                const totalDist = typeof Game !== 'undefined' ? Math.round(Game.totalDistanceCovered || 0) : 0;
                const remDist = typeof Game !== 'undefined' ? Math.round(Game.currentDistanceToNext || 0) : 0;
                const lane = typeof Game !== 'undefined' ? (Math.round(Game.lanePosition || 50)) : 50;

                const payload = {
                    id: this.driverId,
                    name: this.profile.name,
                    plate: this.profile.plate,
                    company: this.profile.company,
                    bus: busName,
                    city: currentCity,
                    district: currentDistrict,
                    routeId: activeRouteId,
                    routeName: routeName,
                    speed: speed,
                    totalDist: totalDist,
                    remDist: remDist,
                    lane: lane,
                    isDriving: isDriving,
                    lastSeen: firebase.database.ServerValue.TIMESTAMP
                };

                this.myRef.set(payload);

                // Yakınlık ve karşılaşma kontrollerini çalıştır
                if (isDriving) {
                    this.checkProximities(currentCity, currentDistrict, activeRouteId, totalDist);
                }

            } catch (e) {
                // Sessiz kurtarma
            }
        },

        // Yakındaki diğer gerçek oyuncuları kontrol et ve sesli ikaz ver
        checkProximities: function (myCity, myDistrict, myRouteId, myDist) {
            if (typeof myRouteId === 'number') {
                // Geriye dönük 3 parametreli çağrı uyumluluğu: checkProximities(myCity, myRouteId, myDist)
                myDist = myRouteId;
                myRouteId = myDistrict;
                myDistrict = (typeof Game !== 'undefined' && Game.activeDistrict) ? Game.activeDistrict : '';
            }
            const now = Date.now();
            Object.values(this.otherDrivers).forEach(driver => {
                if (!driver || !driver.isDriving) return;

                const isSameRoute = !!(myRouteId && driver.routeId && driver.routeId === myRouteId);
                const isSameCityAndDistrict = !myRouteId &&
                    (driver.city && normTr(driver.city) === normTr(myCity)) &&
                    (!myDistrict || !driver.district || normTr(driver.district) === normTr(myDistrict));

                if (isSameRoute || isSameCityAndDistrict) {
                    // İki otobüs arasındaki güzergâh mesafe farkı (metre)
                    const distDiff = Math.abs((driver.totalDist || 0) - myDist);

                    // 1200 metre altına girdiyse ve son 60 saniyede duyurulmadıysa
                    if (distDiff < 1200) {
                        const lastAnnounce = this.proximityAnnounceCooldown[driver.id] || 0;
                        if (now - lastAnnounce > 60000) {
                            this.proximityAnnounceCooldown[driver.id] = now;

                            const dirText = (driver.totalDist > myDist) ? "ilerinizde aynı güzergâhta seyrediyor" : "arkanızda konvoy takip mesafesinde";
                            const msg = `Dikkat Kaptan: ${driver.name || 'Kaptan'} (${driver.plate || 'Plakasız'}), yaklaşık ${Math.round(distDiff)} metre ${dirText}!`;

                            if (typeof audio !== 'undefined' && audio.speak) {
                                audio.speak(msg);
                            }
                            if (typeof UI !== 'undefined' && UI.showToast) {
                                UI.showToast(`🚌 Kaptan ${driver.name || 'Kaptan'} yaklaşıyor! (${Math.round(distDiff)} m)`, "info");
                            }
                        }
                    }
                }
            });
        },

        // Korna çalındığında tüm ağa yayınla
        broadcastHorn: function () {
            const now = Date.now();
            if (now - this.lastHornCooldown < 1500) return; // Spam koruması
            this.lastHornCooldown = now;

            if (!this.isOnline || !window.db) return;

            try {
                const currentCity = typeof Game !== 'undefined' ? (Game.currentCity || "Tekirdağ") : "Tekirdağ";
                const totalDist = typeof Game !== 'undefined' ? Math.round(Game.totalDistanceCovered || 0) : 0;
                const lane = typeof Game !== 'undefined' ? Math.round(Game.lanePosition || 50) : 50;

                const eventsRef = window.db.ref('driver_events');
                const newEvRef = eventsRef.push();
                newEvRef.set({
                    type: 'horn',
                    driverId: this.driverId,
                    name: this.profile.name,
                    plate: this.profile.plate,
                    city: currentCity,
                    totalDist: totalDist,
                    lane: lane,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });

                // 4 saniye sonra bu olayı buluttan temizle
                setTimeout(() => {
                    newEvRef.remove().catch(() => {});
                }, 4000);

            } catch (e) {}
        },

        // Başka bir oyuncu korna çaldığında
        handleRemoteEvent: function (ev) {
            if (ev.type === 'horn') {
                const myCity = typeof Game !== 'undefined' ? (Game.currentCity || "Tekirdağ") : "Tekirdağ";
                const myDist = typeof Game !== 'undefined' ? Math.round(Game.totalDistanceCovered || 0) : 0;

                // Aynı şehirde veya yakın mesafedeyse sesi çal
                if (ev.city && ev.city.toLowerCase() === myCity.toLowerCase()) {
                    const distDiff = Math.abs((ev.totalDist || 0) - myDist);

                    // 2500 metreden yakınsa kornayı duy
                    if (distDiff < 2500) {
                        // Mesafeye göre ses seviyesi ve panlama hesabı
                        const vol = Math.max(0.2, 1.0 - (distDiff / 2500));
                        const pan = (ev.lane < 40) ? -0.6 : 0.6; // Şeridine göre sol/sağ stereo

                        this.play3DRemoteHorn(pan, vol);

                        // Ekrana ve sesli asistana selam bildirimi
                        const toastMsg = `📢 Kaptan ${ev.name || 'Kaptan'} (${ev.plate || 'Plakasız'}) size korna ile selam verdi!`;
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast(toastMsg, "success");
                        }
                        if (typeof audio !== 'undefined' && audio.speak && distDiff < 600) {
                            audio.speak(`Kaptan ${ev.name} selam verdi!`);
                        }
                    }
                }
            }
        },

        // Uzaktan gelen kornayı 3D stereo olarak çal
        play3DRemoteHorn: function (pan, vol) {
            try {
                if (typeof audio !== 'undefined' && audio.isMuted) return;
                if (typeof audio !== 'undefined' && audio.ctx) {
                    const ctx = audio.ctx;
                    if (ctx.state === 'suspended') ctx.resume();

                    // Çift tonlu otobüs havalı korna sentezleyici
                    const osc1 = ctx.createOscillator();
                    const osc2 = ctx.createOscillator();
                    osc1.type = 'sawtooth';
                    osc2.type = 'triangle';
                    osc1.frequency.setValueAtTime(370, ctx.currentTime); // F#4
                    osc2.frequency.setValueAtTime(440, ctx.currentTime); // A4

                    const masterScale = (typeof audio.gameSoundVolume === 'number') ? audio.gameSoundVolume : 1.0;
                    const safeVol = Math.max(0.002, Math.min(1.0, (Number(vol) || 0.5) * 0.45 * masterScale));
                    const safePan = Math.max(-1, Math.min(1, Number(pan) || 0));

                    const gainNode = ctx.createGain();
                    gainNode.gain.setValueAtTime(0.01, ctx.currentTime);
                    gainNode.gain.linearRampToValueAtTime(safeVol, ctx.currentTime + 0.08);
                    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);

                    let panner = null;
                    // Panner (Stereo Konumlandırma)
                    if (ctx.createStereoPanner) {
                        panner = ctx.createStereoPanner();
                        panner.pan.setValueAtTime(safePan, ctx.currentTime);
                        osc1.connect(gainNode);
                        osc2.connect(gainNode);
                        gainNode.connect(panner);
                        panner.connect(ctx.destination);
                    } else {
                        osc1.connect(gainNode);
                        osc2.connect(gainNode);
                        gainNode.connect(ctx.destination);
                    }

                    osc1.onended = () => {
                        try {
                            osc1.disconnect();
                            osc2.disconnect();
                            gainNode.disconnect();
                            if (panner) panner.disconnect();
                        } catch (e) {}
                    };

                    osc1.start(ctx.currentTime);
                    osc2.start(ctx.currentTime);
                    osc1.stop(ctx.currentTime + 0.9);
                    osc2.stop(ctx.currentTime + 0.9);
                    return;
                }

                // Fallback normal audio korna
                if (typeof audio !== 'undefined' && audio.playHorn) {
                    audio.playHorn();
                }
            } catch (err) {}
        },

        _lastRadioSendTime: 0,
        // Telsiz Mesajı Gönder (Kanal 19 - Hibrit Canlı & Çevrimdışı)
        sendRadioMessage: function (text) {
            if (!text || !text.trim()) return;
            const now = Date.now();
            if (now - this._lastRadioSendTime < 2500) {
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("⚠️ Telsiz mandalı meşgul, lütfen 2 saniye bekleyin.", "warning");
                return;
            }
            this._lastRadioSendTime = now;
            this.refreshProfileFromState();
            const cleanText = text.replace(/[<>{}`]/g, '').trim().substring(0, 100);

            this.playRadioChirp();

            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(`📻 [Kanal 19] ${this.profile.name}: "${cleanText}"`, "success");
            }
            if (typeof audio !== 'undefined' && audio.speak) {
                audio.speak(`Telsizden siz: ${cleanText}`);
            }

            if (!this.isOnline || !window.db) {
                return;
            }

            try {
                const currentCity = typeof Game !== 'undefined' ? (Game.currentCity || "Tekirdağ") : "Tekirdağ";
                const radioRef = window.db.ref('radio_chatter');
                const newMsgRef = radioRef.push();
                newMsgRef.set({
                    driverId: this.driverId,
                    name: this.profile.name,
                    plate: this.profile.plate,
                    company: this.profile.company,
                    city: currentCity,
                    text: cleanText,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });

                // 15 saniye sonra bu telsiz anonsunu temizle
                setTimeout(() => {
                    newMsgRef.remove().catch(() => {});
                }, 15000);

            } catch (e) {}
        },

        
        // Rastgele Telsiz Konuşmaları Havuzu (Kanal 19 Otobüs & Kaptan Muhabbetleri)
        randomChatterPool: [
            { name: "Kaptan Selim", plate: "16 BRS 412", bus: "Travego", text: "Hayırlı seferler kaptanlar! Bolu Dağı tüneli açık, yol temiz, tekerinize taş değmesin!" },
            { name: "Dadaş Mehmet", plate: "25 ERZ 088", bus: "Setra S 517", text: "Palandöken rampalarında hafif kar atıştırıyor kaptanım, retarderi kademeli kullanın, yol kaygan." },
            { name: "Gültekin Kaptan", plate: "34 ESN 991", bus: "Neoplan Skyliner", text: "Esenler otogarına giriş yaptık arkadaşlar. Peronlar kalabalık, dikkatli yanaşın." },
            { name: "Recep Usta", plate: "59 TKL 340", bus: "Kent LF", text: "Çorlu Sanayi sapağında radar kontrolü var usta, hız sınırlarına riayet edelim." },
            { name: "Ayhan Kaptan", plate: "06 AST 215", bus: "MAN Lions Coach", text: "AŞTİ Ankara istikametinde hafif sis var, takip mesafesini açalım, hayırlı akşamlar." },
            { name: "Kaptan Fatma", plate: "35 EGE 770", bus: "Tourismo", text: "İzmir otobanı akıcı, dinlenme tesislerinde çay molasındayız, gelen olursa bekleriz." },
            { name: "Yusuf Kaptan", plate: "41 KCL 156", bus: "Travego 16 SH", text: "Arkadan gelen Travego, sol şerit boş usta, selektörünü aldım rahatça geçebilirsin!" },
            { name: "Kemal Usta", plate: "59 MKR 554", bus: "Temsa Maraton", text: "Kınalı gişelerinde trafik akıcı, hava açık. Bütün meslektaşlarıma kazasız belasız varışlar dilerim." },
            { name: "Kadir Kaptan", plate: "61 TRB 808", bus: "Tourliner", text: "Karadeniz sahil yolu serin ve yağışlı, silecekleri kontrol edin kaptanlarım." },
            { name: "Halil İbrahim", plate: "07 ANT 332", bus: "Tourismo 16", text: "Antalya makasında kavşak lambalarına dikkat, turizm yoğunluğu başladı, selamlar!" },
            { name: "Murat Çırak", plate: "59 SLY 101", bus: "Sultan Mega", text: "Ustam sahil ringini tamamladık, yolcular çok memnun. Kanal 19'a selam olsun!" },
            { name: "Kaptan Ayşe", plate: "34 VIP 060", bus: "Setra TopClass", text: "Körfez geçişi açık, ikram servisimizi yaptık, tüm yolcularımıza afiyetler dilerim." },
            { name: "Şahin Baba", plate: "14 BLU 777", bus: "Travego 15", text: "Bolu Dağı tesislerinde kuru fasulye pilav sıcak çıktı kaptanlarım, çaylar da müesseseden!" },
            { name: "Serdar Kaptan", plate: "22 EDR 454", bus: "BMC Neocity", text: "Kapıkule ve Edirne hattında rüzgar sert esiyor, direksiyonu sıkı tutalım arkadaşlar." },
            { name: "İsmail Kaptan", plate: "59 CRK 229", bus: "Karsan Atak", text: "Çerkezköy organize sanayide vardiya çıkışı var, yol kenarındaki yayalara dikkat usta." },
            { name: "Bekir Çavuş", plate: "54 SKR 321", bus: "Mercedes Conecto", text: "Adapazarı sapağında yol çalışması tek şeride düşmüş, yavaşlayıp dikkatli geçin." },
            { name: "Kaptan Burak", plate: "10 BKS 890", bus: "Tourismo 15", text: "Susurluk'ta ayran tost molası verdik, yolcular keyifli, arkadan gelen araçlara yol açık." },
            { name: "Rıza Kaptan", plate: "58 SVS 414", bus: "Travego 16", text: "Sivas Kızıldağ geçidinde tipi var usta, zincir takan kamyonlar var, ağır gidin." }
        ],

        // Shift + Virgül: Rastgele Telsiz Konuşması Seç ve Yükle / Dinlet
        playRandomRadioChatter: function () {
            const chatter = this.randomChatterPool[Math.floor(Math.random() * this.randomChatterPool.length)];
            
            this.playRadioChirp();

            const toastMsg = `📻 [Kanal 19] ${chatter.name || 'Kaptan'} (${chatter.plate || 'Kanal 19'}): "${chatter.text || ''}"`;
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(toastMsg, "info");
            }
            if (typeof audio !== 'undefined' && audio.speak) {
                audio.speak(`Telsizden ${chatter.name}: "${chatter.text}"`);
            }

            // Çevrimiçiyse diğer oyunculara da gönder
            if (this.isOnline && window.db) {
                try {
                    const radioRef = window.db.ref('radio_chatter');
                    const newMsgRef = radioRef.push();
                    newMsgRef.set({
                        driverId: 'chatter_' + Math.random().toString(36).substr(2, 6),
                        name: chatter.name,
                        plate: chatter.plate,
                        company: "Kanal 19 Konvoy",
                        city: typeof Game !== 'undefined' ? (Game.currentCity || "Karayolu") : "Karayolu",
                        text: chatter.text,
                        timestamp: firebase.database.ServerValue.TIMESTAMP
                    });
                    setTimeout(() => newMsgRef.remove().catch(() => {}), 15000);
                } catch(e) {}
            }
        },

        voiceRecognition: null,
        isVoiceRecording: false,

        // V Tuşu: Telsiz Sesli Konuşma (Push-to-Talk)
        startVoiceRadio: function () {
            if (this.isVoiceRecording) {
                if (this.voiceRecognition) {
                    try { this.voiceRecognition.stop(); } catch(e){}
                }
                this.isVoiceRecording = false;
                if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                    audio.playRadioSquelch(false);
                }
                return;
            }

            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
                this.playRadioChirp();
                const text = prompt("🎙️ Telsiz Anonsu Gönder (Kanal 19):", "Hayırlı seferler kaptanlar!");
                if (text && text.trim()) {
                    this.sendRadioMessage(text.trim());
                }
                return;
            }

            try {
                if (!this.voiceRecognition) {
                    this.voiceRecognition = new SpeechRec();
                    this.voiceRecognition.lang = 'tr-TR';
                    this.voiceRecognition.continuous = false;
                    this.voiceRecognition.interimResults = false;
                }

                this.voiceRecognition.onstart = () => {
                    this.isVoiceRecording = true;
                    if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                        audio.playRadioSquelch(true);
                    } else {
                        this.playRadioChirp();
                    }
                    if (typeof UI !== 'undefined' && UI.showToast) {
                        UI.showToast("🎙️ TELSİZ MANDALI AÇIK (Kanal 19) — Konuşun...", "success");
                    }
                };

                this.voiceRecognition.onresult = (event) => {
                    this.isVoiceRecording = false;
                    const transcript = event.results[0][0].transcript;
                    if (transcript && transcript.trim()) {
                        this.sendRadioMessage(transcript.trim());

                        // Sürüş komutuysa sesli asistan da algılasın
                        if (window.voiceAssistant && typeof window.voiceAssistant.processCommand === 'function') {
                            window.voiceAssistant.processCommand(transcript.toLowerCase());
                        }
                    }
                };

                this.voiceRecognition.onerror = (event) => {
                    this.isVoiceRecording = false;
                    console.warn("[Multiplayer] Sesli telsiz hatası:", event.error);
                    if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                        audio.playRadioSquelch(false);
                    }
                    if (event.error === 'not-allowed') {
                        if (typeof UI !== 'undefined') UI.showToast("Mikrofon izni verilmedi. Telsiz metin girişini kullanabilirsiniz.", "warning");
                        const text = prompt("🎙️ Mikrofon kapalı. Telsiz anonsunu yazarak gönderin (Kanal 19):", "");
                        if (text && text.trim()) this.sendRadioMessage(text.trim());
                    } else if (event.error === 'no-speech') {
                        if (typeof UI !== 'undefined') UI.showToast("Ses algılanamadı, telsiz mandalı kapandı.", "info");
                    }
                };

                this.voiceRecognition.onend = () => {
                    this.isVoiceRecording = false;
                    if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                        audio.playRadioSquelch(false);
                    }
                };

                if (typeof audio !== 'undefined' && typeof audio.stopSpeech === 'function') {
                    audio.stopSpeech();
                }
                this.voiceRecognition.start();

            } catch (err) {
                console.error("[Multiplayer] Sesli telsiz başlatılamadı:", err);
                this.isVoiceRecording = false;
                const text = prompt("🎙️ Telsiz Anonsu Gönder (Kanal 19):", "");
                if (text && text.trim()) this.sendRadioMessage(text.trim());
            }
        },

        // Başka bir oyuncudan telsiz anonsu geldiğinde
        handleRemoteRadio: function (msg) {
            this.playRadioChirp();

            const fullAnnouncement = `Telsizden Kaptan ${msg.name}: "${msg.text}"`;
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(`📻 [Kanal 19] ${msg.name}: ${msg.text}`, "info");
            }
            if (typeof audio !== 'undefined' && audio.speak) {
                audio.speak(fullAnnouncement);
            }
        },

        // Telsiz Cızırtı ve Bip Sesi (CB Squelch Beep & Roger Beep)
        playRadioChirp: function () {
            try {
                if (typeof audio !== 'undefined' && audio.isMuted) return;
                if (typeof audio !== 'undefined' && typeof audio.playRadioSquelch === 'function') {
                    audio.playRadioSquelch(false);
                    return;
                }
                if (typeof audio !== 'undefined' && audio.ctx) {
                    const ctx = audio.ctx;
                    if (ctx.state === 'suspended') ctx.resume();

                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(880, ctx.currentTime);
                    osc.frequency.setValueAtTime(1760, ctx.currentTime + 0.05);

                    gain.gain.setValueAtTime(0.01, ctx.currentTime);
                    gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.03);
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.onended = () => {
                        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
                    };

                    osc.start(ctx.currentTime);
                    osc.stop(ctx.currentTime + 0.15);
                }
            } catch (e) {}
        },

        // HUD Üzerindeki Çevrimiçi Kaptanlar Rozetini Güncelle
        updateHudBadge: function (count) {
            const countEl = document.getElementById('hud-multiplayer-count');
            if (countEl) {
                countEl.innerText = `${count} Kaptan Çevrimiçi`;
            }
            const panelEl = document.getElementById('hud-multiplayer-panel');
            if (panelEl) {
                panelEl.setAttribute('aria-label', `Canlı Kaptan Radarı: ${count} kaptan çevrimiçi. Radar ve Telsiz için X veya F4 tuşuna basın.`);
            }
        },

        // Telsiz ve Radar Sesli Özeti (X veya F4)
        announceRadar: function () {
            const others = Object.values(this.otherDrivers);
            const totalCount = others.length + 1;

            if (others.length === 0) {
                const msg = `Telsiz Radarı: Şu an haritada sizden başka aktif kaptan görünmüyor. Tek başınıza seferdesiniz.`;
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(msg, "info");
                return;
            }

            let msg = `Telsiz Radarı: Şu an Türkiye yollarında siz dahil toplam ${totalCount} kaptan aktif. `;
            others.slice(0, 4).forEach((d, idx) => {
                const spd = d.speed ? `${d.speed} kilometre hızla` : "duraklamış vaziyette";
                const city = d.city || "Bilinmeyen güzergah";
                msg += `${idx + 1}: Kaptan ${d.name}, ${d.plate} plakalı ${d.bus || 'aracıyla'}, ${city} bölgesinde ${spd}. `;
            });

            if (typeof audio !== 'undefined' && audio.speak) {
                audio.speak(msg);
            }
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(msg, "info");
            }
        },

        _radarEventsBound: false,

        _bindRadarEvents: function () {
            if (this._radarEventsBound) return;
            const modal = document.getElementById('multiplayer-radar-modal');
            if (!modal) return;
            this._radarEventsBound = true;

            const btnClose = document.getElementById('btn-close-mp-radar');
            if (btnClose) {
                btnClose.addEventListener('click', () => {
                    this.closeRadarModal();
                });
            }

            document.querySelectorAll('.mp-radio-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const msg = e.currentTarget.getAttribute('data-msg');
                    this.sendRadioMessage(msg);
                });
            });

            const customInput = document.getElementById('mp-custom-radio-input');
            const btnSendCustom = document.getElementById('btn-send-mp-custom-radio');
            const doSend = () => {
                if (customInput && customInput.value.trim()) {
                    this.sendRadioMessage(customInput.value.trim());
                    customInput.value = '';
                }
            };
            if (btnSendCustom) btnSendCustom.addEventListener('click', doSend);
            if (customInput) {
                customInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') doSend();
                });
            }

            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    const m = document.getElementById('multiplayer-radar-modal');
                    if (m && !m.classList.contains('hidden')) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.closeRadarModal();
                    }
                }
            });
        },

        // Radar ve Telsiz Modallarını Oluştur
        injectModals: function () {
            if (document.getElementById('multiplayer-radar-modal')) {
                this._bindRadarEvents();
                return;
            }

            const modalHtml = `
            <div id="multiplayer-radar-modal" class="modal-overlay modal hidden" role="dialog" aria-modal="true" aria-labelledby="mp-radar-title" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.88); z-index: 8700; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(8px);">
                <div class="glass-panel" style="max-width: 620px; width: 92%; padding: 24px; text-align: left; max-height: 88vh; overflow-y: auto; border: 2px solid #10b981; box-shadow: 0 0 30px rgba(16, 185, 129, 0.3);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                        <div>
                            <h2 id="mp-radar-title" style="font-size: 1.6rem; margin: 0; color: #34d399;">
                                📡 Canlı Kaptan Radarı & Telsiz (Kanal 19)
                            </h2>
                            <p style="color: #cbd5e1; font-size: 0.9rem; margin: 4px 0 0 0;">
                                Türkiye yollarında aktif olan diğer gerçek otobüs kaptanları ve telsiz kanalı.
                            </p>
                        </div>
                        <button id="btn-close-mp-radar" class="modern-btn nav-item" style="padding: 6px 14px; background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #fca5a5; font-weight: bold; cursor: pointer;" aria-label="Radarı Kapat (Esc)">✕ Kapat</button>
                    </div>

                    <!-- Kendi Profil Kartımız -->
                    <div style="background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; border-radius: 8px; padding: 12px; margin-bottom: 16px;">
                        <div style="color: #6ee7b7; font-weight: bold; font-size: 0.95rem; margin-bottom: 4px;">👤 SİZİN KAPTAN BİLGİNİZ:</div>
                        <div id="mp-my-profile-desc" style="color: #fff; font-size: 1.05rem;">
                            <strong>${escapeHtml(this.profile.name || 'Kaptan')}</strong> (${escapeHtml(this.profile.plate || '59 TK 001')}) - ${escapeHtml(this.profile.company || 'Tekirdağ Birlik')}
                        </div>
                    </div>

                    <!-- Hızlı Telsiz Mesajları Butonları -->
                    <div style="margin-bottom: 18px;">
                        <label style="color: #38bdf8; font-weight: bold; font-size: 0.95rem; display: block; margin-bottom: 8px;">
                            📻 Hızlı Telsiz Anonsu Gönder (Kanal 19):
                        </label>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <button class="mp-radio-btn modern-btn nav-item" data-msg="Hayırlı seferler kaptanlar, yolunuz açık olsun!" style="padding: 8px; text-align: left; font-size: 0.88rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.2); color: #e2e8f0; cursor: pointer;">
                                🟢 1: Hayırlı seferler kaptanlar!
                            </button>
                            <button class="mp-radio-btn modern-btn nav-item" data-msg="Bolu Dağı tesislerinde çay molasındayım, beklerim!" style="padding: 8px; text-align: left; font-size: 0.88rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.2); color: #e2e8f0; cursor: pointer;">
                                ☕ 2: Tesislerde çaydayım, beklerim!
                            </button>
                            <button class="mp-radio-btn modern-btn nav-item" data-msg="Karşı hat temiz, yol akıcı, radar görünmüyor." style="padding: 8px; text-align: left; font-size: 0.88rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.2); color: #e2e8f0; cursor: pointer;">
                                🛣️ 3: Yol açık ve temiz kaptan!
                            </button>
                            <button class="mp-radio-btn modern-btn nav-item" data-msg="İleride hava sisli ve yol kaygan, hızınızı düşürün!" style="padding: 8px; text-align: left; font-size: 0.88rem; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.2); color: #e2e8f0; cursor: pointer;">
                                ⚠️ 4: İleride sis var, dikkat edin!
                            </button>
                        </div>
                    </div>

                    <!-- Özel Telsiz Mesajı Girişi -->
                    <div style="display: flex; gap: 8px; margin-bottom: 18px;">
                        <input type="text" id="mp-custom-radio-input" aria-label="Özel telsiz mesajı yazın" placeholder="Telsizden bir şey söyleyin..." style="flex: 1; padding: 10px 14px; border-radius: 8px; border: 1px solid #334155; background: rgba(15,23,42,0.8); color: #fff; font-size: 0.95rem;">
                        <button id="btn-send-mp-custom-radio" class="modern-btn nav-item" style="padding: 10px 18px; background: #059669; border: 1px solid #10b981; color: #fff; font-weight: bold; border-radius: 8px; cursor: pointer;">🎙️ Anons Et</button>
                    </div>

                    <!-- Çevrimiçi Kaptanlar Listesi -->
                    <h3 style="color: #facc15; font-size: 1.15rem; margin-bottom: 8px;">
                        🚍 Yoldaki Diğer Kaptanlar:
                    </h3>
                    <ul id="mp-drivers-list" style="list-style: none; padding: 0; margin: 0; max-height: 35vh; overflow-y: auto;">
                        <!-- Dinamik doldurulacak -->
                    </ul>
                </div>
            </div>
            `;

            document.body.insertAdjacentHTML('beforeend', modalHtml);
            this._bindRadarEvents();
        },

        // Radar Modalını Aç ve Listeyi Doldur
        openRadarModal: function () {
            this.injectModals();
            const modal = document.getElementById('multiplayer-radar-modal');
            if (!modal) return;

            this.refreshProfileFromState();
            // Kendi profil açıklamasını tazele
            const profEl = document.getElementById('mp-my-profile-desc');
            if (profEl) {
                const currentBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
                const busName = currentBus ? currentBus.name : (this.profile.bus || 'Standart Otobüs');
                profEl.innerHTML = `<strong>${escapeHtml(this.profile.name || 'Kaptan')}</strong> (${escapeHtml(this.profile.plate || '59 TK 001')}) - ${escapeHtml(this.profile.company || 'Tekirdağ Birlik')} <br><small style="color: #94a3b8;">Araç: ${escapeHtml(busName)}</small>`;
            }

            const listEl = document.getElementById('mp-drivers-list');
            listEl.innerHTML = '';

            const others = Object.values(this.otherDrivers);

            if (others.length === 0) {
                listEl.innerHTML = `
                <li style="padding: 14px; text-align: center; color: #94a3b8; background: rgba(255,255,255,0.03); border-radius: 8px;">
                    Şu an Türkiye yollarında aktif başka kaptan yok. İlk seferi siz başlattınız!
                </li>`;
            } else {
                others.forEach(d => {
                    const spdNum = Number(d.speed) || 0;
                    const statusText = d.isDriving ? `🛣️ Sürüşte (${spdNum} km/s)` : `🅿️ Park / Mola Halinde`;
                    const cityText = escapeHtml(d.city ? `${d.city}` : "Bilinmiyor");
                    const routeText = d.routeName ? `Hat: ${escapeHtml(d.routeName)}` : "";
                    const safeName = escapeHtml(d.name || 'Kaptan');
                    const safePlate = escapeHtml(d.plate || 'Plakasız');
                    const safeComp = escapeHtml(d.company || 'Serbest Kaptan');
                    const safeBus = escapeHtml(d.bus || 'Otobüs');

                    const li = document.createElement('li');
                    li.className = 'nav-item';
                    li.tabIndex = 0;
                    li.setAttribute('aria-label', `${safeName}, Plaka ${safePlate}, ${d.city || 'Bilinmiyor'}, ${d.isDriving ? spdNum + ' kilometre hızla sürüşte' : 'park halinde'}, Firma ${safeComp}, Araç ${safeBus}`);
                    li.style.cssText = "padding: 12px 14px; margin-bottom: 8px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; display: flex; justify-content: space-between; align-items: center;";
                    li.innerHTML = `
                    <div>
                        <div style="color: #38bdf8; font-weight: bold; font-size: 1.05rem;">
                            🚌 ${safeName} <span style="font-size: 0.85rem; color: #cbd5e1;">(${safePlate})</span>
                        </div>
                        <div style="color: #e2e8f0; font-size: 0.9rem; margin-top: 2px;">
                            📍 <strong>${cityText}</strong> ${routeText ? '— ' + routeText : ''}
                        </div>
                        <div style="color: #94a3b8; font-size: 0.8rem; margin-top: 2px;">
                            Firma: ${safeComp} | Araç: ${safeBus}
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <span style="display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 0.85rem; font-weight: bold; background: ${d.isDriving ? 'rgba(34, 197, 94, 0.2)' : 'rgba(234, 179, 8, 0.2)'}; color: ${d.isDriving ? '#4ade80' : '#facc15'}; border: 1px solid ${d.isDriving ? '#22c55e' : '#eab308'};">
                            ${statusText}
                        </span>
                    </div>
                    `;
                    listEl.appendChild(li);
                });
            }

            modal.classList.remove('hidden');
            if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
                KeyboardNav.initForScreen();
            }
            if (typeof audio !== 'undefined' && audio.speak) {
                this.announceRadar();
            }
        },

        // Radar Modalını Kapat
        closeRadarModal: function () {
            const modal = document.getElementById('multiplayer-radar-modal');
            if (modal) modal.classList.add('hidden');
            if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
                KeyboardNav.initForScreen();
            }
        }
    };

    // Global nesneye bağla
    const gObj = typeof window !== 'undefined' ? window : globalThis;
    gObj.Multiplayer = Multiplayer;

    // DOM yüklendiğinde başlat
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => Multiplayer.init());
        } else {
            Multiplayer.init();
        }
    }

})();
