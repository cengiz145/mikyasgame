/**
 * roleplay-system.js - Gerçekçi Şehirlerarası Otobüs Rol Yapma (Roleplay) & Freesound Ses Sistemi
 * Freesound API ile indirilmiş polis düdüğü, takograf yazıcısı, bagaj zımbası, kolonya fısfısı, otogar anonsu ve yolcu mırıltıları.
 * Geliştirici: Ümit Ekrem Mikyas
 */

(function () {
    'use strict';

    const RoleplaySystem = {
        isMurmurPlaying: false,
        murmurAudio: null,
        soundBuffers: {},
        audioCtx: null,
        _initialized: false,
        _inspectionInProgress: false,
        _lastCologneTime: 0,

        sounds: {
            whistle: 'sounds/freesound_police_whistle.mp3',
            tachograph: 'sounds/freesound_tachograph_print.mp3',
            stapler: 'sounds/freesound_ticket_stapler.mp3',
            spray: 'sounds/freesound_cologne_spray.mp3',
            terminalChime: 'sounds/freesound_terminal_chime.mp3',
            terminalGong: 'sounds/anons_tekli_gong.mp3',
            tripleChime: 'sounds/anons_3lu_zil.mp3',
            passengerMurmur: 'sounds/freesound_passenger_murmur.mp3',
            radioStart: 'sounds/freesound_radio_start.mp3',
            radioEnd: 'sounds/freesound_radio_end.mp3',
            radioRoger: 'sounds/freesound_radio_roger_beep.mp3',
            radioSquelch: 'sounds/freesound_radio_squelch_burst.mp3'
        },

        init: function () {
            if (this._initialized) return;
            this._initialized = true;
            this.injectHudButton();
            this.setupKeyBindings();
            console.log("[RoleplaySystem] Rol Yapma & Freesound Ses Motoru hazır.");
        },

        getAudioContext: function () {
            if (typeof audio !== 'undefined' && audio.ctx) return audio.ctx;
            if (typeof Howler !== 'undefined' && Howler.ctx) return Howler.ctx;
            if (!this.audioCtx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) this.audioCtx = new AudioCtx();
            }
            return this.audioCtx;
        },

        // Ses Çalma Fonksiyonu (HTML5 Audio veya Web Audio fallback)
        playSound: function (soundKey, volume = 0.8) {
            if (typeof audio !== 'undefined' && audio.isMuted) return;
            const gameVol = (typeof audio !== 'undefined' && typeof audio.gameSoundVolume === 'number') ? audio.gameSoundVolume : 1.0;
            if (gameVol <= 0.01) return;
            const url = this.sounds[soundKey];
            if (!url) return;

            try {
                const a = new Audio(url);
                a.volume = Math.max(0, Math.min(1, volume * gameVol));
                a.play().catch(e => {
                    console.log("[RoleplaySystem] Ses çalma uyarısı:", e.message);
                });
                return a;
            } catch (err) {
                console.warn("[RoleplaySystem] Ses hatası:", err);
            }
        },

        // Rol 1: 🧴 Kolonya & Yolcu İkram Servisi
        triggerCologneService: function () {
            if (typeof Game !== 'undefined' && (Game.passengersOnBoard || 0) <= 0) {
                const noPassMsg = "Otobüste şu an yolcu bulunmuyor. Kolonya ve ikram servisi yolcular bindikten sonra yapılabilir.";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🧴 " + noPassMsg, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(noPassMsg);
                return;
            }
            const now = Date.now();
            if (now - this._lastCologneTime < 8000) {
                const waitMsg = "Kolonya ikramı az önce yapıldı, lütfen birkaç saniye bekleyin.";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🧴 " + waitMsg, "info");
                return;
            }
            this._lastCologneTime = now;

            this.playSound('spray', 0.85);

            // 0.4 sn sonra ikinci bir fıs fıs
            setTimeout(() => this.playSound('spray', 0.7), 400);

            if (typeof Game !== 'undefined') {
                Game.passengerComfort = Math.min(100, (Game.passengerComfort || 90) + 12);
            }

            const compName = (typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.companyName)
                ? CompanySystem.data.companyName
                : ((typeof Game !== 'undefined' && Game.currentCity) ? `${Game.currentCity} Seyahat` : 'Firmamızın');
            const passengerReplies = [
                "Teşekkürler muavin oğlum, limon kolonyası çok ferahlattı.",
                `Elinize sağlık kaptanım, ${compName} kalitesi bir başka.`,
                "Sağ olasın evladım, ferahladık valla.",
                "İkram için teşekkür ederiz, hayırlı yolculuklar."
            ];
            const reply = passengerReplies[Math.floor(Math.random() * passengerReplies.length)];

            setTimeout(() => {
                if (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playCologneSequence(true)) {
                    return;
                }
                if (typeof UI !== 'undefined' && UI.showToast) {
                    UI.showToast(`🧴 [İkram Servisi] Kolonya ikram edildi. Yolcu: "${reply}" (+12 Konfor)`, "success");
                }
                if (typeof audio !== 'undefined' && audio.speak) {
                    audio.speak(`Limon kolonyası ve serinletici ikram servisi yapıldı. Yolcu: ${reply}. Yolcu konforu arttı.`);
                }
            }, 600);
        },

        // Rol 2: 🎟️ Otogar Peron Anonsu & Bagaj Fişi Zımbalama (3'lü Zil veya Tekli Gong)
        triggerLuggageAndTerminal: function (chimeType = '3tone') {
            if (typeof Game !== 'undefined' && Game.isDriving && Game.speed > 3) {
                const moveWarn = "Otobüs seyir halindeyken bagaj fişi zımbalanamaz! Yalnızca durakta veya peronda dururken uygulanabilir.";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🎟️ " + moveWarn, "warning");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(moveWarn);
                return;
            }
            const isEmptyTraining = !!(typeof Game !== 'undefined' && Game.activeRouteData && (Game.activeRouteData.emptyBus || Game.activeRouteData.isTraining || Game.activeRouteData.passengersAllowed === false));
            if (isEmptyTraining) {
                const emptyWarn = "Bu görev yolcusuz eğitim intikalidir; bagaj kuponu işlemi uygulanmaz.";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🎟️ " + emptyWarn, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(emptyWarn);
                return;
            }

            if (chimeType === 'gong') {
                if (typeof audio !== 'undefined' && audio.playDeepGongChime) {
                    audio.playDeepGongChime();
                } else {
                    this.playSound('terminalGong', 0.85);
                }
            } else {
                if (typeof audio !== 'undefined' && audio.playIBISChime) {
                    audio.playIBISChime();
                } else {
                    this.playSound('terminalChime', 0.85);
                }
            }

            // Anons zilinden (Dı-dı-dııın / Dıııın) hemen sonra bagaj zımbalama sesi (çat-çat!)
            setTimeout(() => {
                this.playSound('stapler', 0.9);
                setTimeout(() => this.playSound('stapler', 0.85), 320);

                let earnedNow = false;
                if (typeof Game !== 'undefined') {
                    const stopKey = `${Game.activeRouteId || 'menu'}_${Game.currentStopIndex || 0}`;
                    const hasPassengersContext = (Game.passengersOnBoard || 0) > 0 || (Game.activeRouteData && Array.isArray(Game.activeRouteData.stops));
                    if (hasPassengersContext && this._lastLuggageBonusKey !== stopKey) {
                        this._lastLuggageBonusKey = stopKey;
                        Game.addMoney(45);
                        earnedNow = true;
                    }
                }

                const chimeLabel = (chimeType === 'gong') ? "Tekli gong çaldı (Dıııın)" : "3'lü zil çaldı (Dı-dı-dııın)";
                const msg = earnedNow
                    ? `🎟️ [Otogar Anonsu] ${chimeLabel}, bagaj kuponları zımbalandı (+45 ₺ Bagaj Geliri).`
                    : "🎟️ [Otogar Anonsu] Peron zili ve bagaj zımbası çaldı (Bu durak için bagaj geliri zaten işlendi).";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(msg, earnedNow ? "success" : "info");
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playLuggageStapled())) {
                    if (typeof audio !== 'undefined' && audio.speak) {
                        audio.speak(earnedNow
                            ? "Otogar anonsu yapıldı. Bagaj kuponları zımbalanarak yolculara teslim edildi. Kasanıza kırk beş lira eklendi."
                            : "Otogar anonsu ve bagaj fişi zımbası çaldı.");
                    }
                }
            }, 1100);
        },

        // Doğrudan Anons Zili Çalma (3'lü Zil veya Tekli Gong)
        playAnnouncementChime: function (type = '3tone') {
            if (type === 'gong') {
                if (typeof audio !== 'undefined' && audio.playDeepGongChime) {
                    audio.playDeepGongChime();
                } else {
                    this.playSound('terminalGong', 0.85);
                }
                const msg = "Tekli derin otogar gongu çaldı (Dıııın).";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🔕 ${msg}`, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            } else {
                if (typeof audio !== 'undefined' && audio.playIBISChime) {
                    audio.playIBISChime();
                } else {
                    this.playSound('terminalChime', 0.85);
                }
                const msg = "3'lü anons zili çaldı (Dı - Dı - Dııın).";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🔔 ${msg}`, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            }
        },

        // Rol 3: 👮 Bölge Trafik Polisi, PTS Plaka Tanıma & Takograf Denetimi
        triggerPoliceInspection: function () {
            if (this._inspectionInProgress) {
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("👮 Takograf denetimi zaten devam ediyor, lütfen bekleyin...", "info");
                return;
            }
            this._inspectionInProgress = true;
            this.playSound('whistle', 0.9);
            const id = (typeof window.getDriverPoliceIdentity === 'function')
                ? window.getDriverPoliceIdentity()
                : { driverName: 'Kaptan', politeAddress: 'Kaptan', sternAddress: 'Kaptan', recordHolder: 'Kaptan', plate: '59 TKL 059', busName: 'Yolcu Otobüsü', licenseTitle: 'Kaptan' };

            setTimeout(() => {
                if (typeof audio !== 'undefined' && typeof audio.playPtsScanTone === 'function') {
                    audio.playPtsScanTone();
                }
                const ptsScanMsg = `🚓 [PTS Plaka & Kaptan Kontrolü] "${id.plate} plakalı ${id.busName} — ${id.politeAddress} (${id.licenseTitle}). Takograf inceleniyor..."`;
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(ptsScanMsg, "info");
            }, 450);

            setTimeout(() => {
                this.playSound('tachograph', 0.85);

                // Duran araçta (speed === 0) yanlışlıkla 72/80 km/s yazılması engellendi!
                const currentSpeed = (typeof Game !== 'undefined' && typeof Game.speed === 'number' && !isNaN(Game.speed))
                    ? Math.max(0, Math.round(Game.speed))
                    : 0;
                const isOverSpeed = currentSpeed > 100;

                setTimeout(() => {
                    this._inspectionInProgress = false;
                    if (!isOverSpeed) {
                        if (typeof Game !== 'undefined') Game.addXP(30);
                        const msg = `👮 [Bölge Trafik Polisi] "${id.plate} — Ehliyet ve takograf tertemiz ${id.politeAddress}, hızın ${currentSpeed} km/s. Hayırlı yolculuklar!" (+30 XP)`;
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(msg, "success");
                        if (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playPoliceInspectionResult(false, currentSpeed, true)) {
                            return;
                        }
                        if (typeof audio !== 'undefined' && audio.speak) {
                            audio.speak(`Trafik polisi baktı: ${id.plate} plakalı otobüs, ehliyet ve takograf tertemiz, hız ${currentSpeed}. Hayırlı yolculuklar ${id.politeAddress}!`);
                        }
                    } else {
                        if (typeof Game !== 'undefined') {
                            Game.playerBudget = Math.max(0, (Game.playerBudget || 0) - 350);
                            Game.sessionPenalties = (Game.sessionPenalties || 0) + 350;
                            Game.saveData();
                            if (typeof UI !== 'undefined' && typeof UI.updatePlayerStats === 'function') {
                                UI.updatePlayerStats(Game.licenseLevel, Game.completedTasks, Game.playerBudget, typeof Game.getLicenseTitle === 'function' ? Game.getLicenseTitle() : 'Kaptan');
                            }
                        }
                        const warnMsg = `⚠️ [Trafik Cezası] "${id.plate} plakalı otobüs — ${id.politeAddress}, ${currentSpeed} km/s hız ihlalinden 350 ₺ ceza yazıldı!"`;
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(warnMsg, "warning");
                        if (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playPoliceInspectionResult(true, currentSpeed, true)) {
                            return;
                        }
                        if (typeof audio !== 'undefined' && audio.speak) {
                            audio.speak(`Dikkat! Trafik polisi ${id.plate} plakalı otobüse, ${id.politeAddress}, ${currentSpeed} hız ihlalinden 350 Lira ceza yazdı.`);
                        }
                    }
                }, 2200);
            }, 1200);
        },

        triggerPtsPlateQuery: function () {
            if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.triggerRoadsidePtsCheck === 'function') {
                window.HumanNpcVoices.triggerRoadsidePtsCheck(typeof Game !== 'undefined' ? Game : null, true);
                return;
            }
            const id = (typeof window.getDriverPoliceIdentity === 'function')
                ? window.getDriverPoliceIdentity()
                : { politeAddress: 'Kaptan', plate: '59 TKL 059', busName: 'Yolcu Otobüsü' };
            if (typeof audio !== 'undefined' && typeof audio.playPtsScanTone === 'function') audio.playPtsScanTone();
            const msg = `Bölge Trafik PTS Kaydı: Plaka ${id.plate}, ${id.politeAddress}, Araç ${id.busName}. Kayıt temiz.`;
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🚓 ${msg}`, "info");
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
        },

        triggerPoliceChaseAction: function () {
            if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.startPolicePursuit === 'function') {
                window.HumanNpcVoices.setEnabled(true);
                const isLiveDrive = (typeof Game !== 'undefined' && Game.isDriving && Game.speed > 5);
                this.closeModal();
                window.HumanNpcVoices.startPolicePursuit('manual_action', !isLiveDrive);
            }
        },

        // Rol 4: 👥 Kabin İçi Yolcu Mırıltısı Aç / Kapat
        stopPassengerMurmurIfNeeded: function () {
            if (this.isMurmurPlaying && this.murmurAudio) {
                try { this.murmurAudio.pause(); } catch (e) {}
                this.isMurmurPlaying = false;
                this.renderModalContent();
            }
        },

        togglePassengerMurmur: function () {
            if (!this.isMurmurPlaying && typeof Game !== 'undefined' && (Game.passengersOnBoard || 0) <= 0) {
                const emptyMsg = "Otobüste şu an yolcu yok. Kabin mırıltısı yolcular otobüse bindikten sonra başlatılabilir.";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`👥 ${emptyMsg}`, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(emptyMsg);
                return;
            }
            if (this.isMurmurPlaying && this.murmurAudio) {
                this.murmurAudio.pause();
                this.isMurmurPlaying = false;
                const msg = "Kabin içi yolcu mırıltısı durduruldu (Sessiz mod).";
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`👥 ${msg}`, "info");
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            } else {
                const gameVol = (typeof audio !== 'undefined' && typeof audio.gameSoundVolume === 'number') ? audio.gameSoundVolume : 1.0;
                if ((typeof audio !== 'undefined' && audio.isMuted) || gameVol <= 0.01) {
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🔇 Ses kapalıyken kabin mırıltısı başlatılamaz.", "info");
                    return;
                }
                try {
                    if (this.murmurAudio) {
                        try { this.murmurAudio.pause(); this.murmurAudio.currentTime = 0; } catch (e) {}
                        this.murmurAudio = null;
                    }
                    this.isMurmurPlaying = true;
                    this.murmurAudio = new Audio(this.sounds.passengerMurmur);
                    this.murmurAudio.loop = true;
                    this.murmurAudio.volume = Math.max(0, Math.min(1, 0.16 * gameVol));
                    this.murmurAudio.play().then(() => {
                        this.isMurmurPlaying = true;
                        this.renderModalContent('rp-btn-murmur');
                        const msg = "Kabin içi yaşayan yolcu fısıltısı ve mırıltısı aktif edildi.";
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`👥 ${msg}`, "success");
                        if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    }).catch(e => {
                        this.isMurmurPlaying = false;
                        this.renderModalContent('rp-btn-murmur');
                        console.warn("Murmur play error:", e);
                    });
                    return;
                } catch (e) {
                    this.isMurmurPlaying = false;
                }
            }
            this.renderModalContent('rp-btn-murmur');
        },

        // Rol 5: 📻 Karşı Şerit Kaptan Telsiz Muhabbeti (Mandal Basma & Roger Bip Efektli)
        triggerColleagueRadioChat: function () {
            // 1. Telsiz mandalına basma sesi (çıt-hışşşt!)
            if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                audio.playRadioSquelch(true);
            } else {
                this.playSound('radioStart', 0.20);
            }

            const id = (typeof window.getDriverPoliceIdentity === 'function')
                ? window.getDriverPoliceIdentity()
                : { driverName: 'Kaptan', plate: '59 TKL 059' };
            const chats = [
                `${id.plate} plakalı ${id.politeAddress || 'Kaptan'} selamlar! Bolu Dağı tünel çıkışında sis var, kazasız belasız hayırlı işler!`,
                `${id.plate} plakalı meslektaşım dinlemede misin? İleride sağ şeritte yol çalışması var, sol şeritten devam et ${id.politeAddress || 'Kaptan'}, tekerine taş değmesin!`,
                `Aleykümselam ${id.politeAddress || 'usta'}! Yol açık, radar temiz, ${id.plate} plakana taş değmesin, 19. kanaldan selamlar!`,
                `Hayırlı yolculuklar ${id.politeAddress || 'Kaptan'}! Susurluk tesislerine yaklaşıyorsan tostu ve ayranı sıcaktır, bir mola ver nefeslen!`
            ];
            const chat = chats[Math.floor(Math.random() * chats.length)];

            setTimeout(() => {
                if (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playChannel19Chat(true)) {
                    return;
                }
                if (typeof UI !== 'undefined' && UI.showToast) {
                    UI.showToast(`📻 [Kanal 19 Telsiz]: "${chat}"`, "info");
                }
                if (typeof audio !== 'undefined' && audio.speak) {
                    audio.speak(`Telsiz Kanal On Dokuz: ${chat}`, () => {
                        // 2. Konuşma bittiğinde telsiz mandal bırakma ve Roger Bip sesi (bip-bip / pfffft!)
                        setTimeout(() => {
                            if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                                audio.playRadioSquelch(false);
                            } else {
                                this.playSound('radioEnd', 0.15);
                            }
                        }, 70);
                    });
                }
            }, 300);
        },

        // Telsiz Sesi Testi (Mandal Basma + Telsiz Cızırtısı + Roger Bip)
        testRadioTransmission: function () {
            if (typeof audio !== 'undefined' && audio.playRadioSquelch) {
                audio.playRadioSquelch(true);
                setTimeout(() => {
                    audio.playRadioSquelch(false);
                }, 550);
            } else {
                this.playSound('radioStart', 0.20);
                setTimeout(() => this.playSound('radioEnd', 0.85), 500);
            }
            const msg = "Telsiz mandalına basıldı (çıt-hışşşt) ve Roger bip (bip-bip) çaldı.";
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`📻 ${msg}`, "info");
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
        },

        // HUD Butonunu ve Plaka/Sürücü Rozetini Ekle
        updateHudPlateBadge: function () {
            const container = document.getElementById('hud-indicators') || document.getElementById('cockpit-status-bar');
            if (!container) return;
            const id = (typeof window.getDriverPoliceIdentity === 'function')
                ? window.getDriverPoliceIdentity()
                : { driverName: 'Kaptan', plate: '59 TKL 059' };
            let badge = document.getElementById('hud-plate-badge');
            if (!badge) {
                badge = document.createElement('button');
                badge.id = 'hud-plate-badge';
                badge.type = 'button';
                badge.style.cssText = 'background: rgba(15, 23, 42, 0.9); border: 1.5px solid #38bdf8; color: #f8fafc; padding: 5px 11px; border-radius: 6px; font-weight: bold; font-size: 0.9rem; cursor: pointer; display: flex; align-items: center; gap: 6px;';
                badge.addEventListener('click', () => this.triggerPtsPlateQuery());
                container.appendChild(badge);
            }
            badge.innerHTML = `<span style="background:#1d4ed8; color:#fff; padding:1px 5px; border-radius:3px; font-size:0.75rem;">TR</span> ${id.plate} • ${id.politeAddress || 'Kaptan'}`;
            badge.title = `Araç Plakası: ${id.plate} | ${id.politeAddress || 'Kaptan'} (Polis PTS Sorgusu için tıklayın veya Alt + G)`;
            badge.setAttribute('aria-label', `Kayıtlı Plaka ${id.plate}, ${id.politeAddress || 'Kaptan'}. Bölge Trafik PTS sesli plaka okuma için tıklayın veya Alt G tuşuna basın.`);
        },

        injectHudButton: function () {
            const container = document.getElementById('hud-indicators') || document.getElementById('cockpit-status-bar');
            if (!container) return;
            this.updateHudPlateBadge();
            if (document.getElementById('hud-roleplay-btn')) return;

            const btnRp = document.createElement('button');
            btnRp.id = 'hud-roleplay-btn';
            btnRp.style.cssText = 'background: rgba(168, 85, 247, 0.25); border: 1px solid #a855f7; color: #c084fc; padding: 5px 12px; border-radius: 6px; font-weight: bold; font-size: 0.95rem; cursor: pointer; display: flex; align-items: center; gap: 6px;';
            btnRp.innerHTML = '🎭 ROL YAPMA (F3)';
            btnRp.title = 'Rol Yapma & Freesound Ses Efektleri Paneli (Kısayol: F3)';
            btnRp.setAttribute('aria-label', 'Rol Yapma ve Ses Efektleri Paneli (F3)');
            btnRp.addEventListener('click', () => this.toggleModal());
            container.appendChild(btnRp);
        },

        setupKeyBindings: function () {
            window.addEventListener('keydown', (e) => {
                const modal = document.getElementById('roleplay-modal');
                if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.closeModal();
                    return;
                }

                const activeTag = (document.activeElement && document.activeElement.tagName)
                    ? document.activeElement.tagName.toLowerCase()
                    : '';
                const targetTag = (e.target && e.target.tagName)
                    ? e.target.tagName.toLowerCase()
                    : '';
                if (['input', 'textarea', 'select'].includes(activeTag) || ['input', 'textarea', 'select'].includes(targetTag)) return;

                // F3: Rol Yapma Panelini Aç / Kapat (F2 Kaptan Rehberi ile çakışmaması için)
                if (e.key === 'F3') {
                    e.preventDefault();
                    this.toggleModal();
                    return;
                }

                // Hızlı Kısayollar (Alt kombinasyonları ile Shift+V/P/Z telemetri raporlarıyla sıfır çakışma!)
                if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
                    const k = (e.key || '').toLowerCase();
                    if (k === 'v' || e.code === 'KeyV') {
                        e.preventDefault();
                        this.triggerCologneService();
                    } else if (k === 'p' || e.code === 'KeyP') {
                        e.preventDefault();
                        this.triggerLuggageAndTerminal();
                    } else if (k === 'z' || e.code === 'KeyZ') {
                        e.preventDefault();
                        this.triggerPoliceInspection();
                    } else if (k === 'k' || e.code === 'KeyK') {
                        e.preventDefault();
                        this.triggerPoliceChaseAction();
                    } else if (k === 'g' || e.code === 'KeyG') {
                        e.preventDefault();
                        this.triggerPtsPlateQuery();
                    }
                }
            });
        },

        toggleModal: function () {
            const modal = document.getElementById('roleplay-modal');
            if (modal && !modal.classList.contains('hidden')) {
                this.closeModal();
            } else {
                this.openModal();
            }
        },

        openModal: function () {
            this.injectModal();
            const modal = document.getElementById('roleplay-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            this.renderModalContent();
            if (typeof KeyboardNav !== 'undefined' && typeof KeyboardNav.initForScreen === 'function') {
                KeyboardNav.initForScreen();
            }

            const msg = "Rol Yapma ve Freesound ses efektleri paneli açıldı. Kolonya servisi, otogar bagaj zımbası, polis denetimi veya yolcu mırıltısını başlatabilirsiniz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
        },

        closeModal: function () {
            const modal = document.getElementById('roleplay-modal');
            if (modal && !modal.classList.contains('hidden')) {
                modal.classList.add('hidden');
                if (typeof KeyboardNav !== 'undefined' && typeof KeyboardNav.initForScreen === 'function') {
                    KeyboardNav.initForScreen();
                }
            }
        },

        injectModal: function () {
            if (document.getElementById('roleplay-modal')) return;

            const modalHtml = `
            <div id="roleplay-modal" class="modal-overlay modal hidden" role="dialog" aria-modal="true" aria-labelledby="roleplay-modal-title" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.92); z-index: 8800; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(8px);">
                <div class="glass-panel" style="max-width: 820px; width: 95%; padding: 24px 28px; text-align: left; max-height: 92vh; overflow-y: auto; border: 2px solid #a855f7; box-shadow: 0 0 35px rgba(168, 85, 247, 0.3);">
                    
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
                        <div>
                            <h2 id="roleplay-modal-title" class="gradient-text" style="font-size: 1.8rem; margin: 0; color: #c084fc;">
                                🎭 Şehirlerarası Otobüs Rol Yapma & Ses Efektleri
                            </h2>
                            <p style="color: #cbd5e1; font-size: 0.92rem; margin: 4px 0 0 0;">
                                Freesound API ile güçlendirilmiş gerçekçi polis düdüğü, takograf yazıcısı, kolonya fısfısı, bagaj zımbası ve yaşayan yolcular.
                            </p>
                        </div>
                        <button id="btn-close-roleplay-modal" class="modern-btn nav-item" style="padding: 6px 14px; background: rgba(255,255,255,0.1); border: 1px solid #ef4444; color: #ef4444; font-size: 1.1rem; cursor: pointer;" aria-label="Rol yapma penceresini kapat (Esc veya F3)">✕ Kapat</button>
                    </div>

                    <div id="roleplay-modal-content"></div>
                </div>
            </div>`;

            document.body.insertAdjacentHTML('beforeend', modalHtml);
            document.getElementById('btn-close-roleplay-modal').addEventListener('click', () => this.closeModal());
        },

        renderModalContent: function (restoreFocusId) {
            const container = document.getElementById('roleplay-modal-content');
            if (!container) return;
            const modalEl = document.getElementById('roleplay-modal');
            const prevId = restoreFocusId || ((modalEl && document.activeElement && modalEl.contains(document.activeElement) && document.activeElement.id) ? document.activeElement.id : null);

            const id = (typeof window.getDriverPoliceIdentity === 'function')
                ? window.getDriverPoliceIdentity()
                : { driverName: 'Kaptan', plate: '59 TKL 059', busName: 'Yolcu Otobüsü', licenseTitle: 'Başkaptan' };
            const safeAttr = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

            let html = `
            <!-- Kaptan Kimliği & Otobüs Plakası (Bölge Trafik PTS / GBT Kaydı) -->
            <div style="background: rgba(15, 23, 42, 0.92); border: 2px solid #38bdf8; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
                <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
                    <div>
                        <div style="font-size: 1.2rem; font-weight: bold; color: #7dd3fc;">🪪 Kaptan Kimliği & Araç Plakası (Polis PTS / GBT Kaydı)</div>
                        <div style="color: #cbd5e1; font-size: 0.85rem; margin-top: 2px;">
                            Trafik polisi denetimlerinde, PTS kameralarında, megafon anonslarında ve Kanal 19 telsizde okunan resmi kimliğiniz. (Hızlı PTS Sorgu: <strong>Alt + G</strong>)
                        </div>
                    </div>
                    <button id="rp-btn-pts-query" type="button" class="modern-btn" style="padding: 8px 12px; background: #0284c7; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Polisin kendi sesiyle plaka ve kaptan ismi okumasını dinle (Alt G)">
                        🚓 Polise Plaka & İsim Okut (Alt + G)
                    </button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; align-items: end;">
                    <div>
                        <label for="rp-driver-name-input" style="display:block; color:#bae6fd; font-size:0.83rem; font-weight:bold; margin-bottom:4px;">Kaptan Adı Soyadı:</label>
                        <input id="rp-driver-name-input" type="text" value="${safeAttr(id.driverName)}" maxlength="40" aria-label="Kaptan Adı Soyadı" style="width:100%; padding:9px 11px; border-radius:8px; border:1px solid #38bdf8; background:#0f172a; color:#fff; font-weight:bold; font-size:0.95rem;">
                    </div>
                    <div>
                        <label for="rp-bus-plate-input" style="display:block; color:#bae6fd; font-size:0.83rem; font-weight:bold; margin-bottom:4px;">Otobüs Plakası (Örn: 59 UEM 259):</label>
                        <input id="rp-bus-plate-input" type="text" value="${safeAttr(id.plate)}" maxlength="16" aria-label="Otobüs Plakası" style="width:100%; padding:9px 11px; border-radius:8px; border:1px solid #38bdf8; background:#0f172a; color:#facc15; font-weight:bold; font-size:0.98rem; text-transform:uppercase;">
                    </div>
                    <div>
                        <button id="rp-btn-save-identity" type="button" class="modern-btn" style="width:100%; padding:10px 12px; background:#059669; color:#fff; font-weight:bold; border-radius:8px; border:none; cursor:pointer;" aria-label="Kaptan adını ve otobüs plakasını kaydet">
                            💾 İsim & Plakayı Kaydet
                        </button>
                    </div>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px;">
                
                <!-- 1. Kolonya & İkram Servisi -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #a855f7; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #e9d5ff;">🧴 Kolonya & İkram Servisi</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 12px 0;">
                            Muavin koridorda limon kolonyası sıkar (Fıs-fıs sesi), yolcular teşekkür eder. Yolcu memnuniyeti artar.
                        </p>
                        <div style="color: #a855f7; font-size: 0.8rem; font-weight: bold;">Hızlı Kısayol: Alt + V</div>
                    </div>
                    <button id="rp-btn-cologne" class="modern-btn" style="margin-top: 14px; padding: 10px; background: #9333ea; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Limon kolonyası ve ikram servisi başlat">
                        Fıs Fıs! Kolonya Dağıt
                    </button>
                </div>

                <!-- 2. Otogar & Bagaj Zımbası -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #3b82f6; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #bfdbfe;">🎟️ Otogar Anons Zili & Bagaj Fişi</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 10px 0;">
                            3'lü anons zili (Dı-dı-dııın / 3 zilin birleşimi) veya tekli derin gong (Dıııın) ve ardından metalik bagaj kuponu zımbalama sesi (Çat-çat!).
                        </p>
                        <div style="color: #60a5fa; font-size: 0.8rem; font-weight: bold; margin-bottom: 8px;">Hızlı Kısayol: Alt + P</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <button id="rp-btn-luggage" class="modern-btn" style="padding: 9px; background: #2563eb; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="3'lü zil ve bagaj fişi zımbalama başlat (+45 Lira)">
                            🎟️ 3'lü Zil & Bagaj Zımbala (+45 ₺)
                        </button>
                        <div style="display: flex; gap: 6px;">
                            <button id="rp-btn-chime-3tone" class="modern-btn" style="flex: 1; padding: 7px; background: rgba(59, 130, 246, 0.25); border: 1px solid #3b82f6; color: #93c5fd; font-size: 0.82rem; font-weight: bold; border-radius: 6px; cursor: pointer;" aria-label="3'lü zili çal (Dı-dı-dııın)">
                                🔔 3'lü Zil (Dı-dı-dııın)
                            </button>
                            <button id="rp-btn-chime-gong" class="modern-btn" style="flex: 1; padding: 7px; background: rgba(59, 130, 246, 0.25); border: 1px solid #3b82f6; color: #93c5fd; font-size: 0.82rem; font-weight: bold; border-radius: 6px; cursor: pointer;" aria-label="Tekli derin gong çal (Dıııın)">
                                🔕 Tekli Gong (Dıııın)
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 3. Bölge Trafik Polisi & Aksiyon Kovalamacası -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #eab308; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #fef08a;">👮 Bölge Trafik & Polis Kovalamacası</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 10px 0;">
                            Polis düdüğü & takograf kontrolü (Alt + Z) veya arkadan sirenle yaklaşan ekip, megafon ihtarı ve kaçarsanız barikat kıskacı aksiyonu (Alt + K)!
                        </p>
                        <div style="color: #facc15; font-size: 0.8rem; font-weight: bold;">Denetim: Alt + Z | Kovalamaca: Alt + K</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px;">
                        <button id="rp-btn-police" class="modern-btn" style="padding: 9px; background: #ca8a04; color: #000; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Bölge trafik polisi takograf denetimine gir">
                            👮 Düdük & Takograf Denetimi
                        </button>
                        <button id="rp-btn-police-chase" class="modern-btn" style="padding: 9px; background: #dc2626; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Sert polis kovalamacası ve barikat aksiyon sahnesini başlat">
                            🚨 Polis Kovalamacası Başlat!
                        </button>
                    </div>
                </div>

                <!-- 4. Kabin İçi Yolcu Mırıltısı -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #10b981; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #a7f3d0;">👥 Kabin İçi Yolcu Mırıltısı</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 12px 0;">
                            Arka koltuklardan gelen hafif sohbet, gazete hışırtısı ve gerçekçi yaşayan yolcu kabin ambiyansı.
                        </p>
                        <div style="color: #34d399; font-size: 0.85rem; font-weight: bold;">
                            Durum: ${this.isMurmurPlaying ? '<span style="color:#4ade80;">🔊 Çalıyor</span>' : '<span style="color:#94a3b8;">⏹️ Kapalı</span>'}
                        </div>
                    </div>
                    <button id="rp-btn-murmur" class="modern-btn" style="margin-top: 14px; padding: 10px; background: ${this.isMurmurPlaying ? '#dc2626' : '#059669'}; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Kabin içi yolcu mırıltısını aç veya kapat">
                        ${this.isMurmurPlaying ? '⏹️ Mırıltıyı Kapat' : '▶️ Yolcu Mırıltısını Başlat'}
                    </button>
                </div>

                <!-- 5. Kanal 19 Telsiz Muhabbeti -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #f97316; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #fed7aa;">📻 Kanal 19 Telsiz Muhabbeti</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 10px 0;">
                            Kaptan telsiz mandalına basar (çıt-hışşşt), karşı şeritteki meslektaşla konuşur, mandal bırakılınca Roger bip (bip-bip!) çalar.
                        </p>
                        <div style="color: #fb923c; font-size: 0.8rem; font-weight: bold; margin-bottom: 8px;">Genel Telsiz: F4 / X | Dispeçer: T</div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <button id="rp-btn-radio" class="modern-btn" style="padding: 9px; background: #ea580c; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Karşı şeritteki kaptana telsizle selam ver">
                            📻 Cızzzt! Meslektaşa Seslen
                        </button>
                        <button id="rp-btn-radio-test" class="modern-btn" style="padding: 7px; background: rgba(249, 115, 22, 0.25); border: 1px solid #f97316; color: #fed7aa; font-size: 0.82rem; font-weight: bold; border-radius: 6px; cursor: pointer;" aria-label="Telsiz mandal basma ve Roger bip sesini test et">
                            🔊 Telsiz Mandal & Roger Bip Testi
                        </button>
                    </div>
                </div>

                <!-- 6. ElevenLabs Yaşayan İnsan & Akıllı NPC Ses Motoru -->
                <div style="background: rgba(30, 41, 59, 0.8); border: 1.5px solid #ec4899; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 1.25rem; font-weight: bold; color: #fbcfe8;">🗣️ Canlı İnsan & Akıllı NPC (12 Ses)</div>
                        <p style="color: #cbd5e1; font-size: 0.85rem; margin: 6px 0 10px 0;">
                            Çarpışma ve yakın geçişte sağ/sol kulaklıktan bağıran sürücü/yayalar, kademeli sinirlenen hafızalı yolcular, koşan yolcu ve polis sesleri.
                        </p>
                        <div style="color: #f472b6; font-size: 0.85rem; font-weight: bold; margin-bottom: 8px;">
                            Durum: ${(window.HumanNpcVoices && window.HumanNpcVoices.isEnabled()) ? '<span style="color:#4ade80;">🔊 Açık (Aktif)</span>' : '<span style="color:#94a3b8;">⏹️ Kapalı</span>'}
                        </div>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <button id="rp-btn-npc-toggle" class="modern-btn" style="padding: 9px; background: ${(window.HumanNpcVoices && window.HumanNpcVoices.isEnabled()) ? '#db2777' : '#334155'}; color: #fff; font-weight: bold; border-radius: 8px; border: none; cursor: pointer;" aria-label="Canlı insan ve akıllı NPC seslerini aç veya kapat">
                            ${(window.HumanNpcVoices && window.HumanNpcVoices.isEnabled()) ? '🔊 Canlı NPC Seslerini Kapat' : '▶️ Canlı NPC Seslerini Aç'}
                        </button>
                        <button id="rp-btn-npc-crash-test" class="modern-btn" style="padding: 7px; background: rgba(236, 72, 153, 0.25); border: 1px solid #ec4899; color: #fbcfe8; font-size: 0.82rem; font-weight: bold; border-radius: 6px; cursor: pointer;" aria-label="3 boyutlu çarpışma ve sinirli sürücü tepkisini test et">
                            💥 Çarpışma & Kızgın Sürücü Sesi Test Et
                        </button>
                    </div>
                </div>

            </div>`;

            container.innerHTML = html.replace(/class="modern-btn"/g, 'class="modern-btn nav-item"');
            if (typeof KeyboardNav !== 'undefined' && typeof KeyboardNav.initForScreen === 'function') {
                const modal = document.getElementById('roleplay-modal');
                if (modal && !modal.classList.contains('hidden')) {
                    KeyboardNav.initForScreen();
                    if (prevId) {
                        const targetBtn = document.getElementById(prevId);
                        if (targetBtn && Array.isArray(KeyboardNav.items)) {
                            const idx = KeyboardNav.items.indexOf(targetBtn);
                            if (idx >= 0) KeyboardNav.setFocus(idx, false);
                            else { try { targetBtn.focus(); } catch (e) {} }
                        }
                    }
                }
            }

            const btnPtsQuery = document.getElementById('rp-btn-pts-query');
            if (btnPtsQuery) btnPtsQuery.addEventListener('click', () => this.triggerPtsPlateQuery());
            const btnSaveId = document.getElementById('rp-btn-save-identity');
            if (btnSaveId) {
                btnSaveId.addEventListener('click', () => {
                    const nameInp = document.getElementById('rp-driver-name-input');
                    const plateInp = document.getElementById('rp-bus-plate-input');
                    const updated = (typeof window.saveDriverPoliceIdentity === 'function')
                        ? window.saveDriverPoliceIdentity(nameInp ? nameInp.value : '', plateInp ? plateInp.value : '')
                        : id;
                    this.updateHudPlateBadge();
                    this.renderModalContent();
                    const confirmMsg = `Trafik PTS kaydı güncellendi: ${updated.politeAddress}, Plaka ${updated.plate}.`;
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🪪 ${confirmMsg}`, "success");
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(confirmMsg);
                });
            }

            document.getElementById('rp-btn-cologne').addEventListener('click', () => this.triggerCologneService());
            document.getElementById('rp-btn-luggage').addEventListener('click', () => this.triggerLuggageAndTerminal('3tone'));
            const btn3Tone = document.getElementById('rp-btn-chime-3tone');
            if (btn3Tone) btn3Tone.addEventListener('click', () => this.playAnnouncementChime('3tone'));
            const btnGong = document.getElementById('rp-btn-chime-gong');
            if (btnGong) btnGong.addEventListener('click', () => this.playAnnouncementChime('gong'));
            document.getElementById('rp-btn-police').addEventListener('click', () => this.triggerPoliceInspection());
            const btnPoliceChase = document.getElementById('rp-btn-police-chase');
            if (btnPoliceChase) btnPoliceChase.addEventListener('click', () => this.triggerPoliceChaseAction());
            document.getElementById('rp-btn-murmur').addEventListener('click', () => this.togglePassengerMurmur());
            document.getElementById('rp-btn-radio').addEventListener('click', () => this.triggerColleagueRadioChat());
            const btnRadioTest = document.getElementById('rp-btn-radio-test');
            if (btnRadioTest) btnRadioTest.addEventListener('click', () => this.testRadioTransmission());
            const btnNpcToggle = document.getElementById('rp-btn-npc-toggle');
            if (btnNpcToggle && window.HumanNpcVoices) {
                btnNpcToggle.addEventListener('click', () => {
                    const st = window.HumanNpcVoices.toggleEnabled();
                    this.renderModalContent();
                    if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) {
                        audio.updateNvdaLiveRegion(st ? 'Canlı İnsan ve Akıllı NPC sesleri açıldı.' : 'Canlı İnsan ve Akıllı NPC sesleri kapatıldı.');
                    }
                });
            }
            const btnNpcCrashTest = document.getElementById('rp-btn-npc-crash-test');
            if (btnNpcCrashTest && window.HumanNpcVoices) {
                btnNpcCrashTest.addEventListener('click', () => {
                    window.HumanNpcVoices.setEnabled(true);
                    const side = Math.random() < 0.5 ? 'left' : 'right';
                    window.HumanNpcVoices.onCollision(side, 24, 10, 'Test darbesi:', true);
                });
            }
        }
    };

    // Global nesneye bağla
    const gObj = typeof window !== 'undefined' ? window : globalThis;
    gObj.RoleplaySystem = RoleplaySystem;

    // DOM hazır olduğunda başlat
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => RoleplaySystem.init());
        } else {
            RoleplaySystem.init();
        }
    }
})();
