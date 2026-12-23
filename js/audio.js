/* ==========================================================================
   TÜRKİYE TURNESİ - OTOBÜS SİMÜLASYONU SES SİSTEMİ (AUDIO.JS)
   ========================================================================== */

class AudioSystem {
    constructor() {
        this.ctx = null;
        this.engineOsc = null;
        this.engineGain = null;
        this.engineFilter = null;
        this.engineBassFilter = null;
        this.engineCabinFilter = null;
        this.activeSoundProfile = null;
        this.retarderOsc = null;
        this.retarderOsc2 = null;
        this.retarderFilter = null;
        this.retarderFilter2 = null;
        this.retarderGain = null;

        this.isEngineRunning = false;
        this.idleBuffer = null;
        this.bassIdleBuffer = null;
        this.coachIdleBuffer = null;
        this.pureIdleBuffer = null;
        this.coachTerminalIdleBuffer = null;
        this.groupBuffers = {
            pure_v6: null,
            coach_terminal: null,
            v8_bass: null,
            city_cummins: null,
            conecto_solo: null,
            articulated: null,
            midibus: null,
            man_d26: null,
            daf_paccar: null,
            scania_dc13: null,
            iveco_daily: null,
            karsan_atak: null,
            bmc_procity: null,
            temsa_avenue: null,
            kent_articulated: null,
            temsa_maraton: null
        };
        this.cityIdleBuffer = null;
        this.syntheticIdleBuffer = null;
        try {
            const safeLoadBuffer = (url, callback) => {
                fetch(url).then(r => {
                    if (!r.ok) return null;
                    return r.arrayBuffer();
                }).then(b => {
                    if (!b) return;
                    if (!this.ctx) this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
                    return this.ctx.decodeAudioData(b);
                }).then(decoded => {
                    if (decoded && callback) callback(decoded);
                }).catch(() => { });
            };

            safeLoadBuffer('sounds/freesound_pure_bus_idle.mp3', d => {
                this.pureIdleBuffer = d; this.coachIdleBuffer = d; if (this.groupBuffers) this.groupBuffers.pure_v6 = d;
            });
            safeLoadBuffer('sounds/freesound_coach_idle.mp3', d => {
                this.coachTerminalIdleBuffer = d; if (this.groupBuffers) this.groupBuffers.coach_terminal = d;
            });
            safeLoadBuffer('sounds/bassrolanti.mp3', d => {
                this.bassIdleBuffer = d; if (this.groupBuffers) this.groupBuffers.v8_bass = d;
            });
            safeLoadBuffer('sounds/freesound_pure_bus_idle.mp3', d => {
                this.cityIdleBuffer = d; if (this.groupBuffers) this.groupBuffers.city_cummins = d;
            });
            safeLoadBuffer('sounds/freesound_articulated_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.articulated = d;
            });
            safeLoadBuffer('sounds/freesound_midibus_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.midibus = d;
            });
            safeLoadBuffer('sounds/freesound_heavy_man_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.man_d26 = d;
            });
            safeLoadBuffer('sounds/freesound_engine_city.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.conecto_solo = d;
            });
            safeLoadBuffer('sounds/freesound_daf_paccar_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.daf_paccar = d;
            });
            safeLoadBuffer('sounds/freesound_scania_dc13_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.scania_dc13 = d;
            });
            safeLoadBuffer('sounds/freesound_iveco_daily_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.iveco_daily = d;
            });
            safeLoadBuffer('sounds/freesound_karsan_atak_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.karsan_atak = d;
            });
            safeLoadBuffer('sounds/freesound_bmc_procity_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.bmc_procity = d;
            });
            safeLoadBuffer('sounds/freesound_temsa_avenue_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.temsa_avenue = d;
            });
            safeLoadBuffer('sounds/freesound_kent_articulated_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.kent_articulated = d;
            });
            safeLoadBuffer('sounds/freesound_temsa_maraton_idle.mp3', d => {
                if (this.groupBuffers) this.groupBuffers.temsa_maraton = d;
            });
        } catch (e) { }
        this.idleSource = null;
        this.idleGain = null;

        this.isWindowOpen = false;
        this.isExhaustBroken = false;
        this.exhaustDragSource = null;
        this.exhaustDragGain = null;

        this.exhaustWarningSource = null;
        this.exhaustWarningGain = null;

        this.currentGear = 1;
        this.roadJointDistanceCounter = 0;
        this.nextJointDistance = 35 + Math.random() * 15;
        this.lastTireUpdateTime = 0;
        this.lastJointSoundToggle = false;

        // Howler.js Ses Dosyaları (Base64 Web Audio API Garantili)
        this.sounds = {
            nav: new Howl({ src: ['sounds/menuclick24.wav'] }),
            select: new Howl({ src: ['sounds/menuenter21.wav'] }),
            start: new Howl({ src: [typeof AUDIO_B64 !== 'undefined' ? AUDIO_B64.start : 'sounds/Bus-contac.wav'] }),
            doorOpen: new Howl({
                src: ['sounds/bus_door_open.mp3', 'sounds/freesound_bus_door.mp3', typeof AUDIO_B64 !== 'undefined' && AUDIO_B64.doorOpen ? AUDIO_B64.doorOpen : ''],
                format: ['mp3']
            }),
            doorClose: new Howl({
                src: ['sounds/bus_door_close.mp3', 'sounds/freesound_bus_door.mp3', typeof AUDIO_B64 !== 'undefined' && AUDIO_B64.doorClose ? AUDIO_B64.doorClose : ''],
                format: ['mp3']
            }),
            turnTick: new Howl({ src: ['sounds/freesound_turn_signal.mp3', 'sounds/vinebeep5.ogg'], volume: 0.75 }),
            crash: new Howl({ src: ['sounds/freesound_car_crash.mp3', 'sounds/underwaterland.ogg'], volume: 0.90 }),
            airHorn: new Howl({ src: ['sounds/air_horn.mp3', 'sounds/freesound_industrial_horn.mp3'], volume: 0.90 }),
            airBrake: new Howl({ src: ['sounds/freesound_air_brake.mp3'], volume: 0.90 }),
            akbilTam: new Howl({ src: ['sounds/kentkart_tam.wav', 'sounds/freesound_akbil_tam.mp3'], volume: 0.95 }),
            akbilOgrenci: new Howl({ src: ['sounds/kentkart_ogrenci.wav', 'sounds/freesound_akbil_ogrenci.mp3'], volume: 0.95 }),
            akbilAylik: new Howl({ src: ['sounds/kentkart_abonman.wav', 'sounds/real_akbil_aylik.mp3'], volume: 0.95 }),
            akbilAktarma: new Howl({ src: ['sounds/kentkart_aktarma.wav', 'sounds/real_akbil_aktarma.mp3'], volume: 0.95 }),
            akbilUcretsiz: new Howl({ src: ['sounds/kentkart_ucretsiz.wav', 'sounds/freesound_akbil_ucretsiz.wav'], volume: 0.95 }),
            akbilHata: new Howl({ src: ['sounds/kentkart_yetersiz.wav', 'sounds/freesound_akbil_hata.mp3'], volume: 0.95 }),
            busValidator: new Howl({ src: ['sounds/kentkart_tam.wav', 'sounds/kentkart_ucretsiz.wav'], volume: 0.95 }),
            npcHorn: new Howl({ src: ['sounds/freesound_car_horn_traffic.mp3', 'sounds/vehicle_h1.ogg'], volume: 0.80 }),
            menuMusic: new Howl({ src: ['sounds/music53.wav'], loop: true, volume: 0.2 }),
            rain8: new Howl({ src: ['sounds/rain8.ogg'], loop: true, volume: 0 }),
            rain9: new Howl({ src: ['sounds/rain9.ogg'], loop: true, volume: 0 }),
            rain10: new Howl({ src: ['sounds/rain10.ogg'], loop: true, volume: 0 }),
            rain11: new Howl({ src: ['sounds/rain11.ogg'], loop: true, volume: 0 }),
            // Freesound Gerçek Çevre ve Yol Sesleri (Asfalt, Çakıl, Kum, Rüzgar, Derz)
            tireScreech: new Howl({ src: ['sounds/freesound_tire_screech.mp3'], loop: false, volume: 0.85 }),
            snowTires: new Howl({ src: ['sounds/freesound_snow_tires.mp3'], loop: true, volume: 0 }),
            beachShore: new Howl({ src: ['sounds/freesound_beach_shore.mp3'], loop: true, volume: 0 }),
            cabinAmbience: new Howl({ src: ['sounds/freesound_bus_cabin_ambience.mp3'], loop: true, volume: 0 }),
            cityAmbience: new Howl({ src: ['sounds/freesound_city_ambience.mp3', 'sounds/street1.ogg'], loop: true, volume: 0 }),
            roadAsphalt: new Howl({ src: ['sounds/freesound_road_asphalt.mp3'], loop: true, volume: 0 }),
            roadGravel: new Howl({ src: ['sounds/freesound_road_gravel.mp3'], loop: true, volume: 0 }),
            roadGravelAsphalt: new Howl({ src: ['sounds/freesound_road_gravel_asphalt.mp3'], loop: true, volume: 0 }),
            roadWind: new Howl({ src: ['sounds/freesound_road_wind_ambience.mp3'], loop: true, volume: 0 }),
            roadJointHit: new Howl({ src: ['sounds/freesound_road_joint_hit.wav'], volume: 0.85 }),
            roadJointHit1: new Howl({ src: ['sounds/freesound_road_joint_hit1.wav'], volume: 0.85 }),
            roadJointHit2: new Howl({ src: ['sounds/freesound_road_joint_hit2.wav'], volume: 0.85 }),
            gongTekli: new Howl({ src: ['sounds/anons_tekli_gong.wav', 'sounds/anons_tekli_gong.mp3'], volume: 0.95 }),
            zil3lu: new Howl({ src: ['sounds/anons_3lu_zil.wav', 'sounds/anons_3lu_zil.mp3'], volume: 0.95 }),
            rampDeploy: new Howl({ src: ['sounds/freesound_ramp_deploy.mp3'], volume: 0.85 }),
            rampRetract: new Howl({ src: ['sounds/freesound_ramp_retract.mp3'], volume: 0.85 }),
            // Freesound Gerçek Canlı Yolcu Tepki ve Homurtu Sesleri
            passengerShock: new Howl({ src: ['sounds/freesound_passenger_shock.mp3'], volume: 0.85 }),
            passengerBump: new Howl({ src: ['sounds/freesound_passenger_bump.mp3'], volume: 0.85 }),
            passengerDiscontent: new Howl({ src: ['sounds/freesound_passenger_discontent.mp3'], volume: 0.80 }),
            passengerGroan: new Howl({ src: ['sounds/freesound_passenger_groan.mp3'], volume: 0.80 }),
            passengerMurmur: new Howl({ src: ['sounds/freesound_passenger_murmur_loop.mp3'], loop: true, volume: 0 }),
            // Freesound Sinematik Atmosfer ve Yol Sesleri
            teaPour: new Howl({ src: ['sounds/freesound_tea_pour.mp3'], volume: 0.85 }),
            teaStir: new Howl({ src: ['sounds/freesound_tea_stir.mp3'], volume: 0.85 }),
            trolleyCart: new Howl({ src: ['sounds/freesound_trolley_cart.mp3'], volume: 0.80 }),
            snackWrapper: new Howl({ src: ['sounds/freesound_snack_wrapper.mp3'], volume: 0.80 }),
            stationChime: new Howl({ src: ['sounds/freesound_station_chime.mp3'], volume: 0.90 }),
            luggageSuitcase: new Howl({ src: ['sounds/freesound_luggage_suitcase.mp3'], volume: 0.85 }),
            policeSiren: new Howl({ src: ['sounds/freesound_police_siren.mp3'], volume: 0.80 }),
            tachographPrint: new Howl({ src: ['sounds/freesound_tachograph_print.mp3'], volume: 0.85 }),
            thunderclap: new Howl({ src: ['sounds/freesound_thunderclap.mp3'], volume: 0.90 }),
            distantFoghorn: new Howl({ src: ['sounds/freesound_distant_foghorn.mp3'], volume: 0.80 }),
            radioSquelch: new Howl({ src: ['sounds/freesound_radio_squelch.mp3'], volume: 0.75 }),
            crowdWalla: new Howl({ src: ['sounds/freesound_crowd_walla.mp3'], loop: true, volume: 0 }),
            dinerAmbience: new Howl({ src: ['sounds/freesound_diner_ambience.mp3'], loop: true, volume: 0 }),
            reverseBeep: new Howl({ src: ['sounds/freesound_reverse_beep.mp3'], loop: true, volume: 0.85 }),
            handbrakeAir: new Howl({ src: ['sounds/freesound_handbrake_air.mp3'], volume: 0.85 }),
            // Freesound Yaşayan Otobüs Mekanik ve Pnömatik Sesleri
            turboWhistle: new Howl({ src: ['sounds/freesound_turbo_whistle.mp3'], loop: true, volume: 0 }),
            turboWastegate: new Howl({ src: ['sounds/freesound_turbo_wastegate.mp3'], volume: 0.45 }),
            chassisCreak: new Howl({ src: ['sounds/freesound_chassis_creak.mp3'], volume: 0.40 }),
            ecasLeveling: new Howl({ src: ['sounds/freesound_ecas_leveling.mp3'], volume: 0.55 }),
            radiatorFan: new Howl({ src: ['sounds/freesound_radiator_fan.mp3'], loop: true, volume: 0 }),
            airDryerPurge: new Howl({ src: ['sounds/freesound_air_dryer_purge.mp3'], volume: 0.75 })
        };

        this.gameSoundVolume = 1.0;
        this.musicVolume = 0.2;
        this.soundBaseVolumes = {};
        for (let k in this.sounds) {
            if (k !== 'menuMusic' && this.sounds[k] && typeof this.sounds[k].volume === 'function') {
                this.soundBaseVolumes[k] = this.sounds[k].volume() || 1.0;
            }
        }

        // KORNA İÇİN ÖZEL WEB AUDIO API KURULUMU (Boğuk efekti ve trim için)
        this.hornBuffer = null;
        this.hornSource = null;

        if (typeof AUDIO_B64 !== 'undefined' && AUDIO_B64.horn) {
            try {
                const base64Data = AUDIO_B64.horn.split(',')[1];
                const binaryString = window.atob(base64Data);
                const len = binaryString.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }

                // ctx oluşturulmamışsa Howler üzerinden al veya yarat
                if (!this.ctx) {
                    this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
                }

                this.ctx.decodeAudioData(bytes.buffer, (buffer) => {
                    this.hornBuffer = buffer;
                }, (err) => {
                    console.error("Korna decode hatası:", err);
                });
            } catch (e) {
                console.error("Korna buffer yüklenirken hata:", e);
            }
        }

        // CADDE ORTAMI İÇİN ÖZEL WEB AUDIO API KURULUMU
        this.streetBuffer = null;
        if (typeof AUDIO_B64 !== 'undefined' && AUDIO_B64.street) {
            try {
                const base64Data = AUDIO_B64.street.split(',')[1];
                const binaryString = window.atob(base64Data);
                const len = binaryString.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }

                if (!this.ctx) {
                    this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
                }

                this.ctx.decodeAudioData(bytes.buffer, (buffer) => {
                    this.streetBuffer = buffer;
                }, (err) => {
                    console.error("Street decode hatası:", err);
                });
            } catch (e) {
                console.error("Street buffer yüklenirken hata:", e);
            }
        }

        // MOTOR RÖLANTİ İÇİN ÖZEL WEB AUDIO API KURULUMU
        if (typeof AUDIO_B64 !== 'undefined' && AUDIO_B64.idle) {
            try {
                const base64Data = AUDIO_B64.idle.split(',')[1];
                const binaryString = window.atob(base64Data);
                const len = binaryString.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }

                if (!this.ctx) {
                    this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
                }

                this.ctx.decodeAudioData(bytes.buffer, (buffer) => {
                    this.idleBuffer = buffer;
                }, (err) => {
                    console.error("Idle decode hatası:", err);
                });
            } catch (e) {
                console.error("Idle buffer yüklenirken hata:", e);
            }
        }

        // TTS ses önbelleğini RAM + IndexedDB üzerinden başlat ve eski localStorage şişkinliğini temizle
        this.initTtsCacheAndPurgeLocalStorage();
    }

    initTtsCacheAndPurgeLocalStorage() {
        this.ttsMemoryCache = new Map();
        this.ttsMemoryLimit = 80;
        this.ttsIdbLimit = 250;
        this.ttsDbPromise = null;

        const toMigrate = [];
        try {
            if (typeof localStorage !== 'undefined') {
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k && k.indexOf('tts_ai_') === 0) {
                        keysToRemove.push(k);
                    }
                }
                for (let i = 0; i < keysToRemove.length; i++) {
                    const k = keysToRemove[i];
                    const phrase = k.replace(/^tts_ai_[^_]+_/, '');
                    if (toMigrate.length < 40 && !this.isVolatileTtsPhrase(phrase)) {
                        try {
                            const val = localStorage.getItem(k);
                            if (val) {
                                toMigrate.push({ key: k, audio: val });
                                if (this.ttsMemoryCache.size < 30) {
                                    this.ttsMemoryCache.set(k, val);
                                }
                            }
                        } catch (e) { }
                    }
                    try { localStorage.removeItem(k); } catch (e) { }
                }
                if (keysToRemove.length > 0) {
                    console.log(`[AudioSystem] localStorage TTS önbelleği temizlendi (${keysToRemove.length} eski ses kaydı kaldırıldı).`);
                }
            }
        } catch (e) { }

        if (typeof indexedDB !== 'undefined') {
            this.ttsDbPromise = new Promise((resolve) => {
                try {
                    const req = indexedDB.open('MikyasOtobusTTSCache_v1', 1);
                    req.onupgradeneeded = (ev) => {
                        const db = ev.target.result;
                        if (!db.objectStoreNames.contains('clips')) {
                            const store = db.createObjectStore('clips', { keyPath: 'key' });
                            store.createIndex('ts', 'ts', { unique: false });
                        }
                    };
                    req.onsuccess = (ev) => resolve(ev.target.result);
                    req.onerror = () => resolve(null);
                    req.onblocked = () => resolve(null);
                } catch (e) {
                    resolve(null);
                }
            });

            if (toMigrate.length > 0) {
                this.ttsDbPromise.then((db) => {
                    if (!db) return;
                    try {
                        const tx = db.transaction('clips', 'readwrite');
                        const store = tx.objectStore('clips');
                        const now = Date.now();
                        toMigrate.forEach((item, idx) => {
                            store.put({ key: item.key, audio: item.audio, ts: now - idx });
                        });
                    } catch (e) { }
                });
            }
        }
    }

    isVolatileTtsPhrase(text) {
        if (!text) return true;
        return /Kalan mesafe:|Tahmini varış süresi:|Mevcut yakıt seviyeniz|\b\d+(?:[.,]\d+)?\s*(?:metre|kilometre|saniye|litre)\b/i.test(text);
    }

    putTtsMemoryCache(key, audioBase64) {
        if (!key || !audioBase64) return;
        if (this.ttsMemoryCache.has(key)) {
            this.ttsMemoryCache.delete(key);
        } else if (this.ttsMemoryCache.size >= this.ttsMemoryLimit) {
            const oldestKey = this.ttsMemoryCache.keys().next().value;
            if (oldestKey !== undefined) this.ttsMemoryCache.delete(oldestKey);
        }
        this.ttsMemoryCache.set(key, audioBase64);
    }

    async getTtsCachedAudio(cacheKey) {
        if (!cacheKey) return null;
        if (this.ttsMemoryCache && this.ttsMemoryCache.has(cacheKey)) {
            const hit = this.ttsMemoryCache.get(cacheKey);
            this.putTtsMemoryCache(cacheKey, hit);
            return hit;
        }
        if (!this.ttsDbPromise) return null;
        try {
            const db = await Promise.race([
                this.ttsDbPromise,
                new Promise((r) => setTimeout(() => r(null), 250))
            ]);
            if (!db) return null;
            return await new Promise((resolve) => {
                let settled = false;
                const finish = (val) => { if (!settled) { settled = true; resolve(val); } };
                const timer = setTimeout(() => finish(null), 250);
                try {
                    const tx = db.transaction('clips', 'readonly');
                    const req = tx.objectStore('clips').get(cacheKey);
                    req.onsuccess = () => {
                        clearTimeout(timer);
                        const rec = req.result;
                        if (rec && rec.audio) {
                            this.putTtsMemoryCache(cacheKey, rec.audio);
                            finish(rec.audio);
                        } else {
                            finish(null);
                        }
                    };
                    req.onerror = () => { clearTimeout(timer); finish(null); };
                } catch (e) {
                    clearTimeout(timer);
                    finish(null);
                }
            });
        } catch (e) {
            return null;
        }
    }

    saveTtsCachedAudio(cacheKey, audioBase64, rawText) {
        if (!cacheKey || !audioBase64) return;
        this.putTtsMemoryCache(cacheKey, audioBase64);
        if (this.isVolatileTtsPhrase(rawText) || !this.ttsDbPromise) return;
        this.ttsDbPromise.then((db) => {
            if (!db) return;
            try {
                const tx = db.transaction('clips', 'readwrite');
                const store = tx.objectStore('clips');
                store.put({ key: cacheKey, audio: audioBase64, ts: Date.now() });
                const countReq = store.count();
                countReq.onsuccess = () => {
                    const extra = (countReq.result || 0) - this.ttsIdbLimit;
                    if (extra > 0) {
                        const idx = store.index('ts');
                        let removed = 0;
                        idx.openCursor().onsuccess = (ev) => {
                            const cursor = ev.target.result;
                            if (cursor && removed < extra) {
                                cursor.delete();
                                removed++;
                                cursor.continue();
                            }
                        };
                    }
                };
            } catch (e) { }
        });
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (!this.environmentMixer) {
            // Tüm çevresel seslerin (motor, korna, trafik) toplanacağı ana mikser
            this.environmentMixer = this.ctx.createGain();
            this.environmentMixer.gain.value = 1.0;

            // Stereo sinyali sağ ve sol kanala ayırıcı
            this.envSplitter = this.ctx.createChannelSplitter(2);
            this.environmentMixer.connect(this.envSplitter);

            // Sol Cam (Kabin) Filtresi
            this.leftFilter = this.ctx.createBiquadFilter();
            this.leftFilter.type = 'lowpass';
            this.leftFilter.frequency.value = 1500; // Varsayılan kapalı cam
            this.envSplitter.connect(this.leftFilter, 0);

            // Sağ Cam (Kabin) Filtresi
            this.rightFilter = this.ctx.createBiquadFilter();
            this.rightFilter.type = 'lowpass';
            this.rightFilter.frequency.value = 1500; // Varsayılan kapalı cam
            this.envSplitter.connect(this.rightFilter, 1);

            // Filtrelenmiş sağ ve sol sesi tekrar birleştirici
            this.envMerger = this.ctx.createChannelMerger(2);
            this.leftFilter.connect(this.envMerger, 0, 0); // Sol filtre -> Sol kulak
            this.rightFilter.connect(this.envMerger, 0, 1); // Sağ filtre -> Sağ kulak

            // Birleştirilmiş sesi ana çıkışa gönder
            this.envMerger.connect(this.ctx.destination);

            // 3D Dinleyici Ayarları
            if (this.ctx.listener && this.ctx.listener.positionX) {
                this.ctx.listener.positionX.value = 0;
                this.ctx.listener.positionY.value = 0;
                this.ctx.listener.positionZ.value = 0;
                this.ctx.listener.forwardX.value = 0;
                this.ctx.listener.forwardY.value = 0;
                this.ctx.listener.forwardZ.value = 1; // Z ekseninde ileriye bakıyor
            } else if (this.ctx.listener && typeof this.ctx.listener.setPosition === 'function') {
                this.ctx.listener.setPosition(0, 0, 0);
                this.ctx.listener.setOrientation(0, 0, 1, 0, 1, 0);
            }
        }

        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
        this.playMenuMusic();
        this.initTireNoise();
        this.initTunnelAcoustics();
    }

    updateAcoustics(leftDamage = 0, rightDamage = 0) {
        if (!this.leftFilter || !this.rightFilter) return;

        const now = this.ctx.currentTime;

        // Hasar 0 ise frekans 1500Hz (Tam yalıtım - sesler boğuk ama konuşma duyulur), hasar 100 ise frekans 22050Hz (Tam açık)
        // Eğer cam manuel olarak açıksa (isWindowOpen), hasar ne olursa olsun 22050Hz olur

        const leftTargetFreq = this.isWindowOpen ? 22050 : 1500 + (leftDamage / 100) * (22050 - 1500);
        const rightTargetFreq = this.isWindowOpen ? 22050 : 1500 + (rightDamage / 100) * (22050 - 1500);

        this.leftFilter.frequency.setTargetAtTime(leftTargetFreq, now, 0.3);
        this.rightFilter.frequency.setTargetAtTime(rightTargetFreq, now, 0.3);

        // Korna çalıyorsa onun da sesini eşzamanlı olarak aç/boğ
        if (this.hornFilter) {
            const hornTargetFreq = this.isWindowOpen ? 22050 : 600;
            this.hornFilter.frequency.setTargetAtTime(hornTargetFreq, now, 0.3);
        }
    }

    updateBusPosition(lanePosition) {
        if (!this.enginePanner) return;
        // Motor sesi kabin içinde sabittir; sağa-sola yaslanma ve kulaklar arasında seviye dalgalanması engellenmiştir.
        if (this.enginePanner.pan.value !== 0) {
            this.enginePanner.pan.setValueAtTime(0, this.ctx.currentTime);
        }
    }

    setWindowOpen(isOpen) {
        this.isWindowOpen = isOpen;
        // Mevcut hasar değerlerini korumak için Game global objesinden verileri al
        if (typeof Game !== 'undefined' && Game.busDamage) {
            this.updateAcoustics(Game.busDamage.leftWindow, Game.busDamage.rightWindow);
        } else {
            this.updateAcoustics(0, 0);
        }
        if (typeof Game !== 'undefined' && Game.speed > 0) {
            this.updateTireNoise(Game.speed, Game.currentRoadType);
        }
    }

    isInBusCabin() {
        if (typeof Game !== 'undefined' && Game.isDriving) return true;
        const drivingEl = document.getElementById('driving-screen');
        if (drivingEl && !drivingEl.classList.contains('hidden')) return true;
        const stopEl = document.getElementById('stop-screen');
        if (stopEl && !stopEl.classList.contains('hidden')) return true;
        return false;
    }

    isAnyModalOverlayOpen() {
        if (typeof document === 'undefined') return false;
        const modals = document.querySelectorAll('.modal:not(.hidden), .modal-overlay:not(.hidden)');
        for (let i = 0; i < modals.length; i++) {
            const st = window.getComputedStyle(modals[i]);
            if (st.display !== 'none' && st.visibility !== 'hidden') return true;
        }
        return false;
    }

    updateNvdaLiveRegion(text) {
        let liveRegion = document.getElementById('nvda-live-region');
        if (!liveRegion) {
            liveRegion = document.createElement('div');
            liveRegion.id = 'nvda-live-region';
            liveRegion.setAttribute('aria-live', 'assertive');
            liveRegion.setAttribute('aria-atomic', 'true');
            liveRegion.setAttribute('role', 'status');
            liveRegion.style.position = 'absolute';
            liveRegion.style.left = '-9999px';
            document.body.appendChild(liveRegion);
        }
        const clean = this.cleanSpeechText ? this.cleanSpeechText(text) : String(text || '');
        if (!clean) return;
        this._nvdaToggleBit = !this._nvdaToggleBit;
        const payload = clean + (this._nvdaToggleBit ? '\u200B' : '');
        liveRegion.textContent = '';
        setTimeout(() => { liveRegion.textContent = payload; }, 30);
    }

    stopSpeech() {
        this.sequenceId = (this.sequenceId || 0) + 1;
        if (this.currentTTSAudio) {
            try { this.currentTTSAudio.pause(); } catch (e) { }
            this.currentTTSAudio = null;
        }
        if (this.currentSequenceAudio) {
            try { this.currentSequenceAudio.pause(); } catch (e) { }
            this.currentSequenceAudio = null;
        }
        if (window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        this.activeUtterance = null;
        if (typeof this.unduckAnnouncement === 'function') {
            this.unduckAnnouncement();
        }

        let liveRegion = document.getElementById('nvda-live-region');
        if (liveRegion) liveRegion.textContent = '';
    }

    playMenuMusic() {
        if (!this.sounds || !this.sounds.menuMusic) return;
        if (typeof this.musicVolume === 'number') {
            this.sounds.menuMusic.volume(this.musicVolume);
        }
        if (!this.sounds.menuMusic.playing() && (this.musicVolume === undefined || this.musicVolume > 0)) {
            try {
                this.sounds.menuMusic.play();
            } catch (e) { }
        }
    }

    stopMenuMusic() {
        if (this.sounds && this.sounds.menuMusic) {
            this.sounds.menuMusic.stop();
        }
    }

    adjustMusicVolume(amount) {
        if (typeof this.musicVolume !== 'number') {
            this.musicVolume = (this.sounds && this.sounds.menuMusic) ? this.sounds.menuMusic.volume() : 0.2;
        }
        let newVol = Math.round((this.musicVolume + amount) * 100) / 100;
        newVol = Math.max(0, Math.min(1, newVol));
        this.musicVolume = newVol;

        if (this.sounds && this.sounds.menuMusic) {
            this.sounds.menuMusic.volume(newVol);
            if (newVol > 0 && !this.sounds.menuMusic.playing()) {
                try {
                    this.sounds.menuMusic.play();
                } catch (e) { }
            } else if (newVol === 0 && this.sounds.menuMusic.playing()) {
                this.sounds.menuMusic.pause();
            }
        }

        const percent = Math.round(newVol * 100);
        const toastMsg = percent === 0 ? "Müzik Sesi: Kapalı (%0)" : (percent === 100 ? "Müzik Sesi: %100 (Maksimum)" : `Müzik Sesi: %${percent}`);
        const speechMsg = percent === 0 ? "Müzik sesi kapatıldı" : (percent === 100 ? "Müzik sesi yüzde yüz, maksimum" : `Müzik sesi yüzde ${percent}`);

        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast(toastMsg, 'success');
        }
        if (typeof this.updateNvdaLiveRegion === 'function') {
            this.updateNvdaLiveRegion(speechMsg);
        }
        if (typeof this.speak === 'function') {
            this.speak(speechMsg);
        }
    }

    adjustGameSoundVolume(amount) {
        if (typeof this.gameSoundVolume !== 'number') {
            this.gameSoundVolume = 1.0;
        }
        let newVol = Math.round((this.gameSoundVolume + amount) * 100) / 100;
        newVol = Math.max(0, Math.min(1, newVol));
        this.gameSoundVolume = newVol;

        // 1. Web Audio ortam/motor/efekt mikseri sesini ayarla
        if (this.environmentMixer && this.ctx) {
            try {
                const duckFactor = this._isDuckedForAnnouncement ? 0.24 : 1.0;
                this.environmentMixer.gain.setTargetAtTime(newVol * duckFactor, this.ctx.currentTime, 0.05);
            } catch (e) { }
        }

        // 2. Howler efekt seslerinin (menuMusic hariç) ses düzeyini güncelle
        if (!this.soundBaseVolumes) {
            this.soundBaseVolumes = {};
            for (let k in this.sounds) {
                if (k !== 'menuMusic' && this.sounds[k] && typeof this.sounds[k].volume === 'function') {
                    this.soundBaseVolumes[k] = this.sounds[k].volume();
                }
            }
        }
        for (let k in this.sounds) {
            if (k !== 'menuMusic' && this.sounds[k] && typeof this.sounds[k].volume === 'function') {
                const base = (this.soundBaseVolumes[k] !== undefined) ? this.soundBaseVolumes[k] : 1.0;
                this.sounds[k].volume(base * newVol);
            }
        }

        const percent = Math.round(newVol * 100);
        const toastMsg = percent === 0 ? "Oyun Ses Düzeyi: Kapalı (%0)" : (percent === 100 ? "Oyun Ses Düzeyi: %100 (Maksimum)" : `Oyun Ses Düzeyi: %${percent}`);
        const speechMsg = percent === 0 ? "Oyun sesi kapatıldı" : (percent === 100 ? "Oyun ses düzeyi yüzde yüz, maksimum" : `Oyun ses düzeyi yüzde ${percent}`);

        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast(toastMsg, 'info');
        }
        if (typeof this.updateNvdaLiveRegion === 'function') {
            this.updateNvdaLiveRegion(speechMsg);
        }
        if (typeof this.speak === 'function') {
            this.speak(speechMsg);
        }

        // Kullanıcının yeni ses düzeyini hemen duyması için kısa navigasyon sesi çal
        if (newVol > 0 && typeof this.playNav === 'function') {
            this.playNav();
        }
    }

    applyBusSoundProfile(profile, busObj = null) {
        if (!profile) return;
        this.activeSoundProfile = profile;
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const currentBus = busObj || ((typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null);
        const nvh = (currentBus && typeof currentBus.nvhLevel === 'number') ? currentBus.nvhLevel : 70;
        const susp = (currentBus && typeof currentBus.suspensionComfort === 'number') ? currentBus.suspensionComfort : 70;

        this.activeBusNvh = nvh;
        this.activeBusSuspension = susp;

        // 1. Bas Güçlendirme / Eq Ayarı (Büyük motorlarda derin sub-bass rölanti titreşimi)
        if (this.engineBassFilter) {
            const boost = typeof profile.bassBoost === 'number' ? profile.bassBoost : 0;
            this.engineBassFilter.gain.setTargetAtTime(boost, now, 0.1);
        }

        // 2. Kabin Akustik NVH Ses Yalıtımı:
        // Setra (%98) ve Travego (%95) gibi lüks araçlarda motor sesi kadife gibi boğuk ve tok bir nefes (2200-2600 Hz) haline gelir.
        // Otokar/BMC gibi ekonomik şehir içi otobüslerde mekanik sesler daha açıktır (7000-8000 Hz).
        if (this.engineCabinFilter) {
            // Tıslama ve fan hışırtısını kesen tok dizel kabin yalıtımı (3200 Hz -> 1850 Hz)
            const normalizedNvh = Math.max(0, Math.min(1, (nvh - 55) / 45));
            const targetFreq = 3200 - (normalizedNvh * 1350);
            this.engineCabinFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
            this.engineCabinFilter.Q.setTargetAtTime(0.85, now, 0.15);
        }
    }

    updateRetarder(speed, isBraking) {
        if (!this.ctx) return;
        const profile = this.activeSoundProfile;
        // Varsayılan olarak tüm büyük belediye ve şehirlerarası otobüslerinde retarder aktiftir
        const hasRetarder = !profile || profile.hasRetarder !== false;
        if (!hasRetarder) {
            if (this.retarderGain) this.retarderGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
            const el = typeof document !== 'undefined' ? document.getElementById('hud-retarder') : null;
            if (el) el.style.display = 'none';
            return;
        }

        if (!this.retarderOsc) {
            // Gerçek Voith / ZF Hidrolik Retarder Akustiği (Çift Harmonik Türbin Islığı + Hidrolik Türbülans)
            this.retarderOsc = this.ctx.createOscillator();
            this.retarderOsc.type = 'sine'; // Ana hidrolik girdap frekansı
            this.retarderOsc2 = this.ctx.createOscillator();
            this.retarderOsc2.type = 'triangle'; // Şanzıman dişli ve türbin ıslığı harmonisi

            this.retarderFilter = this.ctx.createBiquadFilter();
            this.retarderFilter.type = 'bandpass';
            this.retarderFilter.Q.value = 5.5;

            this.retarderFilter2 = this.ctx.createBiquadFilter();
            this.retarderFilter2.type = 'peaking';
            this.retarderFilter2.gain.value = 6;
            this.retarderFilter2.Q.value = 4.0;

            this.retarderGain = this.ctx.createGain();
            this.retarderGain.gain.value = 0.0;

            // Retarder hidrodinamik yağ sirkülasyonu ve gövde türbülansı (Pink noise)
            const sampleRate = this.ctx.sampleRate || 44100;
            const bufferSize = sampleRate * 2;
            const noiseBuf = this.ctx.createBuffer(1, bufferSize, sampleRate);
            const output = noiseBuf.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + white * 0.0555179;
                b1 = 0.99332 * b1 + white * 0.0750759;
                b2 = 0.96900 * b2 + white * 0.1538520;
                output[i] = (b0 + b1 + b2 + white * 0.5362) * 0.16;
            }
            this.retarderTurbulenceSource = this.ctx.createBufferSource();
            this.retarderTurbulenceSource.buffer = noiseBuf;
            this.retarderTurbulenceSource.loop = true;

            this.retarderTurbulenceFilter = this.ctx.createBiquadFilter();
            this.retarderTurbulenceFilter.type = 'bandpass';
            this.retarderTurbulenceFilter.Q.value = 3.5;

            this.retarderTurbulenceGain = this.ctx.createGain();
            this.retarderTurbulenceGain.gain.value = 0.0;

            this.retarderTurbulenceSource.connect(this.retarderTurbulenceFilter);
            this.retarderTurbulenceFilter.connect(this.retarderTurbulenceGain);
            this.retarderTurbulenceGain.connect(this.retarderGain);

            this.retarderOsc.connect(this.retarderFilter);
            this.retarderOsc2.connect(this.retarderFilter2);
            this.retarderFilter.connect(this.retarderGain);
            this.retarderFilter2.connect(this.retarderGain);

            if (this.environmentMixer) this.retarderGain.connect(this.environmentMixer);
            else this.retarderGain.connect(this.ctx.destination);

            this.retarderOsc.start();
            this.retarderOsc2.start();
            this.retarderTurbulenceSource.start();
            this.wasRetarderEngaged = false;
        }

        const hasManualRetarder = (typeof Game !== 'undefined' && Game.retarderLevel && Game.retarderLevel > 0) || this.isRetarderManuallyEngaged;
        const isEngaged = (speed > 20 && isBraking) || (hasManualRetarder && speed > 8);
        if (isEngaged) {
            const pitchFactor = profile && profile.retarderPitch ? profile.retarderPitch : 1.0;
            const cabinDamping = profile && profile.cabinDamping ? profile.cabinDamping : 0.8;
            // Hıza bağlı gerçekçi Voith türbin frekans kayması
            const baseF = pitchFactor * (320 + Math.pow(speed / 90, 1.1) * 780);
            const harmF = baseF * 1.5;

            this.retarderOsc.frequency.setTargetAtTime(baseF, this.ctx.currentTime, 0.06);
            this.retarderOsc2.frequency.setTargetAtTime(harmF, this.ctx.currentTime, 0.06);

            this.retarderFilter.frequency.setTargetAtTime(baseF, this.ctx.currentTime, 0.06);
            this.retarderFilter2.frequency.setTargetAtTime(harmF, this.ctx.currentTime, 0.06);
            if (this.retarderTurbulenceFilter) {
                this.retarderTurbulenceFilter.frequency.setTargetAtTime(baseF * 0.75, this.ctx.currentTime, 0.06);
            }

            const targetGain = Math.min(0.28, (speed / 70) * 0.28) * cabinDamping;
            this.retarderGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.10);
            if (this.retarderTurbulenceGain) {
                this.retarderTurbulenceGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.10);
            }

            this.wasRetarderEngaged = true;
            const el = typeof document !== 'undefined' ? document.getElementById('hud-retarder') : null;
            if (el) el.style.display = 'inline-block';
        } else {
            if (this.wasRetarderEngaged && speed > 30) {
                // Retarder boşa çıktığında gerçekçi pnomatik hava tahliyesi
                this.wasRetarderEngaged = false;
                if (typeof this.playAirBrake === 'function') {
                    try { this.playAirBrake(); } catch (e) { }
                }
            } else {
                this.wasRetarderEngaged = false;
            }
            this.retarderGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.20);
            if (this.retarderTurbulenceGain) {
                this.retarderTurbulenceGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.20);
            }
            const el = typeof document !== 'undefined' ? document.getElementById('hud-retarder') : null;
            if (el) el.style.display = 'none';
        }
    }

    playRetarder(duration = 5, speed = 50) {
        this.init();
        this.isRetarderManuallyEngaged = true;
        this.updateRetarder(speed, true);
        if (this.retarderAutoStopTimer) {
            clearTimeout(this.retarderAutoStopTimer);
            this.retarderAutoStopTimer = null;
        }
        if (duration && duration > 0) {
            this.retarderAutoStopTimer = setTimeout(() => {
                // Sadece ayak freni simülasyonuysa otomatik kapat, kol çekiliyse kapatma
                if (typeof Game === 'undefined' || !Game.retarderLevel || Game.retarderLevel === 0) {
                    this.stopRetarder();
                }
            }, duration * 1000);
        }
    }

    stopRetarder() {
        this.isRetarderManuallyEngaged = false;
        if (this.retarderGain && this.ctx) {
            this.retarderGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        }
        const el = typeof document !== 'undefined' ? document.getElementById('hud-retarder') : null;
        if (el) el.style.display = 'none';
    }

    playDoorButtonTick() {
        this.init();
        if (typeof this.playSwitchClick === 'function') {
            this.playSwitchClick();
        } else if (typeof this.playTurnTick === 'function') {
            this.playTurnTick(0);
        }
    }

    playStopChime() {
        this.init();
        if (typeof this.playIBISChime === 'function') {
            this.playIBISChime();
        } else if (typeof this.playStationChime === 'function') {
            this.playStationChime();
        }
    }

    playRadioTalk() {
        this.init();
        if (typeof this.playRadioSquelchSound === 'function') {
            this.playRadioSquelchSound();
        } else if (typeof this.playRadioSquelch === 'function') {
            this.playRadioSquelch();
        }
    }

    playChime() {
        this.init();
        if (typeof this.playStationChime === 'function') {
            this.playStationChime();
        } else if (typeof this.playIBISChime === 'function') {
            this.playIBISChime();
        } else if (typeof this.playNavChime === 'function') {
            this.playNavChime();
        }
    }

    playWarning() {
        this.init();
        if (!this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(580, now);
            osc.frequency.setValueAtTime(440, now + 0.12);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
            osc.connect(gain);
            gain.connect(this.masterGain || this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.29);
        } catch (e) { }
    }

    playSuccess() {
        this.init();
        if (typeof this.playBadgeFanfare === 'function') {
            try { this.playBadgeFanfare(); return; } catch (e) { }
        }
        if (!this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
            freqs.forEach((f, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(f, now + (idx * 0.08));
                gain.gain.setValueAtTime(0.2, now + (idx * 0.08));
                gain.gain.exponentialRampToValueAtTime(0.005, now + (idx * 0.08) + 0.35);
                osc.connect(gain);
                gain.connect(this.masterGain || this.ctx.destination);
                osc.start(now + (idx * 0.08));
                osc.stop(now + (idx * 0.08) + 0.36);
            });
        } catch (e) { }
    }

    playNav() {
        if (this.isMuted) return;
        const now = Date.now();
        if (this._lastNavClickMs && (now - this._lastNavClickMs < 55)) return;
        this._lastNavClickMs = now;
        this.init();
        if (this.sounds && this.sounds.nav) {
            try {
                if (this.sounds.nav.playing()) this.sounds.nav.stop();
                this.sounds.nav.play();
            } catch (e) { }
        }
    }

    playSelect() {
        if (this.isMuted) return;
        const now = Date.now();
        if (this._lastSelectClickMs && (now - this._lastSelectClickMs < 65)) return;
        this._lastSelectClickMs = now;
        this.init();
        if (this.sounds && this.sounds.select) {
            try {
                if (this.sounds.select.playing()) this.sounds.select.stop();
                this.sounds.select.play();
            } catch (e) { }
        }
    }

    createSyntheticIdleBuffer() {
        if (!this.ctx) {
            this.ctx = Howler.ctx || new (window.AudioContext || window.webkitAudioContext)();
        }
        const sampleRate = this.ctx.sampleRate || 44100;
        const duration = 2.0;
        const length = Math.floor(sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        const baseFreq = 16.0;
        let lastNoise = 0;
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            const pulse = Math.pow(Math.max(0, Math.sin(2 * Math.PI * baseFreq * t)), 3) * 0.6;
            const subHarmonic = Math.sin(2 * Math.PI * (baseFreq * 0.5) * t) * 0.25;
            const highHarmonic = Math.sin(2 * Math.PI * (baseFreq * 2.0) * t) * 0.15;
            const metallic = Math.sin(2 * Math.PI * (baseFreq * 4.0) * t) * 0.08;
            const white = Math.random() * 2 - 1;
            lastNoise = (lastNoise + 0.05 * white) / 1.05;

            data[i] = (pulse + subHarmonic + highHarmonic + metallic + (lastNoise * 0.4)) * 0.7;
        }
        this.syntheticIdleBuffer = buffer;
        if (!this.idleBuffer) this.idleBuffer = buffer;
        if (!this.pureIdleBuffer) this.pureIdleBuffer = buffer;
        return buffer;
    }

    startEngine() {
        this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
        if (this.isEngineRunning) return;

        this.isEngineRunning = true;

        const launchIdle = () => {
            if (!this.isEngineRunning || this.idleSource) return;

            const currentBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
            let activeBuffer = this.pureIdleBuffer || this.idleBuffer;
            if (currentBus) {
                const grp = currentBus.soundGroup || (currentBus.soundProfile ? currentBus.soundProfile.soundGroup : '');
                if (this.groupBuffers && this.groupBuffers[grp]) {
                    activeBuffer = this.groupBuffers[grp];
                } else if (grp === 'scania_dc13' || currentBus.id.includes('irizar')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.scania_dc13) || this.coachTerminalIdleBuffer || this.pureIdleBuffer || this.idleBuffer;
                } else if (grp === 'daf_paccar' || currentBus.id.includes('safir')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.daf_paccar) || this.pureIdleBuffer || this.idleBuffer;
                } else if (grp === 'man_d26' || currentBus.id.includes('man_lions') || currentBus.id.includes('neoplan')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.man_d26) || this.pureIdleBuffer || this.idleBuffer;
                } else if (grp === 'v8_bass' || currentBus.id.includes('o403')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.v8_bass) || this.bassIdleBuffer || this.pureIdleBuffer || this.idleBuffer;
                } else if (grp === 'articulated' || currentBus.id.includes('conecto_g')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.articulated) || this.cityIdleBuffer || this.idleBuffer;
                } else if (grp === 'conecto_solo' || currentBus.id === 'mercedes_conecto_12m') {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.conecto_solo) || this.cityIdleBuffer || this.idleBuffer;
                } else if (grp === 'coach_terminal' || currentBus.id.includes('tourismo')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.coach_terminal) || this.coachTerminalIdleBuffer || this.pureIdleBuffer || this.idleBuffer;
                } else if (grp === 'midibus' || currentBus.id.includes('novo')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.midibus) || this.cityIdleBuffer || this.idleBuffer;
                } else if (grp === 'city_cummins' || currentBus.id.includes('kent') || currentBus.id.includes('neocity')) {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.city_cummins) || this.cityIdleBuffer || this.idleBuffer;
                } else {
                    activeBuffer = (this.groupBuffers && this.groupBuffers.pure_v6) || this.pureIdleBuffer || this.idleBuffer;
                }
            }
            if (!activeBuffer) {
                activeBuffer = this.syntheticIdleBuffer || this.createSyntheticIdleBuffer();
            }
            if (activeBuffer && this.ctx) {
                this.idleSource = this.ctx.createBufferSource();
                this.idleSource.buffer = activeBuffer;
                this.idleSource.loop = true;
                this.idleSource.loopStart = 0;
                this.idleSource.loopEnd = activeBuffer.duration;

                this.idleGain = this.ctx.createGain();
                this.idleGain.gain.value = 0.54;

                if (!this.enginePanner) {
                    this.enginePanner = this.ctx.createStereoPanner();
                    this.enginePanner.pan.value = 0;
                    this.enginePanner.connect(this.environmentMixer);
                }

                if (!this.engineBassFilter) {
                    this.engineBassFilter = this.ctx.createBiquadFilter();
                    this.engineBassFilter.type = 'lowshelf';
                    this.engineBassFilter.frequency.value = 160;
                    this.engineBassFilter.gain.value = 0;
                }
                if (!this.engineCabinFilter) {
                    this.engineCabinFilter = this.ctx.createBiquadFilter();
                    this.engineCabinFilter.type = 'lowpass';
                    this.engineCabinFilter.frequency.value = 3000;
                }

                this.idleSource.connect(this.engineBassFilter);
                this.engineBassFilter.connect(this.engineCabinFilter);
                this.engineCabinFilter.connect(this.idleGain);
                this.idleGain.connect(this.enginePanner);

                if (currentBus && currentBus.soundProfile) {
                    this.applyBusSoundProfile(currentBus.soundProfile);
                }

                // Rölanti ses seviyesi tamamen sabittir; tremolo/dalgalanma yapan LFO bağlantısı kaldırıldı.

                try {
                    this.idleSource.start(0);
                } catch (e) { }
            }
        };

        let startedViaEnd = false;
        if (this.sounds && this.sounds.start) {
            try {
                this.sounds.start.once('end', () => {
                    startedViaEnd = true;
                    launchIdle();
                });
                this.sounds.start.play();
            } catch (e) {
                launchIdle();
            }
            setTimeout(() => {
                if (!startedViaEnd && this.isEngineRunning) {
                    launchIdle();
                }
            }, 1400);
        } else {
            launchIdle();
        }
    }

    stopEngine() {
        if (!this.isEngineRunning) return;

        if (this.idleSource && this.idleGain) {
            const now = this.ctx.currentTime;
            this.idleGain.gain.setTargetAtTime(0, now, 0.1); // Yumuşak sönümlenme
            const src = this.idleSource;
            const dmgLfo = this.engineDamageLfo;
            const dmgGain = this.engineDamageGain;
            setTimeout(() => {
                try {
                    src.stop();
                    src.disconnect();
                    if (dmgLfo) { dmgLfo.stop(); dmgLfo.disconnect(); }
                    if (dmgGain) { dmgGain.disconnect(); }
                } catch (e) { }
            }, 500);
            this.idleSource = null;
            this.idleGain = null;
            this.engineDamageLfo = null;
            this.engineDamageGain = null;
        }
        this.isEngineRunning = false;
        if (typeof this.stopReverseBeep === 'function') {
            this.stopReverseBeep();
        }
        if (typeof this.stopAllRoadSounds === 'function') {
            this.stopAllRoadSounds();
        }
    }

    initTireNoise() {
        if (!this.ctx || this.tireNoiseSource) return;

        // Create pink/brownish noise buffer
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            let white = Math.random() * 2 - 1;
            output[i] = (lastOut + (0.02 * white)) / 1.02; // Brown noise approximation
            lastOut = output[i];
            output[i] *= 3.5; // Compensate gain
        }

        this.tireNoiseSource = this.ctx.createBufferSource();
        this.tireNoiseSource.buffer = buffer;
        this.tireNoiseSource.loop = true;

        this.tireFilter = this.ctx.createBiquadFilter();
        this.tireFilter.type = 'lowpass';
        this.tireFilter.frequency.value = 400;

        this.tireGain = this.ctx.createGain();
        this.tireGain.gain.value = 0;

        this.tireNoiseSource.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireGain.connect(this.environmentMixer); // Connect to environment mixer so windows affect it

        // Yapay brown noise kaldirildi, gercek ses kayitlari kullaniliyor
        this.tireGain.gain.value = 0;
    }

    updateTireNoise(speed, roadType, passengersCount = 0) {
        if (!this.tireGain || !this.tireFilter) return;

        // Araç duruyorsa veya hız çok düşükse tüm yol ve rüzgar seslerini yumuşakça sustur
        if (isNaN(speed) || speed < 2) {
            this.tireGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
            this.stopAllRoadSounds();
            this.lastTireUpdateTime = 0;
            return;
        }

        // Zaman farkı ve kat edilen mesafe hesabı
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
        let dt = 0.016;
        if (this.lastTireUpdateTime > 0) {
            dt = Math.min(now - this.lastTireUpdateTime, 0.1);
        }
        this.lastTireUpdateTime = now;
        const metersMoved = (speed / 3.6) * dt;

        // Yol tipi ayrıştırma
        const isGravel = (roadType === "Çakıllı Yol");
        const isSandDirt = (roadType === "Kumlu Yol" || roadType === "Toprak Yol");
        const isGrass = (roadType === "Çimenli Yol");
        const isAsphalt = !isGravel && !isSandDirt && !isGrass; // "Asfalt Cadde", "Sahil Şeridi Yolu", "Mahalle Sokağı"

        const windowVolBoost = this.isWindowOpen ? 0.15 : 0;

        // 0. DOĞAL ÇEVRE & ŞEHİR AMBİYANSI (Yalnızca düşük hızda duyulur; 40 km/s üstünde kuş/park sesi tamamen susar ki yüksek hız hissi kırılmasın!)
        if (this.sounds && this.sounds.cityAmbience) {
            if (speed >= 42) {
                if (this.sounds.cityAmbience.playing()) {
                    this.sounds.cityAmbience.volume(0);
                    this.sounds.cityAmbience.pause();
                }
            } else {
                if (!this.sounds.cityAmbience.playing()) {
                    this.sounds.cityAmbience.volume(0);
                    this.sounds.cityAmbience.play();
                }
                const fadeRatio = Math.max(0, 1 - (speed / 42));
                const baseAmb = this.isWindowOpen ? 0.36 : 0.18;
                this.sounds.cityAmbience.volume(baseAmb * fadeRatio);
            }
        }

        // Otobüs İçi Klima / Havalandırma Ambiyansı (Yalnızca klima açıkken çok hafif üfler; tıslama yapmaz)
        if (this.sounds && this.sounds.cabinAmbience) {
            const acActive = (typeof Game !== 'undefined' && !!Game.isACOn);
            if (!acActive || speed < 2) {
                if (this.sounds.cabinAmbience.playing()) {
                    this.sounds.cabinAmbience.fade(this.sounds.cabinAmbience.volume(), 0, 300);
                    setTimeout(() => { if ((!acActive || speed < 2) && this.sounds.cabinAmbience) this.sounds.cabinAmbience.pause(); }, 320);
                }
            } else {
                if (!this.sounds.cabinAmbience.playing()) {
                    this.sounds.cabinAmbience.volume(0);
                    this.sounds.cabinAmbience.play();
                }
                this.sounds.cabinAmbience.volume(0.04);
            }
        }

        // 1. ASFALT YOL SESİ (Hızla birlikte belirginleşen ve hızlanan tok lastik yuvarlanması - 100 km/s'de gerçek sürat hissi verir, tıslama yapmaz!)
        if (isAsphalt && this.sounds.roadAsphalt) {
            const speedNorm = Math.min(1.2, Math.max(0, speed / 100));
            const targetAsphaltVol = Math.min(0.34, 0.04 + (speedNorm * 0.24) + (this.isWindowOpen ? 0.06 : 0));
            const targetAsphaltRate = Math.min(1.62, Math.max(0.75, 0.75 + (speedNorm * 0.76)));
            if (!this.sounds.roadAsphalt.playing()) {
                this.sounds.roadAsphalt.volume(0);
                this.sounds.roadAsphalt.play();
            }
            this.sounds.roadAsphalt.volume(targetAsphaltVol);
            this.sounds.roadAsphalt.rate(targetAsphaltRate);
        } else if (this.sounds.roadAsphalt && this.sounds.roadAsphalt.playing()) {
            this.sounds.roadAsphalt.fade(this.sounds.roadAsphalt.volume(), 0, 200);
            setTimeout(() => { if (!isAsphalt && this.sounds.roadAsphalt) this.sounds.roadAsphalt.pause(); }, 200);
        }

        // 2. ÇAKILLI YOL SESİ (freesound_road_gravel.mp3)
        if (isGravel && this.sounds.roadGravel) {
            const targetGravelVol = Math.min(0.80, (speed / 70) * 0.55 + 0.20 + windowVolBoost);
            const targetGravelRate = Math.min(1.25, Math.max(0.80, 0.80 + (speed / 100) * 0.40));
            if (!this.sounds.roadGravel.playing()) {
                this.sounds.roadGravel.volume(0);
                this.sounds.roadGravel.play();
            }
            this.sounds.roadGravel.volume(targetGravelVol);
            this.sounds.roadGravel.rate(targetGravelRate);
        } else if (this.sounds.roadGravel && this.sounds.roadGravel.playing()) {
            this.sounds.roadGravel.fade(this.sounds.roadGravel.volume(), 0, 200);
            setTimeout(() => { if (!isGravel && this.sounds.roadGravel) this.sounds.roadGravel.pause(); }, 200);
        }

        // 3. KUMLU / TOPRAK YOL SESİ (freesound_road_gravel_asphalt.mp3)
        if (isSandDirt && this.sounds.roadGravelAsphalt) {
            const targetSandVol = Math.min(0.75, (speed / 70) * 0.50 + 0.18 + windowVolBoost);
            const targetSandRate = Math.min(1.20, Math.max(0.85, 0.85 + (speed / 100) * 0.35));
            if (!this.sounds.roadGravelAsphalt.playing()) {
                this.sounds.roadGravelAsphalt.volume(0);
                this.sounds.roadGravelAsphalt.play();
            }
            this.sounds.roadGravelAsphalt.volume(targetSandVol);
            this.sounds.roadGravelAsphalt.rate(targetSandRate);
        } else if (this.sounds.roadGravelAsphalt && this.sounds.roadGravelAsphalt.playing()) {
            this.sounds.roadGravelAsphalt.fade(this.sounds.roadGravelAsphalt.volume(), 0, 200);
            setTimeout(() => { if (!isSandDirt && this.sounds.roadGravelAsphalt) this.sounds.roadGravelAsphalt.pause(); }, 200);
        }

        // 4. AÇIK CAM RÜZGAR SESİ (Cam kapalıyken tamamen sessizdir, tıslama yapmaz; yalnız Home ile cam açıkken ve yüksek hızda hafif duyulur)
        if (this.isWindowOpen && speed >= 65 && this.sounds.roadWind) {
            const targetWindVol = Math.min(0.22, ((speed - 65) / 65) * 0.20);
            const targetWindRate = Math.min(1.15, 0.90 + (speed / 120) * 0.20);
            if (!this.sounds.roadWind.playing()) {
                this.sounds.roadWind.volume(0);
                this.sounds.roadWind.play();
            }
            this.sounds.roadWind.volume(targetWindVol);
            this.sounds.roadWind.rate(targetWindRate);
        } else if (this.sounds.roadWind && this.sounds.roadWind.playing()) {
            this.sounds.roadWind.fade(this.sounds.roadWind.volume(), 0, 200);
            setTimeout(() => { if ((!this.isWindowOpen || speed < 65) && this.sounds.roadWind) this.sounds.roadWind.pause(); }, 220);
        }

        // 5. Yol derz vuruntusu (davul/çekiç hissini önlemek için kaldırıldı)

        // 6. SENTETİK DÜŞÜK FREKANS GÖVDE TİTREŞİMİ (Arka plan dolgusu)
        let subGain = (speed / 100) * 0.18;
        let cutoff = 350 + (speed * 2);
        this.tireFilter.type = 'lowpass';
        this.tireFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.1);
        this.tireFilter.Q.setTargetAtTime(1.0, this.ctx.currentTime, 0.1);
        this.tireGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); // Yapay gurultu susturuldu
    }

    playRoadJointHit(speed = 45) {
        // Davul/çekiç hissi veren vuruntu sesleri iptal edildi
        return;
    }

    // =========================================================================
    // KARAYOLU GERÇEKÇİ AKUSTİK MODÜLLERİ (TÜNEL YANKISI, KÖPRÜ DERZİ, ÇUKUR, TRAFİK IŞIKLARI)
    // =========================================================================

    initTunnelAcoustics() {
        if (!this.ctx || this.tunnelConvolver) return;
        try {
            const duration = 2.2;
            const decay = 2.0;
            const rate = this.ctx.sampleRate;
            const length = Math.floor(rate * duration);
            const impulse = this.ctx.createBuffer(2, length, rate);
            const left = impulse.getChannelData(0);
            const right = impulse.getChannelData(1);

            for (let i = 0; i < length; i++) {
                const t = i / rate;
                const env = Math.pow(1 - t / duration, decay);
                left[i] = (Math.random() * 2 - 1) * env;
                right[i] = (Math.random() * 2 - 1) * env;
            }

            this.tunnelConvolver = this.ctx.createConvolver();
            this.tunnelConvolver.buffer = impulse;

            this.tunnelFilter = this.ctx.createBiquadFilter();
            this.tunnelFilter.type = 'lowpass';
            this.tunnelFilter.frequency.value = 1800; // Beton tünel sönümlemesi

            this.tunnelDelay = this.ctx.createDelay();
            this.tunnelDelay.delayTime.value = 0.16; // 160ms eko aralığı

            this.tunnelFeedback = this.ctx.createGain();
            this.tunnelFeedback.gain.value = 0.30;

            this.tunnelDelay.connect(this.tunnelFeedback);
            this.tunnelFeedback.connect(this.tunnelDelay);

            this.tunnelWetGain = this.ctx.createGain();
            this.tunnelWetGain.gain.value = 0.0; // Varsayılan açık hava: 0

            if (this.envMerger) {
                this.envMerger.connect(this.tunnelFilter);
                this.tunnelFilter.connect(this.tunnelConvolver);
                this.tunnelFilter.connect(this.tunnelDelay);
                this.tunnelConvolver.connect(this.tunnelWetGain);
                this.tunnelDelay.connect(this.tunnelWetGain);
                this.tunnelWetGain.connect(this.ctx.destination);
            }
        } catch (e) {
            console.error("Tunnel acoustics init error:", e);
        }
    }

    setTunnelMode(isActive) {
        if (!this.ctx) return;
        this.initTunnelAcoustics();
        if (!this.tunnelWetGain) return;
        const now = this.ctx.currentTime;
        this.isInsideTunnel = isActive;
        this.tunnelWetGain.gain.cancelScheduledValues(now);
        this.tunnelWetGain.gain.setValueAtTime(this.tunnelWetGain.gain.value, now);
        if (isActive) {
            // Tünele girince yankı 1.2 sn içinde derinleşir
            this.tunnelWetGain.gain.linearRampToValueAtTime(0.50, now + 1.2);
        } else {
            // Tünelden çıkınca açık havaya döner
            this.tunnelWetGain.gain.linearRampToValueAtTime(0.0, now + 0.8);
        }
    }

    // Köprü / Viyadük çelik genleşme derzi vuruntusu (tak-tak, tak-tak)
    playBridgeJoint(speed = 50) {
        if (!this.ctx) return;
        const volumeFactor = Math.min(1.0, 0.4 + (speed / 100) * 0.6);
        const rateFactor = Math.min(1.2, 0.9 + (speed / 120) * 0.3);
        const wheelbaseDelay = Math.max(70, Math.min(260, (12 / Math.max(10, (speed / 3.6))) * 1000));

        // Ön aks derz darbesi (Stereo hafif sol)
        if (this.sounds && this.sounds.roadJointHit1) {
            try {
                const id1 = this.sounds.roadJointHit1.play();
                this.sounds.roadJointHit1.volume(0.80 * volumeFactor, id1);
                this.sounds.roadJointHit1.rate(rateFactor, id1);
                if (typeof this.sounds.roadJointHit1.stereo === 'function') this.sounds.roadJointHit1.stereo(-0.25, id1);
            } catch (e) { }
        }
        // Arka aks derz darbesi (Stereo hafif sağ, dingil mesafesi gecikmesiyle)
        setTimeout(() => {
            if (this.sounds && this.sounds.roadJointHit2) {
                try {
                    const id2 = this.sounds.roadJointHit2.play();
                    this.sounds.roadJointHit2.volume(0.90 * volumeFactor, id2);
                    this.sounds.roadJointHit2.rate(rateFactor * 0.96, id2);
                    if (typeof this.sounds.roadJointHit2.stereo === 'function') this.sounds.roadJointHit2.stereo(0.25, id2);
                } catch (e) { }
            }
        }, wheelbaseDelay);
    }

    // Hız Kesici Kasis (Speed Bump) - Çift dingil vuruntusu ve süspansiyon esnemesi
    playSpeedBump(speed = 30) {
        if (!this.ctx) return;
        const isFast = speed > 30;
        const susp = this.activeBusSuspension || 70;
        const suspDamping = Math.max(0.40, 1.0 - (((susp - 55) / 45) * 0.55));
        const volumeFactor = Math.min(1.0, 0.50 + (speed / 80) * 0.50);
        const wheelbaseDelay = Math.max(90, Math.min(250, (12 / Math.max(10, (speed / 3.6))) * 1000));

        // 1. Ön Aks Kasis Darbesi (Stereo hafif sol)
        if (this.sounds && this.sounds.roadJointHit) {
            try {
                const id1 = this.sounds.roadJointHit.play();
                this.sounds.roadJointHit.volume(0.85 * volumeFactor * suspDamping, id1);
                this.sounds.roadJointHit.rate(isFast ? 0.95 : 1.15, id1);
                if (typeof this.sounds.roadJointHit.stereo === 'function') this.sounds.roadJointHit.stereo(-0.25, id1);
            } catch (e) { }
        }

        // 2. Arka Aks Kasis Darbesi (Dingil gecikmesiyle)
        setTimeout(() => {
            const snd2 = (this.sounds && this.sounds.roadJointHit2) ? this.sounds.roadJointHit2 : (this.sounds ? this.sounds.roadJointHit : null);
            if (snd2) {
                try {
                    const id2 = snd2.play();
                    snd2.volume(0.95 * volumeFactor * suspDamping, id2);
                    snd2.rate(isFast ? 0.90 : 1.05, id2);
                    if (typeof snd2.stereo === 'function') snd2.stereo(0.25, id2);
                } catch (e) { }
            }
        }, wheelbaseDelay);

        // 3. Sert geçişte yolcu sarsılma iniltisi (yalnızca araçta yolcu varken)
        if (isFast && typeof this.playPassengerShock === 'function' && (typeof Game === 'undefined' || (Game.passengersOnBoard || 0) > 0)) {
            setTimeout(() => {
                if (typeof Game === 'undefined' || (Game.passengersOnBoard || 0) > 0) {
                    this.playPassengerShock();
                }
            }, wheelbaseDelay + 80);
        }
    }

    // Asfalt Çukuru (Pothole Thump) - Hangi tekerlek girdiyse o hoparlörden sert darbe
    playPotholeThump(side = 'right', speed = 50) {
        if (!this.ctx) return;
        const isSevere = speed > 35;
        const susp = this.activeBusSuspension || 70;
        const suspDamping = Math.max(0.40, 1.0 - (((susp - 55) / 45) * 0.55));
        const gainVal = (isSevere ? 0.95 : 0.65) * suspDamping;
        const panVal = (side === 'left') ? -0.75 : 0.75;
        const rateVal = (isSevere ? 1.05 : 0.92);

        if (this.sounds && this.sounds.roadJointHit) {
            try {
                const id = this.sounds.roadJointHit.play();
                this.sounds.roadJointHit.volume(gainVal, id);
                this.sounds.roadJointHit.rate(rateVal, id);
                if (typeof this.sounds.roadJointHit.stereo === 'function') this.sounds.roadJointHit.stereo(panVal, id);
            } catch (e) { }
        }
    }

    // Trafik Işıkları Akustik Sinyalizasyonu (Görme Engelliler İçin)
    playTrafficLightTone(type = 'red') {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);

        if (type === 'red') {
            osc.frequency.setValueAtTime(750, now);
            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.start(now);
            osc.stop(now + 0.09);
        } else if (type === 'green') {
            osc.frequency.setValueAtTime(1050, now);
            osc.frequency.setValueAtTime(1400, now + 0.06);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.start(now);
            osc.stop(now + 0.15);
        }
    }

    // Uzaktaki Ender Kaza Sesi
    playDistantCrash(pan = 0.5) {
        if (!this.sounds || !this.sounds.crash || this.isMuted) return;
        const volScale = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volScale <= 0.01) return;
        const safePan = Math.max(-1, Math.min(1, Number(pan) || 0));
        const id = this.sounds.crash.play();
        if (typeof this.sounds.crash.stereo === 'function') {
            this.sounds.crash.stereo(safePan, id);
        }
        this.sounds.crash.volume(Math.min(1.0, 0.35 * volScale), id);
    }

    // --- FREESOUND GERÇEK YOLCU AKUSTİK TEPKİLERİ ---
    playPassengerShock() {
        if (!this.sounds || !this.sounds.passengerShock || this.isMuted) return;
        const volScale = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volScale <= 0.01) return;
        const now = performance.now();
        if (this.lastPassengerShockTime && (now - this.lastPassengerShockTime < 6000)) return;
        this.lastPassengerShockTime = now;
        try {
            const id = this.sounds.passengerShock.play();
            if (typeof this.sounds.passengerShock.stereo === 'function') {
                this.sounds.passengerShock.stereo((Math.random() - 0.5) * 0.5, id);
            }
            this.sounds.passengerShock.volume(0.85 * volScale, id);
        } catch (e) { }
    }

    playPassengerBump() {
        if (!this.sounds || !this.sounds.passengerBump || this.isMuted) return;
        const volScale = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volScale <= 0.01) return;
        const now = performance.now();
        if (this.lastPassengerBumpTime && (now - this.lastPassengerBumpTime < 5000)) return;
        this.lastPassengerBumpTime = now;
        try {
            const id = this.sounds.passengerBump.play();
            if (typeof this.sounds.passengerBump.stereo === 'function') {
                this.sounds.passengerBump.stereo((Math.random() - 0.5) * 0.5, id);
            }
            this.sounds.passengerBump.volume(0.85 * volScale, id);
        } catch (e) { }
    }

    playPassengerDiscontent() {
        if (!this.sounds || !this.sounds.passengerDiscontent || this.isMuted) return;
        const volScale = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volScale <= 0.01) return;
        const now = performance.now();
        if (this.lastPassengerDiscontentTime && (now - this.lastPassengerDiscontentTime < 14000)) return;
        this.lastPassengerDiscontentTime = now;
        try {
            const id = this.sounds.passengerDiscontent.play();
            if (typeof this.sounds.passengerDiscontent.stereo === 'function') {
                this.sounds.passengerDiscontent.stereo((Math.random() - 0.5) * 0.5, id);
            }
            this.sounds.passengerDiscontent.volume(0.80 * volScale, id);
        } catch (e) { }
    }

    playPassengerGroan() {
        if (!this.sounds || !this.sounds.passengerGroan || this.isMuted) return;
        const volScale = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volScale <= 0.01) return;
        const now = performance.now();
        if (this.lastPassengerGroanTime && (now - this.lastPassengerGroanTime < 22000)) return;
        this.lastPassengerGroanTime = now;
        try {
            const id = this.sounds.passengerGroan.play();
            if (typeof this.sounds.passengerGroan.stereo === 'function') {
                this.sounds.passengerGroan.stereo((Math.random() - 0.5) * 0.5, id);
            }
            this.sounds.passengerGroan.volume(0.80 * volScale, id);
        } catch (e) { }
    }

    updatePassengerCabinMurmur(passengerCount = 0, isDriving = false) {
        if (!this.sounds || !this.sounds.passengerMurmur) return;
        const volScale = (!this.isMuted && typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : (this.isMuted ? 0 : 1.0);
        const manualRpMurmur = (typeof RoleplaySystem !== 'undefined' && RoleplaySystem.isMurmurPlaying);
        if (!isDriving || passengerCount < 3 || volScale <= 0.01 || manualRpMurmur) {
            this._lastMurmurTargetVol = 0;
            if (this.sounds.passengerMurmur.playing() && !this._murmurFadingOut) {
                this._murmurFadingOut = true;
                this.sounds.passengerMurmur.fade(this.sounds.passengerMurmur.volume(), 0, 500);
                if (this._murmurPauseTimer) clearTimeout(this._murmurPauseTimer);
                this._murmurPauseTimer = setTimeout(() => {
                    this._murmurFadingOut = false;
                    this._murmurPauseTimer = null;
                    try {
                        if (this.sounds && this.sounds.passengerMurmur && (this._lastMurmurTargetVol || 0) <= 0.005) {
                            this.sounds.passengerMurmur.pause();
                        }
                    } catch (e) { }
                }, 520);
            }
            return;
        }

        if (this._murmurPauseTimer) {
            clearTimeout(this._murmurPauseTimer);
            this._murmurPauseTimer = null;
        }
        this._murmurFadingOut = false;

        // En az 3 yolcu varken tatlı kabin mırıltısı (her karede fade sıfırlanmasını önlemek için eşikli güncelleme)
        const duckMult = this._isDuckedForAnnouncement ? 0.28 : 1.0;
        const targetVol = Math.min(0.11, 0.025 + (passengerCount / 60) * 0.085) * volScale * duckMult;
        if (!this.sounds.passengerMurmur.playing()) {
            this._lastMurmurTargetVol = targetVol;
            this.sounds.passengerMurmur.volume(0);
            this.sounds.passengerMurmur.play();
            this.sounds.passengerMurmur.fade(0, targetVol, 900);
        } else if (typeof this._lastMurmurTargetVol !== 'number' || Math.abs(this._lastMurmurTargetVol - targetVol) > 0.008) {
            this._lastMurmurTargetVol = targetVol;
            this.sounds.passengerMurmur.fade(this.sounds.passengerMurmur.volume(), targetVol, 400);
        }
    }

    // --- FREESOUND SİNEMATİK SAHNE VE ATMOSFER METOTLARI ---
    playTeaPour() {
        if (this.sounds && this.sounds.teaPour) this.sounds.teaPour.play();
    }

    playTeaStir() {
        if (this.sounds && this.sounds.teaStir) this.sounds.teaStir.play();
    }

    playTrolleyCart() {
        if (this.sounds && this.sounds.trolleyCart) this.sounds.trolleyCart.play();
    }

    playSnackWrapper() {
        if (this.sounds && this.sounds.snackWrapper) this.sounds.snackWrapper.play();
    }

    playFullRefreshmentService() {
        // İkram servisi sinematiği:
        // 1. Koridorda servis arabası tekerlek tıkırtısı (0s)
        this.playTrolleyCart();
        // 2. Kek / bisküvi paketi açılma hışırtısı (1.0s)
        setTimeout(() => { this.playSnackWrapper(); }, 1000);
        // 3. Termostan sıcak çay dökülüşü (2.2s)
        setTimeout(() => { this.playTeaPour(); }, 2200);
        // 4. Çay kaşığı çınlaması (3.8s)
        setTimeout(() => { this.playTeaStir(); }, 3800);
    }

    playStationChime() {
        if (this.sounds && this.sounds.stationChime) this.sounds.stationChime.play();
    }

    playLuggageSuitcase() {
        if (this.sounds && this.sounds.luggageSuitcase) this.sounds.luggageSuitcase.play();
    }

    playPoliceSiren() {
        if (this.sounds && this.sounds.policeSiren) this.sounds.policeSiren.play();
    }

    playTachographPrint() {
        if (this.sounds && this.sounds.tachographPrint) this.sounds.tachographPrint.play();
    }

    playThunderclap() {
        if (this.sounds && this.sounds.thunderclap) {
            const id = this.sounds.thunderclap.play();
            if (typeof this.sounds.thunderclap.stereo === 'function') {
                this.sounds.thunderclap.stereo((Math.random() - 0.5) * 0.8, id);
            }
        }
    }

    playDistantFoghorn() {
        if (this.sounds && this.sounds.distantFoghorn) this.sounds.distantFoghorn.play();
    }

    playRadioSquelchSound() {
        if (this.sounds && this.sounds.radioSquelch) this.sounds.radioSquelch.play();
    }

    playHandbrakeAir() {
        if (this.sounds && this.sounds.handbrakeAir) {
            try { this.sounds.handbrakeAir.play(); } catch (e) { }
        } else if (typeof this.playAirBrake === 'function') {
            this.playAirBrake();
        }
    }

    _playSingleReversePulse() {
        if (!this.isReverseBeeping) return;
        this.init();
        if (!this.ctx) return;
        const volPref = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volPref <= 0.01) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }

        try {
            const now = this.ctx.currentTime;
            const peakGain = Math.min(0.32, 0.25 * Math.max(0.35, volPref));
            // Kısa, pürüzsüz, tıkırtısız ve yabancı motor sesi içermeyen geri vites sinyali (0.17s bip + 0.39s sessizlik)
            const tStart = now + 0.005;
            const tHoldEnd = tStart + 0.010 + 0.140;
            const tEnd = tHoldEnd + 0.020;

            const masterGain = this.ctx.createGain();
            masterGain.gain.setValueAtTime(1.0, now);
            this._activeReversePulseGain = masterGain;

            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(2300, now);
            lp.Q.setValueAtTime(0.7, now);

            masterGain.connect(lp);
            lp.connect(this.ctx.destination);

            const osc = this.ctx.createOscillator();
            const env = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1210, tStart);

            env.gain.setValueAtTime(0.0001, tStart);
            env.gain.linearRampToValueAtTime(peakGain, tStart + 0.010);
            env.gain.setValueAtTime(peakGain, tHoldEnd);
            env.gain.linearRampToValueAtTime(0.0001, tEnd);

            osc.connect(env);
            env.connect(masterGain);
            osc.start(tStart);
            osc.stop(tEnd + 0.01);

            const bodyOsc = this.ctx.createOscillator();
            const bodyEnv = this.ctx.createGain();
            bodyOsc.type = 'triangle';
            bodyOsc.frequency.setValueAtTime(1210, tStart);

            bodyEnv.gain.setValueAtTime(0.0001, tStart);
            bodyEnv.gain.linearRampToValueAtTime(peakGain * 0.16, tStart + 0.010);
            bodyEnv.gain.setValueAtTime(peakGain * 0.16, tHoldEnd);
            bodyEnv.gain.linearRampToValueAtTime(0.0001, tEnd);

            bodyOsc.connect(bodyEnv);
            bodyEnv.connect(masterGain);
            bodyOsc.start(tStart);
            bodyOsc.stop(tEnd + 0.01);
        } catch (e) { }
    }

    startReverseBeep() {
        if (this.isReverseBeeping) return;
        this.isReverseBeeping = true;
        if (this._reverseBeepInterval) {
            clearInterval(this._reverseBeepInterval);
            this._reverseBeepInterval = null;
        }
        this._playSingleReversePulse();
        this._reverseBeepInterval = setInterval(() => {
            if (!this.isReverseBeeping) {
                clearInterval(this._reverseBeepInterval);
                this._reverseBeepInterval = null;
                return;
            }
            this._playSingleReversePulse();
        }, 560);
    }

    stopReverseBeep() {
        if (this._reverseBeepInterval) {
            clearInterval(this._reverseBeepInterval);
            this._reverseBeepInterval = null;
        }
        if (!this.isReverseBeeping && !this._activeReversePulseGain) return;
        this.isReverseBeeping = false;
        if (this._activeReversePulseGain && this.ctx) {
            try {
                const now = this.ctx.currentTime;
                this._activeReversePulseGain.gain.cancelScheduledValues(now);
                this._activeReversePulseGain.gain.setValueAtTime(this._activeReversePulseGain.gain.value || 0.2, now);
                this._activeReversePulseGain.gain.linearRampToValueAtTime(0.0001, now + 0.015);
            } catch (e) { }
            this._activeReversePulseGain = null;
        }
        if (this.sounds && this.sounds.reverseBeep) {
            try { this.sounds.reverseBeep.stop(); } catch (e) { }
        }
    }

    toggleReverseBeepDemo() {
        if (this._reverseDemoTimeout) {
            clearTimeout(this._reverseDemoTimeout);
            this._reverseDemoTimeout = null;
        }
        if (this.isReverseBeeping) {
            this.stopReverseBeep();
        } else {
            this.startReverseBeep();
            this._reverseDemoTimeout = setTimeout(() => {
                this.stopReverseBeep();
                this._reverseDemoTimeout = null;
            }, 2200);
        }
    }

    updateCrowdAmbience(passengerCount = 0, isDoorOpen = false, isStation = false) {
        if (!this.sounds || !this.sounds.crowdWalla) return;
        const volScale = (!this.isMuted && typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : (this.isMuted ? 0 : 1.0);
        let rawVol = 0;
        if (passengerCount >= 6) {
            // Gerçekçi kabin kalabalık uğultusu: en az 6 yolcuda başlar, NVDA ve diyalogları asla bastırmaz
            rawVol = Math.min(0.14, 0.03 + ((passengerCount - 5) / 45) * 0.11);
        }
        if (isStation && isDoorOpen) {
            const waitEl = (typeof document !== 'undefined') ? document.getElementById('stop-waiting-count') : null;
            const waitingCount = waitEl ? (parseInt(waitEl.innerText, 10) || 0) : 0;
            if (waitingCount >= 3 || passengerCount >= 6) {
                rawVol = Math.max(rawVol, Math.min(0.22, 0.07 + (waitingCount / 25) * 0.15));
            }
        }
        const targetVol = rawVol * volScale;

        if (targetVol <= 0.005) {
            this._lastCrowdTargetVol = 0;
            if (this.sounds.crowdWalla.playing() && !this._crowdFadingOut) {
                this._crowdFadingOut = true;
                this.sounds.crowdWalla.fade(this.sounds.crowdWalla.volume(), 0, 450);
                if (this._crowdPauseTimer) clearTimeout(this._crowdPauseTimer);
                this._crowdPauseTimer = setTimeout(() => {
                    this._crowdFadingOut = false;
                    this._crowdPauseTimer = null;
                    try {
                        if (this.sounds && this.sounds.crowdWalla && (this._lastCrowdTargetVol || 0) <= 0.005) {
                            this.sounds.crowdWalla.pause();
                        }
                    } catch (e) { }
                }, 470);
            }
            return;
        }

        if (this._crowdPauseTimer) {
            clearTimeout(this._crowdPauseTimer);
            this._crowdPauseTimer = null;
        }
        this._crowdFadingOut = false;

        if (!this.sounds.crowdWalla.playing()) {
            this._lastCrowdTargetVol = targetVol;
            this.sounds.crowdWalla.volume(0.01);
            this.sounds.crowdWalla.play();
            this.sounds.crowdWalla.fade(0.01, targetVol, 500);
        } else if (typeof this._lastCrowdTargetVol !== 'number' || Math.abs(this._lastCrowdTargetVol - targetVol) > 0.01) {
            this._lastCrowdTargetVol = targetVol;
            this.sounds.crowdWalla.fade(this.sounds.crowdWalla.volume(), targetVol, 500);
        }
    }

    toggleCrowdDemo() {
        if (!this.sounds || !this.sounds.crowdWalla) return;
        if (this.sounds.crowdWalla.playing()) {
            this.sounds.crowdWalla.stop();
        } else {
            this.sounds.crowdWalla.volume(0.65);
            this.sounds.crowdWalla.play();
            setTimeout(() => {
                if (this.sounds && this.sounds.crowdWalla) this.sounds.crowdWalla.fade(0.65, 0, 1000);
            }, 5000);
        }
    }

    toggleDinerDemo() {
        if (!this.sounds || !this.sounds.dinerAmbience) return;
        if (this.sounds.dinerAmbience.playing()) {
            this.sounds.dinerAmbience.stop();
        } else {
            this.sounds.dinerAmbience.volume(0.65);
            this.sounds.dinerAmbience.play();
            setTimeout(() => {
                if (this.sounds && this.sounds.dinerAmbience) this.sounds.dinerAmbience.fade(0.65, 0, 1000);
            }, 6000);
        }
    }

    stopAllSoundEffects() {
        // 1. Zamanlayıcıları temizle (Gecikmeli başlayan motor/akbil seslerini engelle)
        if (this.enginePreviewTimer) {
            clearTimeout(this.enginePreviewTimer);
            this.enginePreviewTimer = null;
        }
        if (this.enginePreviewFadeTimer) {
            clearTimeout(this.enginePreviewFadeTimer);
            this.enginePreviewFadeTimer = null;
        }
        if (this.accelTimer) {
            clearTimeout(this.accelTimer);
            this.accelTimer = null;
        }
        if (this.doorAkbilTimer) {
            clearTimeout(this.doorAkbilTimer);
            this.doorAkbilTimer = null;
        }
        if (this.retarderAutoStopTimer) {
            clearTimeout(this.retarderAutoStopTimer);
            this.retarderAutoStopTimer = null;
        }

        // 2. HTML5 Audio nesnelerini anında durdur ve sıfırla
        if (this.currentAccelAudio) {
            try { this.currentAccelAudio.pause(); this.currentAccelAudio.currentTime = 0; } catch (e) { }
            this.currentAccelAudio = null;
        }
        if (this.enginePreviewAudio) {
            try { this.enginePreviewAudio.pause(); this.enginePreviewAudio.currentTime = 0; } catch (e) { }
            this.enginePreviewAudio = null;
        }
        if (this.currentRampAudio) {
            try { this.currentRampAudio.pause(); this.currentRampAudio.currentTime = 0; } catch (e) { }
            this.currentRampAudio = null;
        }
        if (this.currentWindowAudio) {
            try { this.currentWindowAudio.pause(); this.currentWindowAudio.currentTime = 0; } catch (e) { }
            this.currentWindowAudio = null;
        }

        // 3. Retarder ve Geri Vites seslerini tamamen kes
        if (typeof this.stopRetarder === 'function') {
            this.stopRetarder();
        }
        if (typeof this.stopReverseBeep === 'function') {
            this.stopReverseBeep();
        }

        // 4. Howler üzerindeki tüm efektleri sustur
        if (this.sounds) {
            const effectKeys = [
                'start', 'engine', 'airBrake', 'kneeling', 'doorOpen', 'doorClose', 'turnTick',
                'akbilTam', 'akbilOgrenci', 'akbilAylik', 'akbilAktarma', 'akbilUcretsiz', 'akbilHata', 'busValidator', 'stopRequest', 'retarder', 'speedBump',
                'horn', 'airHorn', 'tireScreech', 'passengerShock', 'passengerBump', 'passengerDiscontent', 'passengerGroan', 'passengerMurmur',
                'teaPour', 'teaStir', 'trolleyCart', 'snackWrapper', 'stationChime', 'luggageSuitcase', 'policeSiren', 'tachographPrint', 'thunderclap', 'distantFoghorn', 'radioSquelch',
                'crowdWalla', 'dinerAmbience', 'reverseBeep', 'handbrakeAir',
                'turboWhistle', 'turboWastegate', 'chassisCreak', 'ecasLeveling', 'radiatorFan', 'airDryerPurge'
            ];
            effectKeys.forEach(k => {
                if (this.sounds[k] && typeof this.sounds[k].stop === 'function') {
                    try { this.sounds[k].stop(); } catch (e) { }
                }
            });
        }

        // 5. Web Audio API rölanti / motor gain'lerini sessize al
        if (this.idleGain && this.ctx) {
            try { this.idleGain.gain.setValueAtTime(0, this.ctx.currentTime); } catch (e) { }
        }
        if (this.engineMasterGain && this.ctx) {
            try { this.engineMasterGain.gain.setValueAtTime(0, this.ctx.currentTime); } catch (e) { }
        }
        if (this.retarderGain && this.ctx) {
            try { this.retarderGain.gain.setValueAtTime(0, this.ctx.currentTime); } catch (e) { }
        }

        // 6. Çevre ve yol seslerini durdur
        if (typeof this.stopAllRoadSounds === 'function') {
            this.stopAllRoadSounds();
        }
    }

    stopAllRoadSounds() {
        if (!this.sounds) return;
        ['roadAsphalt', 'roadGravel', 'roadGravelAsphalt', 'roadWind', 'cityAmbience', 'cabinAmbience', 'snowTires'].forEach(key => {
            const snd = this.sounds[key];
            if (snd && snd.playing() && !snd._mikyasFadingOut) {
                snd._mikyasFadingOut = true;
                snd.fade(snd.volume(), 0, 200);
                setTimeout(() => {
                    if (snd) {
                        snd.pause();
                        snd._mikyasFadingOut = false;
                    }
                }, 220);
            }
        });
    }

    updateEngineSound(speed, rpm = null, gear = null, isThrottle = false) {
        if (!this.isEngineRunning || !this.idleSource || !this.ctx) return;

        if (gear !== null && gear !== this.currentGear) {
            this.currentGear = gear;
        }

        const now = this.ctx.currentTime;
        const safeSpeed = Math.max(0, Number(speed) || 0);
        const safeRpm = (typeof rpm === 'number' && !isNaN(rpm)) ? rpm : 800;
        const rpmRatio = Math.max(0, Math.min(1.15, (safeRpm - 800) / 1600));
        const speedRatio = Math.max(0, Math.min(1.25, safeSpeed / 100));

        // GERÇEK YÜKSEK SÜRAT VE DEVİR HİSSİ:
        // Rölantide 1.00x sakin dizel; hızlandıkça ve 100 km/s'ye köklendiğinde 1.85x'e kadar canlı ve güçlü motor kükremesi (sıfır tıslama!)
        const targetRate = 1.0 + (rpmRatio * 0.46) + (speedRatio * 0.34) + (isThrottle ? 0.07 : 0.0);
        if (this.idleSource.playbackRate) {
            this.idleSource.playbackRate.setTargetAtTime(targetRate, now, 0.09);
        }
        this.currentIdleRate = targetRate;

        // Rölantide sakin (0.50), 100 km/s tam gazda tok ve doygun (0.86); anons sırasında otomatik kısılır
        const duckMult = this._isDuckedForAnnouncement ? 0.38 : 1.0;
        const targetEngineGain = (0.50 + (isThrottle ? 0.16 : 0.0) + (rpmRatio * 0.10) + (speedRatio * 0.10)) * duckMult;
        if (this.idleGain && this.idleGain.gain) {
            this.idleGain.gain.setTargetAtTime(targetEngineGain, now, 0.09);
        }

        if (this.engineCabinFilter) {
            const nvh = (typeof this.activeBusNvh === 'number') ? this.activeBusNvh : 70;
            const normNvh = Math.max(0, Math.min(1, (nvh - 55) / 45));
            const baseCutoff = 2800 - (normNvh * 900);
            const dynamicCutoff = Math.min(3700, baseCutoff + (speedRatio * 650) + (isThrottle ? 300 : 0));
            this.engineCabinFilter.frequency.setTargetAtTime(dynamicCutoff, now, 0.12);
        }

        if (this.engineBassFilter) {
            const baseBoost = (this.activeSoundProfile && typeof this.activeSoundProfile.bassBoost === 'number') ? this.activeSoundProfile.bassBoost : 0;
            this.engineBassFilter.gain.setTargetAtTime(baseBoost + (isThrottle ? 3.2 : 0) + (speedRatio * 1.4), now, 0.12);
        }

        // Retarder kontrolü (Frenleme esnasında)
        const isBrakingNow = (typeof Game !== 'undefined') && (Game.isBrakeKeyDown || (Game.keys && (Game.keys.s || Game.keys.arrowdown)) || (Game.retarderLevel && Game.retarderLevel > 0));
        this.updateRetarder(safeSpeed, isBrakingNow);
    }

    // --- HAVA DURUMU VE SİLECEK (YENİ) ---
    startWeather(weatherType, intensity = 1) {
        this.init();
        if (this.currentWeather === weatherType) return;
        this.stopWeather();
        this.currentWeather = weatherType;

        if (weatherType === 'snowy') {
            const bufferSize = this.ctx.sampleRate * 2; // 2 saniyelik white noise
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }

            this.weatherSource = this.ctx.createBufferSource();
            this.weatherSource.buffer = buffer;
            this.weatherSource.loop = true;

            this.weatherFilter = this.ctx.createBiquadFilter();

            this.weatherFilter.type = 'lowpass';
            this.weatherFilter.frequency.value = 400; // Kar ezilme sesi (daha boğuk ve derin)

            this.weatherGain = this.ctx.createGain();
            this.weatherGain.gain.value = 0.0; // Başlangıçta 0

            this.weatherSource.connect(this.weatherFilter);
            this.weatherFilter.connect(this.weatherGain);
            if (this.environmentMixer) {
                this.weatherGain.connect(this.environmentMixer);
            } else {
                this.weatherGain.connect(this.ctx.destination);
            }

            this.weatherSource.start(0);
        } else if (weatherType === 'rainy') {
            this.setRainIntensity(intensity);
        }
    }

    setRainIntensity(intensity) {
        if (this.currentWeather !== 'rainy') return;

        const rainSounds = [this.sounds.rain8, this.sounds.rain9, this.sounds.rain10, this.sounds.rain11];

        rainSounds.forEach((snd, index) => {
            if (!snd.playing()) {
                snd.volume(0);
                snd.play();
            }
            if (index + 1 === intensity) {
                snd.fade(snd.volume(), 0.5, 2000); // Hedef ses seviyesi
            } else {
                snd.fade(snd.volume(), 0.0, 2000);
            }
        });
    }

    stopWeather() {
        this.currentWeather = 'sunny';
        if (this.weatherSource) {
            this.weatherSource.stop();
            this.weatherSource.disconnect();
            this.weatherSource = null;
        }

        if (this.sounds.rain8) {
            const rainSounds = [this.sounds.rain8, this.sounds.rain9, this.sounds.rain10, this.sounds.rain11];
            rainSounds.forEach(snd => {
                snd.fade(snd.volume(), 0.0, 2000);
                setTimeout(() => snd.pause(), 2000);
            });
        }
    }

    updateWeatherSound(speed, weatherType) {
        if (weatherType === 'snowy' && this.sounds && this.sounds.snowTires) {
            if (speed > 3) {
                const targetVol = Math.min(0.65, 0.12 + (speed / 90) * 0.45);
                if (!this.sounds.snowTires.playing()) {
                    this.sounds.snowTires.volume(0);
                    this.sounds.snowTires.play();
                }
                this.sounds.snowTires.volume(targetVol);
            } else if (this.sounds.snowTires.playing()) {
                this.sounds.snowTires.fade(this.sounds.snowTires.volume(), 0, 200);
                setTimeout(() => { if (speed <= 3 && this.sounds.snowTires) this.sounds.snowTires.pause(); }, 200);
            }
        } else if (this.sounds && this.sounds.snowTires && this.sounds.snowTires.playing()) {
            this.sounds.snowTires.fade(this.sounds.snowTires.volume(), 0, 200);
            setTimeout(() => { if (this.sounds.snowTires) this.sounds.snowTires.pause(); }, 200);
        }
    }

    // --- SAVRULMA VE ZORLANMA EFEKTİ (SKIDDING) ---
    playTireScreech(intensity) {
        if (!this.sounds || !this.sounds.tireScreech) return;
        const targetVol = Math.min(0.90, Math.max(0.20, intensity * 0.75));
        if (!this.sounds.tireScreech.playing()) {
            this.sounds.tireScreech.volume(targetVol);
            this.sounds.tireScreech.rate(0.95 + Math.random() * 0.15);
            this.sounds.tireScreech.play();
        } else {
            this.sounds.tireScreech.volume(targetVol);
        }
    }

    stopTireScreech() {
        if (this.sounds && this.sounds.tireScreech && this.sounds.tireScreech.playing()) {
            this.sounds.tireScreech.fade(this.sounds.tireScreech.volume(), 0, 150);
            setTimeout(() => { if (this.sounds.tireScreech) this.sounds.tireScreech.pause(); }, 150);
        }
    }

    toggleWipers() {
        if (typeof Game !== 'undefined' && Game.busDamage && Game.busDamage.wipers >= 100) {
            this.playHeadlightBust(); // Arıza sesi
            if (this.speak) this.speak("Silecek motoru arızalı. Kırık olduğu için çalışmıyor.");
            this.isWiperOn = false;
            return;
        }

        if (this.wiperTimeout) {
            clearTimeout(this.wiperTimeout);
            this.wiperTimeout = null;
        }

        this.isWiperOn = !this.isWiperOn;
        if (this.speak) {
            this.speak(this.isWiperOn ? "Silecekler açıldı" : "Silecekler kapandı");
        }
        if (this.isWiperOn) {
            this.playWiperCycle();
        }
    }

    playWiperCycle() {
        if (!this.isWiperOn || !this.ctx) return;

        // Mekanik silecek motoru ve kauçuk sürtünme sesi (Triangle osc)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.5);

        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.08, this.ctx.currentTime + 0.2);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6);

        osc.connect(gain);
        gain.connect(this.environmentMixer);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.6);

        // Döngü
        this.wiperTimeout = setTimeout(() => {
            this.playWiperCycle();
        }, 1200);
    }

    playSwitchClick() {
        if (this.isMuted) return;
        const nowMs = Date.now();
        if (this._lastSwitchClickMs && (nowMs - this._lastSwitchClickMs < 140)) return;
        this._lastSwitchClickMs = nowMs;
        this.init();
        if (!this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, t);
            osc.frequency.exponentialRampToValueAtTime(190, t + 0.045);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.14, t + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
            osc.connect(gain);
            gain.connect(this.environmentMixer || this.ctx.destination);
            osc.onended = () => {
                try { osc.disconnect(); gain.disconnect(); } catch (e) { }
            };
            osc.start(t);
            osc.stop(t + 0.06);
        } catch (e) { }
    }

    // AKILLI KOKPİT AKUSTİK NAVİGASYON VE HEDEF BİP TONU
    playNavChime(isDestination = false) {
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            if (!isDestination) {
                // N tuşu: Temiz, tek yüksek navigasyon bip sesi (750Hz -> 880Hz)
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(750, now);
                osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
                gain.gain.setValueAtTime(0.22, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now);
                osc.stop(now + 0.09);
            } else {
                // Ctrl+N / Shift+N hedef tonu: Çift harmonik akustik bildirim (587Hz -> 880Hz)
                const osc1 = this.ctx.createOscillator();
                const gain1 = this.ctx.createGain();
                osc1.type = 'triangle';
                osc1.frequency.setValueAtTime(587.33, now); // D5
                gain1.gain.setValueAtTime(0.25, now);
                gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                osc1.connect(gain1);
                gain1.connect(this.ctx.destination);
                osc1.start(now);
                osc1.stop(now + 0.08);

                const osc2 = this.ctx.createOscillator();
                const gain2 = this.ctx.createGain();
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(880, now + 0.09); // A5
                gain2.gain.setValueAtTime(0.25, now + 0.09);
                gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                osc2.connect(gain2);
                gain2.connect(this.ctx.destination);
                osc2.start(now + 0.09);
                osc2.stop(now + 0.22);
            }
        } catch (e) {
            console.warn("playNavChime error:", e);
        }
    }

    playHeadlightBust() {
        this.init();
        // Cam kırılması ve kısa devre (Spark) sesi
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1500, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(this.environmentMixer);
        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + 0.3);
    }

    // --- EGZOZ VE HASAR SESLERİ ---

    playRearCrash() {
        this.init();
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = 0; // Merkezden ama boğuk

        // Tok ve güçlü çarpma (Arkadan)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'square';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.5);

        filter.type = 'lowpass';
        filter.frequency.value = 400; // Sesi boğuk yapar (arkadan gelme hissi)

        gain.gain.setValueAtTime(1.5, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        panner.connect(this.environmentMixer);

        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + 0.5);

        // Şangırtı Sesi (Kopan metal parçası)
        setTimeout(() => this.playUnderbodyHit(), 200);
    }

    playUnderbodyHit() {
        this.init();
        const bufferSize = this.ctx.sampleRate * 0.5;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.environmentMixer);

        noise.start(0);
    }

    startExhaustDrag() {
        this.stopExhaustDrag();
    }

    stopExhaustDrag() {
        if (this.exhaustDragSource) {
            try { this.exhaustDragSource.stop(); this.exhaustDragSource.disconnect(); } catch (e) { }
            this.exhaustDragSource = null;
        }
        this.exhaustDragGain = null;
    }

    startExhaustWarning() {
        // Yapay 5000 Hz beyaz gürültü tıslaması ("tısssssssss") tamamen devre dışı bırakıldı
        this.stopExhaustWarning();
    }

    stopExhaustWarning() {
        if (this.exhaustWarningSource) {
            try { this.exhaustWarningSource.stop(); this.exhaustWarningSource.disconnect(); } catch (e) { }
            this.exhaustWarningSource = null;
        }
        this.exhaustWarningGain = null;
    }

    updateExhaustWarning(speed) {
        return;
    }

    updateExhaustDrag(speed) {
        return;
    }

    // --- VİTES SESİ (Gaza basarken tıslama yapmaması için sessiz geçiş) ---
    playGearShiftSound() {
        return;
    }

    playDoorOpen() {
        this.sounds.doorOpen.play();
    }

    playDoorClose() {
        this.sounds.doorClose.play();
    }

    // --- PROFESYONEL AKUSTİK: DURACAK ZİLİ (STOP REQUEST BELL) ---
    playStopRequestBell() {
        this.init();
        if (this.sounds && this.sounds.gongTekli) {
            try {
                this.sounds.gongTekli.play();
                return;
            } catch (e) { }
        }
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        // Ana akustik zil tonu (G6: 1568 Hz)
        const bellOsc1 = this.ctx.createOscillator();
        const bellGain1 = this.ctx.createGain();
        bellOsc1.type = 'sine';
        bellOsc1.frequency.setValueAtTime(1567.98, now);

        // Üst harmonik zil tınlaması (3136 Hz)
        const bellOsc2 = this.ctx.createOscillator();
        const bellGain2 = this.ctx.createGain();
        bellOsc2.type = 'sine';
        bellOsc2.frequency.setValueAtTime(3135.96, now);

        // Metalik gövde rezonansı (2349 Hz)
        const bellOsc3 = this.ctx.createOscillator();
        const bellGain3 = this.ctx.createGain();
        bellOsc3.type = 'triangle';
        bellOsc3.frequency.setValueAtTime(2349.32, now);

        // Zarf (Envelope): Çekiç vuruşu ve kristal sönüm
        bellGain1.gain.setValueAtTime(0.001, now);
        bellGain1.gain.exponentialRampToValueAtTime(0.48, now + 0.005);
        bellGain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

        bellGain2.gain.setValueAtTime(0.001, now);
        bellGain2.gain.exponentialRampToValueAtTime(0.24, now + 0.004);
        bellGain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

        bellGain3.gain.setValueAtTime(0.001, now);
        bellGain3.gain.exponentialRampToValueAtTime(0.14, now + 0.006);
        bellGain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

        const outDest = this.environmentMixer || this.ctx.destination;
        bellOsc1.connect(bellGain1);
        bellGain1.connect(outDest);
        bellOsc2.connect(bellGain2);
        bellGain2.connect(outDest);
        bellOsc3.connect(bellGain3);
        bellGain3.connect(outDest);

        bellOsc1.start(now);
        bellOsc2.start(now);
        bellOsc3.start(now);
        bellOsc1.stop(now + 0.8);
        bellOsc2.stop(now + 0.8);
        bellOsc3.stop(now + 0.8);
    }

    // --- PROFESYONEL PNÖMATİK: KNEELING (FREESOUND YANA YATIŞ HAVA TAHLİYESİ) ---
    playKneelingSound() {
        this.init();
        if (this.sounds && this.sounds.ecasLeveling) {
            try {
                const id = this.sounds.ecasLeveling.play();
                this.sounds.ecasLeveling.volume(0.60, id);
                this.sounds.ecasLeveling.rate(0.95, id);
            } catch (e) { }
        }
    }

    // --- PNÖMATİK KAPI AÇILMA AKUSTİĞİ ---
    playPneumaticDoorOpen() {
        this.init();
        if (!this.ctx) {
            this.playDoorOpen();
            return;
        }
        const now = this.ctx.currentTime;
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.Q.value = 1.8;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.42, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.32);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);
        noise.start(now);

        try { this.sounds.doorOpen.play(); } catch (e) { }
    }

    // --- PNÖMATİK KAPI KAPANMA & MÜHÜR BASINCI ---
    playPneumaticDoorClose() {
        this.init();
        if (!this.ctx) {
            this.playDoorClose();
            return;
        }
        try { this.sounds.doorClose.play(); } catch (e) { }

        // 0.35 sn sonra kapı kanatları yuvasına otururken pnömatik kilit sesi
        setTimeout(() => {
            if (!this.ctx) return;
            const t = this.ctx.currentTime;
            const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const noise = this.ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(2200, t);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.35, t);
            gain.gain.exponentialRampToValueAtTime(0.01, t + 0.26);
            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.environmentMixer || this.ctx.destination);
            noise.start(t);
        }, 340);
    }

    // --- RESMÎ TELSİZ AKUSTİĞİ: YUMUŞAK MANDAL VE ROGER BEEP ---
    playRadioSquelch(isOpening = true) {
        this.init();

        let playedAudio = false;
        try {
            const soundFile = isOpening ? 'sounds/freesound_radio_start.mp3' : 'sounds/freesound_radio_end.mp3';
            const a = new Audio(soundFile);
            a.volume = isOpening ? 0.20 : 0.15; // Kulağı asla rahatsız etmeyen, yumuşacık kısık ses
            const p = a.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => { });
            }
            playedAudio = true;
        } catch (e) { }

        // Eğer ses dosyası çalınabiliyorsa Web Audio ile ikinci bir ses çalıp gürültü yapma!
        if (playedAudio) return;

        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        if (isOpening) {
            // Sentetik yedek: Yumuşak 350 Hz mekanik tık (sıfır gürültü, sıfır tiz)
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(350, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.06, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } else {
            // Sentetik yedek kapanış: Yumuşak alçak frekanslı ikili bip (1100 Hz -> 880 Hz, kısık volüm)
            const beepDur = 0.05;
            [1100, 880].forEach((freq, idx) => {
                const t = now + (idx * 0.06);
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.linearRampToValueAtTime(0.05, t + 0.004);
                gain.gain.exponentialRampToValueAtTime(0.0001, t + beepDur);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + beepDur + 0.01);
            });
        }
    }

    // --- RESMÎ DİSPEÇER TELSİZİ: ANONS & ANLIK TRAFİK YAYINI ---
    playDispatchRadio(messageText = null) {
        this.playRadioSquelch(true);
        setTimeout(() => {
            if (messageText && typeof this.speak === 'function') {
                this.speak(messageText, () => {
                    setTimeout(() => this.playRadioSquelch(false), 90);
                });
            } else {
                setTimeout(() => this.playRadioSquelch(false), 220);
            }
        }, 120);
    }

    // --- TEKERLEKLİ SANDALYE RAMPASI SESLERİ (FREESOUND HD) ---
    playRamp(isOpen = true) {
        if (isOpen) {
            this.playRampDeploy();
        } else {
            this.playRampRetract();
        }
    }

    playRampDeploy() {
        this.init();
        if (this.sounds && this.sounds.rampDeploy) {
            try {
                this.sounds.rampDeploy.play();
                return;
            } catch (e) { }
        }
        try {
            if (this.currentRampAudio) {
                this.currentRampAudio.pause();
                this.currentRampAudio.currentTime = 0;
            }
            const aud = new Audio('sounds/freesound_ramp_deploy.mp3');
            aud.volume = 0.85;
            this.currentRampAudio = aud;
            aud.play().catch(e => {
                this.fallbackRampDeploy();
            });
        } catch (e) {
            this.fallbackRampDeploy();
        }
    }

    playRampRetract() {
        this.init();
        if (this.sounds && this.sounds.rampRetract) {
            try {
                this.sounds.rampRetract.play();
                return;
            } catch (e) { }
        }
        try {
            if (this.currentRampAudio) {
                this.currentRampAudio.pause();
                this.currentRampAudio.currentTime = 0;
            }
            const aud = new Audio('sounds/freesound_ramp_retract.mp3');
            aud.volume = 0.85;
            this.currentRampAudio = aud;
            aud.play().catch(e => {
                this.fallbackRampRetract();
            });
        } catch (e) {
            this.fallbackRampRetract();
        }
    }

    fallbackRampDeploy() {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.8);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.3, now + 0.08);
        gain.gain.setValueAtTime(0.3, now + 0.7);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.85);
        setTimeout(() => {
            if (!this.ctx) return;
            const t = this.ctx.currentTime;
            const metalOsc = this.ctx.createOscillator();
            const metalGain = this.ctx.createGain();
            metalOsc.type = 'sawtooth';
            metalOsc.frequency.setValueAtTime(440, t);
            metalOsc.frequency.exponentialRampToValueAtTime(120, t + 0.15);
            metalGain.gain.setValueAtTime(0.35, t);
            metalGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            metalOsc.connect(metalGain);
            metalGain.connect(this.environmentMixer || this.ctx.destination);
            metalOsc.start(t);
            metalOsc.stop(t + 0.2);
        }, 850);
    }

    fallbackRampRetract() {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.75);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
        gain.gain.setValueAtTime(0.28, now + 0.65);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.8);
        setTimeout(() => {
            if (!this.ctx) return;
            const t = this.ctx.currentTime;
            const clickOsc = this.ctx.createOscillator();
            const clickGain = this.ctx.createGain();
            clickOsc.type = 'square';
            clickOsc.frequency.setValueAtTime(680, t);
            clickGain.gain.setValueAtTime(0.25, t);
            clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
            clickOsc.connect(clickGain);
            clickGain.connect(this.environmentMixer || this.ctx.destination);
            clickOsc.start(t);
            clickOsc.stop(t + 0.1);
        }, 760);
    }

    // --- EĞİTİM VE SÜRÜŞ SİMÜLASYONU YARDIMCI AKUSTİKLERİ ---
    playKneeling(isLowering = true) {
        this.playKneelingSound();
    }

    playAcceleration(duration = 2.8) {
        try {
            if (this.currentAccelAudio) {
                this.currentAccelAudio.pause();
                this.currentAccelAudio.currentTime = 0;
            }
            const aud = new Audio('sounds/freesound_engine_city.mp3');
            aud.currentTime = 2.0;
            aud.volume = 0.85;
            this.currentAccelAudio = aud;
            aud.play().catch(() => { });
            setTimeout(() => {
                if (this.currentAccelAudio === aud) {
                    let vol = aud.volume;
                    const fade = setInterval(() => {
                        vol -= 0.12;
                        if (vol <= 0.05) {
                            clearInterval(fade);
                            try { aud.pause(); } catch (e) { }
                        } else {
                            try { aud.volume = vol; } catch (e) { }
                        }
                    }, 50);
                }
            }, duration * 1000);
        } catch (e) { }
    }

    playEngineStartPreview(duration = 2.4) {
        try {
            if (this.enginePreviewTimer) clearTimeout(this.enginePreviewTimer);
            if (this.sounds && this.sounds.start) {
                try { this.sounds.start.play(); } catch (e) { }
            }
            this.enginePreviewTimer = setTimeout(() => {
                if (this.enginePreviewAudio) {
                    this.enginePreviewAudio.pause();
                    this.enginePreviewAudio.currentTime = 0;
                }
                const aud = new Audio('sounds/freesound_pure_bus_idle.mp3');
                aud.volume = 0.85;
                this.enginePreviewAudio = aud;
                aud.play().catch(() => { });
                setTimeout(() => {
                    if (this.enginePreviewAudio === aud) {
                        let vol = aud.volume;
                        const fade = setInterval(() => {
                            vol -= 0.1;
                            if (vol <= 0.05) {
                                clearInterval(fade);
                                try { aud.pause(); } catch (e) { }
                            } else {
                                try { aud.volume = vol; } catch (e) { }
                            }
                        }, 60);
                    }
                }, duration * 1000);
            }, 750);
        } catch (e) { }
    }

    playDoorOpenWithAkbil() {
        this.playDoorOpen();
        if (this.doorAkbilTimer) clearTimeout(this.doorAkbilTimer);
        this.doorAkbilTimer = setTimeout(() => {
            if (typeof this.playAkbilTam === 'function') {
                this.playAkbilTam();
            } else if (this.sounds && this.sounds.akbilTam) {
                this.sounds.akbilTam.play();
            }
        }, 850);
    }

    playRoadBump() {
        try {
            const aud = new Audio('sounds/freesound_road_joint_hit.wav');
            aud.volume = 0.85;
            aud.play().catch(() => { });
        } catch (e) { }
    }

    playTerminalChime() {
        try {
            const aud = new Audio('sounds/freesound_terminal_chime_3tone.mp3');
            aud.volume = 0.85;
            aud.play().catch(() => { });
        } catch (e) { }
    }

    playTachographBeep() {
        try {
            const aud = new Audio('sounds/freesound_tachograph_print.mp3');
            aud.volume = 0.75;
            aud.play().catch(() => { });
        } catch (e) { }
    }

    playCoinSound() {
        try {
            if (this.sounds && this.sounds.select) this.sounds.select.play();
        } catch (e) { }
    }

    // --- ŞEHİRLERARASI OTOBÜS PNÖMATİK BAGAJ KAPAKLARI ---
    playLuggageBays(isOpen = true) {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        // Ağır pnömatik hava tahliyesi
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(isOpen ? 1400 : 900, now);
        filter.Q.value = 2.0;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.38, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);
        noise.start(now);
    }

    // --- 3'LÜ ANONS ZİLİ SİSTEMİ (Dı - Dı - Dııın / 3 Zilin Birleşimi) ---
    playIBISChime(isDeepGong = false) {
        this.init();
        if (isDeepGong) {
            this.playDeepGongChime();
            return;
        }

        if (this.sounds && this.sounds.zil3lu) {
            try {
                this.sounds.zil3lu.play();
                return;
            } catch (e) { }
        }

        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        // 3 Tane Zil: 1. Dı (E5), 2. Dı (G5), 3. Dıııın (C6 uzun sönen pirinç zil)
        const chimeNotes = [
            { freq: 659.25, timeOffset: 0.00, dur: 0.24, gain: 0.28 }, // 1. Zil: Dı
            { freq: 783.99, timeOffset: 0.16, dur: 0.24, gain: 0.32 }, // 2. Zil: Dı
            { freq: 1046.50, timeOffset: 0.32, dur: 0.95, gain: 0.38 }  // 3. Zil: Dıııın (uzun rezonanslı çan)
        ];

        chimeNotes.forEach(note => {
            const t = now + note.timeOffset;

            // Temel sinüs dalgası
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.freq, t);

            // Gerçek çan vuruş ve sönüm zarfı (akustik gong envelope)
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(note.gain, t + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + note.dur);

            osc.connect(gain);
            gain.connect(this.environmentMixer || this.ctx.destination);
            osc.start(t);
            osc.stop(t + note.dur + 0.02);

            // Metalik/bronz zil harmonik parlaklığı (2.76x üst ton)
            const harmOsc = this.ctx.createOscillator();
            const harmGain = this.ctx.createGain();
            harmOsc.type = 'sine';
            harmOsc.frequency.setValueAtTime(note.freq * 2.76, t);
            harmGain.gain.setValueAtTime(0.0001, t);
            harmGain.gain.linearRampToValueAtTime(note.gain * 0.18, t + 0.004);
            harmGain.gain.exponentialRampToValueAtTime(0.0001, t + (note.dur * 0.45));
            harmOsc.connect(harmGain);
            harmGain.connect(this.environmentMixer || this.ctx.destination);
            harmOsc.start(t);
            harmOsc.stop(t + (note.dur * 0.45) + 0.02);
        });
    }

    // --- TEKLİ DERİN ANONS GONGU (Dıııın) ---
    playDeepGongChime() {
        this.init();
        if (this.sounds && this.sounds.gongTekli) {
            try {
                this.sounds.gongTekli.play();
                return;
            } catch (e) { }
        }
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const baseFreq = 523.25; // C5 tok pirinç otogar gongu
        const dur = 1.6;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.42, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(gain);
        gain.connect(this.environmentMixer || this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.05);

        // Zengin alt ve üst çan harmonikleri
        [1.5, 2.0, 2.76].forEach((mult, i) => {
            const hOsc = this.ctx.createOscillator();
            const hGain = this.ctx.createGain();
            hOsc.type = 'sine';
            hOsc.frequency.setValueAtTime(baseFreq * mult, now);
            hGain.gain.setValueAtTime(0.0001, now);
            hGain.gain.linearRampToValueAtTime(0.15 / (i + 1), now + 0.006);
            hGain.gain.exponentialRampToValueAtTime(0.0001, now + (dur * 0.7));
            hOsc.connect(hGain);
            hGain.connect(this.environmentMixer || this.ctx.destination);
            hOsc.start(now);
            hOsc.stop(now + (dur * 0.7) + 0.05);
        });
    }

    // --- HOSTES & DURAK ANONSLARI İÇİN OTOMATİK MOTOR KISMA (DUCKING) + KABİN HOPARLÖR ÖN-YÜKSELTEÇ ---
    duckForAnnouncement(durationMs = 5600) {
        this._isDuckedForAnnouncement = true;
        if (this._duckRestoreTimer) {
            clearTimeout(this._duckRestoreTimer);
            this._duckRestoreTimer = null;
        }
        const baseVol = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (this.environmentMixer && this.ctx) {
            try {
                this.environmentMixer.gain.setTargetAtTime(baseVol * 0.24, this.ctx.currentTime, 0.06);
            } catch (e) { }
        }
        if (this.sounds && this.sounds.passengerMurmur && this.sounds.passengerMurmur.playing()) {
            try { this.sounds.passengerMurmur.volume(0.03); } catch (e) { }
        }
        if (durationMs > 0) {
            this._duckRestoreTimer = setTimeout(() => {
                this.unduckAnnouncement();
            }, durationMs);
        }
    }

    unduckAnnouncement() {
        this._isDuckedForAnnouncement = false;
        if (this._duckRestoreTimer) {
            clearTimeout(this._duckRestoreTimer);
            this._duckRestoreTimer = null;
        }
        const baseVol = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (this.environmentMixer && this.ctx) {
            try {
                this.environmentMixer.gain.setTargetAtTime(baseVol, this.ctx.currentTime, 0.18);
            } catch (e) { }
        }
        if (this.sounds && this.sounds.passengerMurmur && this.sounds.passengerMurmur.playing()) {
            this._lastMurmurTargetVol = -1;
            const passCnt = (typeof Game !== 'undefined' && typeof Game.passengersOnBoard === 'number') ? Game.passengersOnBoard : 0;
            const moving = Boolean(typeof Game !== 'undefined' && Game.isDriving && Game.speed > 2);
            if (passCnt >= 3 && moving && !this.isMuted) {
                const restoredVol = Math.min(0.11, 0.025 + (passCnt / 60) * 0.085) * baseVol;
                this._lastMurmurTargetVol = restoredVol;
                try { this.sounds.passengerMurmur.fade(this.sounds.passengerMurmur.volume(), restoredVol, 350); } catch (e) { }
            }
        }
    }

    boostSpeechAudioElement(audioEl, boostGain = 1.95) {
        if (!audioEl) return;
        audioEl.volume = 1.0;
        try {
            this.init();
            if (!this.ctx) return;
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => { });
            }
            if (this.ctx.state !== 'running') {
                // AudioContext henüz askıdaysa HTML5 sesi sessize düşürmemek için doğrudan tarayıcı çıkışında bırak
                return;
            }
            if (!this._speechBoostBus) {
                const gain = this.ctx.createGain();
                gain.gain.value = boostGain;
                const eq = this.ctx.createBiquadFilter();
                eq.type = 'peaking';
                eq.frequency.value = 2600;
                eq.Q.value = 1.0;
                eq.gain.value = 3.5;
                const comp = this.ctx.createDynamicsCompressor();
                comp.threshold.value = -8;
                comp.knee.value = 6;
                comp.ratio.value = 6;
                comp.attack.value = 0.003;
                comp.release.value = 0.12;
                eq.connect(gain);
                gain.connect(comp);
                comp.connect(this.ctx.destination);
                this._speechBoostBus = eq;
            }
            const srcNode = this.ctx.createMediaElementSource(audioEl);
            srcNode.connect(this._speechBoostBus);
        } catch (e) { }
    }

    // --- DURAĞA 100 METRE KALA NET KOKPİT "BİP - BİP" UYARI SİNYALİ ---
    playStopApproachBeep() {
        this.init();
        if (!this.ctx) return;
        const volPref = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volPref <= 0.01) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }

        try {
            const now = this.ctx.currentTime;
            const peakGain = Math.min(0.62, 0.48 * Math.max(0.45, volPref));
            // İki net, tok elektronik kokpit "BİP - BİP" darbesi (arada 85ms net boşluk)
            const pulses = [
                { offset: 0.01, hold: 0.098, release: 0.022, gain: peakGain },
                { offset: 0.215, hold: 0.105, release: 0.025, gain: peakGain * 1.04 }
            ];

            const toneFilter = this.ctx.createBiquadFilter();
            toneFilter.type = 'lowpass';
            toneFilter.frequency.setValueAtTime(2800, now);
            toneFilter.Q.setValueAtTime(0.7, now);
            // Motor kısılsa bile "bip-bip" sinyali asla kısılmasın diye doğrudan destination'a bağlanır
            toneFilter.connect(this.ctx.destination);

            pulses.forEach(p => {
                const t = now + p.offset;
                const endHold = t + 0.007 + p.hold;
                const endAll = endHold + p.release;

                const mainOsc = this.ctx.createOscillator();
                const mainGain = this.ctx.createGain();
                mainOsc.type = 'sine';
                mainOsc.frequency.setValueAtTime(1080, t);

                mainGain.gain.setValueAtTime(0.0001, t);
                mainGain.gain.linearRampToValueAtTime(p.gain, t + 0.007);
                mainGain.gain.setValueAtTime(p.gain, endHold);
                mainGain.gain.linearRampToValueAtTime(0.0001, endAll);

                mainOsc.connect(mainGain);
                mainGain.connect(toneFilter);
                mainOsc.start(t);
                mainOsc.stop(endAll + 0.01);

                // Kokpit ikaz netliği için hafif üçgen dalga gövdesi (tıslama yapmaz, motor sesini yarar)
                const bodyOsc = this.ctx.createOscillator();
                const bodyGain = this.ctx.createGain();
                bodyOsc.type = 'triangle';
                bodyOsc.frequency.setValueAtTime(1080, t);

                bodyGain.gain.setValueAtTime(0.0001, t);
                bodyGain.gain.linearRampToValueAtTime(p.gain * 0.24, t + 0.007);
                bodyGain.gain.setValueAtTime(p.gain * 0.24, endHold);
                bodyGain.gain.linearRampToValueAtTime(0.0001, endAll);

                bodyOsc.connect(bodyGain);
                bodyGain.connect(toneFilter);
                bodyOsc.start(t);
                bodyOsc.stop(endAll + 0.01);
            });
        } catch (e) { }
    }

    // --- AKILLI VE GERÇEKÇİ BELEDİYE OTOBÜSÜ ANONS SİSTEMİ (SADECE DURAK NAVİGASYONU / HOSTES MP3) ---
    playBusAnnouncement(phase, stopName, options = {}) {
        if (!stopName) return;
        this.duckForAnnouncement(phase === 'approach' ? 4200 : 5500);
        if (phase === 'approach') {
            if (!options.skipBeep) {
                this.playStopApproachBeep();
            }
        } else {
            this.playIBISChime();
        }
        if (typeof window.HumanNpcVoices !== "undefined" && typeof window.HumanNpcVoices.notifyBusAnnouncement === "function") {
            window.HumanNpcVoices.notifyBusAnnouncement(phase === 'approach' ? 4000 : 5000);
        }

        let navStopText = '';
        if (phase === 'depart') {
            navStopText = options.isFinal ? ('Son durak: ' + stopName + '.') : ('Sonraki durak: ' + stopName + '.');
        } else if (phase === 'approach') {
            navStopText = stopName + ' durağına 100 metre.';
        } else if (phase === 'arrive') {
            navStopText = options.isFinal ? ('Son durak: ' + stopName + '.') : ('Durak: ' + stopName + '.');
        }

        if (navStopText) {
            // Yaklaşmada "bip-bip" sinyali biter bitmez (520ms), diğerlerinde 3'lü zil sonrası (700ms) yalnızca durak navigasyonu konuşur
            const speakDelayMs = (phase === 'approach') ? 520 : 700;
            setTimeout(() => {
                if (typeof window.HumanNpcVoices !== 'undefined') {
                    if (phase === 'depart' && options && options.isInitial) {
                        if (window.HumanNpcVoices.playIbisWelcome()) return;
                    } else if (phase === 'arrive' && options && options.isFinal) {
                        if (window.HumanNpcVoices.playIbisFinalStop()) return;
                    } else if (phase === 'arrive' && stopName) {
                        if (window.HumanNpcVoices.playStopHubAnnouncement(stopName)) return;
                    }
                }
                this.speakNavigation(navStopText);
            }, speakDelayMs);
        }
    }

    // --- KAYIP EŞYA KONTROL SESİ (ADIMLAR VE BULMA ÇANI) ---
    playLostAndFoundWalk(foundItemCallback) {
        this.init();
        if (!this.ctx) {
            if (typeof foundItemCallback === 'function') foundItemCallback();
            return;
        }
        // 3 adım sesi
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                if (!this.ctx) return;
                const t = this.ctx.currentTime;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(140, t);
                gain.gain.setValueAtTime(0.3, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
                osc.connect(gain);
                gain.connect(this.environmentMixer || this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.09);
            }, i * 320);
        }

        // 1.2 saniye sonra eşya bulma çanı
        setTimeout(() => {
            this.playIBISChime();
            if (typeof foundItemCallback === 'function') foundItemCallback();
        }, 1200);
    }

    playCrash() {
        this.sounds.crash.play();
    }

    // --- ŞOFÖR LİYAKAT VE ROZET FANFARI (ZAFER ARPEJİ) ---

    // =========================================================================
    // KOKPİT VE AKUSTİK ÇEVRE SİSTEMİ (ATMOSPHERIC ACOUSTIC SUITE)
    // =========================================================================

    // 1. TERMOS ÇAY YUDUMLAMA (V TUŞU)
    playTeaPourAndSip(onComplete) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // A. Termos kapağı açılma / metal klik
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(320, now);
        clickOsc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        clickGain.gain.setValueAtTime(0.3, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.08);
        clickOsc.onended = () => { try { clickOsc.disconnect(); clickGain.disconnect(); } catch (e) { } };

        // B. Çay doldurma şırıltısı (0.1s - 1.2s arası filtrelenmiş su gürültüsü)
        const bufferSize = Math.floor(ctx.sampleRate * 1.1);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.sin(i * 0.02);
        }
        const pourSource = ctx.createBufferSource();
        pourSource.buffer = noiseBuffer;

        const pourFilter = ctx.createBiquadFilter();
        pourFilter.type = 'bandpass';
        pourFilter.frequency.setValueAtTime(1200, now + 0.1);
        pourFilter.frequency.linearRampToValueAtTime(1900, now + 1.2);
        pourFilter.Q.value = 4.0;

        const pourGain = ctx.createGain();
        pourGain.gain.setValueAtTime(0.001, now);
        pourGain.gain.setValueAtTime(0.001, now + 0.1);
        pourGain.gain.linearRampToValueAtTime(0.25, now + 0.3);
        pourGain.gain.linearRampToValueAtTime(0.18, now + 0.9);
        pourGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        pourSource.connect(pourFilter);
        pourFilter.connect(pourGain);
        pourGain.connect(ctx.destination);
        pourSource.start(now + 0.1);
        pourSource.stop(now + 1.25);
        pourSource.onended = () => { try { pourSource.disconnect(); pourFilter.disconnect(); pourGain.disconnect(); } catch (e) { } };

        // C. Çay kaşığı çınlaması (iki berrak metalik tıkırtı)
        [1.3, 1.48].forEach(tOffset => {
            const spoonOsc = ctx.createOscillator();
            const spoonGain = ctx.createGain();
            spoonOsc.type = 'sine';
            spoonOsc.frequency.setValueAtTime(2400, now + tOffset);
            spoonGain.gain.setValueAtTime(0.2, now + tOffset);
            spoonGain.gain.exponentialRampToValueAtTime(0.001, now + tOffset + 0.12);
            spoonOsc.connect(spoonGain);
            spoonGain.connect(ctx.destination);
            spoonOsc.start(now + tOffset);
            spoonOsc.stop(now + tOffset + 0.12);
            spoonOsc.onended = () => { try { spoonOsc.disconnect(); spoonGain.disconnect(); } catch (e) { } };
        });

        // D. Sıcak yudumlama nefesi (1.7s)
        const sipOsc = ctx.createOscillator();
        const sipGain = ctx.createGain();
        sipOsc.type = 'triangle';
        sipOsc.frequency.setValueAtTime(180, now + 1.7);
        sipOsc.frequency.linearRampToValueAtTime(90, now + 2.2);
        sipGain.gain.setValueAtTime(0.001, now + 1.7);
        sipGain.gain.linearRampToValueAtTime(0.15, now + 1.85);
        sipGain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
        sipOsc.connect(sipGain);
        sipGain.connect(ctx.destination);
        sipOsc.start(now + 1.7);
        sipOsc.stop(now + 2.3);
        sipOsc.onended = () => {
            try { sipOsc.disconnect(); sipGain.disconnect(); } catch (e) { }
            if (typeof onComplete === 'function') onComplete();
        };
    }

    // 2. KAPTAN SOL CAMI MOTORU VE AKUSTİK YALITIM
    playWindowSound(isOpen) {
        try {
            if (this.currentWindowAudio) {
                this.currentWindowAudio.pause();
                this.currentWindowAudio.currentTime = 0;
            }
            const soundFile = isOpen ? 'sounds/freesound_window_open.mp3' : 'sounds/freesound_window_close.mp3';
            const aud = new Audio(soundFile);
            aud.volume = 0.85;
            this.currentWindowAudio = aud;
            aud.play().catch(e => {
                console.warn("[Audio] Cam sesi çalınamadı:", e);
            });
        } catch (e) {
            console.warn("[Audio] Cam sesi hatası:", e);
        }
    }

    toggleDriverWindow() {
        this.init();
        this.isWindowOpen = !this.isWindowOpen;

        // Freesound stüdyo kalitesinde gerçek elektrikli cam motoru & ray sesi (#354003 / #354002)
        this.playWindowSound(this.isWindowOpen);

        this.setWindowOpen(this.isWindowOpen);
        return this.isWindowOpen;
    }

    // 3. PARKE TAŞLI SOKAK TİTREŞİMİ (RUMBLE)
    startCobblestoneRumble(speed = 30) {
        this.init();
        if (!this.ctx || this.cobblestoneRunning) return;
        this.cobblestoneRunning = true;

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(28, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(90, now);

        const targetVol = Math.min(0.28, Math.max(0.05, (speed / 60) * 0.25));
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(targetVol, now + 0.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);

        this.cobblestoneSource = osc;
        this.cobblestoneGain = gain;
        this.cobblestoneFilter = filter;
    }

    stopCobblestoneRumble() {
        if (!this.cobblestoneRunning || !this.cobblestoneGain) return;
        this.cobblestoneRunning = false;
        const now = this.ctx.currentTime;
        try {
            this.cobblestoneGain.gain.linearRampToValueAtTime(0.001, now + 0.3);
            setTimeout(() => {
                try {
                    if (this.cobblestoneSource) this.cobblestoneSource.stop();
                    if (this.cobblestoneSource) this.cobblestoneSource.disconnect();
                    if (this.cobblestoneFilter) this.cobblestoneFilter.disconnect();
                    if (this.cobblestoneGain) this.cobblestoneGain.disconnect();
                } catch (e) { }
            }, 350);
        } catch (e) { }
    }

    // 4. KÖPRÜ VE ALTGEÇİT YANKISI (REVERB / ECHO LOOP)
    enableTunnelReverb() {
        this.setTunnelMode(true);
    }

    disableTunnelReverb() {
        this.setTunnelMode(false);
    }

    // 5. KASİS GEÇİŞİ SÜSPANSİYON ESNEYESİ ("GÜM-PISS")
    playSuspensionBounce() {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // A. Alt frekans esneme / güm
        const thudOsc = ctx.createOscillator();
        const thudGain = ctx.createGain();
        thudOsc.type = 'sine';
        thudOsc.frequency.setValueAtTime(75, now);
        thudOsc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
        thudGain.gain.setValueAtTime(0.45, now);
        thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        thudOsc.connect(thudGain);
        thudGain.connect(ctx.destination);
        thudOsc.start(now);
        thudOsc.stop(now + 0.25);
        thudOsc.onended = () => { try { thudOsc.disconnect(); thudGain.disconnect(); } catch (e) { } };

        // B. Havalı körük süspansiyon tıslaması ("pıss")
        const bufferSize = Math.floor(ctx.sampleRate * 0.28);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const hissSource = ctx.createBufferSource();
        hissSource.buffer = noiseBuffer;

        const hissFilter = ctx.createBiquadFilter();
        hissFilter.type = 'highpass';
        hissFilter.frequency.value = 1800;

        const hissGain = ctx.createGain();
        hissGain.gain.setValueAtTime(0.001, now);
        hissGain.gain.setValueAtTime(0.2, now + 0.05);
        hissGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        hissSource.connect(hissFilter);
        hissFilter.connect(hissGain);
        hissGain.connect(ctx.destination);
        hissSource.start(now + 0.04);
        hissSource.stop(now + 0.3);
        hissSource.onended = () => { try { hissSource.disconnect(); hissFilter.disconnect(); hissGain.disconnect(); } catch (e) { } };
    }

    // 6. KARŞIDAN GEÇEN MESLEKTAŞ OTOBÜS VE SELAMLAŞMA KORNASI
    playPassingBus(onHonkWindow) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;

        // A. Stereo soldan vııın geçiş efekti
        const passOsc = ctx.createOscillator();
        const passGain = ctx.createGain();
        const panner = ctx.createStereoPanner();

        passOsc.type = 'triangle';
        passOsc.frequency.setValueAtTime(180, now);
        passOsc.frequency.exponentialRampToValueAtTime(95, now + 1.8);

        // Soldan yaklaş ve geç: Pan -0.2 -> -0.8
        panner.pan.setValueAtTime(-0.25, now);
        panner.pan.linearRampToValueAtTime(-0.85, now + 1.8);

        passGain.gain.setValueAtTime(0.001, now);
        passGain.gain.linearRampToValueAtTime(0.35, now + 0.7);
        passGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

        passOsc.connect(passGain);
        passGain.connect(panner);
        panner.connect(ctx.destination);
        passOsc.start(now);
        passOsc.stop(now + 1.8);
        passOsc.onended = () => { try { passOsc.disconnect(); passGain.disconnect(); panner.disconnect(); } catch (e) { } };

        // B. İki dostça kısa korna ("düt-düt") (0.5s ve 0.75s)
        [0.45, 0.72].forEach(offset => {
            const hornOsc1 = ctx.createOscillator();
            const hornOsc2 = ctx.createOscillator();
            const hGain = ctx.createGain();
            const hPanner = ctx.createStereoPanner();
            hPanner.pan.value = -0.7;

            hornOsc1.type = 'sawtooth';
            hornOsc2.type = 'sawtooth';
            hornOsc1.frequency.value = 392; // G4
            hornOsc2.frequency.value = 493.88; // B4

            hGain.gain.setValueAtTime(0.2, now + offset);
            hGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);

            hornOsc1.connect(hGain);
            hornOsc2.connect(hGain);
            hGain.connect(hPanner);
            hPanner.connect(ctx.destination);

            hornOsc1.start(now + offset);
            hornOsc2.start(now + offset);
            hornOsc1.stop(now + offset + 0.13);
            hornOsc2.stop(now + offset + 0.13);

            hornOsc1.onended = () => { try { hornOsc1.disconnect(); hornOsc2.disconnect(); hGain.disconnect(); hPanner.disconnect(); } catch (e) { } };
        });

        // 4 saniyelik selamlaşma penceresini başlat
        if (typeof onHonkWindow === 'function') {
            setTimeout(onHonkWindow, 400);
        }
    }

    // 7. YAĞMURDA ŞEMSİYE SİLKELEME VE KAPATMA SESİ ("ŞAK-ŞIRK")
    playUmbrellaShake() {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;

        const bufferSize = Math.floor(ctx.sampleRate * 0.35);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.cos(i * 0.05);
        }
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2400;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now);
        source.stop(now + 0.38);
        source.onended = () => { try { source.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) { } };
    }

    playBadgeFanfare() {
        this.init();
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 -> E5 -> G5 -> C6 altın zafer arpeji
        notes.forEach((freq, idx) => {
            const t = now + (idx * 0.12);
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t);

            const isLast = (idx === notes.length - 1);
            const dur = isLast ? 0.75 : 0.22;

            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(0.42, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + dur);
        });
    }

    // --- PNÖMATİK (HAVALI FREN) SESLERİ ---

    playBrakeRelease() {
        if (this.isMuted) return;
        const nowMs = Date.now();
        if (this._lastAirBrakeMs && (nowMs - this._lastAirBrakeMs < 420)) return;
        this._lastAirBrakeMs = nowMs;
        if (this.sounds && this.sounds.airBrake) {
            try {
                if (this.sounds.airBrake.playing()) this.sounds.airBrake.stop();
                this.sounds.airBrake.play();
                return;
            } catch (e) { }
        }
        this.init();
        const bufferSize = this.ctx.sampleRate * 0.5; // 0.5 saniye
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(1.5, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

        whiteNoise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.environmentMixer);

        whiteNoise.start(0);
    }

    startLowAirAlarm() {
        this.init();
        if (this.lowAirOsc) return; // Zaten çalışıyorsa tekrar başlatma

        this.lowAirOsc = this.ctx.createOscillator();
        this.lowAirOsc.type = 'square';
        this.lowAirOsc.frequency.value = 800; // Rahatsız edici tiz frekans

        // Buzzer efekti (kesik kesik değil, sürekli ama modüle edilmiş)
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 10; // Hızlı titreme

        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 50;
        lfo.connect(lfoGain);
        lfoGain.connect(this.lowAirOsc.frequency);

        this.lowAirGain = this.ctx.createGain();
        this.lowAirGain.gain.value = 0.5;

        this.lowAirOsc.connect(this.lowAirGain);
        this.lowAirGain.connect(this.ctx.destination); // Mixere girmesin, direk duyulsun

        lfo.start();
        this.lowAirOsc.start();
        this.lowAirLfo = lfo;
    }

    stopLowAirAlarm() {
        if (this.lowAirOsc) {
            try { this.lowAirOsc.stop(); } catch (e) { }
            this.lowAirOsc = null;
        }
        if (this.lowAirLfo) {
            try { this.lowAirLfo.stop(); } catch (e) { }
            this.lowAirLfo = null;
        }
        if (this.lowAirGain) {
            this.lowAirGain.disconnect();
            this.lowAirGain = null;
        }
    }

    playAirGovernorCutoff() {
        this.init();
        if (this.sounds && this.sounds.airDryerPurge) {
            try {
                const id = this.sounds.airDryerPurge.play();
                this.sounds.airDryerPurge.volume(0.75, id);
            } catch (e) { }
        }
    }

    playEmergencyBrakeLock() {
        this.init();
        // Sert mekanik kapanma sesi ve yüksek tıslama
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + 0.2);

        gain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);

        osc.connect(gain);
        gain.connect(this.environmentMixer);
        osc.start(0);
        osc.stop(this.ctx.currentTime + 0.3);

        this.playBrakeRelease(); // İmdat kitlenirken hava tahliyesi olur
    }

    playNPCHorn(pan = 0) {
        if (this.isMuted) return;
        const gVol = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (gVol <= 0.01) return;
        if (this.sounds && this.sounds.npcHorn) {
            const id = this.sounds.npcHorn.play();
            this.sounds.npcHorn.volume(Math.min(1.0, 0.80 * gVol), id);
            if (typeof this.sounds.npcHorn.stereo === 'function') {
                this.sounds.npcHorn.stereo(Math.max(-1, Math.min(1, pan)), id);
            }
        }
    }

    playAirBrake() {
        if (this.isMuted) return;
        const nowMs = Date.now();
        if (this._lastAirBrakeMs && (nowMs - this._lastAirBrakeMs < 420)) return;
        this._lastAirBrakeMs = nowMs;
        if (this.sounds && this.sounds.airBrake) {
            try {
                if (this.sounds.airBrake.playing()) this.sounds.airBrake.stop();
                this.sounds.airBrake.play();
            } catch (e) { }
        }
    }

    playHorn() {
        if (this.isMuted) return;
        // Eğer seçili otobüs havalı korna kullanıyorsa (Travego, Tourismo, Setra, MAN, vb.)
        const currentBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
        if (currentBus && currentBus.soundProfile && currentBus.soundProfile.hornSound === 'air') {
            if (this.sounds && this.sounds.airHorn) {
                if (!this.sounds.airHorn.playing()) {
                    this.sounds.airHorn.play();
                }
                return;
            }
        }

        if (!this.hornBuffer || this.hornSource) return;

        this.init(); // ctx state kontrolü

        this.hornSource = this.ctx.createBufferSource();
        this.hornSource.buffer = this.hornBuffer;
        this.hornSource.loop = true;
        this.hornSource.loopStart = 0.2; // 200ms boşluğu atla
        this.hornSource.loopEnd = this.hornBuffer.duration;

        // Kabin içi (Boğuk) efekt için Lowpass Filtre
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        // Cam açıksa 22050Hz (tamamen normal net ses), kapalıysa 600Hz (boğuk)
        filter.frequency.value = this.isWindowOpen ? 22050 : 600;
        filter.Q.value = 0; // Rezonansı (çınlamayı) tamamen sıfırladık
        this.hornFilter = filter;

        // Ses Seviyesi Kontrolü ve Yumuşak Kapanış için Gain
        this.hornGain = this.ctx.createGain();
        this.hornGain.gain.value = 0.6;

        // Bağlantılar (Korna da çevre filtresine girer)
        this.hornSource.connect(filter);
        filter.connect(this.hornGain);
        this.hornGain.connect(this.environmentMixer);

        this.hornSource.start(0, 0.2); // 200ms'den başlat
    }

    stopHorn() {
        if (this.hornSource && this.hornGain) {
            const now = this.ctx.currentTime;
            this.hornGain.gain.setTargetAtTime(0, now, 0.1); // Fade out
            const src = this.hornSource;
            setTimeout(() => {
                try {
                    src.stop();
                    src.disconnect();
                } catch (e) { }
            }, 500);
            this.hornSource = null;
            this.hornGain = null;
            this.hornFilter = null;
        }
    }

    playStreetAmbience() {
        if (!this.streetBuffer) return;
        this.init();

        const source = this.ctx.createBufferSource();
        source.buffer = this.streetBuffer;

        // Kanal Ayırıcı ve Birleştirici oluştur (2 kanal)
        const splitter = this.ctx.createChannelSplitter(2);
        const merger = this.ctx.createChannelMerger(2);

        source.connect(splitter);

        // %50 ihtimalle kanalları yer değiştir
        const swapChannels = Math.random() > 0.5;

        if (swapChannels) {
            // Sol kanalı (0) sağa (1), Sağ kanalı (1) sola (0) bağla
            splitter.connect(merger, 0, 1);
            splitter.connect(merger, 1, 0);
        } else {
            // Normal bağla
            splitter.connect(merger, 0, 0);
            splitter.connect(merger, 1, 1);
        }

        const gain = this.ctx.createGain();
        gain.gain.value = 0.5; // Ses şiddeti

        merger.connect(gain);
        gain.connect(this.environmentMixer); // Ortam mikserine bağla

        source.start(0);
    }

    playNPCSound(initialPan = 0) {
        if (typeof NPC_SOUNDS === 'undefined' || NPC_SOUNDS.length === 0) return null;

        try {
            const filename = NPC_SOUNDS[Math.floor(Math.random() * NPC_SOUNDS.length)];
            const safePan = Math.max(-1, Math.min(1, Number(initialPan) || 0));

            const howlObj = new Howl({
                src: [`sounds/npc/${filename}`],
                stereo: safePan,
                loop: true, // Araç yaklaşıp uzaklaşırken sesin zamansız kesilmesini önler
                volume: 0.0, // Başlangıçta sessiz (uzakta)
                html5: false // Web Audio API StereoPanner kullansın
            });

            const soundId = howlObj.play();
            howlObj.stereo(safePan, soundId);
            let stopped = false;

            return {
                howlObj: howlObj,
                soundId: soundId,
                isStopped: () => stopped,
                stop: () => {
                    if (stopped) return;
                    stopped = true;
                    try {
                        const curVol = Math.max(0, Math.min(1, Number(howlObj.volume(soundId)) || 0));
                        howlObj.fade(curVol, 0, 320, soundId);
                        setTimeout(() => {
                            try {
                                howlObj.stop(soundId);
                                howlObj.unload();
                            } catch (e) { }
                        }, 360);
                    } catch (e) { }
                }
            };
        } catch (e) {
            console.error("NPC ses hatası:", e);
            return null;
        }
    }

    playTurnTick(pan = 0) {
        // 9 saniyelik freesound_turn_signal.mp3 şalter kaydının üst üste binip "tık tık tık" yapması tamamen iptal edildi!
        // Viraj içinde yalnızca seyrek (en az 800ms arayla), yumuşak ve rahatsız etmeyen 35ms stereofonik yön nabzı verir.
        if (this.isMuted) return;
        const nowMs = Date.now();
        if (this._lastTurnPulseMs && (nowMs - this._lastTurnPulseMs < 800)) return;
        this._lastTurnPulseMs = nowMs;

        try {
            if (this.sounds && this.sounds.turnTick && this.sounds.turnTick.playing()) {
                this.sounds.turnTick.stop();
            }
            this.init();
            if (!this.ctx) return;
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

            osc.type = 'sine';
            osc.frequency.setValueAtTime(pan >= 0 ? 460 : 390, t);

            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.linearRampToValueAtTime(0.065, t + 0.010);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

            if (panner) {
                panner.pan.setValueAtTime(Math.max(-1, Math.min(1, Number(pan) || 0)), t);
                osc.connect(gain);
                gain.connect(panner);
                panner.connect(this.ctx.destination);
            } else {
                osc.connect(gain);
                gain.connect(this.ctx.destination);
            }

            osc.onended = () => {
                try {
                    osc.disconnect();
                    gain.disconnect();
                    if (panner) panner.disconnect();
                } catch (e) { }
            };

            osc.start(t);
            osc.stop(t + 0.05);
        } catch (e) { }
    }

    stopTurnTick() {
        try {
            if (this.sounds && this.sounds.turnTick && this.sounds.turnTick.playing()) {
                this.sounds.turnTick.stop();
            }
        } catch (e) { }
    }

    // --- RESMÎ TEKİRDAĞ KART / KENTKART VALİDATÖR SESLERİ ---
    playValidatorSound(type = 'tam') {
        this.init();
        if (type === 'tam' && this.sounds && this.sounds.akbilTam) {
            try { this.sounds.akbilTam.play(); return; } catch (e) { }
        } else if (type === 'ogrenci' && this.sounds && this.sounds.akbilOgrenci) {
            try { this.sounds.akbilOgrenci.play(); return; } catch (e) { }
        } else if (type === 'aylik' && this.sounds && this.sounds.akbilAylik) {
            try { this.sounds.akbilAylik.play(); return; } catch (e) { }
        } else if (type === 'aktarma' && this.sounds && this.sounds.akbilAktarma) {
            try { this.sounds.akbilAktarma.play(); return; } catch (e) { }
        } else if ((type === 'yasli' || type === 'serbest' || type === 'ucretsiz') && this.sounds && (this.sounds.akbilUcretsiz || this.sounds.busValidator)) {
            try { (this.sounds.akbilUcretsiz || this.sounds.busValidator).play(); return; } catch (e) { }
        } else if ((type === 'yetersiz' || type === 'ret' || type === 'hata') && this.sounds && this.sounds.akbilHata) {
            try { this.sounds.akbilHata.play(); return; } catch (e) { }
        }
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const outDest = this.ctx.destination;

        if (type === 'ogrenci') {
            // Çift tiz bip (1250 Hz) - 60ms bip, 35ms sessizlik, 60ms bip
            for (let i = 0; i < 2; i++) {
                const startTime = now + (i * 0.095);
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(1250, startTime);

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.linearRampToValueAtTime(0.45, startTime + 0.006);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.065);

                osc.connect(gain);
                gain.connect(outDest);
                osc.start(startTime);
                osc.stop(startTime + 0.07);
            }
        } else if (type === 'yasli' || type === 'serbest' || type === 'ucretsiz') {
            // Meşhur Türk İki Tonlu "Düü-Düüüt" (Si - Mi: 987.77 Hz -> 1318.51 Hz)
            const tones = [
                { freq: 987.77, start: now, dur: 0.12 },
                { freq: 1318.51, start: now + 0.16, dur: 0.22 }
            ];
            tones.forEach(t => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(t.freq, t.start);

                gain.gain.setValueAtTime(0.001, t.start);
                gain.gain.linearRampToValueAtTime(0.45, t.start + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.001, t.start + t.dur);

                osc.connect(gain);
                gain.connect(outDest);
                osc.start(t.start);
                osc.stop(t.start + t.dur + 0.02);
            });
        } else if (type === 'yetersiz' || type === 'ret') {
            // İki kalın ve sert ret tonu (280 Hz testere dalgası)
            for (let i = 0; i < 2; i++) {
                const startTime = now + (i * 0.16);
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const filter = this.ctx.createBiquadFilter();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(280, startTime);
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(650, startTime);

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.linearRampToValueAtTime(0.35, startTime + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(outDest);
                osc.start(startTime);
                osc.stop(startTime + 0.13);
            }
        } else {
            // Standart Tam Bilet: Net, tok 1050 Hz sinüs sinyali
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1050, now);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.45, now + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

            osc.connect(gain);
            gain.connect(outDest);
            osc.start(now);
            osc.stop(now + 0.15);
        }
    }


    playAkbilTam() {
        if (this.sounds && this.sounds.akbilTam) {
            try { this.sounds.akbilTam.play(); } catch (e) { }
        } else {
            this.playValidatorSound('tam');
        }
    }

    playAkbilOgrenci() {
        if (this.sounds && this.sounds.akbilOgrenci) {
            try { this.sounds.akbilOgrenci.play(); } catch (e) { }
        } else {
            this.playValidatorSound('ogrenci');
        }
    }

    playAkbilAylik() {
        if (this.sounds && this.sounds.akbilAylik) {
            try { this.sounds.akbilAylik.play(); } catch (e) { }
        } else {
            this.playValidatorSound('aylik');
        }
    }

    playAkbilAktarma() {
        if (this.sounds && this.sounds.akbilAktarma) {
            try { this.sounds.akbilAktarma.play(); } catch (e) { }
        } else {
            this.playValidatorSound('aktarma');
        }
    }

    playAkbilUcretsiz() {
        if (this.sounds && this.sounds.akbilUcretsiz) {
            try { this.sounds.akbilUcretsiz.play(); } catch (e) { }
        } else {
            this.playValidatorSound('ucretsiz');
        }
    }

    playAkbilHata() {
        if (this.sounds && this.sounds.akbilHata) {
            try { this.sounds.akbilHata.play(); } catch (e) { }
        } else {
            this.playValidatorSound('yetersiz');
        }
    }

    playBusValidator() {
        if (this.sounds && this.sounds.akbilUcretsiz) {
            try { this.sounds.akbilUcretsiz.play(); } catch (e) { }
        } else if (this.sounds && this.sounds.busValidator) {
            try { this.sounds.busValidator.play(); } catch (e) { }
        } else {
            this.playValidatorSound('ucretsiz');
        }
    }

    playAkbil(type = 'tam') {
        this.playValidatorSound(type);
    }

    cleanSpeechText(text) {
        if (!text) return "";
        return String(text)
            .replace(/Åž/g, 'Ş').replace(/ÅŸ/g, 'ş')
            .replace(/Ã¼/g, 'ü').replace(/Ã¶/g, 'ö')
            .replace(/Ã§/g, 'ç').replace(/Ä±/g, 'ı')
            .replace(/Ãœ/g, 'Ü').replace(/Ã–/g, 'Ö')
            .replace(/Ã‡/g, 'Ç').replace(/Ä°/g, 'İ')
            .replace(/ÄŸ/g, 'ğ').replace(/Äž/g, 'Ğ')
            .replace(/â€“|â€”/g, '-')
            .replace(/â‚º/g, ' Lira')
            .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
            .trim();
    }

    speakBrowserVoice(text, onEndCallback = null) {
        // KULLANICI KURALI: Ana menüde hiçbir sentezleyici konuşmasın
        if (!this.isInBusCabin()) {
            if (typeof onEndCallback === 'function') onEndCallback();
            return;
        }

        if (typeof window === 'undefined' || !window.speechSynthesis) {
            if (typeof onEndCallback === 'function') onEndCallback();
            return;
        }

        try {
            window.speechSynthesis.resume();
            const cleanText = this.cleanSpeechText(text);
            if (!cleanText) {
                if (typeof onEndCallback === 'function') onEndCallback();
                return;
            }

            const utter = new SpeechSynthesisUtterance(cleanText);
            utter.lang = 'tr-TR';
            utter.volume = 1.0;
            utter.rate = 1.0;
            utter.pitch = 1.0;
            this.duckForAnnouncement(Math.min(12000, Math.max(3200, cleanText.length * 85)));

            const voices = window.speechSynthesis.getVoices();
            if (voices && voices.length > 0) {
                const trVoices = voices.filter(v => v.lang === 'tr-TR' || v.lang === 'tr_TR' || v.lang.startsWith('tr'));
                const naturalTr = trVoices.find(v => v.name.includes('Natural') || v.name.includes('Online') || v.name.includes('Neural') || v.name.includes('Google'));
                const trVoice = naturalTr || trVoices[0];
                if (trVoice) utter.voice = trVoice;
            }

            let ended = false;
            const finish = () => {
                if (ended) return;
                ended = true;
                this.unduckAnnouncement();
                if (this.activeUtterance === utter) this.activeUtterance = null;
                if (typeof onEndCallback === 'function') onEndCallback();
            };

            utter.onend = finish;
            utter.onerror = finish;

            // Chrome GC bug fix: Utterance nesnesini sınıfa bağla ki konuşurken bellekten silinmesin
            this.activeUtterance = utter;
            window.speechSynthesis.speak(utter);
        } catch (e) {
            console.error("speakBrowserVoice error:", e);
            if (typeof onEndCallback === 'function') onEndCallback();
        }
    }

    // KULLANICI KURALI:
    // Google sesi (Google Cloud TTS / speechSynthesis) YALNIZCA yol navigasyonuna (speakNavigation) karışır!
    // Menüleri, araç tuşlarını, uyarıları ve durum bildirimlerini zaten ekran okuyucu (NVDA) okur;
    // iki sesin üst üste binip kafa karıştırmaması için speak() sadece NVDA live-region günceller.
    async speak(text, onEndCallback = null) {
        if (!text) {
            if (typeof onEndCallback === 'function') {
                try { onEndCallback(); } catch (e) { }
            }
            return;
        }
        this.updateNvdaLiveRegion(text);
        if (typeof onEndCallback === 'function') {
            setTimeout(() => {
                try { onEndCallback(); } catch (e) { }
            }, 60);
        }
    }

    async speakSequence(textArray) {
        if (!textArray || textArray.length === 0) return;
        this.updateNvdaLiveRegion(textArray.join(" "));
    }

    // SADECE YOL NAVİGASYONU İÇİN GOOGLE SESİ (NVDA live-region'ı tetiklemez, çift ses yapmaz!)
    async speakNavigation(text, onEndCallback = null) {
        if (!text) {
            if (typeof onEndCallback === 'function') onEndCallback();
            return;
        }

        // Sadece aktif sürüş/durak ekranındayken ve üstte herhangi bir modal pencere açık değilken konuşur
        if (!this.isInBusCabin() || this.isAnyModalOverlayOpen()) {
            if (typeof onEndCallback === 'function') {
                try { onEndCallback(); } catch (e) { }
            }
            return;
        }

        const cleanNavText = this.cleanSpeechText(text);
        if (!cleanNavText) {
            if (typeof onEndCallback === 'function') onEndCallback();
            return;
        }

        this.sequenceId = (this.sequenceId || 0) + 1;
        const currentSeqId = this.sequenceId;

        if (this.currentSequenceAudio) {
            try { this.currentSequenceAudio.pause(); } catch (e) { }
            this.currentSequenceAudio = null;
        }

        if (this.currentTTSAudio) {
            try { this.currentTTSAudio.pause(); } catch (e) { }
            this.currentTTSAudio = null;
        }

        if (window.speechSynthesis) {
            window.speechSynthesis.cancel();
            window.speechSynthesis.resume();
        }

        // Önbellekte varsa çal (RAM + IndexedDB; localStorage kotasını asla doldurmaz)
        const cacheKey = "tts_ai_leda_" + cleanNavText;
        try {
            const cachedAudio = await this.getTtsCachedAudio(cacheKey);
            if (this.sequenceId !== currentSeqId) return;
            if (cachedAudio) {
                const ttsAudio = new Audio("data:audio/mp3;base64," + cachedAudio);
                this.boostSpeechAudioElement(ttsAudio, 1.95);
                this.duckForAnnouncement(Math.min(9000, Math.max(2500, cleanNavText.length * 75)));
                this.currentTTSAudio = ttsAudio;
                ttsAudio.onended = () => {
                    this.unduckAnnouncement();
                    if (typeof onEndCallback === 'function') onEndCallback();
                };
                ttsAudio.play().catch(e => {
                    this.unduckAnnouncement();
                    if (typeof onEndCallback === 'function') onEndCallback();
                });
                return;
            }
        } catch (e) { }

        // Google Cloud TTS (Yalnızca yol navigasyonu için)
        if (!this.googleTtsDisabled || (this.googleTtsDisabledUntil && Date.now() > this.googleTtsDisabledUntil)) {
            try {
                const apiKey = "AIzaSyAMgbeG7kuhowlmPKh2nsgm_vYzL6lpgHs";
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 1600);

                const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({
                        input: { text: cleanNavText },
                        voice: { languageCode: "tr-TR", name: "tr-TR-Chirp3-HD-Leda" },
                        audioConfig: { audioEncoding: "MP3" }
                    })
                });
                clearTimeout(timeoutId);

                if (response.ok) {
                    const data = await response.json();
                    if (this.sequenceId !== currentSeqId) return;
                    this.saveTtsCachedAudio(cacheKey, data.audioContent, cleanNavText);
                    const ttsAudio = new Audio("data:audio/mp3;base64," + data.audioContent);
                    this.boostSpeechAudioElement(ttsAudio, 1.95);
                    this.duckForAnnouncement(Math.min(9000, Math.max(2500, cleanNavText.length * 75)));
                    this.currentTTSAudio = ttsAudio;
                    ttsAudio.onended = () => {
                        this.unduckAnnouncement();
                        if (typeof onEndCallback === 'function') onEndCallback();
                    };
                    ttsAudio.play().catch(e => {
                        this.unduckAnnouncement();
                        if (typeof onEndCallback === 'function') onEndCallback();
                    });
                    this.googleTtsDisabled = false;
                    return;
                } else {
                    this.googleTtsDisabledUntil = Date.now() + 60000;
                }
            } catch (error) {
                this.googleTtsDisabledUntil = Date.now() + 60000;
            }
        }

        // Yerel tarayıcı sesiyle sıfır gecikmeli yedek navigasyon
        if (this.sequenceId !== currentSeqId) return;
        this.speakBrowserVoice(cleanNavText, onEndCallback);
    }

    placeAmbientSources(routeData, licenseLevel) {
        this.init();

        // Önceki kaynakları temizle
        if (this.ambientSources) {
            this.ambientSources.forEach(src => {
                if (src.osc) { try { src.osc.stop(); } catch (e) { } }
                if (src.gain) src.gain.disconnect();
                if (src.panner) src.panner.disconnect();
            });
        }
        this.ambientSources = [];

        let currentZ = 0;
        if (!routeData || !Array.isArray(routeData.stops)) return;

        for (let i = 0; i < routeData.stops.length; i++) {
            const stop = routeData.stops[i];
            if (!stop) continue;

            let stopNameLower = (stop.name || "").toLowerCase();
            let terrainType = "asfalt";

            if (stopNameLower.includes("malkara") || stopNameLower.includes("çorlu") ||
                stopNameLower.includes("çerkezköy") || stopNameLower.includes("ergene") ||
                stopNameLower.includes("kınalı") || stopNameLower.includes("otoyol")) {
                if (licenseLevel >= 5) terrainType = "otoyol";
            } else if (typeof sehirRotalari !== 'undefined' && sehirRotalari[Game.currentCity] && sehirRotalari[Game.currentCity].terrain) {
                terrainType = sehirRotalari[Game.currentCity].terrain;
            }

            if (terrainType === "sahil" || terrainType === "toprak" || terrainType === "otoyol") {
                // Kaynağın sağda mı (örn: +50) yoksa solda mı (örn: -50) olacağını rastgele seç
                let xPos = (Math.random() > 0.5 ? 1 : -1) * (50 + Math.random() * 50); // 50 ile 100 birim sağ/sol
                this.createPannerSource(terrainType, currentZ, xPos);
            }

            const legKm = (typeof stop.gercekMesafeSonraki === 'number' && !isNaN(stop.gercekMesafeSonraki) && stop.gercekMesafeSonraki > 0) ? stop.gercekMesafeSonraki : 0.9;
            currentZ += (legKm * 1000);
        }
    }

    createPannerSource(terrainType, zPos, xPos = 0) {
        const panner = this.ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'linear';
        panner.refDistance = 100;
        panner.maxDistance = 2000;
        panner.rolloffFactor = 1;
        panner.positionX.value = xPos;
        panner.positionY.value = 0;
        panner.positionZ.value = zPos;

        const gainNode = this.ctx.createGain();
        gainNode.connect(panner);
        panner.connect(this.environmentMixer);

        let osc;

        if (terrainType === "toprak" || terrainType === "otoyol") {
            const bufferSize = this.ctx.sampleRate * 2;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const output = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                output[i] = (Math.random() * 2 - 1) * (terrainType === "otoyol" ? 0.5 : 1.0);
            }
            osc = this.ctx.createBufferSource();
            osc.buffer = buffer;
            osc.loop = true;

            const filter = this.ctx.createBiquadFilter();
            if (terrainType === "toprak") {
                filter.type = 'lowpass';
                filter.frequency.value = 600;
                gainNode.gain.value = 0; // Hıza bağlı artacak
            } else {
                filter.type = 'bandpass';
                filter.frequency.value = 1000;
                filter.Q.value = 1.0;
                gainNode.gain.value = 0; // Hıza bağlı artacak
            }

            osc.connect(filter);
            filter.connect(gainNode);
            osc.start(0);
        }
        else if (terrainType === "sahil") {
            const bufferSize = this.ctx.sampleRate * 2;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const output = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                output[i] = (Math.random() * 2 - 1) * 0.1;
            }
            osc = this.ctx.createBufferSource();
            osc.buffer = buffer;
            osc.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 300;

            const lfo = this.ctx.createOscillator();
            lfo.frequency.value = 0.15;
            const lfoGain = this.ctx.createGain();
            lfoGain.gain.value = 800;
            lfo.connect(lfoGain);
            lfoGain.connect(filter.frequency);
            lfo.start();

            osc.connect(filter);
            filter.connect(gainNode);
            osc.start(0);
            gainNode.gain.value = 1.0; // Sahil sesi hep açık, PannerNode mesafeye göre kısacak
        }

        this.ambientSources.push({
            type: terrainType,
            osc: osc,
            gain: gainNode,
            panner: panner,
            z: zPos,
            x: xPos
        });
    }

    updateListenerPosition(zPos, speed, steeringAngle = 0) {
        if (!this.ctx) return;

        if (this.ctx.listener.positionZ) {
            this.ctx.listener.positionZ.value = zPos;

            // Direksiyon açısına (yaw) göre kafa yönünü (Orientation) güncelle
            // steeringAngle -30 (Sol) ile +30 (Sağ) arasında. Radyana çeviriyoruz.
            const yaw = steeringAngle * (Math.PI / 180);

            this.ctx.listener.forwardX.value = Math.sin(yaw);
            this.ctx.listener.forwardZ.value = Math.cos(yaw);
        } else if (this.ctx.listener.setPosition) {
            this.ctx.listener.setPosition(0, 0, zPos);
            const yaw = steeringAngle * (Math.PI / 180);
            this.ctx.listener.setOrientation(Math.sin(yaw), 0, Math.cos(yaw), 0, 1, 0);
        }

        // Hıza bağlı sesleri güncelle (Sadece yakındaki kaynakları güncellesek yeter, ama hepsi de olur)
        if (this.ambientSources) {
            this.ambientSources.forEach(src => {
                // Eğer otobüs kaynağa 2000 metreden daha yakınsa hız sesini güncelle
                if (Math.abs(src.z - zPos) < 2000) {
                    if (src.type === "toprak") {
                        let targetVol = (speed / 80) * 0.8;
                        targetVol = Math.max(0, Math.min(1.0, targetVol));
                        src.gain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.1);
                    } else if (src.type === "otoyol") {
                        let targetVol = 0;
                        if (speed > 70) {
                            targetVol = ((speed - 70) / 60) * 1.5;
                        }
                        targetVol = Math.max(0, Math.min(1.5, targetVol));
                        src.gain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.1);
                    }
                } else {
                    // Uzaktaki dinamik kaynakları kıs
                    if (src.type === "toprak" || src.type === "otoyol") {
                        src.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.5);
                    }
                }
            });
        }
    }

    playIntersectionTraffic() {
        this.init();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const panner = this.ctx.createStereoPanner();

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(this.environmentMixer);

        osc.type = 'triangle';
        const now = this.ctx.currentTime;

        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 2);

        let startPan = Math.random() > 0.5 ? 1 : -1;
        panner.pan.setValueAtTime(startPan, now);
        panner.pan.linearRampToValueAtTime(-startPan, now + 1.5);

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.5, now + 0.7);
        gain.gain.linearRampToValueAtTime(0, now + 1.5);

        osc.start(now);
        osc.stop(now + 1.5);
    }


    playRadiatorFan() {
        try {
            this.init();
            if (this.sounds && this.sounds.radiatorFan) {
                if (!this.sounds.radiatorFan.playing()) {
                    this.sounds.radiatorFan.volume(0.01);
                    this.sounds.radiatorFan.play();
                    this.sounds.radiatorFan.fade(0.01, 0.32, 1200);
                }
            }
        } catch (e) {
            console.warn("playRadiatorFan error:", e);
        }
    }

    stopRadiatorFan() {
        try {
            if (this.sounds && this.sounds.radiatorFan && this.sounds.radiatorFan.playing()) {
                this.sounds.radiatorFan.fade(this.sounds.radiatorFan.volume(), 0, 1000);
                setTimeout(() => {
                    try { if (this.sounds && this.sounds.radiatorFan) this.sounds.radiatorFan.pause(); } catch (e) { }
                }, 1050);
            }
        } catch (e) {
            console.warn("stopRadiatorFan error:", e);
        }
    }

    playDistantPrayerAmbience() {
        try {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;

            // Sıcak ve yankılı minare akustiği (Reverb & Harmonics)
            const masterGain = this.ctx.createGain();
            masterGain.gain.setValueAtTime(0, now);
            masterGain.gain.linearRampToValueAtTime(0.22, now + 1.5);
            masterGain.gain.linearRampToValueAtTime(0.18, now + 4.0);
            masterGain.gain.exponentialRampToValueAtTime(0.001, now + 7.5);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(440, now);
            filter.Q.setValueAtTime(3.0, now);

            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(0.2, now); // Hafif sağ kulaklıktan yankılanan uzak ses

            masterGain.connect(filter);
            filter.connect(panner);
            panner.connect(this.environmentMixer || this.ctx.destination);

            // Makamsal sıcak harmonikler (Rast / Hicaz tınısı)
            const freqs = [220, 277.18, 329.63, 440];
            freqs.forEach((f, idx) => {
                const osc = this.ctx.createOscillator();
                const oscGain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(f, now);

                const level = (idx === 0) ? 0.4 : (idx === 1) ? 0.3 : 0.2;
                oscGain.gain.setValueAtTime(level, now);

                osc.connect(oscGain);
                oscGain.connect(masterGain);

                osc.start(now);
                osc.stop(now + 7.5);
            });
        } catch (e) {
            console.warn("playDistantPrayerAmbience error:", e);
        }
    }

    // =========================================================================
    // YAŞAYAN OTOBÜS MEKANİK NEFESİ: FREESOUND TURBO, WASTEGATE, ŞASİ VE ECAS
    // =========================================================================

    updateLivingBusAcoustics(speed, rpm, isThrottle, turboBoostBar = 0, steeringAngle = 0, chassisRigidity = 80, isArticulated = false) {
        try {
            if (!this.isEngineRunning) {
                if (this.sounds && this.sounds.turboWhistle && this.sounds.turboWhistle.playing()) {
                    this.sounds.turboWhistle.fade(this.sounds.turboWhistle.volume(), 0, 200);
                    setTimeout(() => {
                        try { if (!this.isEngineRunning && this.sounds.turboWhistle) this.sounds.turboWhistle.pause(); } catch (e) { }
                    }, 220);
                }
                if (this.turboSpoolGain && this.ctx) {
                    this.turboSpoolGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
                }
                return;
            }

            // 1. TURBO TISLAMASI VE WASTEGATE DEVRE DIŞI: Gaza basıldığında "tısssssssss" yapmaması için tamamen susturuldu!
            if (this.sounds && this.sounds.turboWhistle && this.sounds.turboWhistle.playing()) {
                this.sounds.turboWhistle.stop();
            }
            this._wasThrottleOn = !!isThrottle;

            // 2. VİRAJDA ŞASİ BURULMASI VE KÖRÜK ESNEMESİ (Freesound: freesound_chassis_creak.mp3)
            const absSteer = Math.abs(steeringAngle || 0);
            if (speed > 18 && absSteer > 14) {
                const nowMs = Date.now();
                const cooldown = isArticulated ? 4800 : 7500;
                if (!this._lastChassisCreakTime || (nowMs - this._lastChassisCreakTime > cooldown)) {
                    this._lastChassisCreakTime = nowMs;
                    const flexIntensity = Math.min(1.0, ((absSteer - 12) / 18) * (100 / Math.max(60, chassisRigidity)));
                    if (flexIntensity > 0.25) {
                        this.playChassisFlexCreak(flexIntensity, isArticulated);
                    }
                }
            }
        } catch (e) { }
    }

    playWastegateFlutter(boostBar = 1.5) {
        try {
            if (this.sounds && this.sounds.turboWastegate) {
                const id = this.sounds.turboWastegate.play();
                const vol = Math.min(0.42, 0.16 + (boostBar / 2.4) * 0.22);
                this.sounds.turboWastegate.volume(vol, id);
                this.sounds.turboWastegate.rate(0.95 + Math.random() * 0.1, id);
                return;
            }
        } catch (e) { }
    }

    playChassisFlexCreak(intensity = 0.5, isArticulated = false) {
        try {
            if (this.sounds && this.sounds.chassisCreak) {
                const id = this.sounds.chassisCreak.play();
                const vol = Math.min(0.45, 0.15 + intensity * 0.28);
                this.sounds.chassisCreak.volume(vol, id);
                this.sounds.chassisCreak.rate(isArticulated ? 0.88 : 1.04, id);
                return;
            }
        } catch (e) { }
    }

    playEcasLevelingValve() {
        try {
            this.init();
            if (this.sounds && this.sounds.ecasLeveling) {
                const id = this.sounds.ecasLeveling.play();
                this.sounds.ecasLeveling.volume(0.48, id);
                this.sounds.ecasLeveling.rate(1.05, id);
                return;
            }
        } catch (e) { }
    }

    // --- BÖLGE TRAFİK PTS (PLAKA TANIMA SİSTEMİ) & RADAR TABLET SORGULAMA TONU ---
    playPtsScanTone() {
        this.init();
        if (!this.ctx) return;
        const volPref = (typeof this.gameSoundVolume === 'number') ? this.gameSoundVolume : 1.0;
        if (volPref <= 0.01) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
        try {
            const now = this.ctx.currentTime;
            const peak = Math.min(0.30, 0.24 * Math.max(0.4, volPref));
            const notes = [
                { freq: 1760, offset: 0.00, dur: 0.055 },
                { freq: 2217.46, offset: 0.075, dur: 0.075 }
            ];
            notes.forEach(n => {
                const t = now + n.offset;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(n.freq, t);
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.linearRampToValueAtTime(peak, t + 0.006);
                gain.gain.setValueAtTime(peak, t + n.dur - 0.012);
                gain.gain.linearRampToValueAtTime(0.0001, t + n.dur);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + n.dur + 0.01);
            });
        } catch (e) { }
    }

}

window.purgeTransientLocalStorage = function () {
    try {
        if (typeof localStorage === 'undefined') return 0;
        const transientKeys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.indexOf('tts_ai_') === 0 || k.indexOf('live_weather_cache_') === 0)) {
                transientKeys.push(k);
            }
        }
        transientKeys.forEach((k) => {
            try { localStorage.removeItem(k); } catch (e) { }
        });
        return transientKeys.length;
    } catch (e) {
        return 0;
    }
};

const audio = new AudioSystem();

// --- MERKEZİ SÜRÜCÜ KİMLİĞİ & OTOBÜS PLAKA SİSTEMİ (POLİS PTS / GBT & TELSİZ ENTEGRASYONU) ---
window.getDriverPoliceIdentity = function () {
    let driverName = '';
    try {
        driverName = (localStorage.getItem('otobusDriverDisplayName') || '').trim()
            || (localStorage.getItem('otobusUsername') || '').trim()
            || ((typeof Game !== 'undefined' && Game.username) ? String(Game.username).trim() : '')
            || ((typeof Multiplayer !== 'undefined' && Multiplayer.profile && Multiplayer.profile.name) ? String(Multiplayer.profile.name).trim() : '')
            || 'Kaptan';
    } catch (e) {
        driverName = 'Kaptan';
    }

    let cityName = (typeof Game !== 'undefined' && Game.currentCity) ? Game.currentCity : 'Tekirdağ';
    let cityPlateCode = '59';
    if (typeof sehirRotalari !== 'undefined' && sehirRotalari[cityName] && sehirRotalari[cityName].plaka) {
        cityPlateCode = String(sehirRotalari[cityName].plaka).padStart(2, '0');
    }

    let customPlate = '';
    try {
        customPlate = (localStorage.getItem('otobusCustomPlate') || '').trim();
    } catch (e) { }

    let plate = customPlate;
    if (!plate) {
        // Sürücünün gerçek ad-soyad baş harflerinden ve il plaka kodundan gerçekçi Türk plakası üret (Örn: 59 UEM 259)
        const trMap = { 'ç': 'C', 'Ç': 'C', 'ğ': 'G', 'Ğ': 'G', 'ı': 'I', 'İ': 'I', 'i': 'I', 'ö': 'O', 'Ö': 'O', 'ş': 'S', 'Ş': 'S', 'ü': 'U', 'Ü': 'U' };
        const cleanAscii = driverName.split('').map(ch => trMap[ch] || ch).join('').toUpperCase();
        const words = cleanAscii.replace(/[^A-Z\s]/g, ' ').split(/\s+/).filter(Boolean);
        let letters = '';
        if (words.length >= 2) {
            letters = words.slice(0, 3).map(w => w[0]).join('');
        } else if (words.length === 1 && words[0] !== 'KAPTAN') {
            const w = words[0].replace(/[QWX]/g, '');
            const consonants = w.replace(/[AEIOU]/g, '');
            letters = (consonants.length >= 3 ? consonants.slice(0, 3) : w.slice(0, 3));
        }
        letters = (letters || 'TKL').replace(/[QWX]/g, 'K').slice(0, 3);
        if (letters.length < 2) letters = 'TKL';

        let hash = 0;
        for (let i = 0; i < driverName.length; i++) {
            hash = ((hash << 5) - hash + driverName.charCodeAt(i)) | 0;
        }
        const suffixNum = 100 + (Math.abs(hash) % 899);
        plate = `${cityPlateCode} ${letters} ${suffixNum}`;

        try {
            localStorage.setItem('otobusPlate', plate);
            if (typeof Multiplayer !== 'undefined' && Multiplayer.profile) {
                Multiplayer.profile.plate = plate;
            }
        } catch (e) { }
    }

    const activeBus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function')
        ? BusFleet.getSelectedBus()
        : null;
    const busName = (activeBus && activeBus.name) ? activeBus.name : 'Yolcu Otobüsü';

    let companyName = 'Belediye / Özel Halk Ulaşım';
    try {
        const savedComp = (localStorage.getItem('otobusCompany') || '').trim();
        if (savedComp) companyName = savedComp;
    } catch (e) { }

    const licenseTitle = (typeof Game !== 'undefined' && typeof Game.getLicenseTitle === 'function')
        ? Game.getLicenseTitle()
        : 'Kaptan';

    const isGenericCaptain = /^kaptan(\s*\d+)?$/i.test(driverName);
    const firstWord = driverName.split(/\s+/)[0] || 'Kaptan';
    const politeAddress = isGenericCaptain ? 'Kaptan' : `${firstWord} Kaptan`;
    const sternAddress = politeAddress;
    const recordHolder = isGenericCaptain ? 'Kaptan' : `${driverName} (Kaptan)`;

    return {
        driverName,
        firstWord,
        isGenericCaptain,
        politeAddress,
        sternAddress,
        recordHolder,
        plate,
        busName,
        companyName,
        licenseTitle,
        cityName,
        cityPlateCode,
        isCustomPlate: Boolean(customPlate)
    };
};

window.saveDriverPoliceIdentity = function (newName, newPlate) {
    try {
        const cleanName = String(newName || '').trim();
        const cleanPlate = String(newPlate || '').trim().toUpperCase().replace(/\s+/g, ' ');
        if (cleanName) {
            localStorage.setItem('otobusDriverDisplayName', cleanName);
            if (typeof Multiplayer !== 'undefined' && Multiplayer.profile) {
                Multiplayer.profile.name = cleanName;
            }
        } else {
            localStorage.removeItem('otobusDriverDisplayName');
        }

        if (cleanPlate) {
            localStorage.setItem('otobusCustomPlate', cleanPlate);
            localStorage.setItem('otobusPlate', cleanPlate);
            if (typeof Multiplayer !== 'undefined' && Multiplayer.profile) {
                Multiplayer.profile.plate = cleanPlate;
            }
        } else {
            localStorage.removeItem('otobusCustomPlate');
        }

        if (typeof Multiplayer !== 'undefined' && typeof Multiplayer.syncMyState === 'function') {
            Multiplayer.syncMyState();
        }
    } catch (e) { }
    return window.getDriverPoliceIdentity();
};

// NVDA susturma tuşuna (Ctrl) basıldığında oyunun anonslarını da sustur
window.addEventListener('keydown', (e) => {
    if (e.key === 'Control') {
        if (typeof audio !== 'undefined' && audio.stopSpeech) {
            audio.stopSpeech();
        }
    }
});

