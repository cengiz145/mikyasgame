// TÜM OYUN VE ŞİRKET VERİLERİNİ TEMİZLEME PROTOKOLÜ (GLOBAL SEZON 2)
try {
    if (typeof localStorage !== 'undefined') {
        if (localStorage.getItem('wipe_all_data_20261024_v1') !== 'true') {
            const wipeKeys = [
                'sim_season_level1', 'licenseLevel', 'driverLicenseLevel', 'playerXP',
                'completedTasks', 'para', 'clockMinutes', 'unlockedCities', 'merkezUs',
                'activeDistrict', 'activeNeighborhood', 'selectedBusId', 'academyCompleted',
                'gamePlayMode', 'otobusSave', 'otobusCompany', 'otobusDriverId', 'otobusPlate',
                'activeRoute', 'routesData', 'routeFixApplied_v1', 'tekulas_owned_buses_v1',
                'otobus_company_data_v2', 'otobus_company_data', 'otobus_community_companies_v1',
                'tekulas_driver_badges_v2', 'tekulas_driver_stats_v2', 'tekulas_driver_equipped_title_v1',
                'tekulas_driver_unlocked_titles_v1', 'otobus_highway_data', 'tekulas_discovered_stops_v1', 'otobus_welcome_calendar_v1',
                'copilot_enabled'
            ];
            wipeKeys.forEach(k => {
                try { localStorage.removeItem(k); } catch (e) { }
            });
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && (/^(otobus|tekulas|sim_|route)/i.test(k))) {
                    localStorage.removeItem(k);
                }
            }
            localStorage.setItem('wipe_all_data_20261024_v1', 'true');
            localStorage.setItem('sim_season_fresh_v2', 'true');
            localStorage.setItem('licenseLevel', '1');
            localStorage.setItem('playerXP', '0');
            localStorage.setItem('completedTasks', '0');
            localStorage.setItem('para', '2500');
            localStorage.setItem('clockMinutes', '480');
            localStorage.setItem('unlockedCities', JSON.stringify(["Tekirdağ"]));
            localStorage.setItem('merkezUs', 'Tekirdağ');
            localStorage.setItem('activeDistrict', 'Süleymanpaşa');
            localStorage.setItem('tekulas_owned_buses_v1', JSON.stringify(["otokar_kent_lf"]));
            localStorage.setItem('selectedBusId', 'otokar_kent_lf');
        }
    }
} catch (e) { }

/* ==========================================================================
   TÜRKİYE TURNESİ - OTOBÜS SİMÜLASYONU OYUN MOTORU (GAME.JS)
   ========================================================================== */

const Game = {

    // DİNAMİK YAKIT VE TÜKETİM SİSTEMİ
    fuelTankCapacity: 500,
    currentFuelLiters: 500,
    fuelWarned15: false,
    fuelWarned5: false,
    temperature: 20,
    busTemperature: 22,
    isACOn: false,
    airPressure: 120,
    isLowAirAlarmActive: false,
    isEmergencyBrakeLocked: false,
    isHandbrakeOn: false,
    selectedBus: null,
    engineStarted: false,
    isRetarderActive: false,
    brakeEfficiency: 1.0,
    lastInterlockWarnTime: 0,

    getFuelCapacity: function () {
        const bus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function')
            ? BusFleet.getSelectedBus()
            : (this.selectedBus || null);
        if (bus && bus.fuelTankCapacity) return bus.fuelTankCapacity;
        if (bus) {
            if (bus.sizeTier === 1) return 150;
            if (bus.sizeTier === 2) return 300;
            if (bus.sizeTier === 3) return 430;
            if (bus.sizeTier === 4) return 500;
            if (bus.sizeTier === 5) return 620;
            if (bus.category === 'seyahat') return 520;
        }
        return 500;
    },

    getFuelConsumptionPer100km: function () {
        const bus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function')
            ? BusFleet.getSelectedBus()
            : (this.selectedBus || null);
        if (bus && bus.fuelConsumptionRate) return bus.fuelConsumptionRate;
        if (bus) {
            if (bus.sizeTier === 1) return 22;
            if (bus.sizeTier === 2) return 32;
            if (bus.sizeTier === 3) return 44;
            if (bus.sizeTier === 4) return 28;
            if (bus.sizeTier === 5) return 33;
        }
        return 30;
    },

    refuel: function (liters, costPerLiter = 42) {
        const cap = this.getFuelCapacity();
        if (this.currentFuelLiters === undefined) this.currentFuelLiters = cap;
        const needed = Math.max(0, cap - this.currentFuelLiters);
        const toAdd = (liters === undefined || liters === null) ? needed : Math.min(needed, liters);
        if (toAdd <= 0) {
            const fullMsg = "Deponuz zaten tamamen dolu!";
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(fullMsg, "info");
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playFuelAlreadyFull())) {
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(fullMsg);
            }
            return 0;
        }
        let effCostPerLiter = costPerLiter;
        let isFreeFuel = false;
        if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
            const fuelLvl = Math.max(CompanySystem.getInstitutionLevel('fuel_depot'), CompanySystem.getInstitutionLevel('highway_resort'));
            if (fuelLvl === 2) {
                effCostPerLiter = Math.round(costPerLiter * 0.70); // %30 toptan yakıt tasarrufu
            } else if (fuelLvl >= 3) {
                effCostPerLiter = 0; // %100 ÜCRETSİZ MAZOT (Şirket Akaryakıt İstasyonu Seviye 3)
                isFreeFuel = true;
            }
        }
        const cost = Math.round(toAdd * effCostPerLiter);
        if (this.playerBudget < cost) {
            const warnMsg = `Yetersiz bütçe! ${Math.floor(toAdd)} litre mazot için ${cost} ₺ gerekiyor, bakiyeniz ${this.playerBudget} ₺.`;
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(warnMsg, "warning");
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(warnMsg);
            return 0;
        }
        if (cost > 0) {
            this.playerBudget = Math.max(0, (this.playerBudget || 0) - cost);
            if (typeof UI !== 'undefined' && UI.updatePlayerStats) {
                const title = (typeof this.getLicenseTitle === 'function') ? this.getLicenseTitle() : 'Kaptan';
                UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, title);
            }
        }
        this.currentFuelLiters += toAdd;
        this.fuelWarned15 = false;
        this.fuelWarned5 = false;
        this.saveData();

        if (typeof audio !== 'undefined' && typeof audio.playNavChime === 'function') {
            audio.playNavChime();
        }
        const succMsg = isFreeFuel
            ? `⛽ Şirket Akaryakıt İstasyonu (Seviye 3) ayrıcalığıyla depoya ${Math.floor(toAdd)} litre mazot ÜCRETSİZ dolduruldu! Depo: %${Math.floor((this.currentFuelLiters / cap) * 100)} dolu.`
            : `⛽ Depoya ${Math.floor(toAdd)} litre mazot dolduruldu (-${cost} ₺). Depo şu an %${Math.floor((this.currentFuelLiters / cap) * 100)} dolu.`;
        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(succMsg, "success");
        const fuelPct = Math.floor((this.currentFuelLiters / cap) * 100);
        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playFuelFilled(toAdd, fuelPct))) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(`Depoya ${Math.floor(toAdd)} litre mazot alındı. Yakıt seviyeniz yüzde ${fuelPct}.`);
        }
        return toAdd;
    },

    // --- State Variables ---
    academyCompleted: localStorage.getItem('academyCompleted') === 'true',
    isAcademyCompleted: function () {
        return true; // Oyuncunun oyuna başlama hakkını hiçbir zaman engelleme
    },
    completeAcademy: function () {
        this.academyCompleted = true;
        try { localStorage.setItem('academyCompleted', 'true'); } catch (e) { }
    },
    username: null,
    licenseLevel: parseInt(localStorage.getItem('licenseLevel')) || 1,
    playerXP: parseInt(localStorage.getItem('playerXP')) || 0,
    LEVEL_XP_THRESHOLDS: [
        0,      // Level 1
        250,    // Level 2 (Stajyer)
        650,    // Level 3 (BMC Neocity 10M açılır)
        1250,   // Level 4 (Kalfalık)
        2100,   // Level 5 (Mercedes Conecto Solo açılır)
        3200,   // Level 6 (Deneyimli)
        4600,   // Level 7 (Uzman)
        6300,   // Level 8 (Mercedes Conecto Körüklü açılır)
        8500,   // Level 9 (Gece Kartalı)
        11000,  // Level 10 (Master Şehirlerarası Kaptan - Travego & Saray Ekspres Açılır!)
        14000,  // Level 11
        17500,  // Level 12 (Tourismo)
        21500,  // Level 13
        26000,  // Level 14 (MAN Lion's Coach)
        31000,  // Level 15
        37000,  // Level 16 (Setra TopClass)
        44000,  // Level 17
        52000,  // Level 18
        61000,  // Level 19
        71000   // Level 20 (Neoplan Cityliner)
    ],

    calculateLevelFromXP: function (xp) {
        let lvl = 1;
        for (let i = 1; i < this.LEVEL_XP_THRESHOLDS.length; i++) {
            if (xp >= this.LEVEL_XP_THRESHOLDS[i]) {
                lvl = i + 1;
            } else {
                break;
            }
        }
        if (xp >= 71000) {
            const extra = Math.floor((xp - 71000) / 10000);
            lvl = Math.min(100, 20 + extra);
        }
        return lvl;
    },

    getNextLevelXP: function (currentLevel) {
        if (currentLevel >= this.LEVEL_XP_THRESHOLDS.length) {
            const extraLevels = currentLevel - this.LEVEL_XP_THRESHOLDS.length + 1;
            return this.LEVEL_XP_THRESHOLDS[this.LEVEL_XP_THRESHOLDS.length - 1] + (extraLevels * 10000);
        }
        return this.LEVEL_XP_THRESHOLDS[currentLevel];
    },

    getUnlockTeaser: function (currentLevel) {
        if (currentLevel < 2) return "Seviye 2'de Çevik Isuzu Novo Lux açılacak!";
        if (currentLevel < 3) return "Seviye 3'te BMC Neocity 10M açılacak!";
        if (currentLevel < 5) return "Seviye 5'te Mercedes Conecto Solo açılacak!";
        if (currentLevel < 8) return "Seviye 8'de 18 Metre Körüklü Conecto ve Efsane O 403 açılacak!";
        if (currentLevel < 10) return "Seviye 10'da Mercedes Travego ve İlçe Karayolları açılacak!";
        if (currentLevel < 12) return "Seviye 12'de Mercedes Tourismo açılacak!";
        if (currentLevel < 14) return "Seviye 14'te Temsa Safir Plus ve MAN Lion's Coach açılacak!";
        if (currentLevel < 16) return "Seviye 16'da Setra TopClass açılacak!";
        if (currentLevel < 20) return "Seviye 20'de Fütüristik Neoplan Cityliner açılacak!";
        return "Efsanevi Master Kaptan unvanına sahipsiniz!";
    },
    hasPassedLevel10: function () {
        return true; // Geliştirici modu: Tüm ilçe ve şehirlerarası hatlar açık
    },
    playMode: localStorage.getItem('gamePlayMode') || 'career',
    launchCareerDirectToGarage: function () {
        this.setPlayMode('career');
        this.gameMode = 'city';
        this.busType = 'belediye';

        const currentTask = (typeof this.completedTasks === 'number' && !isNaN(this.completedTasks))
            ? this.completedTasks
            : (parseInt(localStorage.getItem('completedTasks'), 10) || 0);

        let targetRouteId = null;
        if (typeof routesData !== 'undefined') {
            const candidateKey = "tekirdag_task_" + currentTask;
            if (routesData[candidateKey]) {
                targetRouteId = candidateKey;
            } else {
                targetRouteId = Object.keys(routesData).find(k =>
                    routesData[k] && routesData[k].taskIndex === currentTask
                );
            }
            if (!targetRouteId) {
                targetRouteId = Object.keys(routesData)[0];
            }
        }

        if (targetRouteId) {
            this.startRoute(targetRouteId);

            const mission = (typeof CareerMissions !== 'undefined') ? CareerMissions.getMission(currentTask) : null;
            const taskTitle = (mission && mission.title) ? mission.title : "Vardiya Sefer İntikali";

            const dispatchAnnouncement = "Merkez Garajdasınız. Görev talimatınız amirlikçe tebliğ edildi: " + taskTitle + ". Brifingi dinlemek için B tuşuna, motoru çalıştırıp sefere başlamak için Enter tuşuna basınız.";

            setTimeout(() => {
                if (typeof audio !== 'undefined') {
                    if (audio.speak) audio.speak(dispatchAnnouncement);
                    if (audio.updateNvdaLiveRegion) audio.updateNvdaLiveRegion(dispatchAnnouncement);
                }
                const startBtn = document.getElementById('start-engine-btn');
                if (startBtn && typeof startBtn.focus === 'function') {
                    startBtn.focus();
                }
            }, 250);

            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast("📋 Sefer Emri: " + taskTitle, "info");
            }
            return true;
        } else {
            return false;
        }
    },

    setPlayMode: function (m) { this.playMode = m === 'free_drive' ? 'free_drive' : 'career'; try { localStorage.setItem('gamePlayMode', this.playMode); } catch (e) { } },
    completedTasks: parseInt(localStorage.getItem('completedTasks')) || 0, // 0 to 26
    playerBudget: parseFloat(localStorage.getItem('para')) || 0,
    clockMinutes: parseFloat(localStorage.getItem('clockMinutes')) || 480, // Varsayılan 08:00 (480 dakika)
    unlockedCities: (() => {
        try {
            return JSON.parse(localStorage.getItem('unlockedCities')) || ["Tekirdağ"];
        } catch (e) {
            return ["Tekirdağ"];
        }
    })(),
    currentCity: localStorage.getItem('merkezUs') || "Tekirdağ",
    activeDistrict: localStorage.getItem('activeDistrict') || "Süleymanpaşa",
    setActiveDistrict: function (dist) {
        this.activeDistrict = dist || "Süleymanpaşa";
        this.isVelimeseLocked = (this.activeDistrict === "Velimeşe");
        try { localStorage.setItem('activeDistrict', this.activeDistrict); } catch (e) { }
        this.saveData();
        if (typeof generateRoutesFromAPI === 'function') {
            const realStops = (typeof varsayilanSehirDuraklari !== 'undefined' && varsayilanSehirDuraklari["Tekirdağ"])
                ? varsayilanSehirDuraklari["Tekirdağ"]
                : null;
            generateRoutesFromAPI(realStops, "Tekirdağ", this.activeDistrict);
        }
        if (typeof AkilliRotaSistemi !== 'undefined' && AkilliRotaSistemi.updateDistrictUI) {
            AkilliRotaSistemi.updateDistrictUI();
        }
        if (typeof UI !== 'undefined' && UI.updateTitleScreenButtons) {
            UI.updateTitleScreenButtons();
        }
        if (typeof UI !== 'undefined' && document.getElementById('route-menu') && !document.getElementById('route-menu').classList.contains('hidden')) {
            UI.renderRoutes("Tekirdağ", this.completedTasks);
        }
    },

    // TEKİRDAĞ BÖLGESEL İKLİM NORMALLERİ VE ATMOSFERİK REJİMLER (AY İSİMLERİNDEN BAĞIMSIZ)
    tekirdagClimate: {
        recordMax: 40.2,       // Tarihi rekor en yüksek (°C)
        meanMax: 17.9,         // Gündüz ortalama en yüksek (°C)
        mean: 14.0,            // Yıllık referans ortalama (°C)
        meanMin: 10.3,         // Gece ortalama en düşük (°C)
        recordMin: -13.3,      // Tarihi rekor en düşük (°C)
        annualRainMm: 589.1,   // Yıllık toplam yağış (mm)

        // Tekirdağ iklim verilerinden türetilen 4 ana atmosferik rejim
        regimes: {
            "iliman": {
                name: "Ilıman Marmara Havası",
                weather: "sunny",
                mean: 14.0,
                max: 17.9,
                min: 10.3,
                rainMm: 0,
                descDay: "Güneşli (Gündüz ☀️)",
                descNight: "Açık (Gece 🌙)"
            },
            "sicak": {
                name: "Sıcak Trakya Güneşi",
                weather: "sunny",
                mean: 23.8,
                max: 28.1,
                min: 19.3,
                rainMm: 14.0,
                descDay: "Yoğun Güneşli (Gündüz ☀️)",
                descNight: "Sıcak Açık (Gece 🌙)"
            },
            "yagmurlu": {
                name: "Bulutlu & Yağmurlu",
                weather: "rainy",
                mean: 11.0,
                max: 14.7,
                min: 8.0,
                rainMm: 64.3,
                rainIntensity: 2,
                descDay: "Bulutlu ve Yağmurlu (🌧️)",
                descNight: "Yağmurlu Gece (🌧️)"
            },
            "karli": {
                name: "Balkan Soğuğu & Karlı",
                weather: "snowy",
                mean: 4.9,
                max: 8.2,
                min: 2.1,
                rainMm: 69.0,
                descDay: "Karlı ve Soğuk (❄️)",
                descNight: "Ayaz ve Karlı Gece (❄️)"
            }
        }
    },
    activeClimateRegime: "iliman",
    rainMmPerHour: 0,
    accumulatedRainMm: 0,

    // KARAYOLU GERÇEKÇİ ÇEVRE VE YOL UNSURLARI DURUMU
    tunnelDistance: null,
    isInsideTunnel: false,
    tunnelLengthRemaining: 0,
    lastTunnelSpawnDist: 0,

    bridgeDistance: null,
    isInsideBridge: false,
    bridgeLengthRemaining: 0,
    bridgeJointTraveled: 0,
    lastBridgeSpawnDist: 0,

    potholeDistance: null,
    potholeSide: 'right',
    lastPotholeSpawnDist: 0,

    trafficLightDistance: null,
    trafficLightState: 'red',
    trafficLightTimer: 0,
    lastTrafficLightBeep: 0,
    lastTrafficLightDist: 0,

    lastRareCrashDistance: 0,
    rainMmPerHour: 0,
    accumulatedRainMm: 0,

    // TEKİRDAĞ DİNAMİK YAĞIŞ FORMÜLÜ (mm/saat)
    // Tekirdağ iklim normalleri ve çift harmonik atmosferik dalga ile anlık yağış debisi hesabı
    calculateRainMillimeter(clockMin) {
        if (this.weather !== 'rainy') {
            this.rainMmPerHour = 0;
            return 0;
        }
        const t = clockMin || this.clockMinutes || 720;
        // 1. Dalga: 40 dakikalık bulut kümesi yoğunluğu (genlik 2.8)
        // 2. Dalga: 12 dakikalık sağanak rüzgar dalgası (genlik 1.5)
        const wave1 = Math.sin((t / 20) * Math.PI);
        const wave2 = Math.cos((t / 6) * Math.PI);

        // Tekirdağ yağış rejimi: Temel 5.2 mm/saat + dalgalar
        let mm = 5.2 + (wave1 * 2.8) + (wave2 * 1.5);
        mm = Math.max(1.2, Math.min(18.0, mm));
        this.rainMmPerHour = Math.round(mm * 10) / 10;

        // Yağmur kademesi ve ses motoru eşleşmesi (1..4)
        let newIntensity = 1;
        if (this.rainMmPerHour <= 3.0) newIntensity = 1;       // Çisenti (1.2 - 3.0 mm/s)
        else if (this.rainMmPerHour <= 7.0) newIntensity = 2;  // Normal yağmur (3.1 - 7.0 mm/s)
        else if (this.rainMmPerHour <= 12.0) newIntensity = 3; // Sağanak (7.1 - 12.0 mm/s)
        else newIntensity = 4;                                 // Şiddetli Tekirdağ sağanağı (12.1+ mm/s)

        if (this.rainIntensity !== newIntensity) {
            this.rainIntensity = newIntensity;
            if (typeof audio !== 'undefined' && typeof audio.setRainIntensity === 'function') {
                audio.setRainIntensity(this.rainIntensity);
            }
        }
        return this.rainMmPerHour;
    },

    setClimateRegime(key) {
        if (!this.tekirdagClimate.regimes[key]) return null;
        this.activeClimateRegime = key;
        const reg = this.tekirdagClimate.regimes[key];
        this.weather = reg.weather;
        if (typeof audio !== 'undefined' && typeof audio.stopWeather === 'function') {
            audio.stopWeather();
        }
        if (this.weather === 'snowy') {
            if (typeof audio !== 'undefined' && audio.startWeather) audio.startWeather('snowy');
        } else if (this.weather === 'rainy') {
            this.rainIntensity = reg.rainIntensity || 2;
            if (typeof audio !== 'undefined' && audio.startWeather) audio.startWeather('rainy', this.rainIntensity);
        }
        const halfRange = (reg.max - reg.min) / 2;
        const midTemp = (reg.max + reg.min) / 2;
        const diurnalCycle = Math.cos(((this.clockMinutes - 870) / 720) * Math.PI);
        let baseTemp = midTemp + (diurnalCycle * halfRange);
        if (this.weather === 'snowy') baseTemp -= 2.0;
        else if (this.weather === 'rainy') baseTemp -= 1.5;
        this.temperature = Math.round(baseTemp);
        return reg.name;
    },

    cycleClimateRegime() {
        const keys = ['iliman', 'sicak', 'yagmurlu', 'karli'];
        const currentIdx = keys.indexOf(this.activeClimateRegime);
        const nextKey = keys[(currentIdx + 1) % keys.length];
        return this.setClimateRegime(nextKey);
    },

    // --- Active Route State ---
    activeRouteId: null,
    activeRouteData: null,
    currentStopIndex: 0,
    currentDistanceToNext: 0,
    passengersOnBoard: 0,

    // --- Driving State ---
    mode: "driver",

    speed: 0,
    maxSpeed: 90,
    acceleration: 0,
    lanePosition: 50, // 0 to 100 (50 is center)
    steeringAngle: 0, // Direksiyon açısı (-30 ile +30 arası)
    driftVelocity: 0,
    roadCurvature: 0, // Rüzgar / Eğim kayma hızı
    // --- Türkiye Coğrafi Topoğrafya & Tünel/Köprü Durumu ---
    currentAltitude: 10,
    currentSlopePct: 0.0,
    currentLegTotalDistance: 1000,
    currentLegDistanceCovered: 0,
    activeRealTunnel: null,
    activeRealBridge: null,
    completedTunnels: [],
    completedBridges: [],
    lastBrakeWarnTime: 0,
    retarderLevel: 0,
    targetDriftVelocity: 0,
    lastDriftChangeTime: 0,
    isDriving: false,
    currentCompassDirection: "Kuzey",
    currentCompassAngle: 0,
    isBeingTowed: false, // Çekici durumu
    savedState: null, // Kaza anı kayıt noktası
    busDamage: { leftWindow: 0, rightWindow: 0, headlights: 0, wipers: 0, exhaust: 0, suspension: 0, brakes: 0, front: 0, transmission: 0, engine: 0, chassis: 0, health: 100 }, // Sağlamlık gruplarına göre parça hasar durumu
    lastFrameTime: 0,
    animationFrameId: null,
    kasisDistance: null, // Kasis (Speed bump) için mesafe
    lastRearHitTime: 0,
    passengerAngerTimer: 0,
    engineRPM: 800,
    currentGear: 1,
    obstacles: [],

    // --- Keys State ---
    // --- Cockpit Simulation & Telematics ---
    stopRequestBellTriggered: false,
    passengerComfort: 100,
    lastRecordedSpeed: 0,
    lastHarshBrakeWarningTime: 0,
    radioBroadcastIndex: 0,
    isRampDeployed: false,
    isLuggageOpen: false,
    hasWheelchairPassengerAtStop: false,
    hasLostItemFound: false,
    lastFoundLostItem: null,
    activePassengerEvent: null,
    insufficientBalanceTriggeredAtStop: false,
    kindnessBonusCount: 0,
    activeRunningPassenger: false,
    runningPassengerTriggeredAtStop: false,
    runningPassengerTimer: null,
    runningPassengerBonusCount: 0,
    timingDeviations: [],

    stopAndClearActiveNPCs: function() {
        if (Array.isArray(this.activeNPCs) && this.activeNPCs.length > 0) {
            this.activeNPCs.forEach(n => {
                if (n && n.audioObj && typeof n.audioObj.stop === 'function') {
                    try { n.audioObj.stop(); } catch (e) {}
                }
                if (n && n.el && typeof n.el.remove === 'function') {
                    try { n.el.remove(); } catch (e) {}
                }
            });
        }
        this.activeNPCs = [];
    },

    cleanupPassengerTimersAndState: function() {
        if (this.boardingTimer) { clearInterval(this.boardingTimer); this.boardingTimer = null; }
        if (this.rearDoorRemindTimer) { clearTimeout(this.rearDoorRemindTimer); this.rearDoorRemindTimer = null; }
        if (this.rearDoorRageTimer) { clearTimeout(this.rearDoorRageTimer); this.rearDoorRageTimer = null; }
        if (this.rainDoorWaitTimer) { clearTimeout(this.rainDoorWaitTimer); this.rainDoorWaitTimer = null; }
        if (this.stopIdleTimer) { clearTimeout(this.stopIdleTimer); this.stopIdleTimer = null; }
        if (this.slammedDoorDepartTimer) { clearTimeout(this.slammedDoorDepartTimer); this.slammedDoorDepartTimer = null; }
        if (this.runningPassengerTimer) { clearTimeout(this.runningPassengerTimer); this.runningPassengerTimer = null; }
        if (this.finalStopDepartTimer) { clearTimeout(this.finalStopDepartTimer); this.finalStopDepartTimer = null; }
        if (this.departCountdownTimer) { clearTimeout(this.departCountdownTimer); this.departCountdownTimer = null; }
        if (this.towDepartTimer) { clearTimeout(this.towDepartTimer); this.towDepartTimer = null; }
        this.activePassengerEvent = null;
        this.activeRunningPassenger = false;
        this.lostAndFoundCheckingInProgress = false;
        this.pendingFinishAfterLostCheck = false;
        this.stopAndClearActiveNPCs();
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.stopTimersOnly === 'function') {
            window.HumanNpcVoices.stopTimersOnly();
        }
    },

    isCoachVehicle: function() {
        const activeBus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function') ? BusFleet.getSelectedBus() : null;
        if (activeBus && (activeBus.category === 'seyahat' || activeBus.category === 'turizm')) return true;
        return !!(this.activeRouteData && this.activeRouteData.isIntercity);
    },

    isCareerFeatureUnlocked: function(feature) {
        if (this.playMode === 'free_drive') return true;
        const r = this.activeRouteData;
        if (!r || typeof r.taskIndex !== 'number') return true;
        const idx = Math.max(r.taskIndex, this.completedTasks || 0);
        if (feature === 'validator') return idx >= 4;
        if (feature === 'bell_reardoor') return idx >= 6;
        if (feature === 'ramp') return idx >= 8;
        return true;
    },

    getSeatAndTotalCapacity: function() {
        const activeBus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function') ? BusFleet.getSelectedBus() : null;
        const seatCapacity = activeBus ? (activeBus.seatCapacity || 40) : (this.activeRouteData ? (this.activeRouteData.otobusKapasitesi || 40) : 40);
        const isCoach = this.isCoachVehicle();
        const maxStanding = isCoach ? 0 : (activeBus ? (typeof activeBus.standingCapacity === 'number' ? activeBus.standingCapacity : 15) : 15);
        const totalCapacity = isCoach ? seatCapacity : ((activeBus && typeof activeBus.totalCapacity === 'number') ? activeBus.totalCapacity : (seatCapacity + maxStanding));
        return { seatCapacity, maxStanding, totalCapacity };
    },

    updateHudPassengersDisplay: function() {
        const hudPass = document.getElementById('hud-passengers');
        if (!hudPass) return;
        const { totalCapacity } = this.getSeatAndTotalCapacity();
        hudPass.innerText = `${Math.max(0, this.passengersOnBoard || 0)} / ${totalCapacity}`;
    },

    calculateExpectedAlighting: function(stopIndex, isFinalStop) {
        const isTrainingEmpty = !!(this.activeRouteData && (this.activeRouteData.emptyBus || this.activeRouteData.isTraining || this.activeRouteData.passengersAllowed === false));
        if (isTrainingEmpty || (this.passengersOnBoard || 0) <= 0) return 0;
        if (isFinalStop) return this.passengersOnBoard;
        if (!this.isCareerFeatureUnlocked('bell_reardoor')) return 0;
        const curStop = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[stopIndex] : null;
        if (curStop && (curStop.isTransitPass || (curStop.inenYolcu === 0 && ((this.activeRouteData && this.activeRouteData.isIntercity) || curStop.bekleyenYolcu === 0)))) {
            return 0;
        }
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.getDuePassengerCount === 'function') {
            const simDue = window.HumanNpcVoices.getDuePassengerCount(stopIndex);
            if (typeof simDue === 'number') {
                return Math.max(0, Math.min(this.passengersOnBoard, simDue));
            }
        }
        const totalStopsLen = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops.length : 1;
        const remainingStops = Math.max(1, totalStopsLen - stopIndex - 1);
        return Math.min(this.passengersOnBoard, Math.max(1, Math.round(this.passengersOnBoard / (remainingStops + 1))));
    },

    syncRampButtonUI: function() {
        const btnRamp = document.getElementById('btn-wheelchair-ramp');
        if (!btnRamp) return;
        if (this.isCoachVehicle() || !this.isCareerFeatureUnlocked('ramp')) {
            btnRamp.style.display = 'none';
            return;
        }
        btnRamp.style.display = '';
        if (this.isRampDeployed) {
            btnRamp.innerText = "♿ Rampayı Kapat (U)";
            btnRamp.setAttribute('aria-label', 'Engelli rampası açık. Kapatmak için tıklayın veya U tuşuna basın');
        } else {
            btnRamp.innerText = this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop
                ? "♿ Rampayı Aç (U) - Bekleyen Var!"
                : "♿ Rampayı Aç (U)";
            btnRamp.setAttribute('aria-label', this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop
                ? 'Durakta tekerlekli sandalyeli yolcu bekliyor! Engelli rampasını açmak için tıklayın veya U tuşuna basın'
                : 'Engelli rampasını açmak için tıklayın veya U tuşuna basın');
        }
    },

    boardWheelchairPassengerNow: function () {
        if (this.isDriving || !this.frontDoorOpen || !this.isRampDeployed || !this.hasWheelchairPassengerAtStop || this.wheelchairPassengerBoardedAtStop) {
            return false;
        }
        const stopData = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
        const { seatCapacity, totalCapacity } = this.getSeatAndTotalCapacity();
        if (this.passengersOnBoard >= totalCapacity) {
            if ((this.pendingAlightingAtStop || 0) > 0 && !this.rearDoorOpen) {
                const waitAlightWc = "Araç dolu! Tekerlekli sandalyeli yolcuya yer açmak için önce PageDown ile arka kapıyı açıp inecek yolcuları indiriniz.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitAlightWc);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("♿ " + waitAlightWc, "warning");
            }
            return false;
        }
        this.wheelchairPassengerBoardedAtStop = true;
        if (stopData && stopData.bekleyenYolcu > 0) {
            const isStandingWc = this.passengersOnBoard >= seatCapacity;
            this.automatedTicketProcess(isStandingWc, { forceWheelchairFree: true, silentGreeting: true });
            stopData.bekleyenYolcu = Math.max(0, stopData.bekleyenYolcu - 1);
            const waitEl = document.getElementById('stop-waiting-count');
            if (waitEl) waitEl.innerText = stopData.bekleyenYolcu;
            const pInter = document.getElementById('passenger-interaction');
            if (pInter) pInter.classList.remove('hidden');
            const dEl = document.getElementById('passenger-dialog');
            if (dEl) dEl.innerText = '"Allah razı olsun kaptanım, tekerlekli sandalyeyle güvenle bindim."';
        }
        this.updateHudPassengersDisplay();
        this.syncRampButtonUI();
        if (stopData && stopData.bekleyenYolcu > 0 && !this.boardingTimer) {
            setTimeout(() => {
                if (!this.isDriving && this.frontDoorOpen && !this.boardingTimer) {
                    this.startBoardingLoop();
                }
            }, 900);
        }
        return true;
    },

    toggleWheelchairRamp: function () {
        if (this.isDriving && this.speed > 3) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Güvenlik: Araç hareket halindeyken rampa açılamaz.");
            return;
        }
        if (this.isCoachVehicle()) {
            const coachMsg = "Yüksek tabanlı şehirlerarası seyahat otobüslerinde belediye tipi kaldırım rampası bulunmaz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(coachMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚍 " + coachMsg, "info");
            return;
        }
        if (!this.isCareerFeatureUnlocked('ramp') && !this.isRampDeployed) {
            const lockMsg = "Engelli rampası donanımı Akademi 9. Görevden itibaren aracınıza tahsis edilecektir.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(lockMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🔒 " + lockMsg, "info");
            return;
        }
        this.isRampDeployed = !this.isRampDeployed;
        const rampEl = document.getElementById('hud-ramp');
        if (this.isRampDeployed) {
            if (typeof audio !== 'undefined' && typeof audio.playRampDeploy === 'function') audio.playRampDeploy();
            if (rampEl) rampEl.style.display = 'inline-block';
            let xpGained = false;
            const isWheelchairOrTask9 = this.hasWheelchairPassengerAtStop || (this.activeRouteData && this.activeRouteData.taskIndex === 8);
            if (isWheelchairOrTask9 && !this.rampXPAwardedThisStop) {
                this.rampXPAwardedThisStop = true;
                this.rampUsedInRoute = true;
                this.rampsUsedCountInRoute = (this.rampsUsedCountInRoute || 0) + 1;
                this.addXP(30, "Tekerlekli Sandalye Rampası Hizmeti");
                xpGained = true;
            }
            let boardedRightNow = false;
            if (this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop) {
                if (!this.isDriving && this.frontDoorOpen) {
                    boardedRightNow = this.boardWheelchairPassengerNow();
                } else if (!this.isDriving && !this.frontDoorOpen) {
                    this.syncRampButtonUI();
                    const openFrontMsg = "Engelli rampası indirildi. Tekerlekli sandalyeli yolcunun içeri girebilmesi için şimdi PageUp (Sayfa Yukarı) tuşuyla ön kapıyı açınız.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(openFrontMsg);
                    if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(openFrontMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(xpGained ? "♿ Rampa Açıldı (+30 XP) — Ön Kapıyı Açın (PageUp)" : "♿ Rampa Açıldı — Ön Kapıyı Açın (PageUp)", "info");
                    return;
                }
            }
            this.syncRampButtonUI();
            if (xpGained || boardedRightNow) {
                const msg = "Tekerlekli sandalye rampası açıldı ve yolcu güvenle bindi: Çok teşekkür ederim kaptanım, iyi görevler. Kapatmak için tekrar U tuşuna basınız.";
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRampThank())) {
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
                }
            } else if (!(typeof BusConceptGuide !== 'undefined' && BusConceptGuide.announceAction('ramp', true))) {
                const msg = "Tekerlekli sandalye rampası açıldı. Kapatmak için tekrar U tuşuna basınız.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
            }
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(xpGained ? "♿ Rampa Açıldı (+30 XP)" : "♿ Rampa Açıldı", "info");
        } else {
            this.syncRampButtonUI();
            if (typeof audio !== 'undefined' && typeof audio.playRampRetract === 'function') audio.playRampRetract();
            if (rampEl) rampEl.style.display = 'none';
            if (!(typeof BusConceptGuide !== 'undefined' && BusConceptGuide.announceAction('ramp', false))) {
                const msg = "Rampa toplandı ve kilitlendi. Güvenlik kilidi açıldı, yola devam edebilirsiniz.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
            }
            if (!this.isDriving) this.checkAutoDepart();
        }
    },

    toggleLuggageBays: function () {
        if (this.isDriving && this.speed > 3) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Güvenlik: Araç hareket halindeyken bagaj açılamaz.");
            return;
        }
        const activeBus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function') ? BusFleet.getSelectedBus() : null;
        const isMunicipalCity = !!(activeBus && (activeBus.category === 'belediye' || activeBus.category === 'körüklü') && !(this.activeRouteData && this.activeRouteData.isIntercity));
        if (isMunicipalCity && !this.isLuggageOpen) {
            const noBayMsg = "Alçak tabanlı şehir içi belediye otobüslerinde alt valiz bagajı bulunmaz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(noBayMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚍 " + noBayMsg, "info");
            return;
        }
        this.isLuggageOpen = !this.isLuggageOpen;
        const hasSuitcasePassengers = !this.isTrainingRoute && ((this.passengersOnBoard || 0) > 0 || (this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.activeRouteData.stops[this.currentStopIndex]?.bekleyenYolcu || 0) > 0));
        if (this.isLuggageOpen && hasSuitcasePassengers && typeof audio !== 'undefined' && audio.playLuggageSuitcase) {
            audio.playLuggageSuitcase();
        }
        const lugEl = document.getElementById('hud-luggage');
        if (this.isLuggageOpen) {
            if (typeof audio !== 'undefined' && typeof audio.playLuggageBays === 'function') audio.playLuggageBays(true);
            if (lugEl) lugEl.style.display = 'inline-block';
            const msg = hasSuitcasePassengers
                ? "Alt bagaj kapakları açıldı. Yolcu valizleri yükleniyor. Kapatmak için tekrar P tuşuna basınız."
                : "Alt bagaj kapakları kontrol amaçlı açıldı. Kapatmak için tekrar P tuşuna basınız.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        } else {
            if (typeof audio !== 'undefined' && typeof audio.playLuggageBays === 'function') audio.playLuggageBays(false);
            if (lugEl) lugEl.style.display = 'none';
            const msg = "Bagaj kapakları kilitlendi. Sefer için hazır.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        }
    },

    reportIBISStatus: function () {
        if (typeof audio !== 'undefined' && typeof audio.playIBISChime === 'function') audio.playIBISChime();
        const r = this.activeRouteData;
        if (!r) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Hat Tabelası: Şu anda aktif bir sefer bulunmuyor.");
            return;
        }
        const start = r.startStop || (r.stops[0] ? r.stops[0].name : "Başlangıç");
        const end = r.endStop || (r.stops[r.stops.length - 1] ? r.stops[r.stops.length - 1].name : "Son Durak");
        const lineCode = (r.hatNo || "1").toUpperCase();
        const agencyPrefix = ((r.sehir || this.currentCity || "Tekirdağ") === "Tekirdağ") ? "TEKULAŞ " : "";
        const msg = `Hat Tabelası: ${agencyPrefix}Hat ${lineCode}. Güzergah: ${start} kalkışlı, ${end} varışlı.`;
        if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
        if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
    },

    // AKILLI KOKPİT SIRADAKİ DURAK NAVİGASYONU (N Tuşu)
    announceNextStopNavigation: function () {
        if (typeof audio !== 'undefined' && typeof audio.playNavChime === 'function') {
            audio.playNavChime(false);
        } else if (typeof audio !== 'undefined' && typeof audio.playSwitchClick === 'function') {
            audio.playSwitchClick();
        }

        const r = this.activeRouteData;
        if (!r || !r.stops || r.stops.length === 0) {
            const msg = "Aktif bir sefer rotası bulunmuyor kaptanım.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
            return;
        }

        const nextStop = r.stops[this.currentStopIndex];
        const isLastStop = (this.currentStopIndex >= r.stops.length - 1);
        const stopName = nextStop ? nextStop.name : (r.endStop || "Son Durak");
        const remDist = Math.max(0, Math.round(this.currentDistanceToNext || 0));
        const distStr = remDist >= 1000 ? (remDist / 1000).toFixed(1) + " kilometre" : remDist + " metre";

        // Tahmini varış süresi (ETA)
        let sec = 0;
        if (this.speed >= 5) {
            const speedMps = this.speed * (1000 / 3600);
            sec = Math.max(1, Math.round(remDist / speedMps));
        } else {
            // Otobüs duruyor veya yavaşsa şehir içi ortalama 35 km/s seyir hızı baz alınır
            sec = Math.max(1, Math.round(remDist / (35 * 1000 / 3600)));
        }

        let etaStr = "";
        if (sec < 60) {
            etaStr = sec + " saniye";
        } else {
            const mins = Math.floor(sec / 60);
            const remSec = sec % 60;
            etaStr = remSec > 0 ? `${mins} dakika ${remSec} saniye` : `${mins} dakika`;
        }

        // Pusula ve İstikamet bilgisi
        let headingStr = "";
        if (typeof CompassSystem !== 'undefined') {
            const curDir = CompassSystem.currentDirection || "Kuzey";
            const prevStop = (this.currentStopIndex > 0) ? r.stops[this.currentStopIndex - 1] : null;
            if (nextStop && nextStop.lat && nextStop.lon && prevStop && prevStop.lat && prevStop.lon) {
                const bearing = CompassSystem.calculateBearing(prevStop.lat, prevStop.lon, nextStop.lat, nextStop.lon);
                const targetCard = CompassSystem.getCardinalFromBearing(bearing);
                if (targetCard.name === curDir) {
                    headingStr = `İstikamet: ${curDir} (Durakla tam hizada).`;
                } else {
                    headingStr = `İstikamet: ${curDir} (Durak ${targetCard.name} yönünde).`;
                }
            } else {
                headingStr = "İstikamet: " + curDir + ".";
            }
        }

        const prefix = isLastStop ? "Son durak: " : "Sıradaki durak: ";
        const msg = `${prefix}${stopName}, ${distStr}. ${headingStr}`.trim();

        if (typeof audio !== 'undefined' && typeof audio.speakNavigation === 'function') {
            audio.speakNavigation(msg);
        } else if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
            audio.updateNvdaLiveRegion(msg);
        }
        if (typeof UI !== 'undefined' && typeof UI.showToast === 'function') UI.showToast(msg, 'info');
    },

    // SEFER SONU VE GENEL HAT NAVİGASYONU (Ctrl + N ve Shift + N)
    announceDestinationNavigation: function () {
        if (typeof audio !== 'undefined' && typeof audio.playNavChime === 'function') {
            audio.playNavChime(true);
        } else if (typeof audio !== 'undefined' && typeof audio.playSwitchClick === 'function') {
            audio.playSwitchClick();
        }

        const r = this.activeRouteData;
        if (!r || !r.stops || r.stops.length === 0) {
            const msg = "Aktif sefer rotası yok.";
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
            return;
        }

        const lastStopObj = (r.stops && r.stops.length > 0) ? r.stops[r.stops.length - 1] : null;
        const endStopName = r.endStop || (lastStopObj ? lastStopObj.name : "Son Durak");
        const remainingStopsCount = Math.max(1, r.stops.length - this.currentStopIndex);

        let totalRemMeters = Math.max(0, Math.round(this.currentDistanceToNext || 0));
        for (let i = this.currentStopIndex; i < r.stops.length - 1; i++) {
            const st = r.stops[i];
            const dKm = (st && typeof st.gercekMesafeSonraki === 'number' && st.gercekMesafeSonraki > 0)
                ? st.gercekMesafeSonraki
                : 1.1;
            totalRemMeters += Math.round(dKm * 1000);
        }

        const totalDistStr = totalRemMeters >= 1000
            ? (totalRemMeters / 1000).toFixed(1) + " kilometre"
            : totalRemMeters + " metre";

        const totalDriveSec = Math.round(totalRemMeters / (30 * 1000 / 3600));
        const stopDwellSec = Math.max(0, (remainingStopsCount - 1) * 25);
        const totalSec = totalDriveSec + stopDwellSec;
        const totalMins = Math.max(1, Math.round(totalSec / 60));
        const totalEtaStr = totalMins + " dakika";

        let destHeadingStr = "";
        if (typeof CompassSystem !== 'undefined' && r.stops && r.stops.length >= 2) {
            const s1 = r.stops[0];
            const sEnd = r.stops[r.stops.length - 1];
            if (s1.lat && s1.lon && sEnd.lat && sEnd.lon) {
                const b = CompassSystem.calculateBearing(s1.lat, s1.lon, sEnd.lat, sEnd.lon);
                const c = CompassSystem.getCardinalFromBearing(b);
                destHeadingStr = ` Yön: ${c.name}.`;
            }
        }

        let msg = remainingStopsCount <= 1
            ? `Son durak: ${endStopName}, kalan ${totalDistStr}, yaklaşık ${totalEtaStr}.${destHeadingStr}`
            : `Hedef son durak: ${endStopName}, kalan ${totalDistStr}, ${remainingStopsCount} durak, yaklaşık ${totalEtaStr}.${destHeadingStr}`;

        if (typeof audio !== 'undefined' && typeof audio.speakNavigation === 'function') {
            audio.speakNavigation(msg);
        } else if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
            audio.updateNvdaLiveRegion(msg);
        }
        if (typeof UI !== 'undefined' && typeof UI.showToast === 'function') UI.showToast(msg, 'info');
    },

    reportScheduleAdherence: function () {
        if (typeof audio !== 'undefined' && typeof audio.playIBISChime === 'function') audio.playIBISChime();
        const stopData = this.activeRouteData && this.activeRouteData.stops ? this.activeRouteData.stops[this.currentStopIndex] : null;
        if (!stopData || stopData.scheduledMinutes === undefined) {
            const defMsg = "Sefer Zamanlaması: Duraklara tam vaktinde ulaşıyorsunuz. Sıfır dakika sapma.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(defMsg);
            return;
        }
        let delta = this.clockMinutes - (stopData.scheduledMinutes % 1440);
        if (delta < -720) delta += 1440;
        else if (delta > 720) delta -= 1440;
        if (Math.abs(delta) <= 1.0) {
            const msg = "Sefer Zamanlaması: Harika gidiyorsunuz, duraklara tam vaktinde ulaşıyorsunuz. Sıfır dakika sapma.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        } else if (delta < -1.0) {
            const early = Math.abs(Math.round(delta));
            const msg = `Sefer Zamanlaması: Planlanan çizelgeden ${early} dakika erken gidiyorsunuz. Durakta kalkış saatini bekleyiniz.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        } else {
            const late = Math.round(delta);
            const msg = `Sefer Zamanlaması: ${late} dakika rötarınız var. Trafik durumuna göre durak beklemesini kısa tutunuz.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        }
    },

    checkLostAndFound: function () {
        const isFinalStop = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex >= this.activeRouteData.stops.length - 1));
        if (this.isDriving || !isFinalStop) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Kayıp eşya kontrolü son durakta tüm yolcular indikten sonra yapılır.");
            return;
        }
        const isTrainingEmpty = !!(this.isTrainingRoute || (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)) || (this.totalPassengersBoardedInRoute || 0) <= 0);
        if (isTrainingEmpty) {
            const emptyLostMsg = "Yolcusuz eğitim veya boş intikal seferinde koltuklarda unutulmuş yolcu eşyası bulunmaz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(emptyLostMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🎒 " + emptyLostMsg, "info");
            return;
        }
        const remAlightEl = document.getElementById('stop-alighting-count');
        const remAlight = remAlightEl ? (parseInt(remAlightEl.innerText, 10) || 0) : 0;
        if ((this.passengersOnBoard || 0) > 0 || remAlight > 0) {
            const waitAlightMsg = "Araçta hâlâ yolcular var! Önce PageDown (Sayfa Aşağı) tuşuyla arka kapıyı açıp yolcuları indiriniz, kayıp eşya kontrolü yolcular indikten sonra yapılır.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitAlightMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚪 " + waitAlightMsg, "warning");
            return;
        }
        if (this.hasLostItemFound) {
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Koltuklar zaten kontrol edildi. Tüm eşyalar TEKULAŞ Emanet Bürosuna teslim edildi.");
            return;
        }
        this.hasLostItemFound = true;
        if (this.finalStopDepartTimer) {
            clearTimeout(this.finalStopDepartTimer);
            this.finalStopDepartTimer = null;
        }

        const items = [
            { name: "deri bir cüzdan ve kimlik kartı", reward: 120, xp: 60, toast: "👛 Deri Cüzdan ve Kimlik Bulundu (+120 ₺)" },
            { name: "üniversite öğrencisinin unuttuğu sırt çantası", reward: 100, xp: 50, toast: "🎒 Öğrenci Sırt Çantası Bulundu (+100 ₺)" },
            { name: "unutulmuş otomatik bir protokol şemsiyesi", reward: 80, xp: 40, toast: "☂️ Protokol Şemsiyesi Bulundu (+80 ₺)" },
            { name: "unutulmuş bir çocuk montu ve atkı", reward: 90, xp: 45, toast: "🧸 Çocuk Montu ve Atkı Bulundu (+90 ₺)" }
        ];
        const selected = items[Math.floor(Math.random() * items.length)];
        this.lastFoundLostItem = selected;

        if (typeof audio !== 'undefined' && typeof audio.playLostAndFoundWalk === 'function') {
            this.lostAndFoundCheckingInProgress = true;
            audio.playLostAndFoundWalk(() => {
                this.lostAndFoundCheckingInProgress = false;
                this.addMoney(selected.reward);
                this.addXP(selected.xp);
                const msg = `Arka koltukta ${selected.name} bulundu ve TEKULAŞ Emanet Bürosuna teslim edildi! ${selected.reward} Lira dürüst şoför primi ve ${selected.xp} tecrübe kazandınız.`;
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onLostItemFound(msg))) {
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
                }
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(selected.toast, "success");
                if (this.pendingFinishAfterLostCheck) {
                    this.pendingFinishAfterLostCheck = false;
                    setTimeout(() => this.finishRoute(), 1200);
                }
            });
        } else {
            this.addMoney(selected.reward);
            this.addXP(selected.xp);
            const msg = `Arka koltukta ${selected.name} bulundu ve TEKULAŞ Emanet Bürosuna teslim edildi! ${selected.reward} Lira dürüst şoför primi kazandınız.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(selected.toast, "success");
            if (this.pendingFinishAfterLostCheck) {
                this.pendingFinishAfterLostCheck = false;
                setTimeout(() => this.finishRoute(), 1200);
            }
        }
    },

    getComfortStatus: function () {
        const c = Math.round(this.passengerComfort);
        if (c >= 90) return "Mükemmel";
        if (c >= 75) return "Çok İyi";
        if (c >= 60) return "Normal";
        if (c >= 45) return "Sarsıntılı";
        return "Kritik Derecede Konforsuz";
    },

    handleRadioDispatch: function () {
        const route = this.activeRouteData;
        const routeName = route ? route.name : "Şehir İçi Sefer";

        const dispatchMessages = [
            `TEKULAŞ Hareket Merkezi: ${routeName} kaptanı, sefer saatlerinize ve durak bekleme sürelerine riayet ediniz. Güzergah genelinde yol durumu akıcıdır.`,
            `Hareket Kontrol: Tüm araçların dikkatine, Değirmenaltı ve Çorlu yönündeki kavşaklarda kontrollü geçiş yapınız. İyi nöbetler.`,
            `Merkezden Hat 26 ve çevre hatlara: Takip mesafesini koruyunuz. Araç içi telemetri ve yolcu konfor verileriniz sisteme işlenmektedir.`,
            `Hareket Merkezi: Süleymanpaşa sahil ve çarşı güzergahında sinyalizasyon akışı normaldir. Durak yanaşma nizamını muhafaza ediniz.`,
            `Dispeçer: Kaptan, aracınızın hava basıncı ve fren sistemini periyodik kontrol ediniz. Hayırlı seferler dileriz.`
        ];

        const idx = this.radioBroadcastIndex % dispatchMessages.length;
        this.radioBroadcastIndex++;
        const message = dispatchMessages[idx];

        if (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playDispatch(idx)) {
            // ElevenLabs gerçek merkez amiri telsiz sesi devrede
        } else if (typeof audio !== 'undefined' && typeof audio.playDispatchRadio === 'function') {
            audio.playDispatchRadio(message);
        } else if (typeof audio !== 'undefined' && typeof audio.speak === 'function') {
            audio.speak(message);
        }

        const navEl = document.getElementById('nav-feedback');
        if (navEl) navEl.innerText = "📻 TELSİZ: " + message;
        if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
            audio.updateNvdaLiveRegion("Telsiz Anonsu: " + message);
        }
    },

    // --- Keys State ---
    keys: { w: false, s: false, a: false, d: false, arrowup: false, arrowdown: false, arrowleft: false, arrowright: false },

    // --- Session Stats ---
    sessionMoney: 0,
    sessionPenalties: 0,

    ticketPrices: { tam: 15, ogrenci: 8, yasli: 0 },

    // =========================================================================
    // MAXIMUM FIREBASE KORUMA & KOTA GÜVENLİK SİSTEMİ (BULLETPROOF SHIELD)
    // 1. İstek Hız Sınırı (Rate Limiting & Cooldown: 2500ms)
    // 2. Akıllı Fark Kontrolü (Diff / Dirty-Check: Değişmeyen veriyi gönderme)
    // 3. Paket Boyutu Tavanı (Payload Size Guard: Max 25 KB)
    // 4. Sigorta Sistemi (Circuit Breaker: Hata durumunda 60sn duraklat)
    // 5. Derin Veri Temizleme & Tip Doğrulama (Recursive Sanitization)
    // =========================================================================
    _firebaseSaveTimer: null,
    _lastFirebaseWriteTime: 0,
    _lastFirebasePayloadHash: "",
    _firebaseCooldownMs: 2500, // En az 2.5 saniye aralıkla yaz
    _maxPayloadBytes: 25000,   // Tek seferde en fazla 25 KB veri
    _circuitBreaker: {
        errorCount: 0,
        blockedUntil: 0,
        tripThreshold: 3,
        cooldownDurationMs: 60000 // 3 ardışık hatada 60 saniye dinlen
    },

    // Derin Güvenlik Zırhı: Tip, Karakter, Boyut ve Derinlik Temizleyici
    sanitizeForFirebase: function (obj, depth = 0) {
        if (depth > 5) return null; // Derinlik sınırı (Döngüsel referans ve şişme koruması)
        if (obj === null || obj === undefined) return null;

        // Sayı doğrulama ve mantıklı sınırlar
        if (typeof obj === 'number') {
            if (!Number.isFinite(obj) || Number.isNaN(obj)) return 0;
            return Math.max(-1000000000, Math.min(1000000000, obj));
        }

        // Metin doğrulama ve uzunluk sınırı
        if (typeof obj === 'string') {
            // XSS / Script ve aşırı uzunluk koruması
            return obj.replace(/[<>{}`]/g, '').trim().substring(0, 150);
        }

        if (typeof obj === 'boolean') return obj;

        if (Array.isArray(obj)) {
            // Dizi boyutu sınırı: En fazla 80 öğe
            return obj.slice(0, 80).map(item => this.sanitizeForFirebase(item, depth + 1));
        }

        if (typeof obj === 'object') {
            const clean = {};
            const keys = Object.keys(obj).slice(0, 50); // En fazla 50 anahtar
            for (const key of keys) {
                // Firebase için geçersiz karakterleri temizle (. $ # [ ] /) ve max 40 karakter yap
                const sanitizedKey = key.replace(/[.$#\[\]\/\s]/g, '_').substring(0, 40);
                const val = obj[key];
                if (val !== undefined && typeof val !== 'function' && typeof val !== 'symbol') {
                    clean[sanitizedKey] = this.sanitizeForFirebase(val, depth + 1);
                }
            }
            return clean;
        }

        return null;
    },

    loadFromFirebase: function (username) {
        return new Promise((resolve) => {
            try {
                if (!window.db) {
                    this.username = username;
                    console.warn("Offline mod: Firebase bağlantısı yok, yerel verilerle devam ediliyor.");
                    resolve();
                    return;
                }

                this.username = username;
                const cleanUser = username.replace(/[.#$\[\]\/\s]/g, '');
                const ref = window.db.ref('otobus_simulasyonu/kullanicilar/' + cleanUser);

                let isResolved = false;
                const timeoutId = setTimeout(() => {
                    if (!isResolved) {
                        isResolved = true;
                        console.warn("Firebase yanıt vermiyor (İnternet yavaş veya yok), yerel verilerle devam ediliyor.");
                        resolve();
                    }
                }, 2500);

                ref.once('value').then((snapshot) => {
                    if (isResolved) return;
                    isResolved = true;
                    clearTimeout(timeoutId);

                    if (snapshot.exists()) {
                        const data = snapshot.val();
                        if (data.season !== 'season_fresh_v2') {
                            this.licenseLevel = 1;
                            this.playerXP = 0;
                            this.completedTasks = 0;
                            this.playerBudget = 2500;
                            this.clockMinutes = 480;
                            this.unlockedCities = ["Tekirdağ"];
                            this.currentCity = "Tekirdağ";
                            this.activeDistrict = "Süleymanpaşa";
                            this.activeNeighborhood = "";
                            if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.resetToDefault === 'function') {
                                CompanySystem.resetToDefault();
                            }
                            if (typeof BusFleet !== 'undefined') {
                                try {
                                    localStorage.setItem(BusFleet.OWNED_KEY || 'tekulas_owned_buses_v1', JSON.stringify(["otokar_kent_lf"]));
                                    localStorage.setItem('selectedBusId', 'otokar_kent_lf');
                                    if (typeof BusFleet.selectBus === 'function') BusFleet.selectBus('otokar_kent_lf');
                                } catch (e) { }
                            }
                            this.saveData(true);
                        } else {
                            // Çevrimdışı İlerleme Koruma Kalkanı: Yerel ilerleme ile bulutu akıllıca birleştir
                            const localLevel = parseInt(localStorage.getItem('licenseLevel')) || 1;
                            const localXP = parseInt(localStorage.getItem('playerXP')) || 0;
                            const localTasks = parseInt(localStorage.getItem('completedTasks')) || 0;
                            const localBudget = parseFloat(localStorage.getItem('para')) || 0;

                            // Oyuncu internet yokken yeni bir şey yaptıysa ASLA kaybolmaz (En yüksek değer korunur)
                            this.licenseLevel = Math.max(localLevel, Math.max(1, Math.min(100, parseInt(data.licenseLevel) || 1)));
                            this.playerXP = Math.max(localXP, Math.max(0, Math.min(999999999, parseInt(data.playerXP) || 0)));
                            this.completedTasks = Math.max(localTasks, Math.max(0, Math.min(50000, parseInt(data.completedTasks) || 0)));
                            this.playerBudget = Math.max(localBudget, Math.max(0, Math.min(999999999, parseFloat(data.playerBudget) || 0)));
                            this.clockMinutes = Math.max(0, Math.min(1440, parseFloat(data.clockMinutes) || 480));
                            this.unlockedCities = Array.isArray(data.unlockedCities) ? data.unlockedCities.slice(0, 81) : ["Tekirdağ"];
                            this.currentCity = (typeof data.currentCity === 'string') ? data.currentCity.substring(0, 30) : "Tekirdağ";
                            if (data.activeDistrict) {
                                this.activeDistrict = data.activeDistrict.substring(0, 30);
                                try { localStorage.setItem('activeDistrict', this.activeDistrict); } catch (e) { }
                            }
                            if (data.activeNeighborhood) {
                                this.activeNeighborhood = data.activeNeighborhood.substring(0, 40);
                                try { localStorage.setItem('activeNeighborhood', this.activeNeighborhood); } catch (e) { }
                            }
                            if (data.selectedBusId) {
                                try { localStorage.setItem('selectedBusId', data.selectedBusId.substring(0, 40)); } catch (e) { }
                            }
                            if (data.academyCompleted) {
                                try { localStorage.setItem('academyCompleted', 'true'); } catch (e) { }
                            }

                            // 1. Sürücü İstatistikleri & Başarılar (DriverBadges)
                            if (data.driverStats && typeof DriverBadges !== 'undefined' && typeof DriverBadges.getLifetimeStats === 'function') {
                                try {
                                    const currentStats = DriverBadges.getLifetimeStats() || {};
                                    const cloudStats = data.driverStats || {};
                                    const merged = Object.assign({}, currentStats, cloudStats);
                                    Object.keys(merged).forEach(k => {
                                        const localVal = currentStats[k];
                                        const cloudVal = cloudStats[k];
                                        if (typeof localVal === 'number' || typeof cloudVal === 'number') {
                                            const nLocal = Number(localVal) || 0;
                                            const nCloud = Number(cloudVal) || 0;
                                            merged[k] = Math.max(nLocal, nCloud);
                                        }
                                    });
                                    DriverBadges.saveLifetimeStats(merged);
                                } catch (e) {
                                    console.warn("Driver stats merge error:", e);
                                }
                            }

                            if (data.badgesData && typeof DriverBadges !== 'undefined' && typeof DriverBadges.getBadgesData === 'function') {
                                try {
                                    const currentBadges = DriverBadges.getBadgesData() || {};
                                    const cloudBadges = data.badgesData || {};
                                    const mergedBadges = Object.assign({}, cloudBadges, currentBadges);
                                    Object.keys(cloudBadges).forEach(id => {
                                        if (cloudBadges[id] && cloudBadges[id].unlocked) {
                                            mergedBadges[id] = cloudBadges[id];
                                        }
                                    });
                                    Object.keys(currentBadges).forEach(id => {
                                        if (currentBadges[id] && currentBadges[id].unlocked) {
                                            mergedBadges[id] = currentBadges[id];
                                        }
                                    });
                                    DriverBadges.saveBadgesData(mergedBadges);
                                } catch (e) {
                                    console.warn("Badges merge error:", e);
                                }
                            }

                            if (data.equippedTitle && typeof DriverBadges !== 'undefined') {
                                try {
                                    localStorage.setItem(DriverBadges.TITLES_KEY, data.equippedTitle);
                                } catch (e) { }
                            }

                            // Hoş Geldin Takvimi (WelcomeCalendar)
                            if (data.welcomeCalendar && typeof WelcomeCalendar !== 'undefined') {
                                try {
                                    WelcomeCalendar.data = Object.assign(WelcomeCalendar.data || {}, data.welcomeCalendar);
                                    WelcomeCalendar.saveData();
                                } catch (e) { }
                            }

                            // 2. Şirket Verileri (CompanySystem)
                            if (data.companyData && typeof CompanySystem !== 'undefined') {
                                try {
                                    CompanySystem.data = Object.assign(CompanySystem.data || {}, data.companyData);
                                    CompanySystem.saveData();
                                } catch (e) {
                                    console.warn("Company data merge error:", e);
                                }
                            }

                            // 3. Otoyol Tesisleri ve HGS (HighwayFacilities)
                            if (data.highwayData && typeof HighwayFacilities !== 'undefined') {
                                try {
                                    HighwayFacilities.data = Object.assign(HighwayFacilities.data || {}, data.highwayData);
                                    HighwayFacilities.saveData();
                                } catch (e) {
                                    console.warn("Highway data merge error:", e);
                                }
                            }

                            // 4. Durak Keşifleri (StopDiscovery)
                            if (data.discoveredStops && typeof StopDiscovery !== 'undefined' && typeof StopDiscovery.getDiscoveredData === 'function') {
                                try {
                                    const currentDiscovered = StopDiscovery.getDiscoveredData();
                                    const mergedStops = Object.assign({}, currentDiscovered, data.discoveredStops);
                                    StopDiscovery.saveDiscoveredData(mergedStops);
                                } catch (e) {
                                    console.warn("Stop discovery merge error:", e);
                                }
                            }

                            // Yerel depolamaya da tam güncel hallerini senkronize et
                            this.saveData(false);
                        }
                    } else {
                        // Yeni kullanıcı: İlk bulut kaydını oluştur
                        this.licenseLevel = 1;
                        this.completedTasks = 0;
                        this.playerXP = 0;
                        this.saveData(true);
                    }
                    resolve();
                }).catch(err => {
                    if (isResolved) return;
                    isResolved = true;
                    clearTimeout(timeoutId);
                    console.error("Firebase yükleme hatası:", err);
                    resolve();
                });
            } catch (fatalError) {
                console.error("Firebase kritik hata, yerel kayıtla devam:", fatalError);
                resolve();
            }
        });
    },

    resetAllGameData: function (interactive = false) {
        if (interactive) {
            const confirmed = (typeof window !== 'undefined' && typeof window.confirm === 'function')
                ? window.confirm(
                    "⚠️ DİKKAT: TÜM OYUN VE ŞİRKET VERİLERİNİ SIFIRLAMA\n\n" +
                    "Bu işlem:\n" +
                    "• Şahsi cüzdanınızı ve tüm bakiyenizi (2.500 ₺ başlangıç harçlığına),\n" +
                    "• Ehliyet seviyenizi Seviye 1'e ve XP'nizi 0'a,\n" +
                    "• Tamamlanan görevleri 0'a ve açık şehirleri Tekirdağ'a,\n" +
                    "• Satın aldığınız tüm otobüsleri silip yalnızca başlangıç aracı Otokar Kent LF'ye,\n" +
                    "• Şirket kasasını 50.000 ₺'ye, kurum binalarını Seviye 1'e, şoförleri ve seferleri sıfıra,\n" +
                    "• Kaptan liyakat unvanlarını, brövelerini ve otoyol tesis kayıtlarını,\n" +
                    "TAMAMEN SİLECEK VE OYUNU SIFIRDAN BAŞLATACAKTIR.\n\n" +
                    "Tüm verileri silip temiz başlangıç yapmak istediğinize emin misiniz?"
                )
                : true;
            if (!confirmed) return false;
        }

        console.log("[Game] Tüm oyun ve şirket verileri temizleniyor...");

        // 1. LocalStorage temizliği
        try {
            if (typeof localStorage !== 'undefined') {
                const wipeKeys = [
                    'sim_season_level1', 'sim_season_fresh_v2', 'licenseLevel', 'driverLicenseLevel', 'playerXP',
                    'completedTasks', 'para', 'clockMinutes', 'unlockedCities', 'merkezUs',
                    'activeDistrict', 'activeNeighborhood', 'selectedBusId', 'academyCompleted',
                    'gamePlayMode', 'otobusSave', 'otobusCompany', 'otobusDriverId', 'otobusPlate',
                    'activeRoute', 'routesData', 'routeFixApplied_v1', 'tekulas_owned_buses_v1',
                    'otobus_company_data_v2', 'otobus_company_data', 'otobus_community_companies_v1',
                    'tekulas_driver_badges_v2', 'tekulas_driver_stats_v2', 'tekulas_driver_equipped_title_v1',
                    'tekulas_driver_unlocked_titles_v1', 'otobus_highway_data', 'tekulas_discovered_stops_v1', 'otobus_welcome_calendar_v1',
                    'copilot_enabled'
                ];
                wipeKeys.forEach(k => {
                    try { localStorage.removeItem(k); } catch (e) { }
                });
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const k = localStorage.key(i);
                    if (k && (/^(otobus|tekulas|sim_|route)/i.test(k))) {
                        localStorage.removeItem(k);
                    }
                }
                localStorage.setItem('wipe_all_data_20261024_v1', 'true');
                localStorage.setItem('sim_season_fresh_v2', 'true');
                localStorage.setItem('licenseLevel', '1');
                localStorage.setItem('playerXP', '0');
                localStorage.setItem('completedTasks', '0');
                localStorage.setItem('para', '2500');
                localStorage.setItem('clockMinutes', '480');
                localStorage.setItem('unlockedCities', JSON.stringify(["Tekirdağ"]));
                localStorage.setItem('merkezUs', 'Tekirdağ');
                localStorage.setItem('activeDistrict', 'Süleymanpaşa');
                localStorage.setItem('tekulas_owned_buses_v1', JSON.stringify(["otokar_kent_lf"]));
                localStorage.setItem('selectedBusId', 'otokar_kent_lf');
            }
        } catch (e) {
            console.warn("[Game] Reset storage uyarısı:", e);
        }

        // 2. Bellekteki Game Durumunu Sıfırla
        this.licenseLevel = 1;
        this.playerXP = 0;
        this.completedTasks = 0;
        this.playerBudget = 2500;
        this.clockMinutes = 480;
        this.unlockedCities = ["Tekirdağ"];
        this.currentCity = "Tekirdağ";
        this.activeDistrict = "Süleymanpaşa";
        this.activeNeighborhood = "";
        this.academyCompleted = false;
        this.playMode = 'career';
        if (this._circuitBreaker) {
            this._circuitBreaker = {
                errorCount: 0,
                blockedUntil: 0,
                tripThreshold: 3,
                cooldownDurationMs: 60000
            };
        }
        this._lastFirebasePayloadHash = null;

        // 3. Otobüs Filosu Sıfırlama
        const busFleetObj = (typeof BusFleet !== 'undefined') ? BusFleet : ((typeof window !== 'undefined' && window.BusFleet) ? window.BusFleet : null);
        if (busFleetObj) {
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(busFleetObj.OWNED_KEY || 'tekulas_owned_buses_v1', JSON.stringify(["otokar_kent_lf"]));
                    localStorage.setItem('selectedBusId', 'otokar_kent_lf');
                }
                if (typeof busFleetObj.selectBus === 'function') {
                    busFleetObj.selectBus('otokar_kent_lf');
                }
            } catch (e) {
                console.warn("[Game] BusFleet sıfırlama uyarısı:", e);
            }
        }

        // 4. Şirket Verisi Sıfırlama
        const compSysObj = (typeof CompanySystem !== 'undefined') ? CompanySystem : ((typeof window !== 'undefined' && window.CompanySystem) ? window.CompanySystem : null);
        if (compSysObj) {
            try {
                if (typeof compSysObj.resetToDefault === 'function') {
                    compSysObj.resetToDefault();
                } else if (compSysObj.data) {
                    compSysObj.data.companyName = "Mikyas Seyahat & Turizm";
                    compSysObj.data.foundedDate = Date.now();
                    compSysObj.data.totalRevenue = 0;
                    compSysObj.data.completedTripsCount = 0;
                    compSysObj.data.companyLevel = 1;
                    compSysObj.data.companyTreasury = 50000;
                    compSysObj.data.revenueSharePercent = 50;
                    compSysObj.data.cateringPackage = 'standart';
                    compSysObj.data.institutions = {
                        bus_garage: 1, maintenance_depot: 1, bus_wash: 1, fuel_depot: 1,
                        terminal_offices: 1, driver_lodging: 1, catering_cargo_hub: 1
                    };
                    compSysObj.data.satisfactionRating = 4.9;
                    compSysObj.data.terminalBranches = { tekirdag: true, corlu: false, istanbul_esenler: false, ankara_asti: false, izmir_otogar: false };
                    compSysObj.data.ticketPricingMultiplier = 1.0;
                    compSysObj.data.facilityContract = 'standart';
                    compSysObj.data.hqUpgrades = { fuelContract: false, luxuryLounge: false, terminalPlatform: false, corporateBrand: false };
                    compSysObj.data.busConditions = {};
                    compSysObj.data.hiredDrivers = [];
                    compSysObj.data.marketTrends = {};
                    compSysObj.data.specialContracts = [];
                    compSysObj.data.radioLogs = [];
                    compSysObj.data.bankruptcyWarned250k = false;
                    compSysObj.data.bankruptcyWarned750k = false;
                    compSysObj.data.bankruptcyCount = 0;
                    compSysObj.data.corporateEmployer = null;
                    compSysObj.data.isIndependentMode = false;
                    if (typeof compSysObj.saveData === 'function') compSysObj.saveData();
                }
            } catch (e) {
                console.warn("[Game] CompanySystem sıfırlama uyarısı:", e);
            }
        }

        // 5. Şoför Bröve ve İstatistik Sıfırlama
        const driverBadgesObj = (typeof DriverBadges !== 'undefined') ? DriverBadges : ((typeof window !== 'undefined' && window.DriverBadges) ? window.DriverBadges : null);
        if (driverBadgesObj) {
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(driverBadgesObj.STORAGE_KEY || 'tekulas_driver_badges_v2', JSON.stringify({}));
                    localStorage.setItem(driverBadgesObj.STATS_KEY || 'tekulas_driver_stats_v2', JSON.stringify({
                        totalTrips: 0, totalKm: 0, totalPassengers: 0, maxComfortStreak: 0,
                        nightTrips: 0, rainTrips: 0, perfectStops: 0, punctualTrips: 0,
                        onTimeRate: 100, accidentFreeKm: 0, totalFuelSaved: 0, intercityTrips: 0, vipTrips: 0
                    }));
                    localStorage.setItem(driverBadgesObj.TITLES_KEY || 'tekulas_driver_equipped_title_v1', 'title_cirak');
                    localStorage.setItem(driverBadgesObj.UNLOCKED_TITLES_KEY || 'tekulas_driver_unlocked_titles_v1', JSON.stringify(['title_cirak']));
                }
            } catch (e) {
                console.warn("[Game] DriverBadges sıfırlama uyarısı:", e);
            }
        }

        // 6.1. 100 Günlük Hoş Geldin Takvimi Sıfırlama
        const welCal = (typeof WelcomeCalendar !== 'undefined') ? WelcomeCalendar : ((typeof window !== 'undefined' && window.WelcomeCalendar) ? window.WelcomeCalendar : null);
        if (welCal && typeof welCal.resetData === 'function') {
            try { welCal.resetData(); } catch (e) { }
        }

        // 6. Otoyol Tesisleri ve Durak Keşifleri
        const hwyObj = (typeof HighwayFacilities !== 'undefined') ? HighwayFacilities : ((typeof window !== 'undefined' && window.HighwayFacilities) ? window.HighwayFacilities : null);
        if (hwyObj && hwyObj.data) {
            try {
                hwyObj.data = {
                    hgsBalance: 650,
                    totalTollsPaid: 0,
                    visitedFacilitiesCount: 0,
                    totalBreakTipsEarned: 0,
                    visitedFacilities: {},
                    stats: { totalSpent: 0, totalFuelLiters: 0, totalMeals: 0, totalRestMinutes: 0 }
                };
                if (typeof hwyObj.saveData === 'function') hwyObj.saveData();
            } catch (e) { }
        }
        const stopDiscObj = (typeof StopDiscovery !== 'undefined') ? StopDiscovery : ((typeof window !== 'undefined' && window.StopDiscovery) ? window.StopDiscovery : null);
        if (stopDiscObj) {
            try {
                stopDiscObj.discovered = {};
                if (typeof localStorage !== 'undefined') {
                    localStorage.removeItem(stopDiscObj.STORAGE_KEY || 'tekulas_discovered_stops_v1');
                }
            } catch (e) { }
        }

        // 7. Buluta ve Yerel Depolamaya Sıfır Verileri Gönder
        this.saveData(true);

        // 8. Kullanıcı Arayüzü ve Sesli Bildirimler
        if (typeof UI !== 'undefined') {
            if (typeof UI.updatePlayerStats === 'function') {
                const title = (typeof this.getLicenseTitle === 'function') ? this.getLicenseTitle() : 'Kaptan';
                UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, title);
            }
            if (typeof UI.showToast === 'function') {
                UI.showToast("✨ TÜM VERİLER SIFIRLANDI: Temiz kariyer ve Seviye 1 şirket hazır!", "success");
            }
        }

        if (typeof audio !== 'undefined') {
            if (typeof audio.playSuccess === 'function') {
                try { audio.playSuccess(); } catch (e) { }
            }
            if (typeof audio.speak === 'function') {
                audio.speak("Tüm oyun ve şirket verileri sıfırlandı. Temiz kariyer hazır.");
            }
        }

        // Açık şirket modalı varsa yeniden çiz
        if (compSysObj && typeof compSysObj.renderModal === 'function') {
            const modal = (typeof document !== 'undefined') ? document.getElementById('company-system-modal') : null;
            if (modal && !modal.classList.contains('hidden')) {
                compSysObj.renderModal(compSysObj.currentTab || 'overview');
            }
        }

        return true;
    },

    saveData: function (immediate = false) {
        // 1. Yerel Kayıt (Anında ve Kesintisiz Çift Katman)
        const writeLocalProgress = () => {
            localStorage.setItem('sim_season_fresh_v2', 'true');
            localStorage.setItem('licenseLevel', this.licenseLevel);
            localStorage.setItem('playerXP', this.playerXP || 0);
            localStorage.setItem('completedTasks', this.completedTasks);
            localStorage.setItem('para', this.playerBudget);
            localStorage.setItem('clockMinutes', this.clockMinutes);
            localStorage.setItem('unlockedCities', JSON.stringify(this.unlockedCities));
            localStorage.setItem('merkezUs', this.currentCity);
            localStorage.setItem('activeDistrict', this.activeDistrict || "Süleymanpaşa");
            if (this.activeNeighborhood) {
                localStorage.setItem('activeNeighborhood', this.activeNeighborhood);
            }
        };
        try {
            writeLocalProgress();
        } catch (storageErr) {
            if (typeof window !== 'undefined' && typeof window.purgeTransientLocalStorage === 'function') {
                window.purgeTransientLocalStorage();
                try {
                    writeLocalProgress();
                } catch (storageErr2) {
                    console.warn("Yerel depolama kayıt uyarısı:", storageErr2);
                }
            } else {
                console.warn("Yerel depolama kayıt uyarısı:", storageErr);
            }
        }

        // 2. Firebase Bulut Kaydı (Maximum Koruma Kalkanı)
        if (!window.db || !this.username) return;

        // Sigorta kontrolü (Circuit Breaker): Dinlenme süresindeyse ağ isteğini durdur
        const now = Date.now();
        if (now < this._circuitBreaker.blockedUntil) {
            return;
        }

        const performFirebaseSave = () => {
            try {
                if (!window.db || !this.username) return;
                const cleanUser = this.username.replace(/[.#$\[\]\/\s]/g, '');
                if (!cleanUser) return;

                // Değerleri yasal sınırlar içine al (Clamping)
                const safeLevel = Math.max(1, Math.min(100, parseInt(this.licenseLevel) || 1));
                const safeXP = Math.max(0, Math.min(999999999, parseInt(this.playerXP) || 0));
                const safeTasks = Math.max(0, Math.min(50000, parseInt(this.completedTasks) || 0));
                const safeBudget = Math.max(0, Math.min(999999999, parseFloat(this.playerBudget) || 0));
                const safeClock = Math.max(0, Math.min(1440, parseFloat(this.clockMinutes) || 480));

                const payload = {
                    season: 'season_fresh_v2',
                    licenseLevel: safeLevel,
                    playerXP: safeXP,
                    completedTasks: safeTasks,
                    playerBudget: safeBudget,
                    clockMinutes: safeClock,
                    unlockedCities: Array.isArray(this.unlockedCities) ? this.unlockedCities.slice(0, 81) : ["Tekirdağ"],
                    currentCity: (this.currentCity || "Tekirdağ").substring(0, 30),
                    activeDistrict: (this.activeDistrict || "Süleymanpaşa").substring(0, 30),
                    activeNeighborhood: (this.activeNeighborhood || "").substring(0, 40),
                    playMode: this.playMode || "career",
                    selectedBusId: (typeof BusFleet !== 'undefined' && BusFleet.getSelectedBusId) ? BusFleet.getSelectedBusId().substring(0, 40) : "otokar_sultan_mega",
                    academyCompleted: (localStorage.getItem('academyCompleted') === 'true')
                };

                // Sürücü Ömür Boyu İstatistikleri (DriverBadges)
                if (typeof DriverBadges !== 'undefined') {
                    if (typeof DriverBadges.getLifetimeStats === 'function') {
                        payload.driverStats = DriverBadges.getLifetimeStats();
                    }
                    if (typeof DriverBadges.getBadgesData === 'function') {
                        payload.badgesData = DriverBadges.getBadgesData();
                    }
                    if (typeof DriverBadges.getEquippedTitleId === 'function') {
                        payload.equippedTitle = DriverBadges.getEquippedTitleId();
                    }
                }

                // Hoş Geldin Takvimi (WelcomeCalendar)
                const welcomeCalObj = (typeof WelcomeCalendar !== 'undefined') ? WelcomeCalendar : (typeof window !== 'undefined' ? window.WelcomeCalendar : null);
                if (welcomeCalObj && welcomeCalObj.data) {
                    payload.welcomeCalendar = {
                        claimedDays: welcomeCalObj.data.claimedDays || {},
                        lastClaimDate: welcomeCalObj.data.lastClaimDate || null,
                        claimedCount: welcomeCalObj.data.claimedCount || 0,
                        totalClaimedCash: welcomeCalObj.data.totalClaimedCash || 0,
                        totalClaimedXP: welcomeCalObj.data.totalClaimedXP || 0,
                        totalClaimedTreasury: welcomeCalObj.data.totalClaimedTreasury || 0
                    };
                }

                // Şirket Verileri (CompanySystem)
                const compSysObj = (typeof CompanySystem !== 'undefined') ? CompanySystem : (typeof window !== 'undefined' ? window.CompanySystem : null);
                if (compSysObj && compSysObj.data) {
                    payload.companyData = {
                        companyName: (compSysObj.data.companyName || "Mikyas Seyahat").substring(0, 40),
                        foundedDate: compSysObj.data.foundedDate || Date.now(),
                        totalRevenue: Math.max(0, Math.min(999999999, compSysObj.data.totalRevenue || 0)),
                        completedTripsCount: Math.max(0, Math.min(50000, compSysObj.data.completedTripsCount || 0)),
                        companyLevel: Math.max(1, Math.min(10, compSysObj.data.companyLevel || 1)),
                        companyTreasury: Math.max(-1000000, Math.min(999999999, compSysObj.data.companyTreasury || 50000)),
                        revenueSharePercent: Math.max(0, Math.min(100, compSysObj.data.revenueSharePercent || 50)),
                        cateringPackage: compSysObj.data.cateringPackage || "standart",
                        institutions: compSysObj.data.institutions || {},
                        satisfactionRating: Math.max(1.0, Math.min(5.0, compSysObj.data.satisfactionRating || 4.9)),
                        terminalBranches: compSysObj.data.terminalBranches || {},
                        ticketPricingMultiplier: compSysObj.data.ticketPricingMultiplier || 1.0,
                        facilityContract: compSysObj.data.facilityContract || "standart",
                        hqUpgrades: compSysObj.data.hqUpgrades || {},
                        hiredDrivers: Array.isArray(compSysObj.data.hiredDrivers) ? compSysObj.data.hiredDrivers.slice(0, 20) : [],
                        bankruptcyCount: Math.max(0, compSysObj.data.bankruptcyCount || 0),
                        corporateEmployer: compSysObj.data.corporateEmployer || null,
                        isIndependentMode: !!compSysObj.data.isIndependentMode
                    };
                }

                // Otoyol Tesisleri ve HGS (HighwayFacilities)
                const hwyObj = (typeof HighwayFacilities !== 'undefined') ? HighwayFacilities : (typeof window !== 'undefined' ? window.HighwayFacilities : null);
                if (hwyObj && hwyObj.data) {
                    payload.highwayData = {
                        hgsBalance: Math.max(0, Math.min(100000, hwyObj.data.hgsBalance || 0)),
                        totalTollsPaid: Math.max(0, hwyObj.data.totalTollsPaid || 0),
                        visitedFacilitiesCount: Math.max(0, hwyObj.data.visitedFacilitiesCount || 0),
                        totalBreakTipsEarned: Math.max(0, hwyObj.data.totalBreakTipsEarned || 0),
                        visitedFacilities: hwyObj.data.visitedFacilities || {},
                        stats: hwyObj.data.stats || {}
                    };
                }

                // Durak Keşifleri (StopDiscovery)
                if (typeof StopDiscovery !== 'undefined' && typeof StopDiscovery.getDiscoveredData === 'function') {
                    payload.discoveredStops = StopDiscovery.getDiscoveredData();
                }

                // Derin Temizlik Uygula
                const cleanPayload = this.sanitizeForFirebase(payload);

                // 2. Akıllı Fark Kontrolü (Diff / Dirty-Check): Veri değişmediyse Firebase yazmasını atla
                const payloadString = JSON.stringify(cleanPayload);
                if (payloadString === this._lastFirebasePayloadHash) {
                    return; // Hiçbir veri değişmedi, kota harcamadan sessizce çık
                }

                // 3. Paket Boyutu Tavanı (Payload Size Guard): 25 KB'yi aşarsa engelle
                if (payloadString.length > this._maxPayloadBytes) {
                    console.warn("[Firebase Shield] Paket boyutu sınırı aşıldı (" + payloadString.length + " bayt), ağ yazması durduruldu.");
                    return;
                }

                // Zaman damgası ekle
                cleanPayload.lastSavedTimestamp = Date.now();

                // Firebase'e güvenli yaz
                window.db.ref('otobus_simulasyonu/kullanicilar/' + cleanUser).update(cleanPayload)
                    .then(() => {
                        this._lastFirebaseWriteTime = Date.now();
                        this._lastFirebasePayloadHash = payloadString;
                        this._circuitBreaker.errorCount = 0; // Başarılı yazmada hata sayacını sıfırla
                    })
                    .catch(e => {
                        this._circuitBreaker.errorCount++;
                        if (this._circuitBreaker.errorCount >= this._circuitBreaker.tripThreshold) {
                            this._circuitBreaker.blockedUntil = Date.now() + this._circuitBreaker.cooldownDurationMs;
                            console.warn("[Firebase Sigortası Devrede] 3 ardışık hata nedeniyle Firebase istekleri 60 saniye duraklatıldı. Yerel kayıt aktif.");
                        }
                    });
            } catch (e) {
                console.warn("[Firebase Shield] Koruma hatası yakalandı:", e);
            }
        };

        const timeSinceLastWrite = now - this._lastFirebaseWriteTime;

        if (immediate && timeSinceLastWrite >= 1000) {
            if (this._firebaseSaveTimer) clearTimeout(this._firebaseSaveTimer);
            performFirebaseSave();
        } else {
            // Akıllı kuyruk: Cooldown süresi dolana kadar bekle, ardından tek seferde yaz
            if (this._firebaseSaveTimer) clearTimeout(this._firebaseSaveTimer);
            const delay = Math.max(800, this._firebaseCooldownMs - timeSinceLastWrite);
            this._firebaseSaveTimer = setTimeout(performFirebaseSave, delay);
        }
    },

    getLicenseTitle: function () {
        let equipped = null;
        if (typeof DriverBadges !== 'undefined' && typeof DriverBadges.getEquippedTitle === 'function') {
            try {
                equipped = DriverBadges.getEquippedTitle();
            } catch (e) {
                equipped = null;
            }
        }
        const safeTasks = (typeof this.completedTasks === 'number' && !isNaN(this.completedTasks))
            ? this.completedTasks
            : (parseInt(localStorage.getItem('completedTasks'), 10) || 0);

        const safeLevel = (typeof this.licenseLevel === 'number' && !isNaN(this.licenseLevel))
            ? this.licenseLevel
            : (parseInt(localStorage.getItem('driverLicenseLevel'), 10) || 1);

        const careerTitle = (typeof CareerMissions !== 'undefined' && typeof CareerMissions.getLevelTitle === 'function')
            ? (CareerMissions.getLevelTitle(safeTasks) || `${safeLevel}. Seviye Şehir İçi Sürücü`)
            : `${safeLevel}. Seviye Şehir İçi Sürücü`;

        if (equipped && equipped.name && equipped.id !== 'title_cirak') {
            const icon = equipped.icon || '👑';
            return `${icon} ${equipped.name} (${careerTitle})`;
        }
        return careerTitle || `${safeLevel}. Seviye Şehir İçi Sürücü`;
    },

    completeTask: function (comfortMsg, timingRewardMsg, punctualityScore = 100) {
        if (!this.activeRouteId) return 0;

        const stopsCount = (this.activeRouteData && this.activeRouteData.stops) ? this.activeRouteData.stops.length : 6;

        let earnedXP = 100 + (stopsCount * 15);
        let bonusDetails = [];

        // 1. İpek Fren & Yolcu Konforu Primi
        if (this.passengerComfort >= 90) {
            earnedXP += 75;
            bonusDetails.push("İpek Fren & Üstün Konfor (+75 XP)");
        } else if (this.passengerComfort >= 75) {
            earnedXP += 40;
            bonusDetails.push("Yolcu Konfor Primi (+40 XP)");
        }

        // 2. Dakiklik & Sefer Sadakati Primi
        if (punctualityScore >= 90) {
            earnedXP += 40;
            bonusDetails.push("Dakiklik Primi (+40 XP)");
        }

        // 3. Erişilebilirlik & Engelli Rampası Primi (Yalnızca rampa gerçekten açılıp hizmet verildiğinde)
        if (this.rampUsedInRoute) {
            earnedXP += 50;
            bonusDetails.push("Erişilebilirlik Primi (+50 XP)");
        }

        // 4. Gece Seferi Primi
        if (this.clockMinutes < 360 || this.clockMinutes >= 1140) {
            earnedXP += 60;
            bonusDetails.push("Gece Nöbet Primi (+60 XP)");
        }

        // 5. Şehirlerarası Sefer Primi
        if (this.activeRouteData && this.activeRouteData.isIntercity) {
            earnedXP += 100;
            bonusDetails.push("Şehirlerarası Sefer Primi (+100 XP)");
        }



        const oldLevel = this.licenseLevel;
        this.playerXP += earnedXP;
        const newLevel = this.calculateLevelFromXP(this.playerXP);
        this.licenseLevel = Math.max(oldLevel, newLevel);

        const routeTaskIdx = (this.activeRouteData && typeof this.activeRouteData.taskIndex === 'number')
            ? this.activeRouteData.taskIndex
            : null;
        const wasNewCareerTask = (this.playMode !== 'free_drive' && typeof routeTaskIdx === 'number' && routeTaskIdx === this.completedTasks);
        if (wasNewCareerTask) {
            this.completedTasks++;
        }
        this.saveData();

        const nextThreshold = this.getNextLevelXP(this.licenseLevel);
        const remainingXP = Math.max(0, nextThreshold - this.playerXP);

        const extraNotes = (comfortMsg || "") + (timingRewardMsg || "");

        if (newLevel > oldLevel) {
            if (typeof audio !== 'undefined' && audio.playSuccess) {
                try { audio.playSuccess(); } catch (e) { }
            }
            const lvlMsg = `Tebrikler kaptan! Sefer başarıyla tamamlandı.${extraNotes} Seferden +${earnedXP} XP kazandınız ve Seviye ${newLevel}'e terfi ettiniz! Yeni unvanınız: ${this.getLicenseTitle()}.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(lvlMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🎉 TERFİ: Seviye ${newLevel}! — ${this.getLicenseTitle()}`, "success");
        } else {
            const reportMsg = `Tebrikler kaptan, sefer tamamlandı.${extraNotes} Kazanılan: +${earnedXP} XP. Seviye ${this.licenseLevel + 1}'e kalan: ${remainingXP} XP.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(reportMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(`🏁 Sefer Bitti: +${earnedXP} XP (Kalan: ${remainingXP || 0} XP)`, "info");
        }

        UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());

        // RESMİ İŞLETME TEBLİĞLERİ VE HİZMETE ALMA TUTANAKLARI
        this.triggerProgressiveWowAnnouncement(wasNewCareerTask ? this.completedTasks : -1);
        return earnedXP;
    },

    triggerProgressiveWowAnnouncement: function (completed) {
        const box = document.getElementById('res-wow-unlock-box');
        const titleEl = document.getElementById('res-wow-title');
        const descEl = document.getElementById('res-wow-desc');
        const iconEl = document.getElementById('res-wow-icon');

        if (!box || !titleEl || !descEl) return;

        let wowData = null;

        if (completed === 2) {
            wowData = {
                icon: "👥",
                title: "📋 RESMİ TEBLİĞ: İLK YOLCU BİNİŞİ & ÖN KAPI (PAGEUP) YETKİSİ",
                desc: "Boş araç intikal ve durak hizalama provalarını başarıyla tamamladınız! 3. Görevden itibaren duraklarda bekleyen yolcuları PageUp (Sayfa Yukarı) tuşu ile ön kapıyı açarak otobüse alabilirsiniz.",
                speech: "Sayın Kaptanım, boş intikal provalarınız tamamlandı. Üçüncü görevden itibaren duraklarda Sayfa Yukarı yani PageUp tuşu ile ön kapıyı açarak ilk yolcularınızı alabilirsiniz."
            };
        } else if (completed === 4) {
            wowData = {
                icon: "💳",
                title: "📋 RESMİ TEBLİĞ: TEKİRDAĞ KART (AKBİL) & VALİDATÖR DONANIMI",
                desc: "Süleymanpaşa Hareket Amirliği tebliğidir: 5. Görev kapsamında aracınıza elektronik biletleme validatörü tahsis edilmiştir. Binen yolcular Tekirdağ Kart okutacak ve bilet hasılatı işletme bütçenize aktarılacaktır.",
                speech: "Sayın Kaptanım, Hareket Amirliği tebliğidir: Aracınıza elektronik bilet validatörü monte edilmiştir. Beşinci sefer intikaline başlayabilirsiniz."
            };
        } else if (completed === 6) {
            wowData = {
                icon: "🔔",
                title: "📋 TEKNİK TALİMAT: AKUSTİK İNİŞ ZİLİ & ARKA KAPI (PAGEDOWN) KONTROLÜ",
                desc: "7. Görevden itibaren yolcu iniş protokolü devreye alınmıştır. İnecek yolcular durağa 200 metre kala 'DURACAK' butonuna basacaktır. Sinyal aldığınızda aracı nizami durdurup PageDown (Sayfa Aşağı) tuşu ile arka kapıyı açınız.",
                speech: "Sayın Kaptanım; akustik iniş zili ve arka kapı donanımı aktif edilmiştir. Durak yanaşmalarında Sayfa Aşağı yani PageDown tuşu ile arka kapıyı açarak inişleri sağlayınız."
            };
        } else if (completed === 8) {
            wowData = {
                icon: "♿",
                title: "📋 KAMUSAL ERİŞİLEBİLİRLİK: ENGELLİ RAMPASI & KNEELING (U)",
                desc: "9. Görev itibarıyla toplu taşıma erişilebilirlik standartları gereği araca pnömatik engelli rampası ve yana yatma sistemi (kneeling) zimmetlenmiştir. Durakta tekerlekli sandalyeli yolcu gördüğünüzde 'U' tuşuna basarak rampayı açınız.",
                speech: "Sayın Kaptanım; engelli rampası ve yana yatma donanımı hizmete sunulmuştur. U tuşu ile rampayı açabilirsiniz."
            };
        } else if (completed === 9) {
            wowData = {
                icon: "🏁",
                title: "📋 DİPLOMA ETABI: 1. SINIF STAJYER MEZUNİYET SINAV SEFERİ",
                desc: "1. Sınıf Stajyer sürücü devrenizin 10. ve son yeterlilik sınav seferi atanmıştır. Bu seferi tamamladığınızda 2. Sınıf Süleymanpaşa Kıyı & Sahil Kaptanlığına terfi edeceksiniz.",
                speech: "Sayın Kaptanım; 1. Sınıf Stajyer devrenizin son mezuniyet sınav seferi tanımlanmıştır. Emniyetli sürüşler dileriz."
            };
        } else if (completed === 10) {
            wowData = {
                icon: "🎖️",
                title: "🎓 TERFİ VE BRÖVE BELGESİ: 2. SINIF SÜLEYMANPAŞA KIYI & SAHİL KAPTANI",
                desc: "1. Sınıf Stajyerlik devresini başarıyla bitirdiniz! Şahsınıza 2. Sınıf Kıyı ve Sahil Kaptanlığı beratı tevdi edilmiş, canlı TEKULAŞ Merkez Telsizi (T tuşu) ve çevik Isuzu Novo Lux yetkinize açılmıştır.",
                speech: "Tebrik ederiz Sayın Kaptanım. 1. Sınıf Stajyerlik devresini başarıyla tamamlayarak 2. Sınıf Kıyı ve Sahil Kaptanlığına terfi ettiniz."
            };
        } else if (completed === 13) {
            wowData = {
                icon: "🌧️",
                title: "📋 METEOROLOJİ TALİMATI: DİNAMİK YAĞMUR & SİLECEK SİSTEMİ (SHIFT + W)",
                desc: "14. Görev güzergâhında sağanak yağış beklenmektedir. Görüş netliğini korumak için 'Shift + W' tuşu ile cam sileceklerini devreye alınız.",
                speech: "Sayın Kaptanım; yağışlı hava şartlarında Shift ve W tuşu ile silecek kademelerini devreye alabilirsiniz."
            };
        } else if (completed === 17) {
            wowData = {
                icon: "🔦",
                title: "📋 GECE SEYRİ TALİMATI: FAR VE AYDINLATMA PROTOKOLÜ (F)",
                desc: "18. Görev alacakaranlık ve gece vardiyasında icra edilecektir. Sefer güvenliği için 'F' tuşu ile farlarınızı aktif ediniz.",
                speech: "Sayın Kaptanım; gece seferlerinde F tuşu ile far ve aydınlatma sistemini aktif ediniz."
            };
        } else if (completed === 20) {
            wowData = {
                icon: "🏙️",
                title: "🎓 TERFİ BELGESİ: 3. SINIF ÇORLU SANAYİ & METROPOL HAT KAPTANI",
                desc: "Süleymanpaşa kıyı etabını başarıyla tamamladınız! 3. Sınıf Çorlu Metropol Kaptanlığına terfi ettiniz. BMC Neocity 10M tahsis edilmiş olup Kapı Emniyet Kilidi ve 50 km/s hız disiplini yürürlüğe girmiştir.",
                speech: "Tebrik ederiz Sayın Kaptanım! 3. Sınıf Çorlu Sanayi ve Metropol Hat Kaptanlığına terfi ettiniz."
            };
        } else if (completed === 30) {
            wowData = {
                icon: "🛣️",
                title: "🎓 TERFİ BELGESİ: 4. SINIF TRAKYA KIYI & İLÇE HATLARI KIDEMLİ KAPTANI",
                desc: "Çorlu metropol etabını başarıyla bitirdiniz! 4. Sınıf Kıdemli İlçe Kaptanlığına yükseldiniz. Mercedes Conecto Solo ve Pnömatik Hava Basıncı Yönetimi devrededir.",
                speech: "Tebrik ederiz Sayın Kaptanım! 4. Sınıf Trakya Kıyı ve İlçe Hatları Kıdemli Kaptanlığına terfi ettiniz."
            };
        } else if (completed === 40) {
            wowData = {
                icon: "🏭",
                title: "🎓 TERFİ BELGESİ: 5. SINIF ERGENE & VELİMEŞE OSB FİLO REİSİ",
                desc: "Bölgesel ilçe hatlarını başarıyla tamamladınız! 5. Sınıf Ergene ve Velimeşe Organize Sanayi Filo Reisliğine terfi ettiniz.",
                speech: "Tebrik ederiz Sayın Kaptanım! 5. Sınıf Ergene ve Velimeşe OSB Filo Reisliğine terfi ettiniz."
            };
        } else if (completed === 50) {
            wowData = {
                icon: "🚍",
                title: "🎓 TERFİ BELGESİ: 6. SINIF 18 METRE KÖRÜKLÜ OTOBÜS BAŞ KAPTANI",
                desc: "OSB ağır sanayi vardiyalarını başarıyla tamamladınız! 6. Sınıf 18 Metre Körüklü Otobüs Baş Kaptanlığına terfi ettiniz.",
                speech: "Tebrik ederiz Sayın Kaptanım! 6. Sınıf 18 Metre Körüklü Otobüs Baş Kaptanlığına terfi ettiniz."
            };
        } else if (completed === 60) {
            wowData = {
                icon: "⛰️",
                title: "🎓 TERFİ BELGESİ: 7. SINIF TRAKYA DAĞ GEÇİTLERİ & FİLO MÜFETTİŞİ",
                desc: "Körüklü metropol etabını başarıyla tamamladınız! 7. Sınıf Trakya Dağ Geçitleri ve Kıdemli Filo Müfettişliğine terfi ettiniz. Efsane Mercedes O 403 uzun yol serisi açılmıştır.",
                speech: "Tebrik ederiz Sayın Kaptanım! 7. Sınıf Trakya Dağ Geçitleri ve Filo Müfettişliğine terfi ettiniz."
            };
        } else if (completed === 70) {
            wowData = {
                icon: "👑",
                title: "🎓 TERFİ BELGESİ: 8. SINIF MARMARA - EGE OTOYOL BAŞ KAPTANI",
                desc: "Trakya dağ geçitlerini başarıyla tamamladınız! 8. Sınıf Şehirlerarası Otoyol Baş Kaptanlığına ve Mercedes Travego 15 SHD kaptanlığına terfi ettiniz.",
                speech: "Tebrik ederiz Sayın Kaptanım! 8. Sınıf Marmara Ege Otoyol Baş Kaptanlığına terfi ettiniz."
            };
        } else if (completed === 80) {
            wowData = {
                icon: "❄️",
                title: "🎓 TERFİ BELGESİ: 9. SINIF ANADOLU KAR & DAĞ GEÇİTLERİ ÜSTADI",
                desc: "Marmara ve Ege otoyol maratonunu tamamladınız! 9. Sınıf Anadolu Kar Geçitleri Üstadı ve Gece Kartalı unvanına yükseldiniz.",
                speech: "Tebrik ederiz Sayın Kaptanım! 9. Sınıf Anadolu Kar ve Dağ Geçitleri Üstadı unvanına terfi ettiniz."
            };
        } else if (completed === 90) {
            wowData = {
                icon: "🏆",
                title: "🎓 TERFİ BELGESİ: 10. SINIF EFSANE MİKYAS MASTER KAPTANI",
                desc: "Anadolu'nun en zorlu kar ve dağ geçitlerini fethettiniz! 10. Sınıf Efsane Mikyas Master Kaptanı unvanına ulaştınız. Türkiye Şampiyonluk Parkuru son 10 final etabı açılmıştır!",
                speech: "Tebrik ederiz Sayın Kaptanım! 10. Sınıf Efsane Mikyas Master Kaptanı unvanına yükseldiniz."
            };
        } else if (completed === 100) {
            wowData = {
                icon: "👑",
                title: "🏆 BÜYÜK FİNAL: MİKYAS AKADEMİSİ ALTIN DİREKSİYON ONUR MADALYASI!",
                desc: "Mikyas Kaptanlık Akademisi'nin 100 görevlik tüm Türkiye serüvenini eksiksiz tamamladınız! Altın Direksiyon Onur Madalyası adınıza tescil edilmiştir. Yolunuz daima açık olsun Efsane Kaptan!",
                speech: "Muhteşem başarı! Mikyas Kaptanlık Akademisinin yüz görevinin tamamını bitirerek Altın Direksiyon Onur Madalyasını kazandınız!"
            };
        }

        if (wowData) {
            box.classList.remove('hidden');
            if (iconEl) iconEl.innerText = wowData.icon;
            titleEl.innerText = wowData.title;
            descEl.innerText = wowData.desc;

            setTimeout(() => {
                if (typeof audio !== 'undefined' && audio.playSuccess) {
                    try { audio.playSuccess(); } catch (e) { }
                }
                if (typeof audio !== 'undefined' && audio.speak) {
                    audio.speak(wowData.speech);
                }
                if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) {
                    audio.updateNvdaLiveRegion(wowData.speech);
                }
            }, 600);
        } else {
            box.classList.add('hidden');
        }
    },

    addXP: function (amount, reason = null) {
        if (!amount || amount <= 0) return;
        const oldLevel = this.licenseLevel;
        this.playerXP = (this.playerXP || 0) + amount;
        const newLevel = this.calculateLevelFromXP(this.playerXP);
        this.licenseLevel = Math.max(oldLevel, newLevel);
        this.saveData();

        if (newLevel > oldLevel) {
            if (typeof audio !== 'undefined' && audio.playSuccess) {
                try { audio.playSuccess(); } catch (e) { }
            }
            const lvlMsg = `Tebrikler kaptan! ${amount} tecrübe puanı kazandınız ve Seviye ${newLevel}'e terfi ettiniz! Yeni unvanınız: ${this.getLicenseTitle()}.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(lvlMsg);
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(`🎉 TERFİ: Seviye ${newLevel}! — ${this.getLicenseTitle()}`, "success");
            }
            if (typeof UI !== 'undefined' && UI.updateTitleScreenButtons) {
                UI.updateTitleScreenButtons();
            }
        }

        if (typeof UI !== 'undefined' && UI.updatePlayerStats) {
            UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());
        }
    },
    // --- OTOBÜS İÇİ İKRAM & MUAVİN SERVİSİ (I TUŞU) ---
    serveCatering: function () {
        if (this.isBeingTowed || (this.busDamage && this.busDamage.health < 20)) {
            const crashCatMsg = "Arızalı veya çekici üzerindeki otobüste ikram servisi yapılamaz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(crashCatMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("⚠️ " + crashCatMsg, "warning");
            return;
        }
        const activeBusCat = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function') ? BusFleet.getSelectedBus() : null;
        const isCityMunicipal = !!(activeBusCat && (activeBusCat.category === 'belediye' || activeBusCat.category === 'körüklü') && !(this.activeRouteData && this.activeRouteData.isIntercity));
        if (isCityMunicipal) {
            const cityMsg = "Şehir içi belediye otobüslerinde muavinli ikram servisi bulunmaz; bu özellik şehirlerarası ve turizm otobüslerine özeldir.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(cityMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚍 " + cityMsg, "info");
            return;
        }
        if (this.frontDoorOpen || this.rearDoorOpen) {
            const doorCatMsg = "Kapılar açıkken koridorda ikram arabası dolaştırılamaz. Önce kapıları kapatıp sefere geçiniz.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(doorCatMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚪 " + doorCatMsg, "warning");
            return;
        }
        if (!this.passengersOnBoard || this.passengersOnBoard <= 0) {
            const noPassMsg = "Otobüste yolcu bulunmuyor. İkram servisi duraktan yolcu aldıktan sonra yapılır.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(noPassMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(noPassMsg, "info");
            return;
        }

        const now = Date.now();
        if (this.lastCateringTime && (now - this.lastCateringTime < 25000)) {
            const waitSeconds = Math.ceil((25000 - (now - this.lastCateringTime)) / 1000);
            const waitMsg = `Yolcular henüz ikramlarını bitirmedi. Yeni servis için ${waitSeconds} saniye bekleyiniz.`;
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(waitMsg, "info");
            return;
        }

        let compName = "Mikyas Seyahat";
        let pkgType = "standart";
        let pkgName = "Çay, Kahve & Taze Kek";
        let tipBase = 35;
        let ratingBonus = 0.1;
        let costPerPass = 18;
        let comfortGain = 5;
        let isEmployerSponsored = false;

        if (typeof CompanySystem !== 'undefined') {
            const empId = CompanySystem.data && CompanySystem.data.corporateEmployer;
            const empComp = empId ? CompanySystem.getCompanyById(empId) : null;
            if (empComp) {
                compName = empComp.name;
                pkgType = empComp.cateringPackage || "standart";
                isEmployerSponsored = true;
            } else if (CompanySystem.data) {
                compName = CompanySystem.data.companyName || "Mikyas Seyahat";
                pkgType = CompanySystem.data.cateringPackage || "standart";
            }
        }

        if (pkgType === 'ekonomik') {
            pkgName = "Sıcak Çay, Su & Kek";
            tipBase = 20;
            costPerPass = 8;
            comfortGain = 3;
        } else if (pkgType === 'vip') {
            pkgName = "Jumbo VIP: Taze Meyve Suyu, Sıcak Sandviç & Dondurma";
            tipBase = 70;
            ratingBonus = 0.2;
            costPerPass = 35;
            comfortGain = 8;
        }

        let tipMultiplier = 1.0;
        let cateringLvl = 1;
        if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
            cateringLvl = CompanySystem.getInstitutionLevel('catering_cargo_hub');
            if (cateringLvl === 2) {
                tipMultiplier = 1.30; // +%30 bahşiş
                ratingBonus *= 1.5;
                costPerPass = Math.round(costPerPass * 0.5); // Kendi mutfağımızda %50 indirimli tedarik
            } else if (cateringLvl >= 3) {
                tipMultiplier = 1.75; // +%75 bahşiş
                ratingBonus *= 2.5;
                costPerPass = 0; // Seviye 3 kendi ikram tesisinde maliyet sıfır
            }
        }

        const totalSupplyCost = isEmployerSponsored ? 0 : (costPerPass * this.passengersOnBoard);
        if (totalSupplyCost > 0) {
            if (typeof CompanySystem !== 'undefined' && CompanySystem.data && typeof CompanySystem.data.companyTreasury === 'number' && CompanySystem.data.companyTreasury >= totalSupplyCost) {
                CompanySystem.data.companyTreasury -= totalSupplyCost;
                if (typeof CompanySystem.recordTransaction === 'function') {
                    CompanySystem.recordTransaction('expense', 'catering', `Araç İçi İkram Maliyeti (${this.passengersOnBoard} Yolcu)`, totalSupplyCost);
                }
                if (typeof CompanySystem.saveData === 'function') CompanySystem.saveData();
            } else if (this.playerBudget >= totalSupplyCost) {
                this.playerBudget -= totalSupplyCost;
            } else {
                const lowFundsMsg = `İkram paketi tedariki için ${totalSupplyCost} ₺ gerekiyor (Mevcut bakiye yetersiz).`;
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(lowFundsMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("💰 " + lowFundsMsg, "warning");
                return;
            }
        }

        this.lastCateringTime = now;
        this.passengerComfort = Math.min(100, (this.passengerComfort || 85) + comfortGain);

        const tipMoney = Math.round((tipBase + (this.passengersOnBoard * 4)) * tipMultiplier);
        this.addMoney(tipMoney, true); // Bahşiş doğrudan kaptana kalır

        if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.boostSatisfaction === 'function') {
            CompanySystem.boostSatisfaction(ratingBonus);
        }

        if (typeof audio !== 'undefined' && typeof audio.playFullRefreshmentService === 'function') {
            audio.playFullRefreshmentService();
        } else if (typeof audio !== 'undefined' && typeof audio.playChime === 'function') {
            audio.playChime();
        }

        const caterAnnouncement = `Ding-dong! Değerli yolcularımız, ${compName} ikram servisimiz başlamıştır. Muavinimiz kolonya ve ${pkgName} ikramı yapmaktadır. Afiyet olsun!`;
        const thankMsg = `Yolcular: 'Eline sağlık muavin bey, çok makbule geçti!' Yolcular kaptana toplam +${tipMoney} ₺ bahşiş bıraktı.`;

        if (typeof audio !== 'undefined' && audio.speakSequence) {
            audio.speakSequence([caterAnnouncement, thankMsg]);
        } else if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak(caterAnnouncement + " " + thankMsg);
        }

        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast(`☕ ${compName || 'Şirket'} İkramı Dağıtıldı! (+${tipMoney || 0} ₺ Bahşiş)`, "success");
        }

        const passFeedback = document.getElementById('passenger-feedback');
        if (passFeedback) {
            passFeedback.innerText = `☕ İkram Servisi: ${pkgName || 'İkram'} dağıtıldı. (+${tipMoney || 0} ₺ Kaptan Bahşişi)`;
            passFeedback.style.color = '#38bdf8';
        }
    },

    // --- OTOGAR PERON HAREKET ANONSU ---
    playTerminalDepartureAnnouncement: function () {
        if (typeof audio !== 'undefined' && audio.playStationChime) {
            audio.playStationChime();
        }
        let compName = "Mikyas Seyahat";
        if (typeof CompanySystem !== 'undefined') {
            const empId = CompanySystem.data && CompanySystem.data.corporateEmployer;
            const empComp = empId ? CompanySystem.getCompanyById(empId) : null;
            if (empComp && empComp.name) compName = empComp.name;
            else if (CompanySystem.data && CompanySystem.data.companyName) compName = CompanySystem.data.companyName;
        }
        const rName = (this.activeRouteData && this.activeRouteData.name) ? this.activeRouteData.name : "Şehirlerarası Sefer";
        const peronNo = (this.activeRouteData && this.activeRouteData.hatNo) ? parseInt(this.activeRouteData.hatNo) || 12 : 12;
        const msg = `Dikkat lütfen! Sayın yolcularımız; ${compName} bünyesinde ${rName} seferini gerçekleştirecek olan otobüsümüz ${peronNo} numaralı perondan hareket etmek üzeredir. Biletli yolcularımızın araçtaki yerlerini almaları rica olunur. ${compName} iyi yolculuklar diler.`;

        if (typeof audio !== 'undefined' && audio.playChime) audio.playChime();
        if (typeof audio !== 'undefined' && audio.speak) {
            setTimeout(() => audio.speak(msg), 400);
        }
        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast(`📢 ${compName}: Peron ${peronNo} Seferi Başlıyor!`, "info");
        }
    },

    addMoney: function (amount, isDirect = false) {
        if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
            return { captainShare: 0, companyShare: 0, companySharePercent: 50, totalFare: 0 };
        }

        if (isDirect) {
            this.playerBudget += amount;
            this.sessionMoney += amount;
            this.saveData();
            if (typeof UI !== 'undefined' && typeof UI.updatePlayerStats === 'function') {
                UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());
            }
            return { captainShare: amount, companyShare: 0, companySharePercent: 0, totalFare: amount };
        }

        // Hasılat Paylaşım Oranını Belirle (Varsayılan %50 Şirkete Aktarılır, %50 Kaptana Kalır - Serbestçe Ayarlanabilir)
        let sharePercent = 50;
        if (typeof CompanySystem !== 'undefined') {
            const empId = CompanySystem.data && CompanySystem.data.corporateEmployer;
            if (empId) {
                const comp = CompanySystem.getCompanyById(empId);
                if (comp && typeof comp.companySharePercent === 'number') {
                    sharePercent = comp.companySharePercent;
                } else if (CompanySystem.data && typeof CompanySystem.data.revenueSharePercent === 'number') {
                    sharePercent = CompanySystem.data.revenueSharePercent;
                }
            } else if (CompanySystem.data && typeof CompanySystem.data.revenueSharePercent === 'number') {
                sharePercent = CompanySystem.data.revenueSharePercent;
            }
        }

        // %50 Şirket Kasasına Aktar, %50 Kaptan Cüzdanında Kalsın
        const companyShare = Math.round(amount * (sharePercent / 100));
        const captainShare = amount - companyShare;

        this.playerBudget += captainShare;
        this.sessionMoney += captainShare;
        this.saveData();

        if (companyShare > 0 && typeof CompanySystem !== 'undefined' && typeof CompanySystem.addCompanyRevenue === 'function') {
            CompanySystem.addCompanyRevenue(companyShare);
        }

        if (typeof UI !== 'undefined' && typeof UI.updatePlayerStats === 'function') {
            UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());
        }

        return {
            captainShare: captainShare,
            companyShare: companyShare,
            companySharePercent: sharePercent,
            totalFare: amount
        };
    },

    deductMoney: function (amount) {
        // EĞİTİM MODU GÜVENCESİ: Eğitim aşamasında oyuncudan ceza kesilmez, insafsız ceza sistemi devre dışıdır
        this.sessionPenalties = 0;
        if (typeof UI !== 'undefined' && UI.showToast) {
            UI.showToast("Eğitim Modu: Trafik cezası uygulanmadı (Muaf).", "info");
        }
        UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());
    },

    setCity: function (cityName) {
        this.currentCity = cityName;
        this.saveData();
    },

    unlockCity: function (cityName) {
        if (!this.unlockedCities.includes(cityName)) {
            this.unlockedCities.push(cityName);
            this.saveData();
        }
    },

    isRouteAccessible: function (routeId) {
        const route = (typeof routesData !== 'undefined' && routesData[routeId]) ? routesData[routeId] : null;
        if (!route) {
            return { allowed: true };
        }
        if (this.playMode === 'free_drive') {
            return { allowed: true };
        }

        const completed = (typeof this.completedTasks === 'number') ? this.completedTasks : 0;
        const currentLic = (typeof this.licenseLevel === 'number') ? this.licenseLevel : 1;

        // 1. Sıralı Görev Kontrolü: Kariyer modunda yalnızca sıradaki aktif görev oynanabilir
        if (typeof route.taskIndex === 'number') {
            if (route.taskIndex < completed) {
                const activeTaskNumber = completed + 1;
                const requestedTaskNumber = route.taskIndex + 1;
                return {
                    allowed: false,
                    reason: `Görev ${requestedTaskNumber} zaten başarıyla tamamlandı. Kariyer modunda önceki görevlere geri dönülemez; sıradaki göreviniz: Görev ${activeTaskNumber}.`
                };
            }
            // Sıradaki görevden ilerideki tüm görevler kilitli ve kapalıdır
            if (route.taskIndex > completed) {
                const activeTaskNumber = completed + 1;
                const requestedTaskNumber = route.taskIndex + 1;
                return {
                    allowed: false,
                    reason: `Mikyas Kaptanlık Akademisi Kuralı: Bir seviye tamamlanmadan diğer seviyelere başlanamaz! Görev ${requestedTaskNumber} henüz kilitli ve kapalıdır. Lütfen önce Görev ${activeTaskNumber}'i başarıyla tamamlayın.`
                };
            }
            // Mevcut aktif görev serbestçe erişilebilir
            return { allowed: true };
        }

        // 2. Ehliyet / Lisans Seviyesi Kontrolü
        if (typeof route.licenseLevel === 'number' && route.licenseLevel > currentLic) {
            return {
                allowed: false,
                reason: `Bu seviye için ${route.licenseLevel}. Seviye ehliyet gereklidir. Mevcut seviyeniz: ${currentLic}. Lütfen önceki seviyeleri tamamlayın.`
            };
        }

        // 3. Şehirlerarası & İlçe Seferleri Koruması (10 Seviye Kuralı)
        const isIntercity = !!route.isIntercity;
        const isDistrict = !!(
            route.isDistrict ||
            route.district === 'İlçeler Arası' ||
            (route.originDistrict && route.destDistrict && route.originDistrict !== route.destDistrict)
        );

        // Şehir içi ve mahalle içi navigasyon seferleri (Süleymanpaşa, Saray, Velimeşe ve tüm iller) serbesttir
        const isIntraCityNav = !!(route.isCity || route.isSuleymanpasaLocked || route.isVelimeseLocked || (route.originDistrict && route.destDistrict && route.originDistrict === route.destDistrict));

        if (!isIntraCityNav && (isIntercity || isDistrict) && !this.hasPassedLevel10()) {
            return {
                allowed: false,
                reason: `Mikyas Kaptanlık Akademisi Kuralı: Şehirlerarası ve ilçe seviyelerine geçebilmek için önce 1. Seviye Şehir İçi Seferlerini (10 Görevi) tamamlamalısınız! Mevcut tamamlanan: ${completed} / 10 görev.`
            };
        }

        return { allowed: true };
    },

    startRoute: function (routeId, isResume = false) {
        // Akademi otomatik onayı
        this.academyCompleted = true;
        try { localStorage.setItem('academyCompleted', 'true'); } catch (e) { }

        // PEDAGOJİK SEVİYE KORUMASI: Bir seviye tamamlanmadan diğer seviyelere başlanamaz!
        const accessCheck = this.isRouteAccessible(routeId);
        if (!accessCheck.allowed) {
            if (typeof audio !== 'undefined' && audio.playWarning) {
                try { audio.playWarning(); } catch (e) { }
            }
            if (typeof audio !== 'undefined' && audio.speak) {
                audio.speak(accessCheck.reason);
            }
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(accessCheck.reason, 'warning');
            }
            if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) {
                audio.updateNvdaLiveRegion(accessCheck.reason);
            }
            return false;
        }

        // VELİMEŞE İLÇE SINIR KORUMASI: Yalnızca aktif bölge hala Velimeşe Sokak Modu ise dışarı çıkış kapalıdır; başka il/ilçe seçilmişse kilit otomatik açılır!
        if (this.isVelimeseLocked) {
            if (this.currentCity !== 'Tekirdağ' || (this.activeDistrict && this.activeDistrict !== 'Velimeşe')) {
                this.isVelimeseLocked = false;
            } else {
                const nextRoute = (typeof routesData !== 'undefined' && routesData[routeId]) || null;
                if (nextRoute && !nextRoute.isVelimeseLocked && nextRoute.district !== 'Velimeşe' && !String(nextRoute.id || '').includes('velimese')) {
                    const lockMsg = "Velimeşe Mahalle İçi Modundasınız. İlçe dışına çıkmak için önce Bölge Seçiminden başka bir ilçe seçiniz.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(lockMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(lockMsg, 'warning');
                    return false;
                }
            }
        }
        this.activeRouteId = routeId;
        this.roadCurvature = 0;

        if (!isResume) {
            this.currentStopIndex = 0;
            this.passengersOnBoard = 0;
            this.terminalAnnouncedForRoute = false;
        }

        this.completedTunnels = [];
        this.completedBridges = [];
        this.activeRealTunnel = null;
        this.activeRealBridge = null;
        this.currentAltitude = 10;
        this.currentSlopePct = 0.0;
        const arriveBusSprite = document.getElementById('bus-sprite');
        if (arriveBusSprite) arriveBusSprite.style.transform = 'translateX(-50%) rotate(0deg)';
        const arriveLaneCont = document.querySelector('.lane-container');
        if (arriveLaneCont) arriveLaneCont.style.transform = 'translateX(-50%) rotateX(60deg) skewX(0deg)';
        if (typeof audio !== 'undefined' && typeof audio.stopTireScreech === 'function') audio.stopTireScreech();
        this.fuelTankCapacity = (typeof this.getFuelCapacity === 'function') ? this.getFuelCapacity() : (this.fuelTankCapacity || 500);
        if (this.currentFuelLiters === undefined || this.currentFuelLiters <= 0) {
            this.currentFuelLiters = this.fuelTankCapacity;
        } else if (this.currentFuelLiters > this.fuelTankCapacity) {
            this.currentFuelLiters = this.fuelTankCapacity;
        }
        this.fuelWarned15 = false;
        this.fuelWarned5 = false;
        this.cleanupPassengerTimersAndState();
        this.totalDrivingSeconds = 0;
        const srcRouteObj = routesData[routeId];
        this.activeRouteData = srcRouteObj
            ? Object.assign({}, srcRouteObj, {
                stops: Array.isArray(srcRouteObj.stops) ? srcRouteObj.stops.map(s => Object.assign({}, s)) : []
            })
            : null;
        this.isTrainingRoute = !!(this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus));

        // AKILLI ÇEVRE VE YOL ZEMİNİ MOTORU: Bölge ve yol yüzeyi tespiti
        if (typeof SmartEnvironmentEngine !== 'undefined') {
            const curCity = (this.activeRouteData && this.activeRouteData.sehir) || this.currentCity || "Tekirdağ";
            const curDist = (this.activeRouteData && this.activeRouteData.ilce) || this.activeDistrict || "";
            const startStopName = (this.activeRouteData && this.activeRouteData.startStop) || "";
            const envType = SmartEnvironmentEngine.detectEnvironment(curCity, curDist, startStopName);
            const surfType = SmartEnvironmentEngine.detectRoadSurface(curDist, startStopName, this.activeRouteData ? this.activeRouteData.name : "");
            SmartEnvironmentEngine.updateAmbience(envType, false);
            SmartEnvironmentEngine.updateSurfaceSound(surfType, 0);
            SmartEnvironmentEngine.kasisDistance = 350; // Başlangıç kasis mesafesi
        }

        // CANLI METEOROLOJİ ENTEGRASYONU: İl ve ilçeye göre anlık uydu verisi çek
        if (typeof LiveWeather !== 'undefined') {
            const routeCity = (this.activeRouteData && this.activeRouteData.sehir) || this.currentCity || "Tekirdağ";
            const routeDistrict = (this.activeRouteData && this.activeRouteData.ilce) || this.activeDistrict || "Süleymanpaşa";
            LiveWeather.fetchWeather(routeCity, routeDistrict).then(data => {
                if (data && typeof LiveWeather.applyToGame === 'function') {
                    LiveWeather.applyToGame(data);
                }
            }).catch(e => console.warn('[Game] LiveWeather fetch hatası:', e));
        }
        this.passengerComfort = 100;
        if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.resetForNewRoute();
        this.stopRequestBellTriggered = false;
        if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.updateHudPlateBadge === 'function') {
            RoleplaySystem.updateHudPlateBadge();
        }
        const isTerminalStart = !this.isTrainingRoute && !!(this.activeRouteData && (this.activeRouteData.isIntercity || this.activeRouteData.isDistrict || /otogar|peron|terminal/i.test(this.activeRouteData.startStop || '')));
        if (this.currentStopIndex === 0 && !isResume && !this.terminalAnnouncedForRoute && isTerminalStart) {
            this.terminalAnnouncedForRoute = true;
            this.playTerminalDepartureAnnouncement();
        }
        this.lastRecordedSpeed = 0;
        this.lastHarshBrakeWarningTime = 0;
        this.isRampDeployed = false;
        this.rampUsedInRoute = false;
        this.rampsUsedCountInRoute = 0;
        this.retarderUsedInRoute = false;
        this.retarderUsesCountInRoute = 0;
        this.totalPassengersBoardedInRoute = 0;
        this.isLuggageOpen = false;
        this.hasLostItemFound = false;
        this.lastFoundLostItem = null;
        this.activePassengerEvent = null;
        this.insufficientBalanceTriggeredAtStop = false;
        this.kindnessBonusCount = 0;
        this.activeRunningPassenger = false;
        this.runningPassengerTriggeredAtStop = false;
        this.runningPassengerTimer = null;
        this.runningPassengerBonusCount = 0;
        this.hasWheelchairPassengerAtStop = false;
        const rampHudInit = document.getElementById('hud-ramp');
        if (rampHudInit) rampHudInit.style.display = 'none';
        const lugHudInit = document.getElementById('hud-luggage');
        if (lugHudInit) lugHudInit.style.display = 'none';
        const ibisTextEl = document.getElementById('hud-ibis-text');
        if (ibisTextEl && this.activeRouteData) {
            const hNo = (this.activeRouteData.hatNo || "26").toUpperCase();
            const sSt = this.activeRouteData.startStop || (this.activeRouteData.stops[0] ? this.activeRouteData.stops[0].name : "MERKEZ");
            const eSt = this.activeRouteData.endStop || (this.activeRouteData.stops[this.activeRouteData.stops.length - 1] ? this.activeRouteData.stops[this.activeRouteData.stops.length - 1].name : "VARIŞ");
            let activeCompName = "MİKYAS TURİZM";
            if (typeof CompanySystem !== 'undefined') {
                const empId = CompanySystem.data && CompanySystem.data.corporateEmployer;
                const empComp = empId ? CompanySystem.getCompanyById(empId) : null;
                if (empComp && empComp.name) activeCompName = empComp.name.toUpperCase();
                else if (CompanySystem.data && CompanySystem.data.companyName) activeCompName = CompanySystem.data.companyName.toUpperCase();
            }
            ibisTextEl.innerText = `👑 ${activeCompName} | [${hNo}] ${sSt} ➔ ${eSt}`;
        }
        const bellHudInit = document.getElementById('hud-stop-request');
        if (bellHudInit) bellHudInit.style.display = 'none';
        const comfortElInit = document.getElementById('hud-comfort-val');
        if (comfortElInit) {
            comfortElInit.innerText = '%100';
            comfortElInit.style.color = '#4ade80';
        }
        if (this.activeRouteData && (this.activeRouteData.isVelimeseLocked || this.activeRouteData.district === 'Velimeşe')) {
            this.isVelimeseLocked = true;
        }

        if (!this.activeRouteData) return;

        const r = this.activeRouteData;
        const startStop = r.startStop || (r.stops[0] ? r.stops[0].name : "Başlangıç Durağı");
        const endStop = r.endStop || (r.stops[r.stops.length - 1] ? r.stops[r.stops.length - 1].name : "Hedef Durak");
        const intermediate = r.intermediateStops || (r.stops.length > 2 ? r.stops.slice(1, -1).map(s => s.name) : []);

        // RESMÎ SEFER SAATİ VE DAKİKLİK ÇİZELGESİ (TIMETABLE HESABI)
        let accumulatedMinutes = this.clockMinutes;
        r.stops.forEach((s, idx) => {
            if (idx === 0) {
                s.scheduledMinutes = accumulatedMinutes;
            } else {
                const distKm = s.gercekMesafeSonraki || (s.distance ? s.distance / 1000 : 1.2);
                const driveTimeMinutes = (distKm / 35) * 60;
                accumulatedMinutes += driveTimeMinutes + 0.8;
                s.scheduledMinutes = accumulatedMinutes;
            }
        });
        this.timingDeviations = [];

        const badgeEl = document.getElementById("hud-line-badge");
        if (badgeEl) {
            if (r.isIntercity) {
                badgeEl.innerText = "🛣️ [ŞEHİRLERARASI] " + r.name;
            } else if (r.hatNo) {
                badgeEl.innerText = "🏙️ [BELEDİYE - HAT " + r.hatNo + "] " + r.name;
            } else {
                badgeEl.innerText = "🏙️ [BELEDİYE] " + r.name;
            }
        }

        const garageTitleEl = document.getElementById("garage-screen-title");
        const routeDescEl = document.getElementById("garage-route-desc");
        const btnGarageBack = document.getElementById("btn-garage-back");

        if (this.playMode === 'career') {
            if (garageTitleEl) garageTitleEl.innerHTML = "🏛️ Merkez Hareket Amirliği & Vardiya Garajı";
            if (routeDescEl) routeDescEl.innerHTML = "<strong>📋 Resmî Sefer Görev Emri ve Araç Tahsis Formu</strong><br><span style=\"color: var(--secondary); font-size: 0.95rem;\">" + startStop + " ➔ " + endStop + " (" + r.stops.length + " Durak)</span>";
            if (btnGarageBack) btnGarageBack.innerText = "⬅️ Ana Menüye Dön (Kayıtlı Kalır)";
        } else {
            if (garageTitleEl) garageTitleEl.innerHTML = "Görev Brifingi ve Sefer Özeti";
            if (routeDescEl) routeDescEl.innerHTML = "<strong>" + r.name + "</strong><br><span style=\"color: var(--secondary); font-size: 0.95rem;\">" + startStop + " ➔ " + endStop + " (" + r.stops.length + " Durak)</span>";
            if (btnGarageBack) btnGarageBack.innerText = "⬅️ Hat ve Sefer Menüsüne Dön";
        }

        const detailsContainer = document.getElementById("garage-mission-details");
        if (detailsContainer) {
            let stopsHtml = r.stops.map((s, idx) => {
                let badge = idx === 0 ? " [KALKIŞ DURAĞI]" : (idx === r.stops.length - 1 ? " [VARIŞ - HEDEF SON DURAK]" : " [ARA DURAK]");
                let color = idx === 0 ? "#38bdf8" : (idx === r.stops.length - 1 ? "#22c55e" : "#f1f5f9");
                return "<li style=\"margin-bottom: 5px; color: " + color + ";\"><strong>" + (idx + 1) + ". Durak:</strong> " + s.name + " <span style=\"font-size: 0.85rem; opacity: 0.85;\">" + badge + "</span></li>";
            }).join("");

            // KADEMELİ VE RESMİ SEFER BRİFİNGİ (Kurumsal İşletme Standartları - 100 Görev Uyumlu)
            const tIdx = (typeof r.taskIndex === 'number') ? r.taskIndex : 0;
            let howToDriveHtml = '';
            let shortcutsNote = '';

            if (tIdx < 2) {
                // Görev 1-2: Boş Araç İntikali ve Durak Hizalama Provası
                howToDriveHtml = [
                    '<div style="background: rgba(34, 197, 94, 0.15); border: 1.5px solid #22c55e; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #22c55e; font-size: 1.1rem;">📋 TEKULAŞ İntikal Talimatı: Boş Araç & Durak Yanaşma Provası</strong><br>',
                    '    <span style="color: #f1f5f9;">İlk iki seferimiz yolcusuz alıştırma intikalidir. Gaz, fren ve direksiyon dinamiklerini test ediniz; durak ceplerine kademeli frenle yanaşarak kaldırıma nizami paralellikte duruş provası yapınız.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Temel Sürüş Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W veya Yukarı Ok:</strong> Gaz pedalı (İvmelenme).</li>',
                    '    <li><strong>S veya Aşağı Ok:</strong> Servis freni (Kademeli duruş).</li>',
                    '    <li><strong>A / D veya Sol / Sağ Ok:</strong> Direksiyon ve şerit takibi.</li>',
                    '    <li><strong>PageUp (Sayfa Yukarı):</strong> Ön kapı kontrolü (Durak yanaşma provası).</li>',
                    '    <li><strong>L Tuşu:</strong> Korna (İkaz sinyali).</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 İşletme Notu: 3. Görevde ilk yolcu binişleri, 5. Görevde Tekirdağ Kart, 7. Görevde Duracak Zili, 9. Görevde Engelli Rampası devreye alınacaktır.</div>';
            } else if (tIdx < 4) {
                // Görev 3-4: İlk Yolcular & Ön Kapı
                howToDriveHtml = [
                    '<div style="background: rgba(56, 189, 248, 0.15); border: 1.5px solid #38bdf8; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #38bdf8; font-size: 1.1rem;">👥 İlk Yolcu Binişi: Ön Kapı (PageUp / Sayfa Yukarı) ve Yolcu Konforu Devrede!</strong><br>',
                    '    <span style="color: #f1f5f9;">Duraklarda bekleyen yolcuları <strong>PageUp (Sayfa Yukarı)</strong> tuşu ile ön kapıyı açarak otobüse buyur ediniz. Sarsıntısız frenleme ile yolcu memnuniyetini yüksek tutunuz.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Sürüş Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W / Yukarı Ok:</strong> Gaz | <strong>S / Aşağı Ok:</strong> Fren | <strong>A / D:</strong> Direksiyon</li>',
                    '    <li><strong>PageUp (Sayfa Yukarı):</strong> Ön Kapı (Yolcu binişleri) | <strong>L:</strong> Korna</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan İpucu: Duraklara yaklaşırken kademeli fren yaparak yolcuların rahat etmesini sağlayın.</div>';
            } else if (tIdx < 6) {
                // Görev 5-6: Tekirdağ Kart (Akbil) Validatörü
                howToDriveHtml = [
                    '<div style="background: rgba(56, 189, 248, 0.15); border: 1.5px solid #38bdf8; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #38bdf8; font-size: 1.1rem;">💳 Elektronik Ücret Toplama: Tekirdağ Kart (Akbil) Devrede!</strong><br>',
                    '    <span style="color: #f1f5f9;">Kapıyı açtığınızda yolcular Tekirdağ Kart okutacak ve validatörden gerçek onay sesleri duyacaksınız. Bilet gelirleri bütçenize eklenecektir.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Sürüş Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W / S / A / D:</strong> Sürüş | <strong>PageUp (Sayfa Yukarı):</strong> Ön Kapı (Kart Okutma) | <strong>L:</strong> Korna</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan Kısayolları: <strong>G</strong> Görev Durumu | <strong>C</strong> Yolcu Konforu | <strong>R</strong> Hız Göstergesi.</div>';
            } else if (tIdx < 8) {
                // Görev 7-8: Akustik Duracak Zili & Arka Kapı (PageDown)
                howToDriveHtml = [
                    '<div style="background: rgba(239, 68, 68, 0.15); border: 1.5px solid #ef4444; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #f87171; font-size: 1.1rem;">🔔 Yolcu İniş Protokolü: Akustik Duracak Zili & Arka Kapı (PageDown / Sayfa Aşağı) Aktif</strong><br>',
                    '    <span style="color: #f1f5f9;">Durağa 200m kala inecek yolcu varsa Duracak zili çalar ve kırmızı ikaz lambası yanar. Durakta durup <strong>PageDown (Sayfa Aşağı)</strong> tuşu ile arka kapıyı açarak yolcuları indirin.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Sürüş ve Kapı Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W:</strong> Gaz | <strong>S:</strong> Fren | <strong>A / D:</strong> Direksiyon | <strong>L:</strong> Korna</li>',
                    '    <li><strong>PageUp (Sayfa Yukarı):</strong> Ön Kapı (Binen yolcular) | <strong>PageDown (Sayfa Aşağı):</strong> Arka Kapı (İnen yolcular)</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan Kısayolları: <strong>G</strong> Görev Durumu | <strong>C</strong> Yolcu Konforu | <strong>R</strong> Hız Göstergesi.</div>';
            } else if (tIdx < 10) {
                // Görev 9-10: Engelli Rampası & Kneeling (U)
                howToDriveHtml = [
                    '<div style="background: rgba(168, 85, 247, 0.15); border: 1.5px solid #c084fc; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #c084fc; font-size: 1.1rem;">♿ Erişilebilirlik Protokolü: Engelli Rampası & Kneeling (U) Aktif</strong><br>',
                    '    <span style="color: #f1f5f9;">Durakta tekerlekli sandalyeli yolcu beklediğinde <strong>U</strong> tuşuna basarak rampayı açın ve otobüsü yana yatırın.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Sürüş ve Sistem Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W / S / A / D:</strong> Sürüş | <strong>PageUp:</strong> Ön Kapı | <strong>PageDown:</strong> Arka Kapı | <strong>U:</strong> Engelli Rampası</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan Kısayolları: <strong>U</strong> Rampa | <strong>C</strong> Konfor | <strong>Z</strong> Sefer Dakikliği.</div>';
            } else if (tIdx < 20) {
                // Görev 11-20 (2. Sınıf Kıyı Kaptanı): Telsiz (T), Silecek (Shift + W), Farlar (F)
                howToDriveHtml = [
                    '<div style="background: rgba(14, 165, 233, 0.15); border: 1.5px solid #38bdf8; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #38bdf8; font-size: 1.1rem;">📻 2. Sınıf Kıyı Kaptanlığı: Canlı Telsiz (T), Silecek (Shift + W) & Far (F)</strong><br>',
                    '    <span style="color: #f1f5f9;">Sefer esnasında <strong>T</strong> tuşu ile TEKULAŞ Merkez Telsizini dinleyebilir, yağışta <strong>Shift + W</strong> ile silecekleri ve gece sürüşünde <strong>F</strong> ile farları açabilirsiniz.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Sürüş ve Kabin Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W / S / A / D:</strong> Sürüş | <strong>PageUp / PageDown:</strong> Kapılar | <strong>U:</strong> Engelli Rampası</li>',
                    '    <li><strong>T:</strong> TEKULAŞ Telsizi | <strong>Shift + W:</strong> Yağmur Silecekleri | <strong>F:</strong> Farlar | <strong>L:</strong> Korna</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan Kısayolları: <strong>T</strong> Telsiz | <strong>Shift + W</strong> Silecek | <strong>F</strong> Farlar | <strong>L</strong> Korna | <strong>H</strong> Araç Sağlık/Yakıt.</div>';
            } else {
                // Görev 21-100: Tam Profesyonel Simülasyon
                howToDriveHtml = [
                    '<div style="background: rgba(234, 179, 8, 0.15); border: 1.5px solid #eab308; padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">',
                    '    <strong style="color: #facc15; font-size: 1.1rem;">⚙️ Profesyonel İşletme Rejimi: Emniyet Kilidi & Pnömatik Hava Basıncı</strong><br>',
                    '    <span style="color: #f1f5f9;">Araç durmadan kapıları açmayın, pnömatik hava basıncını koruyun ve kademeli frenleme ile yolcu konforunu üst düzeyde tutun.</span>',
                    '</div>',
                    '<div style="margin-bottom: 8px; font-weight: bold; color: #facc15; font-size: 1.05rem;">🕹️ Tam Kokpit Kontrolleri:</div>',
                    '<ul style="padding-left: 20px; font-size: 0.95rem; margin-bottom: 10px; line-height: 1.7;">',
                    '    <li><strong>W / S / A / D:</strong> Sürüş | <strong>PageUp / PageDown:</strong> Kapılar | <strong>U:</strong> Rampa | <strong>T:</strong> Telsiz</li>',
                    '    <li><strong>Shift + W:</strong> Yağmur Silecekleri | <strong>F:</strong> Farlar | <strong>L:</strong> Korna | <strong>Z:</strong> Sefer Saati</li>',
                    '</ul>'
                ].join("");
                shortcutsNote = '<div style="font-size: 0.88rem; color: #94a3b8; font-style: italic; background: rgba(0,0,0,0.3); padding: 8px; border-radius: 6px;">💡 Kaptan Kısayolları: <strong>G</strong> Görev | <strong>H</strong> Araç Sağlık/Yakıt | <strong>U</strong> Rampa | <strong>P</strong> Bagaj | <strong>T</strong> Telsiz | <strong>C</strong> Konfor | <strong>Z</strong> Zamanlama.</div>';
            }

            const mission = (typeof CareerMissions !== 'undefined') ? CareerMissions.getMission(r.taskIndex || 0) : null;
            const isFreeDrive = (this.playMode === 'free_drive');

            let orderHtml = '';
            if (isFreeDrive) {
                orderHtml = [
                    '<div style="background: rgba(34, 197, 94, 0.15); border: 1.5px solid #22c55e; padding: 14px 18px; border-radius: 8px; margin-bottom: 14px;">',
                    '    <strong style="color: #4ade80; font-size: 1.15rem;">🛣️ SERBEST SÜRÜŞ VE PRATİK MODU</strong><br>',
                    '    <span style="color: #f1f5f9; line-height: 1.6; display: block; margin-top: 6px;">Bu modda herhangi bir görev kısıtlaması, saat veya süre sınırı, ceza veya kural baskısı yoktur. Kariyerinizde kazandığınız tüm araçları ve güzergâhları serbestçe deneyimleyebilir, sürüş pratiği yapabilirsiniz.</span>',
                    '</div>'
                ].join("");
            } else {
                const dispatcherText = (mission && mission.dispatcherOrder) ? mission.dispatcherOrder : (r.speechBriefing || "");
                const featureText = (mission && mission.featureUnlock) ? mission.featureUnlock : "Standart Hat Seferi";
                const rulesText = (mission && mission.rulesActive) ? mission.rulesActive : "Temel Emniyet Kuralları";

                const curSelectedBus = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function')
                    ? BusFleet.getSelectedBus()
                    : (this.selectedBus || this.activeBus || null);
                const activeBusName = (curSelectedBus && (curSelectedBus.fullName || curSelectedBus.name))
                    ? (curSelectedBus.fullName || curSelectedBus.name)
                    : "Standart Şehir İçi Otobüsü";
                const taskDisplayTitle = (mission && mission.title) ? mission.title : r.name;
                const displayTaskNum = (mission && mission.taskNum) ? mission.taskNum : (tIdx + 1);

                orderHtml = [
                    '<div style="background: rgba(15, 23, 42, 0.95); border: 2px solid #38bdf8; padding: 16px 20px; border-radius: 10px; margin-bottom: 14px; box-shadow: 0 4px 20px rgba(0,0,0,0.4);">',
                    '    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(56,189,248,0.3); padding-bottom: 8px; margin-bottom: 10px;">',
                    '        <span style="color: #38bdf8; font-weight: bold; font-size: 1.1rem; display: flex; align-items: center; gap: 8px;">',
                    '            <span>🎙️</span> <span>MERKEZ HAREKET AMİRLİĞİ RESMÎ SEFER TALİMATI</span>',
                    '        </span>',
                    '        <span style="background: rgba(56,189,248,0.2); color: #7dd3fc; padding: 3px 8px; border-radius: 5px; font-size: 0.85rem; font-weight: bold;">',
                    '            Sicil: ' + displayTaskNum + '. Görev İntikali',
                    '        </span>',
                    '    </div>',
                    '    <div style="color: #94a3b8; font-size: 0.93rem; margin-bottom: 10px;">',
                    '        👤 <strong>Görevli Kaptan:</strong> <span style="color: #f1f5f9; font-weight: bold;">' + this.getLicenseTitle() + '</span> | ',
                    '        🚌 <strong>Tahsis Edilen Otobüs:</strong> <span style="color: #facc15; font-weight: bold;">' + activeBusName + '</span>',
                    '    </div>',
                    '    <p style="color: #f8fafc; font-size: 0.98rem; line-height: 1.7; margin: 0 0 12px 0; border-left: 3px solid #38bdf8; padding-left: 12px; background: rgba(0,0,0,0.25); padding: 8px 12px; border-radius: 0 6px 6px 0;">',
                    '        "' + dispatcherText + '"',
                    '    </p>',
                    '    <div style="display: grid; grid-template-columns: 1fr; gap: 8px; font-size: 0.92rem; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px;">',
                    '        <div style="color: #fde047;"><strong>🚀 Sefer Donanımı / Özellik:</strong> ' + featureText + '</div>',
                    '        <div style="color: #a78bfa;"><strong>⚖️ Sürüş Disiplini:</strong> ' + rulesText + '</div>',
                    '        <div style="color: #4ade80;"><strong>⏱️ Zaman Kısıtlaması:</strong> KESİNLİKLE YOKTUR (Serbest Ritim ve Yolcu Güvenliği Esastır)</div>',
                    '    </div>',
                    '</div>'
                ].join("");
            }

            detailsContainer.innerHTML = [
                '<div style="font-size: 1.15rem; color: #38bdf8; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid rgba(56,189,248,0.3); padding-bottom: 6px;">📋 ' + r.name + '</div>',
                '<div style="background: rgba(56,189,248,0.15); border: 1px solid #38bdf8; color: #38bdf8; padding: 8px 12px; border-radius: 6px; margin-bottom: 12px;">🏙️ <strong>Sefer Türü:</strong> ' + (r.district || Game.activeDistrict || "Tekirdağ") + ' Şehir İçi Belediye Seferi | <strong>Araç:</strong> TEKULAŞ Belediye Otobüsü</div>',
                orderHtml,
                '<div style="margin-bottom: 8px;">📍 <strong>Kalkış (Başlangıç) Durağı:</strong> <span style="color: #38bdf8; font-weight: bold;">' + startStop + '</span></div>',
                '<div style="margin-bottom: 8px;">🏁 <strong>Gidilecek Son Durak (Hedef):</strong> <span style="color: #22c55e; font-weight: bold;">' + endStop + '</span></div>',
                '<div style="margin-bottom: 8px;">🛑 <strong>Durulacak Duraklar Listesi (Sırasıyla):</strong><ol style="margin-left: 20px; margin-top: 6px; margin-bottom: 6px;">' + stopsHtml + '</ol></div>',
                '<div style="margin-bottom: 12px;">📊 <strong>Toplam Durak Sayısı:</strong> ' + r.stops.length + ' Durak</div>',
                '<hr style="border: 0; border-top: 1px solid rgba(255,255,255,0.15); margin: 12px 0;">',
                howToDriveHtml,
                shortcutsNote
            ].join("");
        }

        this.mode = "driver";
        UI.switchScreen("garage-screen");

        // Garaj brifingi otomatik konusmasi kaldirildi (sadece navigasyon sesli)
    },

    resumeFromSave: function () {
        if (!this.savedState) return;

        if (this.savedState.routeId) this.activeRouteId = this.savedState.routeId;
        this.activeRouteData = this.savedState.routeData;
        this.currentStopIndex = this.savedState.stopIndex;
        this.currentDistanceToNext = this.savedState.distance;
        this.currentRoadType = this.savedState.roadType;
        this.passengersOnBoard = (typeof this.savedState.passengersOnBoard === 'number') ? this.savedState.passengersOnBoard : 0;
        if (typeof this.savedState.totalPassengersBoardedInRoute === 'number') {
            this.totalPassengersBoardedInRoute = this.savedState.totalPassengersBoardedInRoute;
        }
        if (typeof window.HumanNpcVoices !== 'undefined') {
            if (this.savedState.npcRoster) window.HumanNpcVoices.roster = JSON.parse(JSON.stringify(this.savedState.npcRoster));
            if (Array.isArray(this.savedState.simulatedPassengers)) window.HumanNpcVoices.simulatedPassengers = JSON.parse(JSON.stringify(this.savedState.simulatedPassengers));
        }
        this.updateHudPassengersDisplay();

        // Temizle
        this.savedState = null;
        const btnResumeEl = document.getElementById('btn-start-game');
        if (btnResumeEl) {
            btnResumeEl.style.display = 'none';
            const lblResume = document.getElementById('btn-start-game-label');
            if (lblResume) lblResume.innerText = "Kaldığın Yerden Devam Et";
        }

        // Sürüş durumunu ayarla
        this.isDriving = true;
        this.speed = 0;
        this.lanePosition = 50;
        this.steeringAngle = 0;
        this.driftVelocity = 0;
        this.targetDriftVelocity = 0;
        this.obstacles = [];
        this.stopAndClearActiveNPCs();
        this.frontDoorOpen = false;
        this.rearDoorOpen = false;
        this.airPressure = 120; // BUG FIX: Sanayiden çıkınca hava tankları fullenir
        this.isEmergencyBrakeLocked = false;
        this.isHandbrakeOn = false;
        const hbHudResume = document.getElementById('hud-handbrake');
        if (hbHudResume) hbHudResume.style.display = 'none';
        this.isLowAirAlarmActive = false;
        this.isHeadlightsOn = false;
        this.isNight = (this.clockMinutes < 360 || this.clockMinutes >= 1080); // Başlangıç saat kontrolü

        // Ambient sesleri ve UI
        audio.playStreetAmbience();

        if (document.getElementById('obstacles-container')) {
            document.getElementById('obstacles-container').innerHTML = '';
        }

        UI.switchScreen('driving-screen');
        audio.stopMenuMusic();
        audio.stopEngine();
        if (typeof audio.speak === 'function') {
            audio.speak("Kaza sonrası aracınız durağa çekildi. Hareket etmek için Boşluk veya M tuşuna basarak motoru çalıştırın.");
        }

        // BUG FIX: Eğer kaza yapmadan önce özel bir hava durumu varsa geri getir
        if (this.weather !== 'sunny' && typeof audio.startWeather === 'function') {
            audio.startWeather(this.weather);
        }

        this.lastFrameTime = performance.now();
        this.nextNavSoundTime = this.lastFrameTime + 10000 + Math.random() * 20000;
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
        this.copilotFirstStopWarned = true;
        this.planNextStop(true); // "true" pass to indicate resume, so it doesn't read the whole start sequence again
    },

    beginDriving: function (restoreMode = false) {
        this.isDriving = true;
        if (!this.busDamage || typeof this.busDamage.health !== 'number' || this.busDamage.health <= 0) {
            this.busDamage = { leftWindow: 0, rightWindow: 0, headlights: 0, wipers: 0, exhaust: 0, suspension: 0, brakes: 0, front: 0, transmission: 0, engine: 0, chassis: 0, health: 100 };
        }
        this.isHeadlightsOn = false; // Farlar başlangıçta kapalı
        this.headlightsUsedInRoute = false;
        this.lostAndFoundCheckingInProgress = false;
        this.pendingFinishAfterLostCheck = false;
        if (this.finalStopDepartTimer) {
            clearTimeout(this.finalStopDepartTimer);
            this.finalStopDepartTimer = null;
        }
        this.kasisDistance = null;
        this.lastRearHitTime = 0;
        this.passengerAngerTimer = 0;
        this.engineRPM = 800;
        this.currentGear = 1;
        this.rampUsedInRoute = false;
        this.retarderUsedInRoute = false;
        this.hasLostItemFound = false;

        // ZAMAN VE HAVA DURUMU SİSTEMİ
        audio.stopWeather(); // Mevcut hava olayını temizle
        this.isNight = (this.clockMinutes < 360 || this.clockMinutes >= 1080); // Gece başlangıcı kontrolü

        // CANLI METEOROLOJİ KONTROLÜ: Gerçek zamanlı uydu verisi varsa simülasyonu uydur
        if (typeof LiveWeather !== 'undefined' && LiveWeather.current) {
            LiveWeather.applyToGame(LiveWeather.current);
        }

        // TEKİRDAĞ İKLİM NORMALLERİ VE ATMOSFERİK SİSTEM (AY İSİMLERİNDEN BAĞIMSIZ)
        if (!this.activeClimateRegime || !this.tekirdagClimate.regimes[this.activeClimateRegime]) {
            const roll = Math.random();
            if (roll < 0.58) this.activeClimateRegime = "iliman";
            else if (roll < 0.85) this.activeClimateRegime = "sicak";
            else this.activeClimateRegime = "yagmurlu";
        }

        const regime = this.tekirdagClimate.regimes[this.activeClimateRegime];
        this.weather = regime.weather;

        // Gün içi astronomik sıcaklık salınımı (05:30 en düşük dip, 14:30 en yüksek tepe)
        const halfRange = (regime.max - regime.min) / 2;
        const midTemp = (regime.max + regime.min) / 2;
        const diurnalCycle = Math.cos(((this.clockMinutes - 870) / 720) * Math.PI);
        let baseTemp = midTemp + (diurnalCycle * halfRange);

        if (this.weather === 'snowy') {
            baseTemp -= 2.0;
            this.rainMmPerHour = 0;
            audio.startWeather('snowy');
        } else if (this.weather === 'rainy') {
            baseTemp -= 1.5;
            this.calculateRainMillimeter(this.clockMinutes);
            audio.startWeather('rainy', this.rainIntensity || 2);
        } else {
            this.rainMmPerHour = 0;
        }

        this.temperature = Math.round(baseTemp);

        // Klima başlangıç değerleri
        this.busTemperature = this.temperature;
        this.isACOn = false;
        this.lastTempCheckTime = performance.now();

        this.sessionMoney = 0;
        this.sessionPenalties = 0;

        this.speed = 0;
        this.lanePosition = 50;
        this.steeringAngle = 0;
        this.driftVelocity = 0;
        this.targetDriftVelocity = 0;
        this.totalDistanceCovered = 0; // 3D Ses koordinat sistemi için
        this.currentLegDistanceCovered = 0;
        this.lastNPCSpawnDistance = 0;
        this.lastRandomKasisDistance = 0;
        this.lastPotholeSpawnDist = 0;
        this.lastTrafficLightDist = 0;
        this.lastRareCrashDistance = 0;
        this.kasisWarned = false;
        this.potholeDistance = null;
        this.potholeWarned = false;
        this.trafficLightDistance = null;
        this.trafficLightWarned = false;
        this.rareCrashActive = false;
        this.rareCrashEventActive = false;
        this.isInsideTunnel = false;
        this.isInsideBridge = false;
        if (!restoreMode) {
            this.currentStopIndex = 0;
            this.passengersOnBoard = 0;
            this.terminalAnnouncedForRoute = false;
        }

        // Pnömatik (Hava) Sistemi Değişkenleri
        if (typeof this.airPressure !== 'number' || this.airPressure <= 0) {
            this.airPressure = 120; // Tam dolu (PSI)
        }
        this.isLowAirAlarmActive = false;
        this.isEmergencyBrakeLocked = false;
        this.isHandbrakeOn = false;
        this.isBrakeKeyDown = false;
        const hbHudStart = document.getElementById('hud-handbrake');
        if (hbHudStart) hbHudStart.style.display = 'none';

        // Sefer Başlatma Başarımları ve İstatistik Kaydı (Tüm iklim, yakıt, otobüs ve rota verileri hazırlandıktan sonra)
        if (!restoreMode && typeof DriverBadges !== 'undefined' && typeof DriverBadges.recordRouteStart === 'function') {
            try { DriverBadges.recordRouteStart(this); } catch (e) { console.warn('[Game] recordRouteStart hatası:', e); }
        }

        this.obstacles = [];
        this.stopAndClearActiveNPCs();
        this.frontDoorOpen = false;
        this.rearDoorOpen = false;
        this.departCountdownTimer = null;
        if (document.getElementById('obstacles-container')) {
            document.getElementById('obstacles-container').innerHTML = '';
        }

        UI.switchScreen('driving-screen');

        audio.stopMenuMusic();
        if (!restoreMode && typeof audio !== 'undefined' && typeof audio.startEngine === 'function') {
            this.engineStarted = true;
            if (!audio.isEngineRunning) {
                audio.startEngine();
            }
        }

        // Zemin Ses Kaynaklarını Haritaya Yerleştir (3D)
        audio.placeAmbientSources(this.activeRouteData, this.licenseLevel);



        this.lastFrameTime = performance.now();
        this.nextNavSoundTime = this.lastFrameTime + 10000 + Math.random() * 20000; // 10-30s sonra ilk ses
        this.nextAmbienceTime = this.lastFrameTime + 5000 + Math.random() * 5000;
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));

        this.planNextStop();
    },

    planNextStop: function (isResume = false) {
        const alreadyInsideApproachZone = Boolean(isResume && typeof this.currentDistanceToNext === 'number' && this.currentDistanceToNext < 95);
        this.stop100mBeepPlayed = alreadyInsideApproachZone;
        this.stopApproachAnnounced = alreadyInsideApproachZone;
        this.departAnnounced = false;
        this.stopRequestBellTriggered = false;
        if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.updateHudPlateBadge === 'function') {
            RoleplaySystem.updateHudPlateBadge();
        }
        const bellHudPlan = document.getElementById('hud-stop-request');
        if (bellHudPlan) bellHudPlan.style.display = 'none';
        this.isRampDeployed = false;
        const rampHudPlan = document.getElementById('hud-ramp');
        if (rampHudPlan) rampHudPlan.style.display = 'none';
        // Her 3 durakta bir tekerlekli sandalye kullanan erişilebilir yolcu durakta bekler (boş eğitim, son durak, yüksek tabanlı uzun yol otobüsü ve rampa kilidi öncesi hariç)
        const isPlanEmpty = !!(this.activeRouteData && (this.activeRouteData.emptyBus || this.activeRouteData.isTraining || this.activeRouteData.passengersAllowed === false));
        const isPlanFinal = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && this.currentStopIndex >= (this.activeRouteData.stops.length - 1));
        this.hasWheelchairPassengerAtStop = (!isPlanEmpty && !isPlanFinal && !this.isCoachVehicle() && this.isCareerFeatureUnlocked('ramp') && this.currentStopIndex > 0 && this.currentStopIndex % 3 === 1);
        this.wheelchairPassengerBoardedAtStop = false;
        this.syncRampButtonUI();
        if (!this.activeRouteData || !Array.isArray(this.activeRouteData.stops)) return;
        if (this.currentStopIndex >= this.activeRouteData.stops.length) {
            this.finishRoute(true);
            return;
        }

        // Rota veya durak başlangıcında pusula istikametini rotanın gerçek coğrafi yönüyle senkronize et
        if (typeof CompassSystem !== 'undefined' && this.activeRouteData) {
            const legDir = CompassSystem.inferRouteDirection(this.activeRouteData);
            if (legDir && this.currentStopIndex === 0) {
                const cardKey = (legDir === "Kuzey") ? "ArrowUp" : (legDir === "Doğu") ? "ArrowRight" : (legDir === "Güney") ? "ArrowDown" : "ArrowLeft";
                const initialCard = CompassSystem.cardinals[cardKey];
                if (initialCard) {
                    CompassSystem.currentDirection = initialCard.name;
                    CompassSystem.currentAngle = initialCard.angle;
                    if (typeof CompassSystem.updateHUD === 'function') {
                        CompassSystem.updateHUD(initialCard);
                    }
                    this.currentCompassDirection = initialCard.name;
                    this.currentCompassAngle = initialCard.angle;
                }
            }
        }

        const nextStop = this.activeRouteData.stops[this.currentStopIndex];

        // ŞEHİR ÖNEMLİ SİMGE NOKTA HAZIRLIĞI (Henüz seslendirmez, durağa varınca okunur)
        if (typeof CityLandmarksEngine !== 'undefined' && nextStop) {
            const effDist = nextStop.district || (this.activeRouteData && (this.activeRouteData.ilce || this.activeRouteData.district)) || this.activeDistrict;
            CityLandmarksEngine.prepareStop(this.currentCity, effDist, nextStop.name);
        }

        // Zemin Akustiğini Ayarla (Dinamik İlçe/Durak Bazlı)
        let stopNameLower = (nextStop.name || "").toLowerCase();

        let isOtoyolArea = stopNameLower.includes("malkara") || stopNameLower.includes("çorlu") ||
            stopNameLower.includes("çerkezköy") || stopNameLower.includes("ergene") ||
            stopNameLower.includes("kınalı") || stopNameLower.includes("otoyol");

        // Otoyol kuralı: Sadece Ehliyet Seviyesi 5 (Şehirlerarası) ve üzeri ise açılır.
        if (isOtoyolArea && this.licenseLevel >= 5) {
            audio.currentTerrain = "otoyol";
        }
        else if (typeof sehirRotalari !== 'undefined' && sehirRotalari[this.currentCity] && sehirRotalari[this.currentCity].terrain) {
            // Şehrin genel terrain'ine dön
            audio.currentTerrain = sehirRotalari[this.currentCity].terrain;
        } else {
            audio.currentTerrain = "asfalt";
        }

        if (this.activeRouteData && this.activeRouteData.isHierarchical) {
            // HİYERARŞİK ULTRA HAFİF HARİTA MOTORU (TEKİRDAĞ GERÇEK MESAFE STANDARDI)
            const nextStop = this.activeRouteData.stops[this.currentStopIndex];
            const prevStop = this.currentStopIndex > 0 ? this.activeRouteData.stops[this.currentStopIndex - 1] : null;
            let stopDistance = prevStop ? (nextStop.pos - prevStop.pos) : (nextStop.pos || 850);

            // Standart şehir içi hat standardı: Şehir içi durak araları minimum 750m - 1100m
            if (stopDistance < 750) {
                stopDistance = 750 + ((this.currentStopIndex * 47) % 250);
            }
            this.currentDistanceToNext = stopDistance;
            this.hierarchicalBeepPlayed = false;
            this.upcomingTurns = [];
            this.roadCurvature = 0;
            const hLane = document.querySelector('.lane-container');
            if (hLane) hLane.style.transform = 'translateX(-50%) rotateX(60deg) skewX(0deg)';

            const nextStopEl = document.getElementById('hud-next-stop');
            if (nextStopEl) {
                const nextStopName = nextStop ? nextStop.name : 'Sıradaki Durak';
                const totalStopsCount = (this.activeRouteData && this.activeRouteData.stops) ? this.activeRouteData.stops.length : 1;
                nextStopEl.innerText = `${nextStopName} (${(this.currentStopIndex || 0) + 1}/${totalStopsCount})`;
            }
            this.currentLegTotalDistance = this.currentDistanceToNext || 850;
            this.currentLegDistanceCovered = 0;
            return;
        }

        // TEKULAŞ İLÇE VE CADDE KİLOMETRE KALİBRASYONU (OSRM öncesi garantili yedek mesafe)
        // Not: currentStopIndex === 0 iken otobüs garajdan ilk kalkış durağına/peronuna yanaşıyor (~850m); gercekMesafeSonraki ise 0. duraktan 1. durağa olan mesafedir!
        const prevStop = this.currentStopIndex > 0 ? this.activeRouteData.stops[this.currentStopIndex - 1] : null;
        let rawDistKm = (this.currentStopIndex === 0)
            ? (nextStop.garajMesafeKm || 0.85)
            : ((prevStop && prevStop.gercekMesafeSonraki) ? prevStop.gercekMesafeSonraki : (nextStop.gercekMesafeSonraki || 0.9));

        let combinedMeta = ((nextStop ? nextStop.name : '') + ' ' + (prevStop ? prevStop.name : '') + ' + ' + (this.activeRouteData.name || '')).toLowerCase();
        let isIntercityCorridor = (this.currentStopIndex > 0) && (combinedMeta.includes("otoyol") || combinedMeta.includes("çevre yolu") || combinedMeta.includes("malkara") || combinedMeta.includes("saray") || combinedMeta.includes("kınalı") || (this.activeRouteData && (this.activeRouteData.isIntercity || this.activeRouteData.isDistrict)));
        let isBoulevardCampus = combinedMeta.includes("üniversite") || combinedMeta.includes("kampüs") || combinedMeta.includes("sanayi") || combinedMeta.includes("hastane") || combinedMeta.includes("sahil") || combinedMeta.includes("bulvar");

        let calibratedMeters = rawDistKm * 1000;
        if (isIntercityCorridor) {
            if (calibratedMeters < 2400) calibratedMeters = 2400 + ((this.currentStopIndex * 157) % 1800);
        } else if (isBoulevardCampus) {
            if (calibratedMeters < 1300) calibratedMeters = 1300 + ((this.currentStopIndex * 93) % 800);
        } else {
            if (calibratedMeters < 850) calibratedMeters = 850 + ((this.currentStopIndex * 67) % 500);
        }

        let fallbackDistance = Math.round(calibratedMeters);

        if (!isResume) {
            // Önceki duraktan kalan bekleyen OSRM isteğini ve eski virajları tamamen sıfırla (yollar üst üste binmesin!)
            if (this._osrmAbortController) {
                try { this._osrmAbortController.abort(); } catch (e) { }
                this._osrmAbortController = null;
            }
            this.upcomingTurns = [];
            this.roadCurvature = 0;
            const initLaneCont = document.querySelector('.lane-container');
            if (initLaneCont) initLaneCont.style.transform = 'translateX(-50%) rotateX(60deg) skewX(0deg)';
            const initBusSpr = document.getElementById('bus-sprite');
            if (initBusSpr) initBusSpr.style.transform = 'translateX(-50%) rotate(0deg)';

            this.currentDistanceToNext = fallbackDistance;
            this.currentLegTotalDistance = this.currentDistanceToNext || 1000;
            this.currentLegDistanceCovered = 0;
            this.routeBumps = [];
            this.isFetchingRoute = true;

            // OSRM HESAPLAMASI (Arka planda sessizce çalışır, sürücüyü gereksiz sesle bölmez)
            const wasDriving = this.isDriving;

            let lat1, lon1, lat2, lon2;
            if (this.currentStopIndex === 0) {
                lat2 = nextStop.lat; lon2 = nextStop.lon;
                lat1 = lat2 - 0.01; lon1 = lon2 - 0.01; // Garajı durağa çok yakın varsayıyoruz
            } else {
                lat1 = prevStop.lat; lon1 = prevStop.lon;
                lat2 = nextStop.lat; lon2 = nextStop.lon;
            }

            if (!lat1 || !lon1 || !lat2 || !lon2 || isNaN(lat1) || isNaN(lon1) || isNaN(lat2) || isNaN(lon2)) {
                this.currentDistanceToNext = fallbackDistance;
                this.isFetchingRoute = false;
            } else {
                const requestRouteId = this.activeRouteId;
                const requestStopIndex = this.currentStopIndex;
                const osrmController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
                this._osrmAbortController = osrmController;
                const osrmTimeoutId = osrmController ? setTimeout(() => {
                    try { osrmController.abort(); } catch (e) { }
                }, 3500) : null;

                fetch(`https://router.project-osrm.org/route/v1/driving/${lon1},${lat1};${lon2},${lat2}?overview=full&geometries=geojson`, osrmController ? { signal: osrmController.signal } : undefined)
                    .then(res => res.json())
                    .then(data => {
                        if (this.activeRouteId !== requestRouteId || this.currentStopIndex !== requestStopIndex) return;
                        if (data && data.routes && data.routes.length > 0) {
                            const route = data.routes[0];
                            let routeDist = route.distance;
                            if (routeDist < 850) routeDist = fallbackDistance;
                            const alreadyCovered = Math.max(0, this.currentLegDistanceCovered || 0);
                            const activeTurnWaiting = Array.isArray(this.upcomingTurns) && this.upcomingTurns.some(t => t && t.state === "waiting");

                            // Kasis Eşleştirme (Polyline ve OSM verisi ile)
                            const coords = route.geometry.coordinates; // [[lon, lat], [lon, lat]]
                            let accumulatedDistance = 0;
                            const cityBumps = (typeof window.cityBumps !== 'undefined') ? window.cityBumps[this.currentCity] : [];

                            if (cityBumps && cityBumps.length > 0) {
                                for (let i = 0; i < coords.length - 1; i++) {
                                    let c1 = coords[i]; let c2 = coords[i + 1];
                                    let d = typeof calculateDistance === 'function' ? calculateDistance(c1[1], c1[0], c2[1], c2[0]) * 1000 : 50;
                                    accumulatedDistance += d;
                                    cityBumps.forEach(bump => {
                                        let distToBump = typeof calculateDistance === 'function' ? calculateDistance(bump.lat, bump.lon, c2[1], c2[0]) * 1000 : 100;
                                        if (distToBump < 50) {
                                            if (!this.routeBumps.find(b => b.lat === bump.lat && b.lon === bump.lon)) {
                                                this.routeBumps.push({ lat: bump.lat, lon: bump.lon, distance: accumulatedDistance, passed: false });
                                            }
                                        }
                                    });
                                }
                            }

                            // Yalnızca araç etaba henüz yeni başlamışsa (< 65m) mesafe ve virajları güncelle;
                            // sürüş ortasında yolu veya aktif virajı asla değiştirme!
                            if (alreadyCovered < 65 && !activeTurnWaiting) {
                                this.currentLegTotalDistance = routeDist;
                                this.currentDistanceToNext = Math.max(250, routeDist - alreadyCovered);

                                if (typeof TurkeyCurvesEngine !== 'undefined') {
                                    const realCurves = TurkeyCurvesEngine.extractCurvesFromCoordinates(coords, routeDist, {
                                        city: this.currentCity,
                                        routeData: this.activeRouteData,
                                        currentStop: nextStop,
                                        prevStop: prevStop,
                                        stopIndex: this.currentStopIndex
                                    });
                                    if (Array.isArray(realCurves)) {
                                        const maxAllowedDist = this.currentDistanceToNext - 120;
                                        this.upcomingTurns = realCurves.filter(c => c && typeof c.distance === 'number' && c.distance > 160 && c.distance < maxAllowedDist);
                                    }
                                }
                            }
                        } else if (!this.currentDistanceToNext || this.currentDistanceToNext <= 0 || isNaN(this.currentDistanceToNext)) {
                            this.currentDistanceToNext = fallbackDistance;
                        }
                    })
                    .catch(err => {
                        if (this.activeRouteId !== requestRouteId || this.currentStopIndex !== requestStopIndex) return;
                        console.warn("OSRM yedek rotaya geçildi:", err && err.name ? err.name : err);
                        if (!this.currentDistanceToNext || this.currentDistanceToNext <= 0 || isNaN(this.currentDistanceToNext)) {
                            this.currentDistanceToNext = fallbackDistance;
                        }
                        if (typeof UI !== 'undefined') UI.showToast("OSRM bağlantısı koptu, yapay rotaya dönüldü.", "warning");
                    })
                    .finally(() => {
                        if (osrmTimeoutId) clearTimeout(osrmTimeoutId);
                        if (!osrmController || this._osrmAbortController === osrmController) {
                            this.isFetchingRoute = false;
                            this._osrmAbortController = null;
                        }
                        if (this.currentDistanceToNext <= 0 || isNaN(this.currentDistanceToNext)) {
                            this.currentDistanceToNext = fallbackDistance || 1000;
                        }
                    });
            }
        } else {
            this.routeBumps = this.savedState && this.savedState.routeBumps ? this.savedState.routeBumps : [];
            if (!this.currentDistanceToNext || this.currentDistanceToNext <= 0 || isNaN(this.currentDistanceToNext)) {
                this.currentDistanceToNext = fallbackDistance;
            }
        }

        this.currentLegTotalDistance = this.currentDistanceToNext || 1000;
        this.currentLegDistanceCovered = 0;

        // Gerçek Karayolu Tünel ve Köprü Kontrolü (Sadece rota koridorunda varsa)
        if (typeof TurkeyGeographyEngine !== 'undefined') {
            const rName = this.activeRouteData ? (this.activeRouteData.name || "") : "";
            const fromStopName = prevStop ? prevStop.name : "";
            const toStopName = nextStop ? nextStop.name : "";

            const realTun = TurkeyGeographyEngine.getTunnelForRoute(this.currentCity, rName, fromStopName, toStopName);
            if (realTun && (!this.completedTunnels || !this.completedTunnels.includes(realTun.id))) {
                this.activeRealTunnel = realTun;
                this.tunnelDistance = Math.max(300, Math.round(this.currentDistanceToNext * 0.4));
            } else {
                this.activeRealTunnel = null;
                this.tunnelDistance = null;
            }

            const realBrd = TurkeyGeographyEngine.getBridgeForRoute(this.currentCity, rName, fromStopName, toStopName);
            if (realBrd && (!this.completedBridges || !this.completedBridges.includes(realBrd.id))) {
                this.activeRealBridge = realBrd;
                this.bridgeDistance = Math.max(250, Math.round(this.currentDistanceToNext * 0.3));
            } else {
                this.activeRealBridge = null;
                this.bridgeDistance = null;
            }
        }

        // --- TÜRKİYE KARAYOLLARI GERÇEK VİRAJ VE DAĞ GEÇİTLERİ SİSTEMİ (TEKİL VE ÇAKIŞMASIZ) ---
        if (!isResume || !Array.isArray(this.upcomingTurns)) {
            if (typeof TurkeyCurvesEngine !== 'undefined') {
                if (this.activeRouteData && this.activeRouteData.stops && this.activeRouteData.stops.length >= 3) {
                    this.upcomingTurns = TurkeyCurvesEngine.extractCurvesFromStopCoordinates(this.activeRouteData.stops, this.currentDistanceToNext, {
                        city: this.currentCity,
                        routeData: this.activeRouteData,
                        currentStop: nextStop,
                        prevStop: prevStop,
                        stopIndex: this.currentStopIndex
                    });
                } else {
                    this.upcomingTurns = TurkeyCurvesEngine.getCurvatureForCorridor(this.currentCity, this.activeRouteData, this.currentDistanceToNext, {
                        currentStop: nextStop,
                        prevStop: prevStop,
                        stopIndex: this.currentStopIndex
                    });
                }
            } else {
                this.upcomingTurns = [];
                if (this.currentDistanceToNext >= 1100) {
                    const turnDist = Math.round(this.currentDistanceToNext * 0.45);
                    this.upcomingTurns.push({
                        distance: turnDist,
                        direction: (this.currentStopIndex % 2 === 0) ? "hafif sağa" : "hafif sola",
                        requiredProgress: 70,
                        isSpecial: false,
                        currentProgress: 0,
                        milestones: [300, 0],
                        state: "approaching",
                        lastWarningTime: 0
                    });
                }
            }
        }

        if (!Array.isArray(this.upcomingTurns)) {
            this.upcomingTurns = [];
        }
        // Geçersiz veya durağa aşırı yakın virajları temizle ve büyükten küçüğe sırala
        this.upcomingTurns = this.upcomingTurns.filter(t => t && typeof t.distance === 'number' && !isNaN(t.distance) && t.distance > 140 && t.distance < (this.currentDistanceToNext - 100));
        this.upcomingTurns.sort((a, b) => b.distance - a.distance);

        const hudNextStopEl = document.getElementById('hud-next-stop');
        if (hudNextStopEl) {
            const nextStopName = nextStop ? nextStop.name : 'Sıradaki Durak';
            const totalStopsCount = (this.activeRouteData && this.activeRouteData.stops) ? this.activeRouteData.stops.length : 1;
            hudNextStopEl.innerText = `${nextStopName} (${(this.currentStopIndex || 0) + 1}/${totalStopsCount})`;
        }
        const activeBusObj = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
        this.updateHudPassengersDisplay();

        this.currentRoadType = nextStop.yolTipi || "Asfalt Cadde";
        this.upcomingIntersection = nextStop.kavsakVar || false;
        this.intersectionAnnounced = false;

        // Azami hız: Seçili otobüsün gerçek fabrika son süratine izin ver (yapay 50/90 kilidi kaldırıldı)
        const busMaxSpd = (activeBusObj && typeof activeBusObj.maxSpeed === 'number') ? activeBusObj.maxSpeed : 120;
        if (this.currentRoadType === "Toprak Yol" || this.currentRoadType === "Kumlu Yol" || this.currentRoadType === "Çimenli Yol") {
            this.maxSpeed = Math.min(80, busMaxSpd);
        } else {
            this.maxSpeed = Math.max(115, busMaxSpd);
        }

        // FİZİKSEL GÖRÜŞ CEZASI (Visibility Penalty) - KÖR OYUNCULAR İÇİN KALDIRILDI
        // Oyuncular ekranı görmediği için farların kapalı olması sebebiyle hızlarının 20'ye düşmesini "bug" sanıyor.
        this.hasPoorVisibility = false;

        // NOT: Kalkış anonsu durakta hareketsizken lafın kesilmesini önlemek amacıyla,
        // araç hareket edip 6 km/s hıza ulaştığında akıllı anons sistemi (FAZ 1) tarafından gerçekçi okunur.
    },

    calculateCrashOutcome: function (damageAmount, groupTier = 1) {
        // PARÇA SAĞLAMLIK GRUPLARINA GÖRE KİNETİK ENERJİ VE HASAR EŞİK FORMÜLÜ
        // 1. Grup (Hassas Cam/Far/Silecek): Çatlama >= 12, Kırılma >= 25 (1.0x Dayanım)
        // 2. Grup (Orta Alt Takım/Körük/Egzoz/Fren): Orta >= 22, Ağır >= 42 (1.75x Dayanım)
        // 3. Grup (Yüksek Gövde/Tampon/Şanzıman): Orta >= 32, Ağır >= 58 (2.6x Dayanım)
        // 4. Grup (Ultra Sağlam Zırhlı Motor/Şasi): Orta >= 48, Ağır >= 80 (4.0x Dayanım)
        const curBus = (typeof BusFleet !== 'undefined' && BusFleet.getSelectedBus) ? BusFleet.getSelectedBus() : null;
        const chassisShield = (curBus && curBus.chassisRigidity) ? (0.85 + ((curBus.chassisRigidity - 70) / 100)) : 1.0;

        let crackLimit = 12 * chassisShield;
        let breakLimit = 25 * chassisShield;
        if (groupTier === 2) {
            crackLimit = 22 * chassisShield;
            breakLimit = 42 * chassisShield;
        } else if (groupTier === 3) {
            crackLimit = 32 * chassisShield;
            breakLimit = 58 * chassisShield;
        } else if (groupTier >= 4) {
            crackLimit = 48 * chassisShield;
            breakLimit = 80 * chassisShield;
        }

        if (damageAmount >= breakLimit) {
            return 2; // Ağır darbe eşiği: Parça tamamen kırılır / ağır hasar alır
        } else if (damageAmount >= crackLimit) {
            return 1; // Orta darbe eşiği: Parça çatlar / orta hasar alır
        }
        return 0; // Parçanın sağlamlık grubu darbeyi başarıyla karşıladı
    },


    // =========================================================================
    // KARAYOLU GERÇEKÇİ UNSURLAR DÖNGÜSÜ (TÜNELLER, KÖPRÜLER, ÇUKURLAR, IŞIKLAR, NADİR KAZA)
    // =========================================================================
    updateRoadEnvironment(deltaTime, currentTime) {
        if (!this.isDriving) return;
        const traveled = (this.speed > 0) ? ((this.speed / 3.6) * deltaTime * 2.8) : 0; // Gerçek sürat ölçeğiyle senkron mesafe akışı
        const totalDist = this.totalDistanceCovered || 0;

        // KIRMIZI IŞIK SAYAÇ DÜZELTMESİ: Oyuncu kırmızı ışıkta kurala uyup durduğunda (speed === 0) da sayaç akmalı ve yeşile dönmeli!
        if (this.speed <= 0) {
            if (this.trafficLightDistance !== null) {
                this.trafficLightTimer -= deltaTime;
                if (this.trafficLightDistance > 0 && this.trafficLightDistance <= 75 && this.trafficLightState === 'red') {
                    if (!this.lastTrafficLightBeep || currentTime - this.lastTrafficLightBeep > 1400) {
                        this.lastTrafficLightBeep = currentTime;
                        if (typeof audio !== 'undefined' && audio.playTrafficLightTone) {
                            audio.playTrafficLightTone('red');
                        }
                    }
                }
                if (this.trafficLightTimer <= 0 && this.trafficLightState === 'red') {
                    this.trafficLightState = 'green';
                    if (typeof audio !== 'undefined') {
                        if (audio.playTrafficLightTone) audio.playTrafficLightTone('green');
                        if (audio.speakNavigation) audio.speakNavigation("Yeşil yandı.");
                    }
                }
            }
            return;
        }

        // 1. TÜRKİYE KARAYOLLARI RESMÎ TÜNEL GEÇİŞLERİ (SADECE GERÇEK KORİDORDA VARSA)
        if (this.tunnelDistance !== null && !this.isInsideTunnel) {
            this.tunnelDistance -= traveled;
            if (this.tunnelDistance <= 0) {
                this.isInsideTunnel = true;
                this.tunnelDistance = null;
                const tunnelData = this.activeRealTunnel;
                const tunnelLen = tunnelData ? tunnelData.length : 1200;
                const tunnelName = tunnelData ? tunnelData.name : "Karayolu Tüneli";
                this.tunnelLengthRemaining = tunnelLen;

                if (typeof audio !== 'undefined') {
                    if (audio.setTunnelMode) audio.setTunnelMode(true);
                    if (audio.speakNavigation) audio.speakNavigation(`${tunnelName}, ${tunnelLen} metre.`);
                }
                if (typeof UI !== 'undefined' && UI.showToast) {
                    UI.showToast(`🚇 ${tunnelName || 'Tünel'} (${tunnelLen || 0} m)`, "info");
                }
            }
        } else if (this.isInsideTunnel) {
            this.tunnelLengthRemaining -= traveled;
            if (this.tunnelLengthRemaining <= 0) {
                this.isInsideTunnel = false;
                if (this.activeRealTunnel) {
                    if (!this.completedTunnels) this.completedTunnels = [];
                    this.completedTunnels.push(this.activeRealTunnel.id);
                    this.activeRealTunnel = null;
                }
                if (typeof audio !== 'undefined') {
                    if (audio.setTunnelMode) audio.setTunnelMode(false);
                    if (audio.speakNavigation) audio.speakNavigation("Tünelden çıkıldı.");
                }
            }
        }

        // 2. TÜRKİYE KARAYOLLARI RESMÎ ASMA KÖPRÜ VE VİYADÜK GEÇİŞLERİ (SADECE GERÇEK KORİDORDA VARSA)
        if (this.bridgeDistance !== null && !this.isInsideBridge) {
            this.bridgeDistance -= traveled;
            if (this.bridgeDistance <= 0) {
                this.isInsideBridge = true;
                this.bridgeDistance = null;
                const bridgeData = this.activeRealBridge;
                const bridgeLen = bridgeData ? bridgeData.length : 1000;
                const bridgeName = bridgeData ? bridgeData.name : "Karayolu Viyadüğü";
                this.bridgeLengthRemaining = bridgeLen;
                this.bridgeJointTraveled = 0;

                if (typeof audio !== 'undefined' && audio.speakNavigation) {
                    audio.speakNavigation(`${bridgeName}, ${bridgeLen} metre.`);
                }
                if (typeof UI !== 'undefined' && UI.showToast) {
                    UI.showToast(`🌉 ${bridgeName || 'Köprü'} (${bridgeLen || 0} m)`, "info");
                }
            }
        } else if (this.isInsideBridge) {
            this.bridgeLengthRemaining -= traveled;
            this.bridgeJointTraveled += traveled;
            if (this.bridgeJointTraveled >= 35) {
                this.bridgeJointTraveled = 0;
                if (typeof audio !== 'undefined' && audio.playBridgeJoint) {
                    audio.playBridgeJoint(this.speed);
                }
            }
            const windStrength = (this.activeRealBridge && this.activeRealBridge.crosswindIntensity) ? this.activeRealBridge.crosswindIntensity : 2.5;
            this.driftVelocity += (Math.sin(totalDist / 45) * windStrength) * deltaTime;

            if (this.bridgeLengthRemaining <= 0) {
                this.isInsideBridge = false;
                if (this.activeRealBridge) {
                    if (!this.completedBridges) this.completedBridges = [];
                    this.completedBridges.push(this.activeRealBridge.id);
                    this.activeRealBridge = null;
                }
                if (typeof audio !== 'undefined' && audio.speakNavigation) {
                    audio.speakNavigation("Köprü geçildi.");
                }
            }
        }

        // 3. ASFALT ÇUKURLARI (Her 2.5 - 3.5 km'de bir)
        if (this.potholeDistance === null && (totalDist - this.lastPotholeSpawnDist >= 2800)) {
            this.lastPotholeSpawnDist = totalDist;
            this.potholeDistance = 90; // 90 metre ileride çukur
            this.potholeSide = (Math.random() > 0.5) ? 'right' : 'left';
            this.potholeWarned = false;
        }
        if (this.potholeDistance !== null) {
            this.potholeDistance -= traveled;
            if (this.potholeDistance <= 70 && !this.potholeWarned) {
                this.potholeWarned = true;
                const yon = (this.potholeSide === 'right') ? "sağda" : "solda";
                if (typeof audio !== 'undefined' && audio.speakNavigation) {
                    audio.speakNavigation(`70 metre ileride ${yon} çukur var.`);
                }
            }
            if (this.potholeDistance <= 0) {
                // Çukurun denk geldiği şerit: Sağdaysa 65-85, Soldaysa 15-35
                let hitPothole = false;
                if (this.potholeSide === 'right' && this.lanePosition > 58) hitPothole = true;
                if (this.potholeSide === 'left' && this.lanePosition < 42) hitPothole = true;

                if (hitPothole) {
                    if (typeof audio !== 'undefined' && audio.playPotholeThump) {
                        audio.playPotholeThump(this.potholeSide, this.speed);
                    }
                    if (this.speed > 35) {
                        const currentBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
                        const susp = (currentBus && currentBus.suspensionComfort) ? currentBus.suspensionComfort : 70;
                        const rigidity = (currentBus && currentBus.chassisRigidity) ? currentBus.chassisRigidity : 75;
                        // 2. Grup (Havalı Süspansiyon Körükleri) çukura sert girildiğinde yıpranır
                        if (this.speed > 45 && this.busDamage) {
                            const rawSuspWear = (this.speed - 40) * 0.35;
                            const group2Shield = 1.75 * (rigidity / 75);
                            const netSuspWear = Math.max(2, Math.round(rawSuspWear / group2Shield));
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + netSuspWear);
                        }
                        // Süspansiyon körüğü hasarlıysa darbe sönümleme azalır
                        const suspHealthFactor = this.busDamage ? Math.max(0.5, 1.0 - ((this.busDamage.suspension || 0) * 0.005)) : 1.0;
                        // Bağımsız havalı körük sönümleme: Setra/Travego'da konfor kaybı 6 puandan 2.2 puana iner
                        const comfortDeduction = Math.max(1.8, (6.0 / suspHealthFactor) * (1.0 - (((susp - 55) / 45) * 0.65)));
                        this.passengerComfort = Math.max(20, (this.passengerComfort || 90) - comfortDeduction);
                        if (typeof audio !== 'undefined' && audio.speak) {
                            if (susp >= 90 && (!this.busDamage || (this.busDamage.suspension || 0) < 30)) {
                                audio.speak("Çukurdan geçtik, havalı süspansiyon körükleri darbeyi yumuşakça sönümledi.");
                            } else {
                                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRoughDriving('pothole', this.passengersOnBoard))) {
                                    audio.speak("Çukura sert girdik! Süspansiyon körükleri zorlandı ve yolcular sarsıldı.");
                                } else if (typeof audio.updateNvdaLiveRegion === 'function') {
                                    audio.updateNvdaLiveRegion("Çukura sert girdik! Yolcular sarsıldı.");
                                }
                            }
                        }
                    }
                } else {
                    if (typeof audio !== 'undefined' && audio.speak) {
                        audio.speak("Çukurdan temiz kaçtınız kaptan, elinize sağlık.");
                    }
                }
                this.potholeDistance = null;
            }
        }

        // 4. TRAFİK IŞIKLARI (Kavşaklarda veya her ~3.5 km'de bir)
        if (this.trafficLightDistance === null && (totalDist - this.lastTrafficLightDist >= 3600)) {
            this.lastTrafficLightDist = totalDist;
            this.trafficLightDistance = 140; // 140 metre ileride ışık
            this.trafficLightState = 'red';
            this.trafficLightTimer = 16.0; // 16 saniye kırmızı
            this.trafficLightWarned = false;
        }
        if (this.trafficLightDistance !== null) {
            this.trafficLightDistance -= traveled;
            this.trafficLightTimer -= deltaTime;

            if (this.trafficLightDistance <= 110 && !this.trafficLightWarned) {
                this.trafficLightWarned = true;
                if (typeof audio !== 'undefined' && audio.speakNavigation) {
                    audio.speakNavigation("İleride kırmızı ışık var.");
                }
            }

            // Kırmızı ışık akustik sinyalizasyonu (Yakındayken her 1.5 saniyede bir bip)
            if (this.trafficLightDistance > 0 && this.trafficLightDistance <= 75 && this.trafficLightState === 'red') {
                if (!this.lastTrafficLightBeep || currentTime - this.lastTrafficLightBeep > 1400) {
                    this.lastTrafficLightBeep = currentTime;
                    if (typeof audio !== 'undefined' && audio.playTrafficLightTone) {
                        audio.playTrafficLightTone('red');
                    }
                }
            }

            // Duraklama veya Kırmızı Işık Zamanlaması
            if (this.trafficLightTimer <= 0 && this.trafficLightState === 'red') {
                this.trafficLightState = 'green';
                if (typeof audio !== 'undefined') {
                    if (audio.playTrafficLightTone) audio.playTrafficLightTone('green');
                    if (audio.speakNavigation) audio.speakNavigation("Yeşil yandı.");
                }
            }

            // Işıktan Geçiş Kontrolü
            if (this.trafficLightDistance <= 0) {
                if (this.trafficLightState === 'red' && this.speed > 15) {
                    // Kırmızıda geçildi
                    this.playerBudget = Math.max(0, (this.playerBudget || 0) - 150);
                    this.sessionPenalties = (this.sessionPenalties || 0) + 150;
                    this.passengerComfort = Math.max(20, (this.passengerComfort || 90) - 15);
                    this.saveData();
                    if (typeof UI !== 'undefined' && UI.updatePlayerStats) {
                        UI.updatePlayerStats(this.licenseLevel, this.completedTasks, this.playerBudget, this.getLicenseTitle());
                    }
                    if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRedLightViolation())) {
                        if (typeof audio !== 'undefined' && audio.speak) {
                            audio.speak("Kırmızı ışık cezası: 150 lira.");
                        }
                    }
                }
                this.trafficLightDistance = null;
            }
        }

        // 5. NADİR NPC KAZA OLAYI (Her 18 - 25 km'de bir, son derece nadir)
        if (!this.rareCrashActive && (totalDist - this.lastRareCrashDistance >= 19000)) {
            this.lastRareCrashDistance = totalDist;
            this.rareCrashActive = true;
            setTimeout(() => {
                if (!this.isDriving) { this.rareCrashActive = false; return; }
                if (typeof audio !== 'undefined') {
                    if (audio.playTireScreech) audio.playTireScreech(0.6);
                    setTimeout(() => {
                        if (audio.stopTireScreech) audio.stopTireScreech();
                        if (audio.playDistantCrash) audio.playDistantCrash(0.4);
                        if (audio.speakNavigation) audio.speakNavigation("İleride yol kenarında kaza var, orta şeritten geçin.");
                    }, 900);
                }
                setTimeout(() => {
                    this.rareCrashActive = false;
                }, 8000);
            }, 1000);
        }
    },

    gameLoop: function (currentTime) {
        if (!this.isDriving) return;
        try {
            let deltaTime = (currentTime - this.lastFrameTime) / 1000;
            this.lastFrameTime = currentTime;
            // KRİTİK ÇÖKME VE DONMA KALKANI: Sekme arka planda kalsa bile fiziğin patlamasını engeller
            if (deltaTime > 0.1) deltaTime = 0.1;
            if (typeof window.HumanNpcVoices !== 'undefined') {
                window.HumanNpcVoices.checkSmartCabinReminders(this, deltaTime);
            }

            // --- ZAMANIN AKIŞI (1:4 Senkronize Simülasyon Ölçeği) ---
            // 1 gerçek dakika = 4 oyun dakikası. 2 saatlik gerçek oynanış = Tam 8 saatlik resmi şoför vardiyası!
            // Durakta yolcu binerken de zaman akar; mesafe ile zaman kuruşu kuruşuna kilitlidir.
            const timeScale = 1.0; // 1:1 Gerçek Zamanlı Dakika ve Saniye
            this.clockMinutes += (deltaTime / 60) * timeScale;
            this.totalDrivingSeconds = (this.totalDrivingSeconds || 0) + deltaTime;
            if (this.clockMinutes >= 1440) {
                this.clockMinutes = this.clockMinutes % 1440;
                // Gece 00:00 saat sıfırlanması: Hoş geldin takvimi kontrolü
                const welcomeCalObj = (typeof WelcomeCalendar !== 'undefined') ? WelcomeCalendar : ((typeof window !== 'undefined' && window.WelcomeCalendar) ? window.WelcomeCalendar : null);
                if (welcomeCalObj && typeof welcomeCalObj.checkMidnightReset === 'function') {
                    welcomeCalObj.checkMidnightReset();
                }
            } else {
                this.clockMinutes = this.clockMinutes % 1440;
            }

            let wasNight = this.isNight;
            this.isNight = (this.clockMinutes < 360 || this.clockMinutes >= 1080);

            // BUG FIX 4: Gündüz/Gece değişimi anında far uyarısı ve ambiyans değişikliği
            if (wasNight !== this.isNight) {
                // Zaman degisim konusmasi kaldirildi
            }

            // DİNAMİK HAVA DURUMU VE SICAKLIK (YÜZDELİK ŞANSLAR KALDIRILDI - FORMÜLE BAĞLI GÜN DÖNGÜSÜ)
            if (!this.lastWeatherCheckTime) this.lastWeatherCheckTime = currentTime;
            if (currentTime - this.lastWeatherCheckTime > 30000) {
                this.lastWeatherCheckTime = currentTime;
                // Tekirdağ bölgesel iklim normalleri ve gün döngüsü sıcaklık hesaplaması (Ay bağımsız)
                const regime = (this.tekirdagClimate && this.tekirdagClimate.regimes && this.tekirdagClimate.regimes[this.activeClimateRegime])
                    ? this.tekirdagClimate.regimes[this.activeClimateRegime]
                    : { mean: 14.0, max: 17.9, min: 10.3 };

                const halfRange = (regime.max - regime.min) / 2;
                const midTemp = (regime.max + regime.min) / 2;
                const diurnalCycle = Math.cos(((this.clockMinutes - 870) / 720) * Math.PI);
                let baseTemp = midTemp + (diurnalCycle * halfRange);
                if (this.weather === 'snowy') baseTemp -= 2.0;
                else if (this.weather === 'rainy') baseTemp -= 1.5;
                this.temperature = Math.round(baseTemp);

                if (this.weather === 'rainy') {
                    this.calculateRainMillimeter(this.clockMinutes);
                }
            }

            // BUG FIX: Eğer sekme arka planda kalırsa deltaTime aşırı büyür ve fizik motorunu patlatır.
            // Bunu engellemek için deltaTime değerini maksimum 0.1 saniye (100ms) ile sınırlandırıyoruz.
            if (deltaTime > 0.1) deltaTime = 0.1;

            // Sürüş Süresi Takibi (Emektar Direksiyon Rozeti)
            if (this.totalDrivingSeconds >= 1800 && typeof DriverBadges !== 'undefined' && !DriverBadges.isUnlocked('emektar_direksiyon')) {
                DriverBadges.unlock('emektar_direksiyon', true);
            }

            // Karşıdan Gelen Meslektaş Otobüsü
            if (!this.nextColleagueTime) {
                this.nextColleagueTime = currentTime + 180000 + Math.random() * 240000;
            }
            if (this.isDriving && this.speed > 25 && currentTime > this.nextColleagueTime) {
                this.nextColleagueTime = currentTime + 240000 + Math.random() * 240000;
                if (typeof audio !== 'undefined' && typeof audio.playPassingBus === 'function') {
                    audio.playPassingBus(() => {
                        this.colleagueGreetingActive = true;
                        setTimeout(() => { this.colleagueGreetingActive = false; }, 3800);
                    });
                }
            }

            // Kasis Yaklaşma Sesli Uyarısı (60m kala)
            if (this.kasisDistance !== null && this.kasisDistance <= 60 && this.kasisDistance > 0 && !this.kasisWarned) {
                if (typeof audio !== 'undefined' && audio.speakNavigation) audio.speakNavigation("İleride kasis var.");
                this.kasisWarned = true;
            }


            // Çekici (Tow Truck) Yapay Zeka (Otopilot) Modu
            if (this.isBeingTowed) {
                let targetSpeed = 70; // Çekicinin hedef hızı
                let targetLane = 50;  // Çekicinin hedef şeridi (Orta)

                // Yavaşça Park Etme Zekası: Sanayiye 400 metreden az kaldıysa yavaşla
                if (this.currentDistanceToNext < 400) {
                    targetSpeed = Math.min(targetSpeed, Math.max(5, (this.currentDistanceToNext / 400) * 70));
                }

                // Çarpışma Önleme Zekası (Sadece kendi şeridimizdekileri tara)
                let closestNPC = null;
                let closestDist = Infinity;

                for (let i = 0; i < this.activeNPCs.length; i++) {
                    let npc = this.activeNPCs[i];
                    // Sadece önümüzde olan ve şeridimizi tıkayan araçlar
                    if (!npc.hasCollided && npc.y > 0 && npc.y < 250) {
                        if (Math.abs(npc.x - this.lanePosition) < 25) {
                            if (npc.y < closestDist) {
                                closestDist = npc.y;
                                closestNPC = npc;
                            }
                        }
                    }
                }

                if (closestNPC) {
                    // Çekici zekası: Sollamaya çalışıp makas atmak yerine fren yapıp arkasında beklesin (Daha ağırbaşlı)
                    targetSpeed = Math.min(targetSpeed, Math.max(0, closestNPC.baseSpeed - 5));
                }

                // Virajlarda ve makaslarda devrilmemek için yavaşla
                if (Math.abs(this.steeringAngle) > 2.0) {
                    targetSpeed = Math.min(targetSpeed, 40);
                }

                // Hız kontrolcüsü (Gaz/Fren simülasyonu)
                // BUG FIX 8: Çekici otopilot titreme hatası (Sert ivmelenme yerine pürüzsüz clamp)
                if (this.speed < targetSpeed) {
                    this.acceleration = 12; // Gaza bas
                    if (this.speed + (this.acceleration * deltaTime) > targetSpeed) {
                        this.speed = targetSpeed; // Titremeyi engellemek için direkt sabitle
                        this.acceleration = 0;
                    }
                } else if (this.speed > targetSpeed + 5) {
                    this.acceleration = -15; // Frene bas
                } else {
                    this.acceleration = 0; // Hızı koru
                    this.speed = targetSpeed; // Sürtünme kaynaklı (acceleration=-5) düşüşleri ve titremeyi iptal et
                }

                // Direksiyon kontrolcüsü (Şerit takip asistanı)
                let steeringDiff = targetLane - this.lanePosition;
                if (Math.abs(steeringDiff) > 1) {
                    // Şeride doğru direksiyon çevir
                    this.steeringAngle = steeringDiff > 0 ? 1.5 : -1.5;
                } else {
                    this.steeringAngle = 0; // Şeridi bulduk, direksiyonu topla
                }

                // Yol bittiğinde (Sanayiye varıldığında)
                if (this.currentDistanceToNext <= 0) {
                    this.isBeingTowed = false;
                    this.isDriving = false;
                    this.speed = 0;
                    this.acceleration = 0;
                    this.steeringAngle = 0;
                    audio.speak("Sanayiye vardık. Araç indiriliyor. Geçmiş olsun usta.");
                    document.getElementById('nav-feedback').innerText = "TEKİRDAĞ SANAYİ - VARIŞ";
                    document.getElementById('hud-speed').innerText = `0`;

                    // Sanayi moduna geç
                    SanayiMechanic.start();
                    return;
                }
            }

            // --- Cadde Ortam Sesi ---
            // Kullanıcı isteği üzerine kapatıldı: Sadece NPC'ler trafiği temsil edecek
            /*
            if ((this.currentRoadType === "Asfalt Cadde" || this.currentRoadType === "Sahil Şeridi Yolu") && this.speed > 10) {
                if (currentTime > this.nextAmbienceTime) {
                    audio.playStreetAmbience();
                    this.nextAmbienceTime = currentTime + 8000 + Math.random() * 10000; // 8-18 saniye arası
                }
            }
            */

            // --- Etkileşimli Navigasyon (Mesafe ve Dönüş Takibi: Yalnızca Google Navigasyon Sesi!) ---
            if (this.upcomingIntersection && !this.intersectionAnnounced && this.currentDistanceToNext < 300 && this.speed > 0) {
                if (typeof audio.speakNavigation === 'function') audio.speakNavigation("İleride kavşak var.");
                this.intersectionAnnounced = true;
            }

            if (this.upcomingTurns && this.upcomingTurns.length > 0 && this.speed > 5) {
                const currentTurn = this.upcomingTurns[0];
                if (!currentTurn || typeof currentTurn.distance !== 'number' || isNaN(currentTurn.distance)) {
                    this.upcomingTurns.shift();
                } else {
                    const distToTurn = this.currentDistanceToNext - currentTurn.distance;
                    if (!Array.isArray(currentTurn.milestones)) {
                        currentTurn.milestones = [0];
                    } else if (currentTurn.state === "approaching" && !currentTurn.milestones.includes(0)) {
                        currentTurn.milestones.push(0);
                    }

                    if (distToTurn < -250 && currentTurn.state !== "completed") {
                        this.roadCurvature = 0;
                        const staleLane = document.querySelector('.lane-container');
                        if (staleLane) staleLane.style.transform = 'translateX(-50%) rotateX(60deg) skewX(0deg)';
                        this.upcomingTurns.shift();
                    }
                    else if (currentTurn.state === "approaching") {

                        // Kavşağa 50 metre kala çapraz trafik (gerçek kavşak hissi) sesi çal
                        if (distToTurn <= 50 && !currentTurn.playedIntersectionSound) {
                            audio.playIntersectionTraffic();
                            currentTurn.playedIntersectionSound = true;
                        }

                        let triggeredMilestone = null;
                        let visOffset = this.hasPoorVisibility ? 50 : 0; // Görüş kötüyse tabelayı 50m geç fark et

                        while (currentTurn.milestones.length > 0 && distToTurn <= currentTurn.milestones[0] - visOffset) {
                            triggeredMilestone = currentTurn.milestones.shift();
                        }

                        if (triggeredMilestone !== null) {
                            if (typeof audio.playNavChime === 'function') audio.playNavChime();

                            if (triggeredMilestone === 0) {
                                const turnDirOnly = currentTurn.isRight === true ? "sağa" : (currentTurn.isRight === false ? "sola" : (currentTurn.direction || "ileri"));
                                let speechText = currentTurn.isRealTurkeyCurve
                                    ? (currentTurn.speechWarning || `Şimdi ${turnDirOnly} dönün.`)
                                    : (currentTurn.isSpecial ? `Şimdi ${currentTurn.direction}` : `Şimdi ${currentTurn.direction} dönün.`);

                                setTimeout(() => { if (typeof audio.speakNavigation === 'function') audio.speakNavigation(speechText); }, 350);

                                currentTurn.state = "waiting";
                                currentTurn.lastWarningTime = currentTime;
                            } else {
                                let distText = triggeredMilestone === 1000 ? "1 kilometre" : `${triggeredMilestone} metre`;
                                const navTarget = currentTurn.direction || currentTurn.name || "dönüş";
                                let speechText = currentTurn.isRealTurkeyCurve
                                    ? `${distText} sonra ${navTarget}.`
                                    : (currentTurn.isSpecial ? `${distText} sonra ${currentTurn.direction}.` : `${distText} sonra ${currentTurn.direction} dönün.`);

                                setTimeout(() => { if (typeof audio.speakNavigation === 'function') audio.speakNavigation(speechText); }, 350);
                            }
                        }
                    }
                    else if (currentTurn.state === "waiting") {
                        if (currentTurn.requiredProgress === 0) {
                            // Düz ilerleyin
                            if (currentTime > currentTurn.lastWarningTime + 3000) {
                                currentTurn.state = "completed";
                                this.upcomingTurns.shift();
                            }
                        } else {
                            // TÜRKİYE KARAYOLLARI GERÇEK VİRAJ FİZİĞİ & MERKEZKAÇ DİNAMİĞİ
                            let baseIntensity = currentTurn.curveIntensity || 25;
                            let isTurnRight = currentTurn.isRight !== undefined ? currentTurn.isRight : currentTurn.direction.includes("sağa");
                            let dirMultiplier = isTurnRight ? -1 : 1; // Sağa virajda merkezkaç sola savurur (-), sola virajda sağa (+)
                            if (currentTurn.direction && currentTurn.direction.includes("u dönüşü")) {
                                dirMultiplier = -1.5;
                            }
                            this.roadCurvature = baseIntensity * dirMultiplier;

                            // Araç hareket ettiği sürece virajı dönmüş (ilerlemiş) sayılır
                            if (this.speed > 5) {
                                currentTurn.currentProgress += (this.speed / 3.6) * deltaTime * 5;
                            }

                            // Fiziksel değerlendirme (G-Kuvveti, Kasa Yatma, Savrulma, Lastik Sesi, Yolcu Tepkisi)
                            let evalRes = { gForce: 0, bodyRollDeg: 0, isOverSpeed: false, screechIntensity: 0, comfortImpact: 0, passengerState: 'normal' };
                            if (typeof TurkeyCurvesEngine !== 'undefined') {
                                evalRes = TurkeyCurvesEngine.evaluateDrivingCurve(this.speed, currentTurn, this.steeringAngle);
                            }

                            // Görsel efektler: Otobüs kasasının yatması (Body Roll) ve Yolun kıvrılması (Perspective Skew)
                            const busSprite = document.getElementById('bus-sprite');
                            if (busSprite) {
                                busSprite.style.transform = `translateX(-50%) rotate(${evalRes.bodyRollDeg || 0}deg)`;
                            }
                            const laneContainer = document.querySelector('.lane-container');
                            if (laneContainer) {
                                let skewAngle = Math.max(-10, Math.min(10, -dirMultiplier * (baseIntensity * 0.2)));
                                laneContainer.style.transform = `translateX(-50%) rotateX(60deg) skewX(${skewAngle}deg)`;
                            }

                            // HUD Göstergesi: Gerçek viraj adı, hız tavsiyesi, G-kuvveti ve ilerleme
                            const navFeedbackEl = document.getElementById('nav-feedback');
                            if (navFeedbackEl) {
                                const pct = Math.min(100, Math.floor((currentTurn.currentProgress / currentTurn.requiredProgress) * 100));
                                const speedColor = evalRes.isOverSpeed ? '#ef4444' : '#eab308';
                                const curveSign = currentTurn.passSign || `⚠️ ${currentTurn.name || currentTurn.direction}`;
                                navFeedbackEl.innerHTML = `<span style="color: ${speedColor};">${curveSign} [${currentTurn.advisorySpeed || 50} km/s] | ${evalRes.gForce.toFixed(2)}G (%${pct})</span>`;
                            }

                            // SESLİ GERİBİLDİRİM: Kör oyuncular için yumuşak, üst üste binmeyen stereofonik yön nabzı (900ms aralıkla)
                            if (!currentTurn.lastTickTime || currentTime > currentTurn.lastTickTime + 900) {
                                if (this.speed > 12 && typeof audio.playTurnTick === 'function') {
                                    const panVal = currentTurn.pan !== undefined ? currentTurn.pan : (isTurnRight ? 0.70 : -0.70);
                                    audio.playTurnTick(panVal);
                                }
                                currentTurn.lastTickTime = currentTime;
                            }

                            // AŞIRI HIZ VE MERKEZKAÇ ETKİLERİ: Lastik çığlığı, konfor kaybı ve yolcu tepkisi
                            if (evalRes.isOverSpeed && this.speed > 25) {
                                currentTurn.hadExcessiveOverspeed = true;
                                currentTurn.isScreeching = true;
                                if (typeof audio.playTireScreech === 'function') {
                                    audio.playTireScreech(evalRes.screechIntensity);
                                }
                                if (typeof this.passengerComfort === 'number') {
                                    this.passengerComfort = Math.max(10, this.passengerComfort + (evalRes.comfortImpact * deltaTime * 8));
                                }
                                if (this.passengersOnBoard > 0 && evalRes.passengerState === 'panic' && (!currentTurn.lastPanicTime || currentTime > currentTurn.lastPanicTime + 6000)) {
                                    if (typeof audio.playPassengerShock === 'function') audio.playPassengerShock();
                                    if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onSharpCurve('panic', isTurnRight, this.passengersOnBoard))) {
                                        if (typeof audio.speak === 'function') audio.speak("Kaptan yavaş, viraj çok sert savuruyor!");
                                    }
                                    currentTurn.lastPanicTime = currentTime;
                                } else if (this.passengersOnBoard > 0 && evalRes.passengerState === 'murmur' && (!currentTurn.lastMurmurTime || currentTime > currentTurn.lastMurmurTime + 8000)) {
                                    if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onSharpCurve('murmur', isTurnRight, this.passengersOnBoard))) {
                                        if (typeof audio.playPassengerDiscontent === 'function') audio.playPassengerDiscontent();
                                    }
                                    currentTurn.lastMurmurTime = currentTime;
                                }
                            } else if (currentTurn.isScreeching) {
                                currentTurn.isScreeching = false;
                                if (typeof audio.stopTireScreech === 'function') {
                                    audio.stopTireScreech();
                                }
                            }

                            if (currentTurn.currentProgress >= currentTurn.requiredProgress) {
                                // Viraj başarıyla tamamlandı
                                if (busSprite) busSprite.style.transform = 'translateX(-50%) rotate(0deg)';
                                if (laneContainer) laneContainer.style.transform = 'translateX(-50%) rotateX(60deg) skewX(0deg)';
                                if (currentTurn.isScreeching) {
                                    currentTurn.isScreeching = false;
                                    if (typeof audio.stopTireScreech === 'function') {
                                        audio.stopTireScreech();
                                    }
                                }

                                if (!currentTurn.hadExcessiveOverspeed && typeof this.passengerComfort === 'number') {
                                    this.passengerComfort = Math.min(100, this.passengerComfort + 1.2); // Temiz viraj bonusu
                                }

                                let turnDelta = currentTurn.angleDelta || 0;
                                if (!turnDelta) {
                                    const turnDir = (currentTurn.direction || "").toLowerCase();
                                    if (turnDir.includes("tam sağa") || turnDir.includes("sağa dönün")) turnDelta = 90;
                                    else if (turnDir.includes("hafif sağa") || turnDir.includes("tatlı sağ")) turnDelta = 45;
                                    else if (turnDir.includes("tam sola") || turnDir.includes("sola dönün")) turnDelta = -90;
                                    else if (turnDir.includes("hafif sola") || turnDir.includes("tatlı sol")) turnDelta = -45;
                                    else if (turnDir.includes("saç tokası sağa")) turnDelta = 120;
                                    else if (turnDir.includes("saç tokası sola")) turnDelta = -120;
                                    else if (turnDir.includes("u dönüşü")) turnDelta = 180;
                                }

                                let newHeadingName = "";
                                if (typeof CompassSystem !== 'undefined' && turnDelta !== 0) {
                                    const curAngle = (typeof CompassSystem.currentAngle === 'number') ? CompassSystem.currentAngle : 0;
                                    const newAngle = ((curAngle + turnDelta) % 360 + 360) % 360;
                                    CompassSystem.currentAngle = newAngle;
                                    const card = CompassSystem.getCardinalFromBearing(newAngle);
                                    CompassSystem.currentDirection = card.name;
                                    if (typeof CompassSystem.updateHUD === 'function') {
                                        CompassSystem.updateHUD(card);
                                    }
                                    this.currentCompassDirection = card.name;
                                    this.currentCompassAngle = newAngle;
                                    newHeadingName = card.name;
                                }

                                const cName = currentTurn.name || "Viraj";
                                const turnMsg = newHeadingName
                                    ? `İstikamet ${newHeadingName}.`
                                    : `Düz devam edin.`;
                                if (typeof audio.speakNavigation === 'function') audio.speakNavigation(turnMsg);
                                if (navFeedbackEl) {
                                    navFeedbackEl.innerText = `${cName} Başarılı! ${newHeadingName ? '(' + newHeadingName + ')' : ''}`;
                                    navFeedbackEl.style.color = '#22c55e'; // Green
                                }
                                setTimeout(() => {
                                    const el = document.getElementById('nav-feedback');
                                    if (el && el.innerText.includes("Başarılı")) {
                                        el.innerText = "";
                                    }
                                }, 3000);
                                currentTurn.state = "completed";
                                this.roadCurvature = 0; // Viraj bitti
                                this.upcomingTurns.shift();
                            }
                        }
                    }
                }
            }

            // --- Pnömatik Fren ve Canlı Kompresör / Hava Kurutucu (APU) Sistemi ---
            if (audio.isEngineRunning) {
                // Kompresör havayı motor devrine (RPM) orantılı hızda doldurur
                const rpmCompressorFactor = Math.max(0.85, (this.engineRPM || 800) / 900);
                if (this.airPressure < 120) {
                    let prevPressure = this.airPressure;
                    this.airPressure += (18.5 * rpmCompressorFactor) * deltaTime;
                    if (this.airPressure >= 120 && prevPressure < 120) {
                        this.airPressure = 120;
                        this.lastApuPurgeTime = currentTime;
                        audio.playAirGovernorCutoff(); // Hava kurutucu regülatör tahliyesi (Çuf-tıss)
                    }
                } else if (this.speed > 5 && (!this.lastApuPurgeTime || (currentTime - this.lastApuPurgeTime > 85000))) {
                    // Gerçek otobüslerde belirli aralıklarla hava kurutucu (APU) nem tahliyesi yapar ve kompresör tekrar doldurur
                    this.lastApuPurgeTime = currentTime;
                    this.airPressure = 114;
                }
            }
            // Eğitim Modu Koruması: Eğitim seferinde basınç 85 altına inmez
            if (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)) {
                this.airPressure = Math.max(85, this.airPressure);
            }

            let isBraking = (this.keys.s || this.keys.arrowdown);

            // BUG FIX: Çekici üzerindeyken fren yapılamasın
            if (this.isBeingTowed) {
                isBraking = false;
            }

            if (isBraking) {
                if (this.speed > 0.5) {
                    this._startedBrakingWhileMoving = true;
                    this._stoppedBrakeHoldTime = 0;
                }
                if (!this.isBrakeKeyDown) {
                    this.isBrakeKeyDown = true;
                    if (this.speed > 1) {
                        const minPressure = (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)) ? 85 : 0;
                        const brakeAirLoss = 3 + (this.busDamage ? Math.floor((this.busDamage.brakes || 0) / 30) : 0);
                        this.airPressure = Math.max(minPressure, this.airPressure - brakeAirLoss);
                        audio.playBrakeRelease(); // Yalnızca hareket halindeyken fren yapıldığında hava sesi çıkar
                    }

                    // Ayak freni retarder takviyesi (Eğer manuel retarder zaten çekili değilse)
                    if (this.speed > 30 && !this.isEmergencyBrakeLocked && (!this.retarderLevel || this.retarderLevel === 0) && typeof audio.playRetarder === 'function') {
                        audio.playRetarder(5, this.speed);
                        this.retarderUsedInRoute = true;
                        this.retarderUsesCountInRoute = (this.retarderUsesCountInRoute || 0) + 1;
                    }
                }
                // Gerçek otobüslerde frene basılı tutmak havayı tüketmez, sadece basıp bırakmak tüketir!
            } else {
                this._startedBrakingWhileMoving = false;
                this._stoppedBrakeHoldTime = 0;
                if (this.isBrakeKeyDown) {
                    this.isBrakeKeyDown = false;
                    // Ayak freni bırakıldığında, eğer MANUEL retarder kolu çekili değilse retarder sesini kapat
                    if ((!this.retarderLevel || this.retarderLevel === 0) && typeof audio.stopRetarder === 'function') {
                        audio.stopRetarder();
                    }
                }
            }

            // Havanın sıfırın altına düşmesini engelle
            this.airPressure = Math.max(0, this.airPressure);

            // Düşük Hava İkazı (60 PSI altı)
            if (this.airPressure < 60) {
                if (!this.isLowAirAlarmActive) {
                    this.isLowAirAlarmActive = true;
                    audio.startLowAirAlarm();
                    if (typeof window.HumanNpcVoices !== 'undefined') {
                        window.HumanNpcVoices.onLowAirAlarm(this.passengersOnBoard);
                    }
                }
            } else {
                if (this.isLowAirAlarmActive) {
                    this.isLowAirAlarmActive = false;
                    audio.stopLowAirAlarm();
                }
            }

            // İmdat Freni Kilitlenmesi (30 PSI altı)
            if (this.airPressure < 30) {
                if (!this.isEmergencyBrakeLocked) {
                    this.isEmergencyBrakeLocked = true;
                    audio.playEmergencyBrakeLock();
                    audio.speak("Uyarı! Hava basıncı kritik seviyede. İmdat frenleri kilitlendi.");
                }
            } else if (this.airPressure >= 60.5) { // BUG FIX 9: Hysteresis eklendi (60 yerine 60.5) float sınır döngüsünü engeller
                // Hava basıncı yeterli seviyeye ulaştığında imdatları çöz
                if (this.isEmergencyBrakeLocked) {
                    this.isEmergencyBrakeLocked = false;
                    audio.playBrakeRelease(); // İmdat çözüldü
                    audio.speak("Hava basıncı yeterli seviyeye ulaştı. İmdat frenleri çözüldü.");
                }
            }

            // İmdat kilitliyse araba hızlanamaz, gaza basma iptal edilir; sürücüye neden beklediğini söyle!
            if (this.isEmergencyBrakeLocked) {
                if (this.keys.w || this.keys.arrowup) {
                    const nowAir = performance.now();
                    if (!this._lastAirLockWarnTime || (nowAir - this._lastAirLockWarnTime > 3500)) {
                        this._lastAirLockWarnTime = nowAir;
                        const airMsg = `Hava basıncı doluyor (${Math.round(this.airPressure)} PSI). 61 PSI olduğunda imdat frenleri otomatik çözülecek, lütfen birkaç saniye bekleyiniz.`;
                        if (typeof audio !== 'undefined' && audio.speak) audio.speak(airMsg);
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("💨 " + airMsg, "warning");
                    }
                }
                this.keys.w = false;
                this.keys.arrowup = false;
            }

            // BUG FIX: Gerçek otobüslerde kapılar, rampa, bagaj açıkken veya imdat çekiliyken gaza basamazsın (Emniyet Kilidi)
            // AYRICA: Çekici üzerindeyken gaz verilmesini engelle
            let canAccelerate = true;
            if (this.frontDoorOpen || this.rearDoorOpen || this.isRampDeployed || this.isLuggageOpen || this.isHandbrakeOn) {
                canAccelerate = false;
            }
            if (this.isBeingTowed) {
                canAccelerate = false;
            }

            // Kapılar, rampa veya imdat çekiliyken gaza basılırsa sürücüye sesli ikaz ver + Akıllı Yolcu Farkındalığı!
            if (!canAccelerate && (this.keys.w || this.keys.arrowup)) {
                const now = performance.now();
                if (!this.lastInterlockWarnTime || now - this.lastInterlockWarnTime > 3500) {
                    this.lastInterlockWarnTime = now;
                    const lockType = (this.frontDoorOpen || this.rearDoorOpen)
                        ? 'doors'
                        : (this.isRampDeployed ? 'ramp' : (this.isHandbrakeOn ? 'handbrake' : 'luggage'));
                    const humanHandled = (lockType !== 'luggage' && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onInterlockGasAttempt === 'function')
                        ? window.HumanNpcVoices.onInterlockGasAttempt(lockType, this.passengersOnBoard)
                        : false;
                    const reason = (this.frontDoorOpen || this.rearDoorOpen)
                        ? "Kapılar açıkken emniyet kilidi devrededir, gaz verilemez."
                        : (this.isRampDeployed
                            ? "Engelli rampası açıkken araç hareket edemez."
                            : (this.isHandbrakeOn
                                ? "İmdat park freni çekili. Kalkış yapmak için Shift ve Boşluk tuşlarına basarak imdatı indiriniz."
                                : "Bagaj kapakları açıkken gaz verilemez."));
                    if (!humanHandled && typeof audio !== 'undefined' && audio.speak) audio.speak(reason);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🛑 Emniyet Kilidi: " + reason, "warning");
                }
            }

            // KARAYOLU GERÇEKÇİ ÇEVRE VE YOL UNSURLARI DÖNGÜSÜ
            this.updateRoadEnvironment(deltaTime, currentTime);

            // FİZİK MOTORU VE KULLANICI GİRİŞLERİ (ÇEKİCİ MODUNDA KİLİTLENİR)
            if (!this.isBeingTowed) {
                // Motor kapalıysa araç gidemez
                if (!audio.isEngineRunning) {
                    this.acceleration = -5; // Sadece sürtünme
                    if (this.keys.w || this.keys.arrowup) {
                        const now = performance.now();
                        if (!this.lastEngineOffWarnTime || now - this.lastEngineOffWarnTime > 4000) {
                            this.lastEngineOffWarnTime = now;
                            const humanEngineWarn = (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onInterlockGasAttempt === 'function')
                                ? window.HumanNpcVoices.onInterlockGasAttempt('engine_off', this.passengersOnBoard)
                                : false;
                            if (!humanEngineWarn && typeof audio.speak === 'function') audio.speak("Motor kapalı. Boşluk tuşuna basarak motoru çalıştırınız.");
                        }
                    }
                } else {
                    // GERÇEK FABRİKA TONAJI VE PARÇA GRUBU DİNAMİKLERİ HESAPLAMASI
                    const activeBus = (typeof BusFleet !== 'undefined' && BusFleet.getSelectedBus) ? BusFleet.getSelectedBus() : null;
                    const physSpecs = (typeof BusFleet !== 'undefined' && BusFleet.getBusPhysicsSpecs) ? BusFleet.getBusPhysicsSpecs(activeBus) : { emptyWeightKg: 12000 };
                    const baseWeight = physSpecs.emptyWeightKg || 12000;
                    const perPassKg = (activeBus && activeBus.category === 'seyahat') ? 95 : 75; // Seyahat otobüsünde yolcu + bavul 95 kg
                    const currentWeight = baseWeight + (this.passengersOnBoard * perPassKg);
                    const weightMultiplier = baseWeight / currentWeight;

                    // Aktif otobüsün fabrika ivmelenme, fren ve yerleşik akıllı kontrol katsayıları
                    const busChip = (typeof BusFleet !== 'undefined' && BusFleet.getBusChip) ? BusFleet.getBusChip(activeBus, this) : null;
                    const chipTorqueMult = (busChip && busChip.activeMode) ? busChip.activeMode.torqueMultiplier : 1.0;
                    const busAccelFactor = ((activeBus && typeof activeBus.acceleration === 'number') ? activeBus.acceleration : 1.1) * chipTorqueMult;
                    const busBrakeFactor = (activeBus && typeof activeBus.braking === 'number') ? activeBus.braking : 1.15;

                    // Parça sağlamlık gruplarının sürüş dinamiğine canlı etkisi:
                    // 4. Grup (Motor Bloğu) ve 2. Grup (Egzoz/DPF) hasarı -> Motor çekişini düşürür
                    const engineDmg = (this.busDamage && this.busDamage.engine) ? this.busDamage.engine : 0;
                    const exhaustDmg = (this.busDamage && this.busDamage.exhaust) ? this.busDamage.exhaust : 0;
                    const enginePowerHealth = Math.max(0.55, 1.0 - (engineDmg * 0.0035) - (exhaustDmg * 0.001));

                    // 2. Grup (Fren Balataları ve Körükleri) hasarı -> Fren tutuş gücünü azaltır
                    const brakePartDmg = (this.busDamage && this.busDamage.brakes) ? this.busDamage.brakes : 0;
                    const brakePartHealth = Math.max(0.55, 1.0 - (brakePartDmg * 0.0035));

                    // Ehliyet seviyesine göre zorluk
                    const difficultyMultiplier = 1 + (this.licenseLevel * 0.2);

                    const isThrottle = canAccelerate && !this.isEmergencyBrakeLocked && (this.keys.w || this.keys.arrowup);
                    const isBrake = (this.keys.s || this.keys.arrowdown);

                    if (isThrottle) {
                        // GÜÇLÜ VE CANLI AĞIR VASITA DİZEL ÇEKİŞİ: 100+ km/s'ye kadar tıkanmadan ivmelenir!
                        let baseAccel = 14.5 * busAccelFactor * enginePowerHealth;
                        if (this.speed > 30) baseAccel = 10.8 * busAccelFactor * enginePowerHealth;
                        if (this.speed > 60) baseAccel = 8.2 * busAccelFactor * enginePowerHealth;
                        if (this.speed > 85) baseAccel = 6.0 * busAccelFactor * enginePowerHealth;
                        this.acceleration = baseAccel * Math.max(0.82, weightMultiplier);
                    } else if (isBrake) {
                        // SERVİS VE HAVALI FREN KALİBRASYONU (Araç fren gücü + 2. Grup balata kondisyonu)
                        let baseBrake = -10.5 * busBrakeFactor * brakePartHealth;
                        if (this.isBrakeKeyDown) baseBrake = -13.2 * busBrakeFactor * brakePartHealth;
                        if (this.isEmergencyBrakeLocked) baseBrake = -28.0;

                        // Balata şişmesi (Brake Fade) verimlilik kaybı (260°C üzerinde %35'e kadar düşer)
                        if (typeof this.brakeEfficiency === 'number') {
                            baseBrake *= this.brakeEfficiency;
                        }

                        // Islak yol ve yağmur milimetresine göre fren mesafesi ve tutunma kaybı:
                        if (this.weather === 'rainy' && this.rainMmPerHour > 0) {
                            const rainGripFactor = Math.max(0.72, 1.0 - (this.rainMmPerHour * 0.016));
                            baseBrake *= rainGripFactor;
                        } else if (this.weather === 'snowy') {
                            baseBrake *= 0.65;
                        }
                        this.acceleration = baseBrake * weightMultiplier;
                    } else {
                        // SERBEST SÜZÜLME (Dizel kompresyonu, lastik yuvarlanma ve rüzgar direnci)
                        this.acceleration = -2.2 * weightMultiplier;
                        if (this.isEmergencyBrakeLocked) this.acceleration = -28.0 * weightMultiplier;
                    }
                }

                // --- Direksiyon ve Doğal Kayma (Drift) Mekaniği ---

                let steeringSpeed = 60; // Direksiyon çevirme hızı
                let autoCenterSpeed = 20; // Direksiyonun kendi kendine toplanma hızı

                if (this.keys.a || this.keys.arrowleft) {
                    this.steeringAngle -= steeringSpeed * deltaTime;
                } else if (this.keys.d || this.keys.arrowright) {
                    this.steeringAngle += steeringSpeed * deltaTime;
                } else {
                    // Tuşa basılmıyorsa direksiyonu yavaşça merkeze topla
                    if (this.steeringAngle > 0) {
                        this.steeringAngle = Math.max(0, this.steeringAngle - autoCenterSpeed * deltaTime);
                    } else if (this.steeringAngle < 0) {
                        this.steeringAngle = Math.min(0, this.steeringAngle + autoCenterSpeed * deltaTime);
                    }
                }
            }

            // Direksiyon açısı sınırları (-30 ile +30 arası)
            this.steeringAngle = Math.max(-30, Math.min(30, this.steeringAngle));

            // Doğal Şerit Dengesi (Düz yolda gaza basarken kendi kendine bariyere çarpıp hızı 30'a düşürmemesi için sakin tutuldu!)
            if (!this.lastDriftChangeTime || currentTime > this.lastDriftChangeTime + 2500) {
                this.targetDriftVelocity = (Math.random() - 0.5) * 1.1;
                this.lastDriftChangeTime = currentTime;
            }
            this.driftVelocity += (this.targetDriftVelocity - this.driftVelocity) * 2 * deltaTime;
            // Direksiyona dokunulmuyorsa ve viraj yoksa şerit ortasına (50) hafif doğal dengeleme
            const isSteeringHeld = !!(this.keys.a || this.keys.arrowleft || this.keys.d || this.keys.arrowright);
            const gentleCenterPull = (!isSteeringHeld && Math.abs(this.roadCurvature || 0) < 0.05)
                ? ((50 - this.lanePosition) * 0.14)
                : 0;

            // Hızla orantılı olarak şerit pozisyonunu güncelle
            const activeSteerSpeed = Math.max(this.speed, (this.keys.w || this.keys.arrowup) ? 18 : 0);
            let speedFactor = Math.min(1.65, activeSteerSpeed / 50); // 100 km/s'de aşırı savrulmayı önler

            let roadCurvature = this.roadCurvature || 0;

            let visDriftMultiplier = 1;
            if (this.hasPoorVisibility && this.speed > this.maxSpeed + 10) {
                visDriftMultiplier = 3.5;
            }
            const suspDmg = (this.busDamage && this.busDamage.suspension) ? this.busDamage.suspension : 0;
            const chassisDmg = (this.busDamage && this.busDamage.chassis) ? this.busDamage.chassis : 0;
            const swayChip = (typeof BusFleet !== 'undefined' && BusFleet.getBusChip) ? BusFleet.getBusChip(null, this) : null;
            const stabilityDamping = (swayChip && typeof swayChip.stabilityFactor === 'number') ? swayChip.stabilityFactor : 1.0;
            const suspensionSwayMult = (1.0 + (suspDmg * 0.01) + (chassisDmg * 0.015)) * stabilityDamping;
            const effectiveDrift = (this.speed > 14) ? (this.driftVelocity * visDriftMultiplier * suspensionSwayMult) : 0;

            let lateralVelocity = ((this.steeringAngle + effectiveDrift + (this.speed > 5 ? roadCurvature : 0)) * speedFactor) + gentleCenterPull;

            this.lanePosition += lateralVelocity * deltaTime;

            // --- SAVRULMA (SKIDDING) VE ZORLANMA EFEKTİ ---
            let isSkidding = false;
            let skidIntensity = 0;
            let skidThreshold = 50;
            let angleThreshold = 20;

            if (this.weather === 'rainy') {
                const mm = this.rainMmPerHour || 5.0;
                // Yağmur milimetresine göre asfalt su kalınlığı ve savrulma eşiği formülü:
                skidThreshold = Math.max(26, 48 - (mm * 1.3));
                angleThreshold = Math.max(10, 20 - (mm * 0.6));
            } else if (this.weather === 'snowy') {
                skidThreshold = 25; // Karda çok daha erken savrulur
                angleThreshold = 10; // Karda çok az bir direksiyon manevrası bile kaydırır
            }

            if (this.speed > skidThreshold && Math.abs(this.steeringAngle) > angleThreshold && !this.isBeingTowed) {
                isSkidding = true;
                skidIntensity = (Math.abs(this.steeringAngle) - angleThreshold) / 10;

                if (this.weather === 'rainy') skidIntensity *= (1.0 + ((this.rainMmPerHour || 5.0) * 0.06));
                else if (this.weather === 'snowy') skidIntensity *= 2.5; // Karda inanılmaz bir savrulma katsayısı

                skidIntensity = Math.min(1.0, skidIntensity);

                // Zorlanma: Savrulurken hız kaybı yaşanır (Fren etkisi)
                let baseSpeedLoss = 12;
                if (this.weather === 'rainy') baseSpeedLoss = 15 + ((this.rainIntensity || 1) * 3);
                else if (this.weather === 'snowy') baseSpeedLoss = 30; // Buzda patinaj ve tutunma kaybı çok fazladır

                let speedLoss = baseSpeedLoss * skidIntensity * deltaTime;
                this.speed = Math.max(0, this.speed - speedLoss);

                // Savrulma: Araç dönüş yönünün dışına doğru kontrolsüz kayar
                let baseDrift = 20;
                if (this.weather === 'rainy') baseDrift = 30;
                else if (this.weather === 'snowy') baseDrift = 50;

                let skidDrift = (this.steeringAngle > 0 ? 1 : -1) * baseDrift * skidIntensity * deltaTime;
                this.lanePosition += skidDrift;
            }

            // Ses Efekti (Tire Screech)
            const isCurveScreeching = !!(this.upcomingTurns && this.upcomingTurns[0] && this.upcomingTurns[0].isScreeching);
            if (isSkidding) {
                if (typeof audio.playTireScreech === 'function') audio.playTireScreech(skidIntensity);
            } else if (!isCurveScreeching) {
                if (typeof audio.stopTireScreech === 'function') audio.stopTireScreech();
            }

            // FİZİK ETKİLERİ: Toprak yolda veya yağmur/karda ivmelenme zorlaşır, maksimum hız değişir
            let currentMaxSpeed = this.maxSpeed;
            let currentAcceleration = this.acceleration;

            if (audio.currentTerrain === "toprak") {
                currentMaxSpeed = 50; // Toprak yolda en fazla 50km/s
                if (currentAcceleration > 0) currentAcceleration *= 0.6; // İvmelenme %40 azalır
            } else if (audio.currentTerrain === "otoyol") {
                currentMaxSpeed = 130; // Otoyolda 130 km/s'e kadar çıkılabilir
            }

            // HAVA DURUMU CEZALARI
            if (this.weather === 'rainy') {
                if (currentAcceleration > 0) currentAcceleration *= 0.8;
                this.driftVelocity += (this.targetDriftVelocity * 0.5) * deltaTime;
            } else if (this.weather === 'snowy') {
                currentMaxSpeed = Math.min(currentMaxSpeed, 70); // Karda maksimum hız çok kısıtlanır
                if (currentAcceleration > 0) currentAcceleration *= 0.4; // Karda kalkış çok zordur (patinaj)
                this.driftVelocity += (this.targetDriftVelocity * 1.5) * deltaTime; // Karda sürekli yalpalar
            }

            let prevSpeed = this.speed;
            this.speed += currentAcceleration * deltaTime;

            // --- TÜRKİYE TOPOĞRAFYASI: EĞİM YERÇEKİMİ FİZİĞİ & RAKIM HESABI ---
            if (typeof TurkeyGeographyEngine !== 'undefined') {
                const fromStop = (this.currentStopIndex > 0 && this.activeRouteData?.stops) ? this.activeRouteData.stops[this.currentStopIndex - 1] : null;
                const toStop = (this.activeRouteData?.stops) ? this.activeRouteData.stops[this.currentStopIndex] : null;
                const rName = this.activeRouteData ? (this.activeRouteData.name || "") : "";

                const totalLegDist = Math.max(100, this.currentLegTotalDistance || 1000);
                const remainingLegDist = Math.max(0, this.currentDistanceToNext || 0);
                const legProgress = Math.min(1.0, Math.max(0.0, 1.0 - (remainingLegDist / totalLegDist)));

                const incData = TurkeyGeographyEngine.getInclineForSegment(this.currentCity, fromStop, toStop, legProgress, rName);
                this.currentAltitude = incData.altitude;
                this.currentSlopePct = incData.slopePct;

                const isFootBraking = (this.keys.s || this.keys.arrowdown || this.isBrakeKeyDown);
                const retarderLevel = (this.retarderLevel && this.retarderLevel > 0) ? this.retarderLevel : ((this.isBrakeKeyDown && this.speed > 30) ? 3 : 0);
                const incPhys = TurkeyGeographyEngine.calculateInclinePhysics(this.speed, this.currentSlopePct, deltaTime, isFootBraking, retarderLevel);
                this.brakeEfficiency = incPhys.brakeEfficiency || 1.0;

                // Manuel Retarder Frenleme Kuvveti (3. Grup Hidrolik Şanzıman/Retarder kondisyonuna bağlı)
                if (this.retarderLevel > 0 && this.speed > 8) {
                    const transDmg = (this.busDamage && this.busDamage.transmission) ? this.busDamage.transmission : 0;
                    const transHealthFactor = Math.max(0.55, 1.0 - (transDmg * 0.004));
                    const retarderDecel = (this.retarderLevel * 1.6 * transHealthFactor) * deltaTime;
                    const maxRetarderDecel = Math.max(0, this.speed - 8);
                    this.speed -= Math.min(retarderDecel, maxRetarderDecel);
                }

                // Eğim yerçekimi ivmesi (Newton: F = m*g*sin(theta))
                // İnişte araç hızlanır, tırmanışta hız keser; ancak 1./2. viteste gaza basıldığında dizel tork yokuşu daima tırmanır!
                const activeGasClimb = canAccelerate && !this.isEmergencyBrakeLocked && audio.isEngineRunning && (this.keys.w || this.keys.arrowup);
                if (this.speed > 0 || incPhys.speedDelta > 0) {
                    this.speed += incPhys.speedDelta;
                }
                if (activeGasClimb && this.speed < 42) {
                    const minClimbSpeed = prevSpeed + (4.2 * deltaTime);
                    if (this.speed < minClimbSpeed) {
                        this.speed = minClimbSpeed;
                    }
                }

                // Balata aşırı ısınma ve fren şişmesi uyarısı (Yalnızca görsel/NVDA ikaz, gereksiz tuş dersi yok)
                if (this.currentSlopePct <= -3.5 && isFootBraking && (!this.retarderLevel || this.retarderLevel === 0) && (currentTime - (this.lastDownhillRetarderTipTime || 0) > 14000)) {
                    this.lastDownhillRetarderTipTime = currentTime;
                    if (typeof UI !== 'undefined' && UI.showToast) {
                        UI.showToast("💡 İpucu: Dik inişte B tuşuyla Retarder (Yokuş Freni) kullanınız.", "info");
                    }
                }

                if (incPhys.isBrakeOverheated && (currentTime - (this.lastBrakeWarnTime || 0) > 8000)) {
                    this.lastBrakeWarnTime = currentTime;
                    if (typeof audio !== 'undefined' && audio.speak) {
                        audio.speak("Dikkat! Sürekli ayak freni yapmaktan balatalar aşırı ısındı. Retarder kullanarak motor freni yapınız!");
                    }
                    if (typeof UI !== 'undefined' && UI.showToast) {
                        UI.showToast(`⚠️ Balata Sıcaklığı ${incPhys.brakeTemperature}°C! Fren Şişti, Retarder Kullanın!`, "warning");
                    }
                }

                // Canlı HUD Rakım ve Eğim Gösterimi
                const altEl = document.getElementById('hud-altitude-text');
                if (altEl) {
                    const slopeSign = (this.currentSlopePct > 0) ? `+ % ${this.currentSlopePct} Tırmanış` : (this.currentSlopePct < 0) ? `- % ${Math.abs(this.currentSlopePct)} İniş` : `%0 Düz`;
                    const passTag = incData.passName ? ` • ${incData.passName}` : "";
                    const safeAlt = (typeof this.currentAltitude === 'number' && !isNaN(this.currentAltitude)) ? this.currentAltitude : 0;
                    altEl.innerText = `Rakım: ${safeAlt} m (${slopeSign}${passTag})`;
                }
            }
            if (this.speed > currentMaxSpeed && this.acceleration > 0) {
                this.speed -= 10 * deltaTime; // Yavaşça limite çek
            }
            if (this.speed <= 0) {
                if (prevSpeed > 2 && this.isBrakeKeyDown && typeof audio.playAirBrake === 'function') {
                    audio.playAirBrake();
                }
                this.speed = 0;
            }

            // Otomatik Retarder Kapatma (Hız 8'in altına düşerse türbin uğultusu devreden çıkar)
            if (this.speed < 8 && typeof audio.stopRetarder === 'function') {
                audio.stopRetarder();
            }

            // RPM VE VİTES MANTIĞI (6 İleri Otomatik Şanzıman)
            let isThrottleOn = canAccelerate && !this.isEmergencyBrakeLocked && audio.isEngineRunning && (this.keys.w || this.keys.arrowup);
            let targetRPM = this.dynamicIdleRPM || 800;
            const gearSpeedRatios = [0, 22, 42, 62, 85, 110, 135];
            const maxGear = 6;
            if (this.currentGear > maxGear) this.currentGear = maxGear;

            if (this.speed > 0 || isThrottleOn) {
                let currentMinSpeed = gearSpeedRatios[this.currentGear - 1] || 0;
                let currentMaxSpeed = gearSpeedRatios[this.currentGear] || 135;

                let speedInGear = this.speed - currentMinSpeed;
                let gearRange = Math.max(10, currentMaxSpeed - currentMinSpeed);

                let speedRatio = Math.max(0, Math.min(1, speedInGear / gearRange));
                targetRPM = 1000 + (speedRatio * 1500); // 1000 ile 2500 arası

                if (isThrottleOn) {
                    targetRPM += 300; // Gaza basıldığında devir şişer
                }
            }

            // RPM yumuşak geçiş
            this.engineRPM += (targetRPM - this.engineRPM) * 3 * deltaTime;

            // Akıllı Vites Atma (Yokuşta devri tutar, düz yolda ekonomik devirde vites büyütür)
            const shiftChip = (typeof BusFleet !== 'undefined' && BusFleet.getBusChip) ? BusFleet.getBusChip(null, this) : null;
            const smartShiftRPM = (shiftChip && shiftChip.shiftUpRPM) ? shiftChip.shiftUpRPM : 2200;
            if (this.engineRPM > smartShiftRPM && this.currentGear < maxGear && this.speed > gearSpeedRatios[this.currentGear] * 0.88) {
                this.currentGear++;
                this.engineRPM = 1450; // Vites atınca devir tatlı tork bandına düşer
            }
            // Vites Düşürme (Aşağı)
            else if (this.currentGear > 1 && this.speed < gearSpeedRatios[this.currentGear - 1] + 5) {
                this.currentGear--;
                this.engineRPM = 2200; // Vites küçülünce devir artar
            }

            audio.updateEngineSound(this.speed, this.engineRPM, this.currentGear, isThrottleOn);
            if (typeof audio.updateTireNoise === 'function') audio.updateTireNoise(this.speed, this.currentRoadType, this.passengersOnBoard);
            if (typeof audio.updateWeatherSound === 'function') audio.updateWeatherSound(this.speed, this.weather);

            document.getElementById('hud-speed').innerText = Math.floor(this.speed);
            // Şerit çizgilerinin görsel akış hızını otobüsün gerçek süratine bağla (0 km/s'de durur, 100 km/s'de hızla akar!)
            const laneLines = document.querySelectorAll('.lane-line');
            if (laneLines && laneLines.length > 0) {
                if (this.speed < 2) {
                    laneLines.forEach(ll => { ll.style.animationPlayState = 'paused'; });
                } else {
                    const durSec = Math.max(0.11, Math.min(1.1, 22 / Math.max(10, this.speed))).toFixed(2) + 's';
                    laneLines.forEach(ll => {
                        ll.style.animationPlayState = 'running';
                        ll.style.animationDuration = durSec;
                    });
                }
            }
            // Canlı Yakıt HUD Göstergesi
            const hudFuelVal = document.getElementById('hud-fuel-val');
            if (hudFuelVal) {
                const cap = (typeof this.getFuelCapacity === 'function') ? this.getFuelCapacity() : (this.fuelTankCapacity || 500);
                const curFuel = (this.currentFuelLiters !== undefined) ? this.currentFuelLiters : cap;
                const liters = Math.max(0, Math.floor(curFuel));
                const pct = Math.max(0, Math.min(100, Math.floor((curFuel / cap) * 100)));
                hudFuelVal.innerText = `%${pct} (${liters} L)`;
                if (pct > 30) hudFuelVal.style.color = '#4ade80';
                else if (pct > 15) hudFuelVal.style.color = '#facc15';
                else hudFuelVal.style.color = '#ef4444';
            }
            if (typeof SolarPrayerEngine !== 'undefined') {
                SolarPrayerEngine.update(this.clockMinutes, this.currentCity, this.speed, !!(this.frontDoorOpen || this.rearDoorOpen));
            }
            if (typeof PowertrainDynamicsEngine !== 'undefined') {
                PowertrainDynamicsEngine.updateThermodynamics(this, deltaTime);
            }

            if (typeof AkilliSistem !== 'undefined' && AkilliSistem.onCoPilotUpdate) {
                AkilliSistem.onCoPilotUpdate(this);
            }

            // Motor Panning (Aracın yalpalamasına göre motor sesinin sağ/sol hoparlöre kayması)
            if (typeof audio.updateBusPosition === 'function') {
                audio.updateBusPosition(this.lanePosition);
            }

        if (this.speed > 5) { this.wasMovingBeforeStop = true; }
        if (this.speed > 0) {
            // GERÇEKÇİ OYUN ÖLÇEĞİ: 1 gerçek kilometre = Oyun içinde 250 metre sürüş süresi (4 kat hızlı)
            // PROFESYONEL AKUSTİK: KİŞİLİĞE DUYARLI AKILLI DURACAK ZİLİ (Sabırsız 255m, Normal 205m, Dalgın Öğrenci 120m!)
            const smartBellDist = (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.getSmartBellDistance === 'function')
                ? window.HumanNpcVoices.getSmartBellDistance(this.currentStopIndex)
                : 220;
            if (this.currentDistanceToNext <= smartBellDist && !this.stopRequestBellTriggered && this.speed > 8 && this.isCareerFeatureUnlocked('bell_reardoor')) {
                const isFinalStop = !!(this.activeRouteData && this.activeRouteData.stops && (this.currentStopIndex === this.activeRouteData.stops.length - 1));
                const alighting = this.calculateExpectedAlighting(this.currentStopIndex, isFinalStop);

                if (alighting > 0) {
                    this.stopRequestBellTriggered = true;
                    if (typeof audio !== 'undefined' && typeof audio.playStopRequestBell === 'function') {
                        audio.playStopRequestBell();
                    }

                    const lamp = document.getElementById('hud-stop-request');
                    if (lamp) lamp.style.display = 'inline-block';

                    const bellMsg = "Duracak zili çaldı. Gelecek durakta inecek yolcu var.";
                    if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onStopBellRing(isFinalStop))) {
                        if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(bellMsg);
                        if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(bellMsg);
                    }
                }
            }

                // YALOVA/BAYBURT HİYERARŞİK HARİTA MOTORU DURAĞA YAKLAŞMA BİPİ (20 METRE KALA SİNYAL)
                if (this.activeRouteData && this.activeRouteData.isHierarchical) {
                    if (this.currentDistanceToNext <= 20 && this.currentDistanceToNext > 0 && !this.hierarchicalBeepPlayed) {
                        if (typeof MapEngine !== 'undefined' && MapEngine.playApproachingBeep) {
                            MapEngine.playApproachingBeep();
                        } else if (typeof audio !== 'undefined' && typeof audio.playNavChime === 'function') {
                            audio.playNavChime();
                        }
                        this.hierarchicalBeepPlayed = true;
                    }
                }

                this.copilotFirstStopWarned = true;
                // FAZ 1: DURAKTAN KALKIŞ ANONSU (Araç hareket edip hızlanınca)
                if (this.speed > 6 && !this.departAnnounced) {
                    this.departAnnounced = true;
                    if (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) {
                        const isInitial = (this.currentStopIndex === 0);
                        const isFinal = (this.currentStopIndex >= this.activeRouteData.stops.length - 1);
                        const nextStop = this.activeRouteData.stops[this.currentStopIndex];
                        if (nextStop && typeof audio !== 'undefined' && typeof audio.playBusAnnouncement === 'function') {
                            audio.playBusAnnouncement('depart', nextStop.name, {
                                isInitial: isInitial,
                                isFinal: isFinal,
                                routeName: this.activeRouteData.name || this.activeRouteData.hatNo
                            });
                        }
                    }
                }

                // DURAĞA 100 METRE KALA NET "BİP - BİP" SESLİ İKAZ VE YAKLAŞMA ANONSU
                if (this.currentDistanceToNext <= 100 && this.currentDistanceToNext > 15 && !this.stop100mBeepPlayed && this.speed > 1) {
                    this.stop100mBeepPlayed = true;
                    if (typeof audio !== 'undefined' && typeof audio.playStopApproachBeep === 'function') {
                        audio.playStopApproachBeep();
                    }
                }

                if (this.currentDistanceToNext <= 100 && this.currentDistanceToNext > 15 && !this.stopApproachAnnounced && this.speed > 2) {
                    this.stopApproachAnnounced = true;
                    const isFinalStop = this.activeRouteData && this.activeRouteData.stops && (this.currentStopIndex >= this.activeRouteData.stops.length - 1);
                    const nextStop = (this.activeRouteData && this.activeRouteData.stops) ? this.activeRouteData.stops[this.currentStopIndex] : null;
                    const stopName = nextStop ? nextStop.name : 'Sıradaki Durak';
                    if (typeof audio !== 'undefined' && typeof audio.playBusAnnouncement === 'function') {
                        audio.playBusAnnouncement('approach', stopName, { isFinal: isFinalStop, skipBeep: true });
                    } else if (typeof audio !== 'undefined' && typeof audio.speakNavigation === 'function') {
                        setTimeout(() => {
                            audio.speakNavigation(`${stopName} durağına 100 metre.`);
                        }, 520);
                    }
                }
                const distanceScale = 2.8; // Gerçekçi oyun sürat ölçeği (100 km/s'de mesafe, duraklar ve trafik canlı akar!)
                const distanceCovered = (this.speed / 3.6) * deltaTime * distanceScale;
                this.currentDistanceToNext -= distanceCovered;
                this.totalDistanceCovered += distanceCovered;
                this.currentLegDistanceCovered = (this.currentLegDistanceCovered || 0) + distanceCovered;

                // Dinamik Yakıt Tüketim Fiziği
                if (this.engineStarted || (typeof audio !== 'undefined' && audio.isEngineRunning)) {
                    const cap = (typeof this.getFuelCapacity === 'function') ? this.getFuelCapacity() : (this.fuelTankCapacity || 500);
                    if (this.currentFuelLiters === undefined) this.currentFuelLiters = cap;

                    if (this.speed > 0) {
                        const distKm = (this.speed / 3600) * deltaTime;
                        const consRate = (typeof this.getFuelConsumptionPer100km === 'function') ? this.getFuelConsumptionPer100km() : 30;
                        let throttleFactor = 1.0;
                        const hasRetarder = (this.isRetarderActive || (this.retarderLevel && this.retarderLevel > 0));
                        if (hasRetarder && !this.keys.w && !this.keys.arrowup) {
                            throttleFactor = 0.05; // Retarder devredeyken enjeksiyon kesme (Sıfıra yakın tüketim)
                        } else if (!this.keys.w && !this.keys.arrowup) {
                            throttleFactor = 0.2; // Gazsız süzülme
                        }
                        const passCount = this.passengersOnBoard || 0;
                        let loadFactor = 1.0 + (passCount * 0.003);
                        if (this.currentSlopePct > 0) {
                            loadFactor *= (1.0 + (this.currentSlopePct * 0.12)); // Her %1 eğim motor yakıt tüketimini %12 artırır
                        }
                        // Arka plandaki akıllı enjeksiyon ve eğim adaptasyonu
                        const activeChipFuel = (typeof BusFleet !== 'undefined' && BusFleet.getBusChip) ? BusFleet.getBusChip(null, this) : null;
                        const chipFuelMult = (activeChipFuel && activeChipFuel.activeMode) ? activeChipFuel.activeMode.fuelMultiplier : 1.0;
                        const burned = distKm * (consRate / 100) * throttleFactor * loadFactor * chipFuelMult;
                        this.currentFuelLiters = Math.max(0, this.currentFuelLiters - burned);
                    } else {
                        // Rölanti yakıt tüketimi
                        const idleBurn = 0.00065 * deltaTime;
                        this.currentFuelLiters = Math.max(0, this.currentFuelLiters - idleBurn);
                    }

                    const currentPct = Math.floor((this.currentFuelLiters / cap) * 100);

                    // Düşük yakıt ikazları
                    if (currentPct <= 15 && currentPct > 5 && !this.fuelWarned15) {
                        this.fuelWarned15 = true;
                        if (typeof audio !== 'undefined' && audio.speak) {
                            audio.speak("Dikkat! Yakıt seviyesi kritik, yüzde 15 kaldı. En yakın tesisten mazot alınız.");
                        }
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast("⛽ Düşük Yakıt Uyarısı (%15)", "warning");
                        }
                    } else if (currentPct <= 5 && currentPct > 0 && !this.fuelWarned5) {
                        this.fuelWarned5 = true;
                        if (typeof audio !== 'undefined' && audio.speak) {
                            audio.speak("Acil ikaz! Yakıt tükenmek üzere, sadece yüzde 5 kaldı!");
                        }
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast("🚨 Acil: Yakıt Tükeniyor (%5)", "error");
                        }
                    } else if (this.currentFuelLiters <= 0 && this.engineStarted) {
                        this.engineStarted = false;
                        this.isDriving = false;
                        this.speed = 0;
                        this.acceleration = 0;
                        if (typeof audio !== 'undefined' && typeof audio.stopEngine === 'function') {
                            audio.stopEngine();
                        }
                        const stallMsg = "Yakıtınız tamamen tükendi! Motor durdu. İlerlemek için Tesis (Shift+J) menüsünden veya W tuşuyla acil durum yedek bidonundan yakıt alınız.";
                        const humanFuelRage = (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onOutOfFuelStall === 'function')
                            ? window.HumanNpcVoices.onOutOfFuelStall(this.passengersOnBoard)
                            : false;
                        if (!humanFuelRage && typeof audio !== 'undefined' && audio.speak) audio.speak(stallMsg);
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("⚠️ Yakıt Bitti! Motor Durdu", "error");
                    }
                } // 3D Ses uzayı için ilerleme kaydı

                if (this.currentDistanceToNext <= 0) {
                    // BUG FIX: Çekici sanayiye götürürken normal durak mantığı çalışmamalı!
                    if (this.isBeingTowed) {
                        this.isBeingTowed = false;
                        this.isDriving = false;
                        this.speed = 0;
                        this.acceleration = 0;
                        this.steeringAngle = 0;

                        // MOTORU SUSTUR VE PARK ET
                        if (typeof audio.stopEngine === 'function') audio.stopEngine();

                        const sanayiTitle = (typeof this.getActiveSanayiName === 'function') ? this.getActiveSanayiName() : "Tekirdağ Sanayi Sitesi";
                        if (typeof audio.speak === 'function') audio.speak(`${sanayiTitle} kademesine yavaşça park ettik. Motor kapatıldı. Geçmiş olsun kaptan.`);
                        document.getElementById('nav-feedback').innerText = `${sanayiTitle.toLocaleUpperCase('tr-TR')} - VARIŞ`;
                        document.getElementById('hud-speed').innerText = `0`;

                        // Sanayi moduna geç
                        if (typeof SanayiMechanic !== 'undefined') SanayiMechanic.start();
                        return;
                    } else {
                        this.arriveAtStop();
                        return;
                    }
                }
                const remMeters = Math.max(0, Math.round(this.currentDistanceToNext || 0));
                if (remMeters >= 1000) {
                    document.getElementById('hud-distance').innerText = (remMeters / 1000).toFixed(1) + " km";
                } else {
                    document.getElementById('hud-distance').innerText = remMeters + " m";
                }

                // ETA (Tahmini Varış Süresi - gerçek sürüş ölçeğine uyumlu)
                if (this.speed < 5 || !remMeters) {
                    document.getElementById('hud-eta').innerText = "--:--";
                } else {
                    let timeInHours = (remMeters / 1000) / (this.speed * 2.8);
                    let timeInSeconds = Math.max(1, Math.floor(timeInHours * 3600));
                    let mins = Math.floor(timeInSeconds / 60);
                    let secs = timeInSeconds % 60;
                    document.getElementById('hud-eta').innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                }
            }

            // DAKİKLİK VE ZAMANLAMA SAPMASI HESABI (DELTA ZAMANI)
            if (this.isDriving && this.activeRouteData && this.activeRouteData.stops && this.activeRouteData.stops[this.currentStopIndex]) {
                const schedTime = this.activeRouteData.stops[this.currentStopIndex].scheduledMinutes;
                if (schedTime !== undefined) {
                    let delta = this.clockMinutes - (schedTime % 1440);
                    if (delta < -720) delta += 1440;
                    else if (delta > 720) delta -= 1440;
                    const timingEl = document.getElementById('hud-timing-val');
                    if (timingEl) {
                        if (Math.abs(delta) <= 1.0) {
                            timingEl.innerText = "Vaktinde (0 Dk)";
                            timingEl.style.color = "#4ade80";
                        } else if (delta < -1.0) {
                            const earlyMins = Math.abs(Math.round(delta));
                            timingEl.innerText = `-${earlyMins} Dk (Erken)`;
                            timingEl.style.color = "#38bdf8";
                        } else {
                            const lateMins = Math.round(delta);
                            timingEl.innerText = `+${lateMins} Dk (Rötar)`;
                            timingEl.style.color = "#facc15";
                        }
                    }
                }
            }

            // YOLCU KONFOR ENDEKSİ (PCI) - EĞİTİM VE HOŞGÖRÜ SİSTEMİ
            // Rampa açıkken hareket engeli (Güvenlik Kilidi)
            if (this.isRampDeployed && (this.keys.w || this.keys.arrowup)) {
                this.speed = 0;
                this.acceleration = 0;
                const now = performance.now();
                if (!this.lastRampWarnTime || now - this.lastRampWarnTime > 5000) {
                    this.lastRampWarnTime = now;
                    if (typeof audio !== 'undefined' && audio.speak) {
                        audio.speak("Rampa açıkken hareket edilemez. U tuşuyla rampayı kapatınız.");
                    }
                }
            }

        if (this.isDriving && deltaTime > 0) {
            const decel = (this.lastRecordedSpeed - this.speed) / deltaTime;
            const isTrainingFloorActive = !!(this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus));
            if (decel > 28 && this.speed > 25) {
                // Yolcuların sert frende savrulma ve ani şok/çığlık tepkisi
                if (this.passengersOnBoard > 0 && typeof audio !== 'undefined' && audio.playPassengerShock) {
                    audio.playPassengerShock();
                }
                const curBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
                const rigidity = (curBus && curBus.chassisRigidity) ? curBus.chassisRigidity : 70;
                const baseDeduct = isTrainingFloorActive ? 0.5 : 3.5;
                const brakeDeduct = baseDeduct * Math.max(0.4, 1.0 - (((rigidity - 60) / 40) * 0.55));
                const minComfort = isTrainingFloorActive ? 90 : 0;
                this.passengerComfort = Math.max(minComfort, this.passengerComfort - brakeDeduct);
                
                const now = performance.now();
                if (!this.lastHarshBrakeWarningTime || now - this.lastHarshBrakeWarningTime > 8000) {
                    this.lastHarshBrakeWarningTime = now;
                    if (typeof window.HumanNpcVoices !== 'undefined') {
                        window.HumanNpcVoices.onRoughDriving('brake', this.passengersOnBoard);
                    }
                    if (typeof UI !== 'undefined' && UI.showToast) {
                        UI.showToast(`⚠️ Sert Fren! Kademeli frenleme daha konforludur (Konfor: %${Math.round(this.passengerComfort)})`, isTrainingFloorActive ? 'info' : 'warning');
                    }
                } else {
                    // Konfor hızlı ve cömert biçimde %100'e toparlanır
                    this.passengerComfort = Math.min(100, this.passengerComfort + (deltaTime * 2.5));
                }
            } else if (this.speed > 10) {
                // Sarsıntısız akıcı sürüşte konfor kademeli biçimde toparlanır (araç dururken kendi kendine dolmaz)
                const regenRate = isTrainingFloorActive ? 2.5 : 0.35;
                this.passengerComfort = Math.min(100, this.passengerComfort + (deltaTime * regenRate));
            }
            
            const comfortEl = document.getElementById('hud-comfort-val');
            if (comfortEl) {
                const cVal = Math.round(this.passengerComfort);
                comfortEl.innerText = `%${cVal}`;
                comfortEl.style.color = cVal >= 80 ? '#4ade80' : (cVal >= 60 ? '#facc15' : '#ef4444');
            }

            // Kasis Mantığı (Speed Bump) - Gerçek Kasisler + Nadir Sürpriz Kasisler
            if (this.kasisDistance === null && this.totalDistanceCovered > 500) {
                let foundRealBump = false;

                // 1. Gerçek Kasis Kontrolü (Haritadan gelen routeBumps)
                if (this.routeBumps && this.routeBumps.length > 0) {
                    let nextBumpIndex = this.routeBumps.findIndex(b => !b.passed && b.distance - this.totalDistanceCovered > 0 && b.distance - this.totalDistanceCovered < 350);
                    if (nextBumpIndex !== -1) {
                        this.routeBumps[nextBumpIndex].passed = true;
                        this.kasisDistance = 300;
                        foundRealBump = true;
                        if (typeof audio.speakNavigation === 'function') audio.speakNavigation("300 metre ileride kasis var.");
                    }
                }

                // BUG FIX 5: Sürpriz Kasis Spam Hatası (Cooldown/Mesafe Kilidi Eklendi)
                if (!this.lastRandomKasisDistance) this.lastRandomKasisDistance = 0;
                // Deterministik Kasis Formülü: Şehir içi güzergahlarda her 2200 metrede bir kasis uyarısı
                if (!foundRealBump && (this.totalDistanceCovered - this.lastRandomKasisDistance >= 2200)) {
                    this.lastRandomKasisDistance = this.totalDistanceCovered; // En az 1 km sonra tekrar çıkabilir
                    this.kasisDistance = 300; // 300 metre ileride kasis
                    if (typeof audio.speakNavigation === 'function') audio.speakNavigation("300 metre ileride kasis var.");
                }
            }

            if (this.kasisDistance !== null) {
                let traveled = (this.speed / 3.6) * deltaTime * 2.8; // gerçek sürat ölçeğiyle uyumlu mesafe
                this.kasisDistance -= traveled;

                if (this.kasisDistance <= 0) {
                    // Kasisten geçiş anı
                    if (this.speed > 35) { // Kasise hızlı girildiğinde yolcuların sarsılma iniltisi
                        if (this.passengersOnBoard > 0 && typeof audio !== 'undefined' && audio.playPassengerBump) {
                            audio.playPassengerBump();
                        }
                        if (typeof window.HumanNpcVoices !== 'undefined') {
                            window.HumanNpcVoices.onRoughDriving('kasis', this.passengersOnBoard);
                        }
                    }
                    if (this.speed > 45) { // 45 km/h kasis hız limiti
                        // Hız aşımına bağlı parça sağlamlık grubu hasar formülü
                        const excess = this.speed - 45;
                        const curBus = (typeof BusFleet !== 'undefined' && BusFleet.getSelectedBus) ? BusFleet.getSelectedBus() : null;
                        const rigidityFactor = (curBus && curBus.chassisRigidity) ? (curBus.chassisRigidity / 75) : 1.0;
                        const group2Shield = 1.75 * rigidityFactor; // 2. Grup (Alt Takım: Egzoz ve Süspansiyon Körükleri) 1.75x dayanımlıdır

                        this.busDamage.health = Math.max(0, this.busDamage.health - Math.max(2, Math.round((excess * 0.35) / rigidityFactor)));
                        if (typeof audio.playUnderbodyHit === 'function') audio.playUnderbodyHit();

                        if (excess >= 25) { // 70 km/h ve üzeri: Ağır darbe (2. Grup Alt Takım + 4. Grup Şasi hafif darbe)
                            const exhDmg = Math.round(45 / (group2Shield * 0.65));
                            const suspDmg = Math.round(35 / (group2Shield * 0.65));
                            this.busDamage.exhaust = Math.min(100, (this.busDamage.exhaust || 0) + exhDmg);
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + suspDmg);
                            // Ana çelik şasi (4.0x dayanım) yalnızca bu kadar ağır darbede hafif zorlanır
                            this.busDamage.chassis = Math.min(100, (this.busDamage.chassis || 0) + Math.max(3, Math.round(excess / (4.0 * rigidityFactor))));
                            if (typeof audio.speak === 'function') audio.speak("Kasise aşırı hızlı girdik! Egzoz ve havalı süspansiyon körükleri ağır hasar aldı, çelik şasi darbeyi göğüsledi!");
                        } else if (excess >= 10) { // 55 - 70 km/h arası: Orta darbe (Sadece Alt Takım etkilenir, Şasi sağlam kalır)
                            const exhDmg = Math.round(25 / (group2Shield * 0.65));
                            const suspDmg = Math.round(18 / (group2Shield * 0.65));
                            this.busDamage.exhaust = Math.min(100, (this.busDamage.exhaust || 0) + exhDmg);
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + suspDmg);
                            if (typeof audio.speak === 'function') audio.speak("Kasise hızlı girdik, altını vurduk. Egzoz ve süspansiyon körükleri hasar aldı; ana şasi sağlam.");
                        } else { // 45 - 55 km/h arası: Hafif sıyrık
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + 5);
                            if (typeof audio.speak === 'function') audio.speak("Kasisten biraz hızlı geçtik, süspansiyon körükleri darbeyi emdi ve egzoz sağlam kurtuldu.");
                        }
                    } else {
                        // Güvenli geçiş sesi (Hafif zıplama)
                        if (typeof audio !== 'undefined' && typeof audio.playSuspensionBounce === 'function') {
                            audio.playSuspensionBounce();
                        }
                    }
                    this.kasisDistance = null; // Kasis geçildi
                    this.kasisWarned = false;
                }
            }

            // Durakta veya Işıkta Uzun Bekleme Homurtusu (Sabırsızlık & Bıkkınlık)
            if (this.isDriving && this.speed === 0 && this.passengersOnBoard > 0) {
                this.stationaryWaitTimer = (this.stationaryWaitTimer || 0) + deltaTime;
                if (this.stationaryWaitTimer > 28) { // 28 saniyeden fazla durulursa
                    this.stationaryWaitTimer = 0;
                    if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onLongStationaryWait())) {
                        if (typeof audio !== 'undefined' && audio.playPassengerGroan) {
                            audio.playPassengerGroan();
                        }
                    }
                }
            } else {
                this.stationaryWaitTimer = 0;
            }

            // Egzoz Koptuysa Sürtünme ve Motor Sesi Kontrolü
            if (this.busDamage.exhaust >= 100) {
                if (typeof audio.stopExhaustWarning === 'function') audio.stopExhaustWarning();
                if (typeof audio.isExhaustBroken !== 'undefined') audio.isExhaustBroken = true;
                if (this.speed > 0) {
                    if (typeof audio.startExhaustDrag === 'function') audio.startExhaustDrag();
                    if (typeof audio.updateExhaustDrag === 'function') audio.updateExhaustDrag(this.speed);
                } else {
                    if (typeof audio.stopExhaustDrag === 'function') audio.stopExhaustDrag();
                }
            } else if (this.busDamage.exhaust >= 50 && this.busDamage.exhaust < 100) {
                // ERKEN UYARI (Hafif tıslama/ıslık sesi)
                if (typeof audio.isExhaustBroken !== 'undefined') audio.isExhaustBroken = false;
                if (typeof audio.stopExhaustDrag === 'function') audio.stopExhaustDrag();

                if (this.speed > 0) {
                    if (typeof audio.startExhaustWarning === 'function') audio.startExhaustWarning();
                    if (typeof audio.updateExhaustWarning === 'function') audio.updateExhaustWarning(this.speed);
                } else {
                    if (typeof audio.stopExhaustWarning === 'function') audio.stopExhaustWarning();
                }
            } else {
                if (typeof audio.stopExhaustWarning === 'function') audio.stopExhaustWarning();
                if (typeof audio.stopExhaustDrag === 'function') audio.stopExhaustDrag();
                if (typeof audio.isExhaustBroken !== 'undefined') audio.isExhaustBroken = false;
            }
        }

        // KLİMA VE SICAKLIK FİZİĞİ
        // ==========================================

        // Yolcu Sıcaklık Tepkileri (Tolerans Sistemi)
        if (this.passengersOnBoard > 0) {
            let comfortRange = this.isACOn ? 4 : 2; // Klima açıksa tolerans daha yüksek
            if (this.busTemperature > (22 + comfortRange) || this.busTemperature < (22 - comfortRange)) {
                this.passengerAngerTimer += deltaTime;
                if (this.passengerAngerTimer > 30) { // 30 saniye boyunca şikayetçi oldular
                    this.passengerAngerTimer = 0; // Sayacı sıfırla, tekrar şikayet etmeleri için zaman ver
                    
                    if (this.busTemperature > (22 + comfortRange)) {
                        const complaints = [
                            '"Affedersiniz yandık, klimayı açar mısınız?"',
                            '"İçerisi hamam gibi oldu, nefes alamıyoruz!"',
                            '"Çok sıcak, pişiyoruz burada!"'
                        ];
                        const pickedHot = complaints[Math.floor(Math.random() * complaints.length)];
                        document.getElementById('passenger-dialog').innerText = pickedHot;
                        document.getElementById('passenger-feedback').innerText = "Yolcular sıcaktan rahatsız oldu.";
                        document.getElementById('passenger-feedback').style.color = '#ef4444';
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast(`🥵 Yolcu: ${pickedHot} (Klima için K tuşu)`, 'warning');
                        }
                        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin()) && typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
                            audio.updateNvdaLiveRegion(`Yolcular sıcaktan bunaldı: ${pickedHot} Klimayı açmak için K tuşuna basın.`);
                        }
                    } else if (this.busTemperature < (22 - comfortRange)) {
                        const complaints = [
                            '"Burası buz gibi oldu, donduracaksın bizi!"',
                            '"Affedersiniz üşüyoruz, ısıtıcıyı açar mısınız?"',
                            '"Çok soğuk, hasta olacağız!"'
                        ];
                        const pickedCold = complaints[Math.floor(Math.random() * complaints.length)];
                        document.getElementById('passenger-dialog').innerText = pickedCold;
                        document.getElementById('passenger-feedback').innerText = "Yolcular soğuktan rahatsız oldu.";
                        document.getElementById('passenger-feedback').style.color = '#ef4444';
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast(`🥶 Yolcu: ${pickedCold} (Kalorifer için K tuşu)`, 'warning');
                        }
                        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin()) && typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
                            audio.updateNvdaLiveRegion(`Yolcular soğuktan üşüdü: ${pickedCold} Kaloriferi açmak için K tuşuna basın.`);
                        }
                    }
                }
            } else {
                // Sıcaklık idealse yolcular sakinleşir
                if (this.passengerAngerTimer > 0) {
                    this.passengerAngerTimer -= deltaTime * 2; // Hızlıca sakinleşirler
                    if (this.passengerAngerTimer < 0) this.passengerAngerTimer = 0;
                }
            }
        }

            // Kabin sıcaklığı PowertrainDynamicsEngine.updateThermodynamics tarafından tek merkezden hesaplanır
            this.cabinTemperature = this.busTemperature;
            const isAnyWindowOpen = !!(typeof audio !== 'undefined' && audio.isWindowOpen);
            if (document.getElementById('hud-temp')) {
                const rainInfo = (this.weather === 'rainy' && this.rainMmPerHour > 0) ? ` | 🌧️ ${this.rainMmPerHour} mm/s` : '';
                const safeBusTemp = (typeof this.busTemperature === 'number' && !isNaN(this.busTemperature)) ? Math.floor(this.busTemperature) : 22;
                const safeOutTemp = (typeof this.temperature === 'number' && !isNaN(this.temperature)) ? this.temperature : 18;
                const acTag = (this.isACOn && !isAnyWindowOpen) ? ((safeOutTemp <= 15 || safeBusTemp < 19) ? ' [ISITMA]' : ' [AC]') : '';
                document.getElementById('hud-temp').innerText = `${safeBusTemp}°C (Dış: ${safeOutTemp}°C)${acTag}${rainInfo}`;
            }

            // Yolcu Kalabalık Ambiyansı ve Homurdanma Kontrolü (Kabin mırıltısı PowertrainDynamicsEngine'de speed > 2 ile tek merkezden yönetilir)
            if (typeof audio !== 'undefined') {
                if (audio.updateCrowdAmbience) {
                    audio.updateCrowdAmbience(this.passengersOnBoard, this.frontDoorOpen || this.rearDoorOpen, !this.isDriving);
                }
                // Konfor %65'in altına düşerse arka sıralardan memnuniyetsiz homurdanmalar yükselir
                if (this.passengersOnBoard > 0 && this.passengerComfort < 65 && audio.playPassengerDiscontent) {
                    audio.playPassengerDiscontent();
                }
                // Ağır vasıta geri vites ikaz düdüğü ve geri manevra (Yalnızca dururken geri manevra istendiğinde devreye girer, tuş bırakıldığı an susar)
                const reverseKeyHeld = !!(this.keys.s || this.keys.arrowdown) && !(this.keys.w || this.keys.arrowup);
                if (this.isDriving && this.speed === 0 && reverseKeyHeld) {
                    if (this._startedBrakingWhileMoving) {
                        this._stoppedBrakeHoldTime = (this._stoppedBrakeHoldTime || 0) + deltaTime;
                        if (this._stoppedBrakeHoldTime >= 0.85) {
                            this._startedBrakingWhileMoving = false;
                        }
                    }
                    if (!this._startedBrakingWhileMoving && canAccelerate && !this.isEmergencyBrakeLocked && audio.isEngineRunning) {
                        if (audio.startReverseBeep) audio.startReverseBeep();
                        const revMeters = (6.5 / 3.6) * deltaTime * 2.8;
                        const maxLegBack = (this.currentLegTotalDistance || 1500) + 60;
                        this.currentDistanceToNext = Math.min(maxLegBack, (this.currentDistanceToNext || 0) + revMeters);
                        this.currentLegDistanceCovered = Math.max(0, (this.currentLegDistanceCovered || 0) - revMeters);
                        const remBack = Math.max(0, Math.round(this.currentDistanceToNext || 0));
                        const distElBack = document.getElementById('hud-distance');
                        if (distElBack) {
                            distElBack.innerText = remBack >= 1000 ? ((remBack / 1000).toFixed(1) + " km") : (remBack + " m");
                        }
                        audio.updateEngineSound(4, 960, 1, false);
                    } else {
                        if (audio.stopReverseBeep) audio.stopReverseBeep();
                    }
                } else {
                    if (audio.stopReverseBeep) audio.stopReverseBeep();
                }
            }

            // Yayalar (NPC) - Sürekli devrede (Çekicideyken DE çalışır, trafik akar)
            this.spawnAndMoveNPCs(deltaTime);

            // Yağmurlu/Karlı havada camda su damlaları veya kar efekti (Silecek mantığı)
            if (this.weather === 'rainy' || this.weather === 'snowy') {
                this.thunderTimer = (this.thunderTimer || 0) + deltaTime;
                if (this.weather === 'rainy' && this.thunderTimer > 35) { // Her 35-40 saniyede bir uzaktan gök gürültüsü
                    this.thunderTimer = 0;
                    if (typeof audio !== 'undefined' && audio.playThunderclap) {
                        audio.playThunderclap();
                        if (typeof window.HumanNpcVoices !== 'undefined') {
                            window.HumanNpcVoices.onThunderclap(this.passengersOnBoard);
                        }
                    }
                }
                if (audio.isWiperOn) {
                    document.getElementById('weather-overlay').style.opacity = '0';
                } else {
                    // Silecek kapalıysa cam yavaş yavaş kapanır
                    let currentOpacity = parseFloat(document.getElementById('weather-overlay').style.opacity || 0);
                    document.getElementById('weather-overlay').style.opacity = Math.min(0.8, currentOpacity + deltaTime * 0.05).toString();
                }
            } else {
                document.getElementById('weather-overlay').style.opacity = '0';
            }

            this.updateBusVisuals();
        } catch (loopErr) {
            console.error('[GameLoop Error]', loopErr);
        } finally {
            if (this.isDriving) {
                this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
            }
        }
    },

    spawnAndMoveNPCs: function (deltaTime) {
        // YÜZDELİK İHTİMALLER KALDIRILDI - FORMÜLE BAĞLI TRAFİK DALGABOYU MİMARİSİ

        // 1. ZAMANA BAĞLI TRAFİK YOĞUNLUK KATSAYISI FORMÜLÜ (Rush-Hour Density Factor)
        const hour = (this.clockMinutes || 720) / 60;
        // Sabah zirvesi (07:30 - 09:30) ve akşam zirvesi (17:00 - 19:30) yoğunluk artışı
        const morningRush = Math.max(0, 1 - Math.abs(hour - 8.2) / 1.5) * 0.8;
        const eveningRush = Math.max(0, 1 - Math.abs(hour - 18.2) / 1.5) * 0.9;
        const baseDensity = (hour >= 6 && hour <= 23) ? 0.7 : 0.25; // Gece sakin, gündüz canlı
        const trafficDensity = baseDensity + morningRush + eveningRush; // 0.25 ile 2.1 arası deterministik katsayı

        // 2. KAT EDİLMESİ GEREKEN HEDEF DALGABOYU / MESAFE FORMÜLÜ (Wavelength in meters)
        // Yoğun saatte her ~220 metrede bir araç; gece sakinliğinde her ~750 metrede bir araç
        const spawnIntervalDistance = Math.round(450 / trafficDensity);
        const distanceSinceLastSpawn = (this.totalDistanceCovered || 0) - (this.lastNPCSpawnDistance || 0);

        // Şart: Hızımız en az 15 km/h, çekicide değiliz, durağa en az 95m var, yolda aktif araç yok ve gereken yol kat edilmiş
        const safeDistFromStopForSpawn = (typeof this.currentDistanceToNext !== 'number' || this.currentDistanceToNext > 95);
        if (!this.isBeingTowed && safeDistFromStopForSpawn && this.speed >= 15 && this.activeNPCs.length === 0 && distanceSinceLastSpawn >= spawnIntervalDistance) {
            this.lastNPCSpawnDistance = this.totalDistanceCovered;
            this.npcVehicleIndex = (this.npcVehicleIndex || 0) + 1;

            // 3. DETERMINİSTİK 10'LUK TRAFİK DÖNGÜSÜ (Sıfır İhtimal, Sabit Matematiksel Sıra)
            const cycle = this.npcVehicleIndex % 10;
            let npcType = 'oncoming';
            let startX = 22;
            let startY = 650;
            let baseSpeed = 55;

            if (cycle === 3) {
                // Önümüzde Aynı Yönde Seyreden Yavaş Araç (Kamyonet/Taksi)
                npcType = 'ahead';
                startX = 64; // Sağ seyir şeridi
                startY = 400;
                baseSpeed = 42; // Otobüsten yavaş (arkadan yetişebiliriz)
            } else if (cycle === 6) {
                // Bizi Sollayan Hızlı Araç
                npcType = 'overtaking';
                startX = 28; // Sol sollama şeridi
                startY = -350; // Arkamızda doğar
                baseSpeed = this.speed + 35; // Bizim hızımızdan daima 35 km/h hızlı
            } else if (cycle === 9) {
                // Hatalı Sollama Yapan Karşı Araç (Erken sesli ikaz ve kornalı refleks senaryosu)
                npcType = 'hazard';
                startX = 48; // Orta şeride taşmış
                startY = 680;
                baseSpeed = 60;
            } else {
                // Normal Karşı Şerit Trafiği (Sol şerit: x = 21.0 - 24.0)
                npcType = 'oncoming';
                startX = 21.0 + (cycle % 3) * 1.5; // Sol şeridin içinde düzenli konum
                startY = 650;
                baseSpeed = 50 + (cycle * 3); // 50, 53, 56, 62, 65, 71, 74 km/h
            }

            // Başlangıç pan değeri mesafeye göre dar bir açıyla başlar
            let dx = startX - this.lanePosition;
            let initialAngle = Math.min(1.0, 50 / (Math.abs(startY) * 0.4 + 30));
            let initialPan = (dx / 30) * initialAngle;
            initialPan = Math.max(-1, Math.min(1, initialPan));

            let audioObj = audio.playNPCSound(initialPan);
            if (audioObj) {
                // GERÇEK NEWTON VE ARAÇ DİNAMİĞİ FİZİK VERİLERİ
                const mass = (npcType === 'ahead') ? 2600 : 1450; // Kamyonet vs. Binek Araç
                this.activeNPCs.push({
                    type: npcType,
                    x: startX,
                    y: startY,
                    targetX: startX,
                    lateralVelocity: 0,
                    speed: baseSpeed * 0.9, // İlk başlangıç hızı
                    targetSpeed: baseSpeed,  // Hedef seyir hızı
                    acceleration: 0,        // Anlık ivme (m/s^2)
                    baseSpeed: baseSpeed,   // Nominal fabrika hızı
                    mass: mass,             // Araç ağırlığı (kg)
                    audioObj: audioObj,
                    hasCollided: false,
                    warned: false,
                    horned: false,
                    isBraking: false
                });
            }
        }

        for (let i = this.activeNPCs.length - 1; i >= 0; i--) {
            let npc = this.activeNPCs[i];
            npc.lifeTime = (npc.lifeTime || 0) + deltaTime;

            if (npc.hasCollided) {
                // ÇARPIŞMA MOMENTUM VE SAVRULMA FİZİĞİ (Newton 3. Yasa)
                if (npc.slideX) {
                    npc.x += npc.slideX * deltaTime * 2;
                    npc.slideX *= Math.pow(0.92, deltaTime * 60); // Asfalt sürtünmesi sönümlemesi
                }
                if (npc.slideY) {
                    npc.y += npc.slideY * deltaTime * 2;
                    npc.slideY *= Math.pow(0.92, deltaTime * 60);
                }
                npc.speed = Math.max(0, npc.speed - (60 * deltaTime)); // Çarpışan araç hızla durur
                npc.y -= this.speed * deltaTime * 1.5;
            } else {
                // --- GERÇEK FİZİK KURALLARINA UYGUN ARAÇ YÜRÜTME MOTORU ---
                if (npc.type === 'overtaking' && !npc.merged) {
                    // Otobüs sonradan hızlansa bile arkadan sollayan araç geride asılı kalmaz
                    npc.baseSpeed = Math.max(npc.baseSpeed, this.speed + 24);
                }
                let desiredSpeed = npc.baseSpeed;

                // 1. Hava Durumu ve Zemin Sürtünme Katsayısı Etkisi
                if (this.weather === 'rainy') {
                    // Yağmur mm miktarına göre NPC güvenli takip ve sürüş hızı (ıslak zemin temkini)
                    const rainFactor = Math.max(0.75, 1.0 - ((this.rainMmPerHour || 5.0) * 0.016));
                    desiredSpeed *= rainFactor;
                } else if (this.weather === 'snowy') {
                    desiredSpeed *= 0.65; // Karda araçlar temkinli ve yavaş seyreder
                }

                // 2. Kasis Yaklaşımı: Kasis varsa NPC kasis için fren lambalarını yakıp yavaşlar
                if (this.kasisDistance !== null && this.kasisDistance > 0 && this.kasisDistance < 90 && !npc.yielded) {
                    desiredSpeed = Math.min(desiredSpeed, 26); // Kasis hızı 26 km/s
                    npc.isBraking = true;
                } else {
                    npc.isBraking = false;
                }

                // 3. Viraj Güvenlik Limiti (Merkezkaç Kuvveti Fiziği)
                if (this.roadCurvature && Math.abs(this.roadCurvature) > 0.05) {
                    desiredSpeed *= 0.85; // Virajda savrulmamak için hız kesilir
                }

                // 4. Sollayan Araç Çarpışma Önleme & Güvenli Şerit Değiştirme Mantığı
                if (npc.type === 'overtaking' && !npc.merged && npc.y > -155 && npc.y < -10 && Math.abs(npc.x - this.lanePosition) < 22) {
                    // Oyuncu sol şeridi kapatıyorsa arkadan körü körüne çarpmak yerine boş şeride geçer veya takip hızına düşer!
                    const openSideX = (this.lanePosition < 48) ? 68 : 24;
                    npc.targetX = openSideX;
                    npc.evasive = true;
                    if (Math.abs(openSideX - npc.x) > 10 && npc.y > -55) {
                        desiredSpeed = Math.max(0, this.speed - 2);
                    }
                    if (!npc.horned && typeof audio !== 'undefined' && audio.playNPCHorn) {
                        npc.horned = true;
                        audio.playNPCHorn((npc.x - this.lanePosition) / 30);
                    }
                }
                if (npc.type === 'overtaking' && npc.y > 60 && !npc.merged) {
                    npc.targetX = 64; // Otobüsün 60 metre önüne geçince güvenle sağ şeride oturur
                    npc.merged = true;
                }

                // Aynı hızda takılı kalıp sonraki trafiği kilitlemeyi önleme (24 sn üstü yaşam süresi)
                if (npc.lifeTime > 24 && (npc.type === 'ahead' || npc.type === 'overtaking')) {
                    desiredSpeed = Math.max(desiredSpeed, this.speed + 26);
                    if (Math.abs(npc.x - this.lanePosition) < 22) {
                        npc.targetX = (this.lanePosition > 58) ? 22 : 82;
                        npc.evasive = true;
                    }
                }

                // 5. Motor İvmelenmesi ve Disk Fren Dinamiği (Newton Fiziği)
                npc.targetSpeed = desiredSpeed;
                const accelRate = (npc.yielded || npc.evasive) ? 6.5 : 3.5;
                if (npc.speed < npc.targetSpeed) {
                    npc.speed += accelRate * (3.6 * deltaTime);
                    if (npc.speed > npc.targetSpeed) npc.speed = npc.targetSpeed;
                } else if (npc.speed > npc.targetSpeed) {
                    // Frenleme: 5.5 m/s^2 hidrolik disk fren gücü
                    npc.speed -= 5.5 * (3.6 * deltaTime);
                    if (npc.speed < npc.targetSpeed) npc.speed = npc.targetSpeed;
                }

                // 6. Şerit Değiştirme Yanal Fiziği (Acil kaçışta çevik ve sönümlü direksiyon manevrası!)
                if (npc.targetX !== undefined) {
                    const diffX = npc.targetX - npc.x;
                    if (Math.abs(diffX) > 0.25) {
                        if (npc.evasive) {
                            const maxStep = 46 * deltaTime;
                            const step = Math.sign(diffX) * Math.min(Math.abs(diffX), Math.max(Math.abs(diffX) * 4.2 * deltaTime, Math.min(Math.abs(diffX), maxStep * 0.78)));
                            npc.x += step;
                        } else {
                            let lateralForce = diffX * 6.5;
                            npc.lateralVelocity = (npc.lateralVelocity || 0) + lateralForce * deltaTime;
                            npc.lateralVelocity *= Math.pow(0.84, deltaTime * 60); // Direksiyon toparlama sönümü
                            npc.x += npc.lateralVelocity * deltaTime;
                        }
                    } else {
                        npc.x = npc.targetX;
                        npc.lateralVelocity = 0;
                    }
                }

                // 7. Bağıl Yol Hareketi (Diferansiyel Koordinat Sistemi)
                if (npc.type === 'oncoming' || npc.type === 'hazard') {
                    npc.y -= (this.speed + npc.speed) * deltaTime * 1.5;
                } else if (npc.type === 'ahead') {
                    npc.y -= (this.speed - npc.speed) * deltaTime * 1.5;
                } else if (npc.type === 'overtaking') {
                    npc.y += (npc.speed - this.speed) * deltaTime * 1.5;
                }
            }

            // --- TEHLİKE VE ERKEN YOL NAVİGASYONU UYARILARI ---
            if (!npc.hasCollided && !this.isBeingTowed) {
                if (npc.type === 'hazard' && npc.y < 350 && npc.y > 100 && !npc.warned) {
                    npc.warned = true;
                    if (audio.playNPCHorn) audio.playNPCHorn((npc.x - this.lanePosition) / 30);
                    if (typeof audio.speakNavigation === 'function') {
                        audio.speakNavigation("Karşıdan araç geliyor, sağ şeride geçin.");
                    }
                }
                if (npc.type === 'ahead' && npc.y < 120 && npc.y > 40 && !npc.warned && Math.abs(npc.x - this.lanePosition) < 22) {
                    npc.warned = true;
                    if (typeof audio.speakNavigation === 'function') {
                        audio.speakNavigation("Önde yavaş araç var.");
                    }
                }

                // AKILLI NEZAKET VE OYUNU TIKAMAMA KORUMASI (Anti-Gridlock Courtesy Yield)
                if (npc.type === 'ahead' && npc.y < 45 && npc.y > 10 && Math.abs(npc.x - this.lanePosition) < 20) {
                    npc.targetX = (this.lanePosition > 60) ? 24 : 82; // Oyuncunun boş bıraktığı şeride çekilir
                    npc.evasive = true;
                    npc.baseSpeed = Math.max(npc.baseSpeed, this.speed + 22); // Kalıcı olarak gaz verip uzaklaşır!
                    npc.targetSpeed = npc.baseSpeed;
                    if (!npc.yielded) {
                        npc.yielded = true;
                        if (typeof audio.speakNavigation === 'function') {
                            audio.speakNavigation("Yol açıldı.");
                        }
                    }
                }
            }

            // --- MÜKEMMEL 3D SPATIAL AUDIO FORMÜLÜ ---
            let apparentX = npc.x;
            if (this.roadCurvature) {
                let curveOffset = (this.roadCurvature || 0) * (Math.min(600, Math.max(0, Math.abs(npc.y))) / 600) * 0.25;
                apparentX -= curveOffset;
            }

            // 1. Dinamik Stereo Panning (Mesafe açısına göre kademeli açılır!)
            let dx = apparentX - this.lanePosition;
            let angleSpread = Math.min(1.0, 50 / (Math.abs(npc.y) * 0.4 + 25));
            let currentPan = (dx / 30) * angleSpread;
            currentPan = Math.max(-1, Math.min(1, currentPan));

            // 2. Kademeli Ses Seviyesi Formülü (Uzaklaşırken YAVAŞ YAVAŞ sönümlenir)
            let vol = 0;
            if (npc.y >= 0) {
                vol = 1 - (npc.y / 700);
            } else {
                vol = 1 - (Math.abs(npc.y) / 500);
            }
            vol = Math.max(0, Math.min(1, vol));

            // 3. Doppler Pitch Formülü: Hız ve yöne bağlı frekans kayması
            let dopplerRate = (npc.y >= 0) ? (1.04 + Math.min(0.08, this.speed / 200)) : (0.92 - Math.min(0.06, this.speed / 200));

            const masterNpcVol = (typeof audio !== 'undefined')
                ? (audio.isMuted ? 0 : (typeof audio.gameSoundVolume === 'number' ? audio.gameSoundVolume : 1.0))
                : 1.0;
            const effectiveNpcVol = Math.max(0, Math.min(1, vol * masterNpcVol));

            if (npc.audioObj && npc.audioObj.howlObj && !npc.hasCollided && (!npc.audioObj.isStopped || !npc.audioObj.isStopped())) {
                npc.audioObj.howlObj.stereo(currentPan, npc.audioObj.soundId);
                npc.audioObj.howlObj.volume(effectiveNpcVol, npc.audioObj.soundId);
                npc.audioObj.howlObj.rate(dopplerRate, npc.audioObj.soundId);
            }

            // --- TEHLİKELİ YAKIN GEÇİŞ (SIFIR GEÇME - KORNA & KIZGIN SÜRÜCÜ) ---
            if (!npc.hasCollided && !npc.nearMissTriggered && Math.abs(npc.y) <= 10 && this.speed > 42) {
                const distLat = Math.abs(npc.x - this.lanePosition);
                if (distLat >= 20 && distLat <= 27 && typeof window.HumanNpcVoices !== 'undefined') {
                    npc.nearMissTriggered = true;
                    window.HumanNpcVoices.onNearMiss(npc.x < this.lanePosition ? 'left' : 'right');
                }
            }

            // --- ÇARPIŞMA VE FİZİKSEL HASAR (KİNETİK ENERJİ FORMÜLÜ) ---
            if (!npc.hasCollided && Math.abs(npc.y) <= 12) {
                const isRearEndImpact = (npc.type === 'overtaking' && !npc.merged && npc.speed > this.speed);
                if (!this.isBeingTowed && (this.speed >= 15 || isRearEndImpact) && Math.abs(npc.x - this.lanePosition) < 20) {
                    npc.hasCollided = true;
                    if (npc.audioObj && typeof npc.audioObj.stop === 'function') {
                        npc.audioObj.stop();
                        npc.audioObj = null;
                    }

                    npc.baseSpeed = 0;
                    npc.slideX = (this.lanePosition > 50) ? -80 : 80;
                    npc.slideY = isRearEndImpact ? -Math.max(25, (npc.speed - this.speed) * 1.2) : (this.speed * 1.5);
                    if (typeof audio !== 'undefined' && typeof audio.playTireScreech === 'function') {
                        audio.playTireScreech(isRearEndImpact ? 0.75 : 1.0);
                        setTimeout(() => audio.stopTireScreech(), 1500);
                    }

                    // KİNETİK ENERJİ HASAR FORMÜLÜ: Arkadan darbede bağıl hız farkı, diğer çarpışmalarda v^2 / 110
                    const impactVel = isRearEndImpact ? Math.max(18, npc.speed - this.speed) : this.speed;
                    let damageAmount = Math.max(5, Math.min(100, Math.round(Math.pow(impactVel, 2) / (isRearEndImpact ? 145 : 110))));

                    // Garaj ve Filo Sahası Koruması (Kapalı Hangar, Güvenlik Kameraları ve Çevre Aydınlatması)
                    if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
                        const garageLvl = CompanySystem.getInstitutionLevel('bus_garage');
                        if (garageLvl === 2) {
                            damageAmount = Math.max(3, Math.round(damageAmount * 0.75)); // %25 Yıpranma Azalımı
                        } else if (garageLvl >= 3) {
                            damageAmount = Math.max(2, Math.round(damageAmount * 0.50)); // %50 Yıpranma Azalımı (Kapalı Lojistik Hangar Koruması)
                        }
                    }

                    let oldHealth = this.busDamage.health;
                    this.busDamage.health -= damageAmount;
                    this.busDamage.health = Math.max(0, this.busDamage.health);

                    // Şeride ve parça sağlamlık kademesine göre bölgesel hasar ve uyarılar
                    const relCrashX = npc.x - this.lanePosition;
                    const useHumanCrash = (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin());
                    let crashSummaryText = "";
                    const extraDamageNotes = [];
                    let crashSide = "front";
                    if (isRearEndImpact) {
                        crashSide = "rear";
                        this.lastRearHitTime = performance.now();
                        const exhDmg = Math.max(6, Math.round(damageAmount / 1.4));
                        this.busDamage.exhaust = Math.min(100, (this.busDamage.exhaust || 0) + exhDmg);
                        if (this.calculateCrashOutcome(damageAmount, 2) >= 1) {
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + Math.round(damageAmount / 2.0));
                        }
                        crashSummaryText = `Arkadan çarptılar! Egzoz ve arka tampon yüzde ${exhDmg} hasar aldı.`;
                    } else if (relCrashX < -8) {
                        crashSide = "left";
                        // Hassas dış donanım (Sol Cam - 1.0x)
                        let outcome = this.calculateCrashOutcome(damageAmount, 1);
                        if (outcome === 2) {
                            this.busDamage.leftWindow = 100;
                            crashSummaryText = "Sol taraftan çarptık! Sol cam tamamen kırıldı.";
                        } else if (outcome === 1) {
                            this.busDamage.leftWindow = Math.max(this.busDamage.leftWindow, 50);
                            crashSummaryText = "Sol taraftan çarptık! Sol cam çatladı, yüzde elli hasarlı.";
                        } else {
                            crashSummaryText = "Sol taraftan hafif sürttük! Cam kırılmadı.";
                        }
                        // Orta-ağır yan darbede sol süspansiyon körüğü etkilenir (1.75x)
                        if (this.calculateCrashOutcome(damageAmount, 2) >= 1) {
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + Math.round(damageAmount / 1.75));
                        }
                    } else if (relCrashX > 8) {
                        crashSide = "right";
                        // Hassas dış donanım (Sağ Cam - 1.0x)
                        let outcome = this.calculateCrashOutcome(damageAmount, 1);
                        if (outcome === 2) {
                            this.busDamage.rightWindow = 100;
                            crashSummaryText = "Sağ taraftan çarptık! Sağ cam tamamen kırıldı.";
                        } else if (outcome === 1) {
                            this.busDamage.rightWindow = Math.max(this.busDamage.rightWindow, 50);
                            crashSummaryText = "Sağ taraftan çarptık! Sağ cam çatladı, yüzde elli hasarlı.";
                        } else {
                            crashSummaryText = "Sağ taraftan hafif sürttük! Cam kırılmadı.";
                        }
                        if (this.calculateCrashOutcome(damageAmount, 2) >= 1) {
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + Math.round(damageAmount / 1.75));
                        }
                    } else {
                        crashSide = "front";
                        // ÖNDEN ÇARPIŞMA: Darbe sırasıyla Far/Silecek -> Ön Çelik Tampon & Şanzıman -> Motor & Şasi üzerinden sönümlenir
                        const frontBumpDmg = Math.max(4, Math.round(damageAmount / 1.8));
                        this.busDamage.front = Math.min(100, (this.busDamage.front || 0) + frontBumpDmg);
                        crashSummaryText = `Önden çarpıştık! Ön çelik tampon ve kaporta ${frontBumpDmg} puan hasar aldı.`;

                        // Ön Farlar (1.0x)
                        let hlOutcome = this.calculateCrashOutcome(damageAmount, 1);
                        if (hlOutcome === 2) {
                            this.busDamage.headlights = 100;
                            if (this.isHeadlightsOn) {
                                this.isHeadlightsOn = false;
                                if (typeof audio.playHeadlightBust === 'function') audio.playHeadlightBust();
                            }
                            extraDamageNotes.push("Ön farlar tamamen kırıldı.");
                        } else if (hlOutcome === 1) {
                            this.busDamage.headlights = Math.max(this.busDamage.headlights, 50);
                            extraDamageNotes.push("Ön farlar yüzde elli hasar aldı.");
                        }

                        // Silecek Motoru (1.0x)
                        let wpOutcome = this.calculateCrashOutcome(damageAmount, 1);
                        if (wpOutcome === 2) {
                            this.busDamage.wipers = 100;
                            if (typeof audio.isWiperOn !== 'undefined' && audio.isWiperOn) {
                                if (typeof audio.toggleWipers === 'function') audio.toggleWipers();
                            }
                            extraDamageNotes.push("Silecek motoru tamamen kırıldı.");
                        } else if (wpOutcome === 1) {
                            this.busDamage.wipers = Math.max(this.busDamage.wipers, 50);
                            extraDamageNotes.push("Silecek mekanizması yüzde elli hasar aldı.");
                        }

                        // Fren Körükleri ve Süspansiyon (1.75x)
                        if (this.calculateCrashOutcome(damageAmount, 2) >= 1) {
                            const g2Dmg = Math.round(damageAmount / 1.75);
                            this.busDamage.brakes = Math.min(100, (this.busDamage.brakes || 0) + Math.round(g2Dmg * 0.7));
                            this.busDamage.suspension = Math.min(100, (this.busDamage.suspension || 0) + Math.round(g2Dmg * 0.8));
                        }

                        // Şanzıman ve Retarder (2.6x)
                        if (this.calculateCrashOutcome(damageAmount, 3) >= 1) {
                            const g3Dmg = Math.round(damageAmount / 2.6);
                            this.busDamage.transmission = Math.min(100, (this.busDamage.transmission || 0) + g3Dmg);
                        }

                        // Dizel Motor Bloğu ve Ana Çelik Şasi (4.0x)
                        if (this.calculateCrashOutcome(damageAmount, 4) >= 1) {
                            const g4Dmg = Math.round(damageAmount / 4.0);
                            this.busDamage.engine = Math.min(100, (this.busDamage.engine || 0) + g4Dmg);
                            this.busDamage.chassis = Math.min(100, (this.busDamage.chassis || 0) + Math.round(g4Dmg * 0.8));
                            extraDamageNotes.push(`Motor bloğu ve ana çelik şasi yüzde ${g4Dmg} sarsıntı hasarı aldı.`);
                        }
                    }

                    if (oldHealth >= 50 && this.busDamage.health < 50 && this.busDamage.health >= 25) {
                        extraDamageNotes.push("Kritik uyarı: Aracın sağlığı yüzde ellinin altına düştü.");
                    } else if (oldHealth >= 25 && this.busDamage.health < 25 && this.busDamage.health >= 20) {
                        extraDamageNotes.push("Kritik uyarı: Aracın sağlığı yüzde yirmi beşin altına düştü!");
                    }

                    if (extraDamageNotes.length > 0) {
                        crashSummaryText = `${crashSummaryText} ${extraDamageNotes.join(" ")}`.trim();
                    }
                    if (!useHumanCrash && crashSummaryText && typeof audio !== 'undefined' && audio.speak) {
                        audio.speak(crashSummaryText);
                    }

                    audio.updateAcoustics(this.busDamage.leftWindow, this.busDamage.rightWindow);
                    this.speed = (crashSide === "rear") ? Math.max(0, this.speed - 12) : 0;
                    audio.playCrash();
                    if (useHumanCrash) {
                        if (crashSide === "rear" && typeof window.HumanNpcVoices.onRearEndHit === 'function') {
                            window.HumanNpcVoices.onRearEndHit(crashSummaryText);
                        } else {
                            window.HumanNpcVoices.onCollision(crashSide, damageAmount, this.passengersOnBoard, crashSummaryText);
                        }
                    }

                    if (this.busDamage.health < 20) {
                        this.triggerTowTruck();
                    } else {
                        this.showWarning(crashSide === "rear" ? "ARKADAN ÇARPTILAR! Egzoz hasar aldı." : "KAZA YAPTINIZ! Araç hasar aldı.", useHumanCrash);
                    }
                }
            }

            // Çarpışmış ve savrulması bitmiş aracı veya arkamızda/önde menzilden çıkmış aracı temizle (Karşıdan 650-680m uzaktan yaklaşan oncoming/hazard araçları ilk karede silmemek için yön kontrolü şart!)
            const isRecedingAhead = (npc.type === 'ahead' || npc.type === 'overtaking') && npc.y > 680 && vol <= 0.01;
            const isRecedingBehind = npc.y < -520 || (npc.y < -490 && vol <= 0.01);
            const isSettledWreck = npc.hasCollided && Math.abs(npc.slideX || 0) < 2 && Math.abs(npc.slideY || 0) < 2;
            if (isRecedingBehind || npc.y > 850 || isRecedingAhead || isSettledWreck) {
                if (npc.audioObj) npc.audioObj.stop();
                this.activeNPCs.splice(i, 1);
            }
        }
    },

    getActiveSanayiName: function () {
        const city = this.currentCity || "Tekirdağ";
        if (city !== "Tekirdağ") {
            return `${city} Oto Sanayi Sitesi`;
        }
        const dist = (this.activeRouteData && (this.activeRouteData.ilce || (this.activeRouteData.district && this.activeRouteData.district !== 'İlçeler Arası' ? this.activeRouteData.district : null))) || this.activeDistrict || "Süleymanpaşa";
        const tekSanayiMap = {
            "Süleymanpaşa": "Tekirdağ 100. Yıl Sanayi Sitesi",
            "Çorlu": "Çorlu Yeni Sanayi Sitesi",
            "Çerkezköy": "Çerkezköy OSB Sanayi Sitesi",
            "Kapaklı": "Kapaklı Sanayi Sitesi",
            "Ergene": "Velimeşe OSB Sanayi Sitesi",
            "Velimeşe": "Velimeşe OSB Sanayi Sitesi",
            "Saray": "Saray Sanayi Sitesi",
            "Muratlı": "Muratlı Sanayi Sitesi",
            "Marmaraereğlisi": "Marmaraereğlisi Sanayi Sitesi",
            "Hayrabolu": "Hayrabolu Sanayi Sitesi",
            "Malkara": "Malkara Sanayi Sitesi",
            "Şarköy": "Şarköy Sanayi Sitesi"
        };
        return tekSanayiMap[dist] || "Tekirdağ 100. Yıl Sanayi Sitesi";
    },

    triggerTowTruck: function () {
        if (!this.isDriving && !this.animationFrameId) return; // BUG FIX: Aynı saniyede birden fazla kaza olursa (çift NPC'ye çarpma vs.) paralel evren (çift gameLoop) oluşmasını engeller
        this.isDriving = false; // Oyunu geçici durdur
        cancelAnimationFrame(this.animationFrameId); // BUG FIX: Frame döngüsünü tamamen iptal et
        this.animationFrameId = null; // Guard için sıfırla

        audio.stopEngine();
        if (typeof audio.stopLowAirAlarm === 'function') audio.stopLowAirAlarm();

        // BUG FIX: Kaza anında hava durumu efektlerini ve silecekleri kapat
        if (typeof audio.stopWeather === 'function') audio.stopWeather();
        if (audio.isWiperOn) audio.toggleWipers();

        // BUG FIX: Çekiciye binerken eski engelleri ve NPC'leri temizle
        if (document.getElementById('obstacles-container')) {
            document.getElementById('obstacles-container').innerHTML = '';
        }
        this.obstacles = [];
        this.stopAndClearActiveNPCs();
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.stopTimersOnly === 'function') {
            window.HumanNpcVoices.stopTimersOnly();
        }

        document.getElementById('nav-feedback').innerText = "ARAÇ PERT OLDU! ÇEKİCİ BEKLENİYOR...";
        document.getElementById('nav-feedback').style.color = '#ef4444';

        this.showWarning("ARAÇ PERT OLDU! ÇEKİCİ ÇAĞRILIYOR.", true);
        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playTowArrive())) {
            audio.speak("Aracınız çok ağır hasar aldı ve yola devam edemezsiniz. Çekici çağrılıyor, lütfen bekleyin. Sizi sanayiye götürüyoruz.");
        }

        // Kaza anını ve yolcu manifestosunu kaydet (Sanayi sonrası kaldığımız yerden devam etmek için)
        const evacuatedCount = this.passengersOnBoard || 0;
        this.savedState = {
            routeId: this.activeRouteId,
            routeData: JSON.parse(JSON.stringify(this.activeRouteData)),
            stopIndex: this.currentStopIndex,
            distance: this.currentDistanceToNext,
            roadType: this.currentRoadType,
            passengersOnBoard: evacuatedCount,
            totalPassengersBoardedInRoute: this.totalPassengersBoardedInRoute || 0,
            npcRoster: (typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.roster) ? JSON.parse(JSON.stringify(window.HumanNpcVoices.roster)) : null,
            simulatedPassengers: (typeof window.HumanNpcVoices !== 'undefined' && Array.isArray(window.HumanNpcVoices.simulatedPassengers)) ? JSON.parse(JSON.stringify(window.HumanNpcVoices.simulatedPassengers)) : []
        };

        // Çekici üstündeyken yolcular ikame otobüse tahliye edilir (sanayiye yolcuyla gidilmez!)
        if (evacuatedCount > 0) {
            this.passengersOnBoard = 0;
            this.updateHudPassengersDisplay();
            if (typeof window.HumanNpcVoices !== 'undefined') {
                window.HumanNpcVoices.roster = { yasli: 0, ogrenci: 0, tam: 0, standing: 0, hasKid: false };
                window.HumanNpcVoices.simulatedPassengers = [];
            }
            if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.stopPassengerMurmurIfNeeded === 'function') {
                RoleplaySystem.stopPassengerMurmurIfNeeded();
            }
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(`🚌 Güvenlik Tahliyesi: ${evacuatedCount} yolcu ikame araca aktarıldı.`, 'info');
            }
        }

        // 8 Saniye sonra çekici ile yola çık (Menüye çıkılırsa iptal edilebilmesi için referanslı!)
        if (this.towDepartTimer) clearTimeout(this.towDepartTimer);
        this.towDepartTimer = setTimeout(() => {
            this.towDepartTimer = null;
            const drvScreen = document.getElementById('driving-screen');
            if (!drvScreen || drvScreen.classList.contains('hidden')) return;
            const sanayiName = this.getActiveSanayiName();
            this.activeRouteData = {
                hatNo: "ÇEKİCİ",
                guzergah: `Kaza Yeri -> ${sanayiName}`,
                stops: [
                    { name: sanayiName, ad: sanayiName, id: "sanayi", anons: `${sanayiName} kademesine hoş geldiniz.`, gercekMesafeSonraki: 5 }
                ]
            };
            this.currentStopIndex = 0;
            this.currentDistanceToNext = 5000; // 5 km sürecek
            this.currentRoadType = "Asfalt Cadde";

            // Çekici üzerindeyken bir daha ölmemek için canı fulle
            this.busDamage.health = 100;

            // BUG FIX: Direksiyonu ve şerit pozisyonunu merkeze al ki çekici başlar başlamaz yoldan çıkma (sonsuz kaza döngüsü) yaşanmasın!
            this.lanePosition = 50;
            this.steeringAngle = 0;

            audio.speak(`Aracınız çekiciye yüklendi. ${sanayiName} istikametine doğru otomatik olarak yola çıkıldı.`);
            audio.startEngine(); // BUG FIX: Çekiciye bindiğimizde de motor sesini aç

            // Otomatik sürüşü başlat
            this.isBeingTowed = true;
            this.isDriving = true;
            this.lastFrameTime = performance.now();
            this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t)); // Doğru şekilde yeni döngü başlat

        }, 8000); // Konuşma bitene kadar bekle
    },

    updateBusVisuals: function () {
        const bus = document.getElementById('bus-sprite');
        bus.style.left = `${this.lanePosition}%`;
    },

    arriveAtStop: function () {
        const stopData = (this.activeRouteData && this.activeRouteData.stops) ? this.activeRouteData.stops[this.currentStopIndex] : null;
        const isFinalStop = (this.activeRouteData && this.activeRouteData.stops) ? (this.currentStopIndex >= this.activeRouteData.stops.length - 1) : false;

        // Yaşayan Yolcu Diyalogları (Yağmurda şemsiye, sabah günaydın; son durak vedası ise arka kapı açılıp yolcular inerken söylenir!)
        if (this.weather === 'rainy' && typeof audio !== 'undefined' && typeof audio.playUmbrellaShake === 'function') {
            audio.playUmbrellaShake();
        }

        if (!isFinalStop && this.clockMinutes >= 390 && this.clockMinutes <= 510 && !(this.activeRouteData && (this.activeRouteData.emptyBus || this.activeRouteData.isTraining || this.activeRouteData.passengersAllowed === false))) {
            // Sabah 06:30 - 08:30 arası (Canlı insan sesi aktifse robotik TTS susar, gerçek insan günaydın der!)
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin())) {
                const morningGreetings = [
                    "Günaydın kaptanım, hayırlı işler.",
                    "Kolay gelsin kaptan, hayırlı sabahlar.",
                    "Günaydın, iyi görevler kaptan."
                ];
                const randGreet = morningGreetings[Math.floor(Math.random() * morningGreetings.length)];
                setTimeout(() => {
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(randGreet);
                }, 800);
            }
        }

        // stopData ve isFinalStop fonksiyon başında güvenle tanımlandı

        const stopEffDist = (stopData && stopData.district)
            || (this.activeRouteData && (this.activeRouteData.ilce || (this.activeRouteData.district !== 'İlçeler Arası' ? this.activeRouteData.district : null)))
            || this.activeDistrict
            || "Süleymanpaşa";

        // DURAK KEŞİF VE KOLEKSİYON SİSTEMİ TETİKLEYİCİSİ
        if (typeof StopDiscovery !== 'undefined' && stopData && stopData.name) {
            StopDiscovery.onReachStop(stopData.name, stopEffDist);
        }

        // ŞEHİR ÖNEMLİ SİMGE NOKTASI (Sadece durağa tam varılınca ekran okuyucu sesli okur, bilgi vermez)
        if (typeof CityLandmarksEngine !== 'undefined' && stopData && stopData.name) {
            CityLandmarksEngine.onArriveAtStop(this.currentCity, stopEffDist, stopData.name);
        }

        if (this.slammedDoorDepartTimer) {
            clearTimeout(this.slammedDoorDepartTimer);
            this.slammedDoorDepartTimer = null;
        }
        if (this.stopIdleTimer) {
            clearTimeout(this.stopIdleTimer);
            this.stopIdleTimer = null;
        }
        // Yolcu matematiğini başta hesapla (Canlı simüle yolcularla birebir uyumlu, baz bekleyenYolcu korunarak!)
        const isTrainingEmpty = !!(this.activeRouteData && (this.activeRouteData.emptyBus || this.activeRouteData.isTraining || this.activeRouteData.passengersAllowed === false));
        let alighting = this.calculateExpectedAlighting(this.currentStopIndex, isFinalStop);
        let riotWalkoutCount = 0;
        if (!isTrainingEmpty && typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.pendingRiotWalkout && this.passengersOnBoard > 0) {
            riotWalkoutCount = Math.min(Math.max(0, this.passengersOnBoard - alighting), 2);
            alighting = Math.min(this.passengersOnBoard, alighting + riotWalkoutCount);
            window.HumanNpcVoices.pendingRiotWalkout = false;
            window.HumanNpcVoices.angerLevel = 3;
        }
        this.pendingRiotWalkoutCount = riotWalkoutCount;
        if (stopData && typeof stopData._baseBekleyen !== 'number') {
            stopData._baseBekleyen = (typeof stopData.bekleyenYolcu === 'number') ? stopData.bekleyenYolcu : 5;
        }
        let rawWaiting = stopData ? stopData._baseBekleyen : 5;
        const { seatCapacity: stopSeatCap, totalCapacity: stopTotalCap } = this.getSeatAndTotalCapacity();
        const isCoachOrIntercityStop = this.isCoachVehicle();
        if (!isTrainingEmpty && rawWaiting > 0) {
            let demandMult = 1.0;
            if (!isCoachOrIntercityStop && typeof PowertrainDynamicsEngine !== 'undefined') {
                demandMult *= PowertrainDynamicsEngine.getDemandMultiplier(this.clockMinutes);
            }
            if (typeof CompanySystem !== 'undefined' && CompanySystem.data) {
                const pMult = (typeof CompanySystem.data.ticketPricingMultiplier === 'number' && !isNaN(CompanySystem.data.ticketPricingMultiplier))
                    ? CompanySystem.data.ticketPricingMultiplier : 1.0;
                if (pMult < 1.0) demandMult *= 1.15;
                else if (pMult >= 1.55) demandMult *= 0.65;
                else if (pMult >= 1.25) demandMult *= 0.90;
                if (CompanySystem.data.hqUpgrades && CompanySystem.data.hqUpgrades.terminalPlatform && (this.currentStopIndex === 0 || (this.activeRouteData && this.activeRouteData.isIntercity))) {
                    demandMult *= 1.15;
                }
            }
            const maxStopQueue = isCoachOrIntercityStop
                ? Math.max(0, stopSeatCap - (this.passengersOnBoard - alighting))
                : Math.min(24, stopTotalCap);
            rawWaiting = Math.max(0, Math.min(maxStopQueue, Math.round(rawWaiting * demandMult)));
            if (stopData) stopData.bekleyenYolcu = rawWaiting;
        }
        if (this.hasWheelchairPassengerAtStop && !isTrainingEmpty && !isFinalStop && rawWaiting < 1) {
            rawWaiting = 1;
            if (stopData) stopData.bekleyenYolcu = 1;
        }
        const waiting = (isTrainingEmpty || isFinalStop) ? 0 : rawWaiting;

        if (isTrainingEmpty) {
            const emptyNotice = isFinalStop
                ? "Son test durağına vardınız. Aracı durdurup eğitimi tamamlayınız."
                : (stopData.name + " test durağına ulaştınız. Yolcusuz intikal devam ediyor. Kapıyı açarak durak yanaşma provası yapabilir veya seyre devam edebilirsiniz.");
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(emptyNotice);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🛑 " + emptyNotice, "info");
        }

        // PAS GEÇME MANTIĞI: İnecek veya binecek yoksa, eğitim modu değilse ve son durak değilse durmadan geç
        if (!isTrainingEmpty && !isFinalStop && alighting === 0 && waiting === 0) {
            this.currentStopIndex++;
            const passedStopName = (stopData && stopData.name) ? stopData.name : 'Mevcut Durak';
            audio.speakSequence([passedStopName + " durağını geçiyorsunuz.", "Yolcu olmadığı için duraklanmadı.", "Yeni rota hesaplanıyor."]);

            // Eğer varsa geçmiş UI uyarılarını temizle (yoldaki aktif NPC trafiği aniden silinmez, doğal akışında devam eder!)
            if (document.getElementById('obstacles-container')) {
                document.getElementById('obstacles-container').innerHTML = '';
            }
            this.obstacles = [];

            // Direkt bir sonraki durağın rotasını hesapla (hızı sıfırlamadan)
            this.planNextStop();
            return;
        }

        this.roadCurvature = 0;
        // ÖNEMLİ: Yolcular kapılar kapalıyken sayıdan düşmez; arka kapı (PageDown) açıldığında inerler!
        this.pendingAlightingAtStop = alighting;
        this.stopRequestBellTriggered = false;
        if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.updateHudPlateBadge === 'function') {
            RoleplaySystem.updateHudPlateBadge();
        }
        const bellHudArrive = document.getElementById('hud-stop-request');
        if (bellHudArrive) bellHudArrive.style.display = 'none';

        // Dakiklik değerlendirmesi (Canlı Yolcu Manifestosu iniş senkronu ise arka kapı açıldığında yapılır!)
        let timingArrivalNotice = "";
        let arrivalDelta = 0;
        if (stopData && stopData.scheduledMinutes !== undefined) {
            let delta = this.clockMinutes - (stopData.scheduledMinutes % 1440);
            if (delta < -720) delta += 1440;
            else if (delta > 720) delta -= 1440;
            arrivalDelta = delta;
            this.timingDeviations.push(delta);
            if (delta < -1.2) {
                const early = Math.abs(Math.round(delta));
                timingArrivalNotice = ` Durağa ${early} dakika erken vardınız. Kalkış saati bekleniyor.`;
            } else if (delta > 1.8) {
                const late = Math.round(delta);
                timingArrivalNotice = ` Sefer saatinde ${late} dakika rötar var.`;
            } else {
                timingArrivalNotice = " Tam saatinde nizami varış!";
                this.addMoney(20);
            }
            if (typeof window.HumanNpcVoices !== 'undefined') {
                window.HumanNpcVoices.onStopPunctuality(delta, waiting);
            }
        }
        this.lastStopArrivalDelta = arrivalDelta;
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onArriveAtStopCheck === 'function') {
            window.HumanNpcVoices.onArriveAtStopCheck(this.currentStopIndex, stopData ? stopData.name : '');
        }
        if (alighting === 0 && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.syncStopArrival === 'function') {
            window.HumanNpcVoices.syncStopArrival(0, this.passengersOnBoard, arrivalDelta, this.currentStopIndex, stopData ? stopData.name : '');
        }

        // Tekerlekli sandalye yolcusu uyarısı (Gerçek İnsan Sesli!)
        this.wheelchairPassengerBoardedAtStop = false;
        this.syncRampButtonUI();
        if (this.hasWheelchairPassengerAtStop) {
            const rampNotice = "Durağa yanaştınız. Durakta tekerlekli sandalyeli yolcu bekliyor. Rampayı açmak için U tuşuna veya Rampayı Aç düğmesine basınız.";
            const humanWheelchair = (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onWheelchairWaitingAtStop === 'function')
                ? setTimeout(() => { if (!this.isDriving && !this.isRampDeployed) window.HumanNpcVoices.onWheelchairWaitingAtStop(); }, 1800)
                : null;
            if (!humanWheelchair && typeof audio !== 'undefined' && audio.speak) audio.speak(rampNotice);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(rampNotice);
        }

        // Yağmurlu / Karlı havada durakta bekleyen yolculara (otobüste boş yer varken) ön kapıyı açmayı geciktirirsen dışarıdan cama vurup seslenirler!
        if (this.rainDoorWaitTimer) clearTimeout(this.rainDoorWaitTimer);
        const { totalCapacity: rainCheckCap } = this.getSeatAndTotalCapacity();
        if (!isTrainingEmpty && !isFinalStop && waiting > 0 && this.passengersOnBoard < rainCheckCap && (this.weather === 'rainy' || this.weather === 'snowy')) {
            this.rainDoorWaitTimer = setTimeout(() => {
                const { totalCapacity: nowRainCap } = this.getSeatAndTotalCapacity();
                if (!this.isDriving && !this.frontDoorOpen && this.passengersOnBoard < nowRainCap && (!stopData || stopData.bekleyenYolcu > 0) && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onRainStopWaitingForDoor === 'function') {
                    window.HumanNpcVoices.onRainStopWaitingForDoor();
                }
            }, 6200);
        }

        this.rampXPAwardedThisStop = false;
        this.isDriving = false;
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this.speed = 0;
        this.engineRPM = 800;
        this.currentGear = 1;
        audio.updateEngineSound(0, 800, 1);
        audio.updateTireNoise(0, null);
        if (typeof audio.updatePassengerCabinMurmur === 'function') audio.updatePassengerCabinMurmur(this.passengersOnBoard, false);
        if (typeof audio.updateCrowdAmbience === 'function') audio.updateCrowdAmbience(this.passengersOnBoard, false, true);
        if (typeof audio.stopLowAirAlarm === 'function') audio.stopLowAirAlarm();
        if (typeof audio.stopTireScreech === 'function') audio.stopTireScreech();
        if (typeof audio.stopReverseBeep === 'function') audio.stopReverseBeep();

        // Bir sonraki sefere başlarken otomatik frenleme/pompalama cezasını engellemek için tuşları sıfırla
        this.keys.s = false;
        this.keys.arrowdown = false;

        if (document.getElementById('obstacles-container')) {
            document.getElementById('obstacles-container').innerHTML = '';
        }
        this.obstacles = [];

        // BUG FIX: Kalan NPC'leri, aktif polis kovalamacası sirenini ve sokak kavgası döngülerini temizle (Durakta sonsuz siren/motor sesi hatasını engeller)
        this.stopAndClearActiveNPCs();
        if (typeof window.HumanNpcVoices !== 'undefined') {
            if (window.HumanNpcVoices.activePoliceChase && window.HumanNpcVoices.activePoliceChase.active && typeof window.HumanNpcVoices.stopPolicePursuit === 'function') {
                window.HumanNpcVoices.stopPolicePursuit();
            }
            if (window.HumanNpcVoices.activeStreetFight && typeof window.HumanNpcVoices.stopStreetFight === 'function') {
                window.HumanNpcVoices.stopStreetFight();
            }
        }

        document.getElementById('stop-title').innerText = (stopData && stopData.name) ? stopData.name : "Durak";


        document.getElementById('stop-waiting-count').innerText = waiting;
        document.getElementById('stop-alighting-count').innerText = alighting;

        document.getElementById('btn-front-door').disabled = false;
        document.getElementById('btn-front-door').innerText = "Ön Kapıyı Aç";
        document.getElementById('btn-rear-door').disabled = false;
        document.getElementById('btn-rear-door').innerText = "Arka Kapıyı Aç";

        // Önceki durak butonlarını ve yolcu olayını gizle
        document.getElementById('passenger-interaction').classList.add('hidden');
        this.insufficientBalanceTriggeredAtStop = false;
        this.runningPassengerTriggeredAtStop = false;
        this.activePassengerEvent = null;
        this.activeRunningPassenger = false;
        if (this.runningPassengerTimer) {
            clearTimeout(this.runningPassengerTimer);
            this.runningPassengerTimer = null;
        }
        const pChoiceBox = document.getElementById('passenger-choice-box');
        if (pChoiceBox) pChoiceBox.classList.add('hidden');
        const pRunningAlert = document.getElementById('running-passenger-alert');
        if (pRunningAlert) pRunningAlert.classList.add('hidden');

        const isFinalArrive = (this.activeRouteData && this.activeRouteData.stops) ? (this.currentStopIndex >= this.activeRouteData.stops.length - 1) : false;
        if (typeof audio !== 'undefined' && typeof audio.playBusAnnouncement === 'function') {
            audio.playBusAnnouncement('arrive', stopData.name, { isFinal: isFinalArrive });
        } else {
            audio.speakSequence(["Durağımız:", stopData.name]);
        }

        UI.switchScreen('stop-screen');
        this.updateHudPassengersDisplay();
        // İnecek yolcu varsa ama arka kapı 7 sn içinde açılmazsa seslenir, 13.5 sn içinde hâlâ açılmazsa kapıyı yumruklayıp bağırır!
        if (alighting > 0 && typeof window.HumanNpcVoices !== 'undefined') {
            if (this.rearDoorRemindTimer) clearTimeout(this.rearDoorRemindTimer);
            if (this.rearDoorRageTimer) clearTimeout(this.rearDoorRageTimer);
            this.rearDoorRemindTimer = setTimeout(() => {
                if (!this.isDriving && !this.rearDoorOpen && window.HumanNpcVoices.canSpeakInCabin()) {
                    window.HumanNpcVoices.playClip('amca_reardoor.mp3', {
                        pan: -0.35,
                        volume: 0.92,
                        nvdaText: 'Yolcu: Pardon, arka kapıyı açsana evladım, durakta ineceğiz!',
                        toastText: '🗣️ Yolcu: "Pardon! Arka kapıyı açsana evladım, durakta ineceğiz!" (PageDown)',
                        toastType: 'warning'
                    });
                }
            }, 7200);
            this.rearDoorRageTimer = setTimeout(() => {
                if (!this.isDriving && !this.rearDoorOpen && window.HumanNpcVoices.canSpeakInCabin()) {
                    window.HumanNpcVoices.onRearDoorBanging();
                }
            }, 13500);
        }
        if (isFinalArrive && alighting === 0 && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.evaluateInspectorAtFinalStop === 'function') {
            window.HumanNpcVoices.evaluateInspectorAtFinalStop(this);
        }
        // Durağa varış tamamlandı; kapılar henüz açılmadı. Kalkış işlemi yolcular binip kapılar kapandıktan sonra tetiklenir.
    },

    checkAutoDepart: function (fromGasKey = false) {
        if (this.departCountdownTimer) {
            clearTimeout(this.departCountdownTimer);
            this.departCountdownTimer = null;
            document.getElementById('global-progress-text').innerText = "";
            document.getElementById('global-progress-text').parentElement.classList.add('hidden');
        }

        // Koşan yolcu veya onay bekleyen yolcu olayı varsa hemen kalkış yapma (Gaza basıldıysa sebebini söyle!)
        if (this.activeRunningPassenger) {
            if (fromGasKey) {
                const rMsg = "Durağa koşan yolcu var! Almak için PageUp (Sayfa Yukarı) tuşuyla ön kapıyı açınız.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(rMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🏃 " + rMsg, "info");
            }
            return;
        }
        if (this.activePassengerEvent) {
            if (fromGasKey) {
                const eMsg = "Yetersiz bakiyeli yolcu kararınızı bekliyor! İzin vermek için Y, indirmek için N tuşuna basınız.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(eMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("💳 " + eMsg, "warning");
            }
            return;
        }

        const remAlightEl = document.getElementById('stop-alighting-count');
        const remAlightCount = remAlightEl ? (parseInt(remAlightEl.innerText, 10) || 0) : 0;
        if (remAlightCount > 0 && this.activeRouteData && Array.isArray(this.activeRouteData.stops)) {
            const isFinalStopNow = (this.currentStopIndex >= this.activeRouteData.stops.length - 1);
            const handledAlight = (!isFinalStopNow && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onMissedAlightBlock === 'function')
                ? window.HumanNpcVoices.onMissedAlightBlock()
                : false;
            if (!handledAlight && fromGasKey && typeof audio !== 'undefined' && audio.speak) {
                audio.speak(isFinalStopNow
                    ? "Son durakta araçta hâlâ yolcular var! Seferi tamamlamak için önce PageDown (Sayfa Aşağı) tuşuyla arka kapıyı açıp yolcuları indiriniz."
                    : "Durakta inecek yolcular var! Önce PageDown (Sayfa Aşağı) tuşuyla arka kapıyı açıp yolcuları indiriniz.");
            }
            if (fromGasKey && typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(isFinalStopNow
                    ? "🚪 Son durakta yolcuları indirmek için arka kapıyı açınız (PageDown)!"
                    : "🚪 İnecek yolcular var! Önce arka kapıyı açınız (PageDown).", "warning");
            }
            return;
        }
        const curStopWaitCheck = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
        if (this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop && curStopWaitCheck && curStopWaitCheck.bekleyenYolcu > 0) {
            const { totalCapacity } = this.getSeatAndTotalCapacity();
            if (this.passengersOnBoard < totalCapacity) {
                if (fromGasKey) {
                    const wcMsg = "Durakta tekerlekli sandalyeli yolcu rampanın açılmasını bekliyor! Lütfen U tuşuyla rampayı ve PageUp ile ön kapıyı açınız.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(wcMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("♿ " + wcMsg, "warning");
                }
                return;
            }
        }
        if (!this.frontDoorOpen && !this.rearDoorOpen && !this.isRampDeployed && audio.isEngineRunning) {
            if (this.stopIdleTimer) { clearTimeout(this.stopIdleTimer); this.stopIdleTimer = null; }
            this.departStop();
        }
    },

    departStop: function () {
        if (this.frontDoorOpen || this.rearDoorOpen) {
            if (typeof audio.speak === 'function') audio.speak("Kapılar açıkken hareket edemezsiniz!");
            return;
        }

        if (!this.activeRouteData || !Array.isArray(this.activeRouteData.stops) || this.currentStopIndex >= this.activeRouteData.stops.length - 1) {
            if (this.lostAndFoundCheckingInProgress) {
                this.pendingFinishAfterLostCheck = true;
                return;
            }
            if (!this.hasLostItemFound && !this.isTrainingRoute && !this.finalStopDepartTimer) {
                const waitNotice = "Son durak yolcu inişi tamamlandı. Koltuklarda unutulan eşya kontrolü için 4 saniye içinde J tuşuna basabilirsiniz.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitNotice);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🎒 Son Durak: Kayıp eşya kontrolü için 'J' tuşuna basabilirsiniz (4 sn)", "info");
                this.finalStopDepartTimer = setTimeout(() => {
                    this.finalStopDepartTimer = null;
                    if (this.lostAndFoundCheckingInProgress) {
                        this.pendingFinishAfterLostCheck = true;
                    } else {
                        this.finishRoute();
                    }
                }, 4000);
                return;
            }
            this.finishRoute();
            return;
        }

        this.isDriving = true; // Sürüş modunu aktif et
        this.currentStopIndex++;

        // BUG FIX: Kapı kapandığında rastgele yolcu ekleme ve hileli (magical) 50 ₺ verme hatası kaldırıldı.
        // Binişler zaten automatedTicketProcess() üzerinden doğru şekilde sayılıyor ve ücretlendiriliyor.

        UI.switchScreen('driving-screen');
        this.lastFrameTime = performance.now();
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));

        this.planNextStop();
    },

    boardingTimer: null,

    toggleFrontDoor: function () {
        // BUG FIX: Hareket halindeyken kapıların açılmasını engelle (Kapı Güvenlik Kilidi)
        if (!this.frontDoorOpen && this.speed > 5) {
            audio.speak("Güvenlik kilidi devrede. Araç hareket halindeyken kapılar açılamaz.");
            UI.showToast("Güvenlik Kilidi: Kapılar kilitli!", "error");
            return;
        }

        // Kaptan kararı bekleyen bakiye yetersiz yolcu varken ön kapı kapatılamaz (yüze kapı çarpma / askıda kalma hatasını engeller)
        if (this.frontDoorOpen && this.activePassengerEvent && this.activePassengerEvent.type === 'insufficient_balance') {
            const waitChoiceMsg = "Validatörde kararınızı bekleyen yolcu var! Kapıyı kapatmadan önce izin vermek için Y, indirmek için N tuşuna basınız.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitChoiceMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("💳 " + waitChoiceMsg, "warning");
            return;
        }

        // KOŞAN YOLCU ETKİLEŞİMİ: Kapı kapalıyken koşan yolcu varsa ve oyuncu kapıyı açarsa yolcu biner!
        if (!this.frontDoorOpen && this.activeRunningPassenger) {
            if (this.runningPassengerTimer) {
                clearTimeout(this.runningPassengerTimer);
                this.runningPassengerTimer = null;
            }
            this.activeRunningPassenger = false;
            const rAlert = document.getElementById('running-passenger-alert');
            if (rAlert) rAlert.classList.add('hidden');

            this.frontDoorOpen = true;
            const btn = document.getElementById('btn-front-door');
            if (btn) btn.innerText = "Ön Kapıyı Kapat";

            if (typeof audio !== 'undefined' && typeof audio.playPneumaticDoorOpen === 'function') audio.playPneumaticDoorOpen();
            else if (typeof audio !== 'undefined' && audio.playDoorOpen) audio.playDoorOpen();

            const { seatCapacity, totalCapacity } = this.getSeatAndTotalCapacity();
            if (this.passengersOnBoard >= totalCapacity) {
                const fullRunnerMsg = "Kapıyı açtınız ancak otobüs tamamen dolu olduğu için koşan yolcu binemedi.";
                const feedbackEl = document.getElementById('passenger-feedback');
                if (feedbackEl) {
                    feedbackEl.innerText = "Otobüs tamamen dolu, koşan yolcu binemedi.";
                    feedbackEl.style.color = "#ef4444";
                }
                if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.onBusFullAtStop(this.currentStopIndex);
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(fullRunnerMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚍 Otobüs Tamamen Dolu!", "warning");
                if (this.stopIdleTimer) clearTimeout(this.stopIdleTimer);
                this.stopIdleTimer = setTimeout(() => {
                    const isFinalIdle = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex >= this.activeRouteData.stops.length - 1));
                    if (!this.isDriving && !isFinalIdle && (this.pendingAlightingAtStop || 0) <= 0 && this.passengersOnBoard > 0 && (this.lastStopArrivalDelta || 0) >= -1.2 && !this.activePassengerEvent && !this.activeRunningPassenger && (this.frontDoorOpen || this.rearDoorOpen || !audio.isEngineRunning)) {
                        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onStopIdleScold === 'function') {
                            window.HumanNpcVoices.onStopIdleScold();
                        }
                    }
                }, 12500);
                return;
            }

            if (typeof audio !== 'undefined' && typeof audio.playSuccess === 'function') audio.playSuccess();

            const isRunnerStanding = this.passengersOnBoard >= seatCapacity;
            this.passengersOnBoard++;
            this.totalPassengersBoardedInRoute = (this.totalPassengersBoardedInRoute || 0) + 1;
            if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onPassengerBoarded === 'function') {
                window.HumanNpcVoices.onPassengerBoarded('tam', this.currentStopIndex, isRunnerStanding, this.clockMinutes, { silentGreeting: true });
            }
            this.addMoney(60);
            this.addXP(30);
            this.runningPassengerBonusCount = (this.runningPassengerBonusCount || 0) + 1;
            this.passengerComfort = Math.min(100, (this.passengerComfort || 90) + 5);

            const praise = "Helal olsun size, işe yetiştim sayenizde! Sizin gibi düşünceli kaptan zor bulunur!";
            const dialogEl = document.getElementById('passenger-dialog');
            if (dialogEl) dialogEl.innerText = `"${praise}"`;
            const feedbackEl = document.getElementById('passenger-feedback');
            if (feedbackEl) {
                feedbackEl.innerText = "🏃 Koşan yolcu kapıyı açtığınız için bindi! +60 ₺ Yetişme Primi / +30 XP";
                feedbackEl.style.color = "#22c55e";
            }

            this.updateHudPassengersDisplay();

            const fullMsg = `Kapıyı açtınız ve koşan yolcu bindi! Yolcu: ${praise} 60 Lira yetiştirme primi ve 30 tecrübe kazandınız.`;
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRunningPassengerBoarded())) {
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(fullMsg);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(fullMsg);
            }
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🏃 Yetişen Yolcu Bonusu (+60 ₺ / +30 XP)", "success");
            if (this.stopIdleTimer) clearTimeout(this.stopIdleTimer);
            this.stopIdleTimer = setTimeout(() => {
                const isFinalIdle = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex >= this.activeRouteData.stops.length - 1));
                if (!this.isDriving && !isFinalIdle && (this.pendingAlightingAtStop || 0) <= 0 && this.passengersOnBoard > 0 && (this.lastStopArrivalDelta || 0) >= -1.2 && !this.activePassengerEvent && !this.activeRunningPassenger && (this.frontDoorOpen || this.rearDoorOpen || !audio.isEngineRunning)) {
                    if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onStopIdleScold === 'function') {
                        window.HumanNpcVoices.onStopIdleScold();
                    }
                }
            }, 12500);
            return;
        }

        // Havalı kapı açma
        const minAirF = (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)) ? 85 : 0;
        this.airPressure = Math.max(minAirF, this.airPressure - 2);

        this.frontDoorOpen = !this.frontDoorOpen;
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.updateExteriorOcclusion === 'function') {
            window.HumanNpcVoices.updateExteriorOcclusion();
        }
        if (typeof audio !== 'undefined' && typeof audio.updateCrowdAmbience === 'function') {
            audio.updateCrowdAmbience(this.passengersOnBoard, this.frontDoorOpen || this.rearDoorOpen, !this.isDriving);
        }
        if (typeof BusConceptGuide !== 'undefined') {
            BusConceptGuide.announceAction('front_door', this.frontDoorOpen);
        }
        const btn = document.getElementById('btn-front-door');

        if (this.frontDoorOpen) {
            if (this.slammedDoorDepartTimer) {
                clearTimeout(this.slammedDoorDepartTimer);
                this.slammedDoorDepartTimer = null;
            }
            const canKneelNow = !this.isCoachVehicle() && this.isCareerFeatureUnlocked('ramp');
            if (canKneelNow && typeof audio !== 'undefined' && typeof audio.playKneelingSound === 'function') audio.playKneelingSound();
            if (typeof audio !== 'undefined' && typeof audio.playPneumaticDoorOpen === 'function') audio.playPneumaticDoorOpen();
            else audio.playDoorOpen();
            const kneelingHud = document.getElementById('hud-kneeling');
            if (kneelingHud) kneelingHud.style.display = canKneelNow ? 'inline-block' : 'none';
            this.stopRequestBellTriggered = false;
            if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.updateHudPlateBadge === 'function') {
                RoleplaySystem.updateHudPlateBadge();
            }
            const bellHudFront = document.getElementById('hud-stop-request');
            if (bellHudFront) bellHudFront.style.display = 'none';
            btn.innerText = "Ön Kapıyı Kapat";

            // YOLCU TEPKİSİ: Durakta bekleyen yolcu varsa kapı açıldığında nezaket selamı
            const curStopGreet = (!this.isDriving && this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
            if (!this.isTrainingRoute && curStopGreet && curStopGreet.bekleyenYolcu > 0 && (this.currentStopIndex % 3 === 0)) {
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin())) {
                    audio.speak("Kolay gelsin kaptan.");
                }
            }

            if (!this.isDriving) {
                if (this.isRampDeployed && this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop) {
                    const boardedWc = this.boardWheelchairPassengerNow();
                    if (boardedWc) {
                        const thankWcMsg = "Ön kapı açıldı ve tekerlekli sandalyeli yolcu rampadan güvenle bindi! Kapatmak için U tuşuna basınız.";
                        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRampThank())) {
                            if (typeof audio !== 'undefined' && audio.speak) audio.speak(thankWcMsg);
                            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(thankWcMsg);
                        }
                    }
                }
                if (!this.boardingTimer && curStopGreet && curStopGreet.bekleyenYolcu > 0) {
                    this.startBoardingLoop();
                } else if (curStopGreet && curStopGreet.bekleyenYolcu <= 0 && !this.hasWheelchairPassengerAtStop) {
                    this.startBoardingLoop();
                }
                if (!this.isTrainingRoute && !this.isCoachVehicle() && typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.triggerStopHawker === 'function') {
                    setTimeout(() => {
                        if (this.frontDoorOpen && !this.isDriving && this.passengersOnBoard >= 2) {
                            window.HumanNpcVoices.triggerStopHawker(this.currentStopIndex, false);
                        }
                    }, 2300);
                }
            }
        } else {
            // Kapıyı Kapat
            if (typeof audio !== 'undefined' && typeof audio.playPneumaticDoorClose === 'function') audio.playPneumaticDoorClose();
            else audio.playDoorClose();
            btn.innerText = "Ön Kapıyı Aç";
            const kneelingHudClose = document.getElementById('hud-kneeling');
            if (kneelingHudClose) kneelingHudClose.style.display = 'none';
            if (this.boardingTimer) {
                clearInterval(this.boardingTimer);
                this.boardingTimer = null;
            }

            // YÜZE KAPI ÇARPMA ZEKASI: Sırada bekleyen yolcu varken ve otobüste boş yer varken ön kapı erken kapatılırsa!
            const curStopCheck = (!this.isDriving && this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
            const { totalCapacity: totalCapCheck } = this.getSeatAndTotalCapacity();
            if (curStopCheck && curStopCheck.bekleyenYolcu > 0 && this.passengersOnBoard < totalCapCheck) {
                if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onDoorSlammedInFace === 'function') {
                    window.HumanNpcVoices.onDoorSlammedInFace();
                }
                if (this.slammedDoorDepartTimer) clearTimeout(this.slammedDoorDepartTimer);
                this.slammedDoorDepartTimer = setTimeout(() => {
                    if (!this.isDriving && !this.frontDoorOpen && !this.rearDoorOpen) {
                        this.checkAutoDepart();
                    }
                }, 4200);
                return;
            }

            // KOŞAN YOLCU OLAYI (Akıllı Durak Etkileşimi - Boş eğitim ve şehirlerarası otoyol seferlerinde devreye girmez!)
            if (!this.isDriving && !this.isTrainingRoute && !(this.activeRouteData && this.activeRouteData.isIntercity) && this.passengersOnBoard < totalCapCheck && !this.runningPassengerTriggeredAtStop && this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex < this.activeRouteData.stops.length - 1)) {
                const shouldTrigger = (this.currentStopIndex === 1) || (Math.random() < 0.35);
                if (shouldTrigger) {
                    this.triggerRunningPassenger();
                    return; // Otomatik kalkış, koşan yolcu süresi bitince veya binince yapılacak
                }
            }

            if (!this.isDriving) this.checkAutoDepart();
        }
    },

    startBoardingLoop: function () {
        if (this.boardingTimer) clearInterval(this.boardingTimer);
        this.boardingTimer = null;
        if (!this.activeRouteData || !this.activeRouteData.stops) return;
        const stopData = this.activeRouteData.stops[this.currentStopIndex];
        if (!stopData) return;

        let currentWaiting = stopData.bekleyenYolcu;
        if (currentWaiting <= 0) {
            document.getElementById('passenger-dialog').innerText = '"Tüm yolcular bindi."';
            if (typeof audio !== 'undefined' && audio.speak) audio.speak("Binişler tamamlandı. Tüm yolcular bindi.");
            return;
        }

        document.getElementById('passenger-interaction').classList.remove('hidden');
        document.getElementById('passenger-dialog').innerText = '"Binişler başladı..."';
        document.getElementById('passenger-feedback').innerText = "";
        document.getElementById('stop-waiting-count').innerText = currentWaiting;

        const boardingIntervalMs = (this.isCoachVehicle() || currentWaiting > 12) ? 650 : 1150;
        this.boardingTimer = setInterval(() => {
            if (!this.frontDoorOpen) {
                clearInterval(this.boardingTimer);
                this.boardingTimer = null;
                return;
            }

            // Kaptan kararı bekleyen aktif olay varsa duraklat
            if (this.activePassengerEvent) {
                clearInterval(this.boardingTimer);
                this.boardingTimer = null;
                return;
            }

            if (stopData.bekleyenYolcu <= 0) {
                clearInterval(this.boardingTimer);
                this.boardingTimer = null;
                document.getElementById('passenger-dialog').innerText = '"Tüm yolcular bindi."';
                if (typeof audio !== 'undefined' && audio.speak) audio.speak("Binişler tamamlandı. Tüm yolcular bindi.");
                if (this.stopIdleTimer) clearTimeout(this.stopIdleTimer);
                this.stopIdleTimer = setTimeout(() => {
                    // Erken varışta kalkış saati bekleniyorsa (lastStopArrivalDelta < -1.2) veya inecek yolcu varsa yolcular şoförü azarlamaz!
                    const isFinalIdle = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex >= this.activeRouteData.stops.length - 1));
                    if (!this.isDriving && !isFinalIdle && (this.pendingAlightingAtStop || 0) <= 0 && (stopData.bekleyenYolcu || 0) <= 0 && this.passengersOnBoard > 0 && (this.lastStopArrivalDelta || 0) >= -1.2 && !this.activePassengerEvent && !this.activeRunningPassenger && (this.frontDoorOpen || this.rearDoorOpen || !audio.isEngineRunning)) {
                        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onStopIdleScold === 'function') {
                            window.HumanNpcVoices.onStopIdleScold();
                        }
                    }
                }, 12500);
                return;
            }

            const { seatCapacity, maxStanding, totalCapacity } = this.getSeatAndTotalCapacity();

            // Araç doluysa ama içeride arka kapının açılmasını bekleyen inecek yolcular varsa, dışarıdaki yolcuları kovma — önce inenlere yol ver!
            if (this.passengersOnBoard >= totalCapacity && (this.pendingAlightingAtStop || 0) > 0 && !this.rearDoorOpen) {
                clearInterval(this.boardingTimer);
                this.boardingTimer = null;
                document.getElementById('passenger-dialog').innerText = '"Önce inecek yolculara yol verelim; lütfen arka kapıyı açınız (PageDown)."';
                document.getElementById('passenger-feedback').innerText = "🚪 Önce inecek yolcular için arka kapıyı açınız (PageDown)";
                document.getElementById('passenger-feedback').style.color = '#facc15';
                const waitRearMsg = "Araç şu an dolu; bekleyen yolcuların binebilmesi için önce PageDown (Sayfa Aşağı) tuşuyla arka kapıyı açıp inecek yolcuları indiriniz.";
                if (typeof audio !== 'undefined' && audio.speak) audio.speak(waitRearMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚪 " + waitRearMsg, "warning");
                return;
            }

            // Tekerlekli sandalyeli yolcu rampa (U) açılmadan otobüse binemez!
            if (this.hasWheelchairPassengerAtStop && !this.wheelchairPassengerBoardedAtStop && stopData.bekleyenYolcu <= 1 && this.passengersOnBoard < totalCapacity) {
                if (!this.isRampDeployed) {
                    clearInterval(this.boardingTimer);
                    this.boardingTimer = null;
                    const wcWaitText = '"Tekerlekli sandalyeli yolcu biniş için engelli rampasının açılmasını bekliyor (U tuşu veya Rampayı Aç düğmesi)."';
                    document.getElementById('passenger-dialog').innerText = wcWaitText;
                    document.getElementById('passenger-feedback').innerText = "♿ Engelli rampasını açınız (Kısayol: U)";
                    document.getElementById('passenger-feedback').style.color = '#38bdf8';
                    if (typeof audio !== 'undefined' && audio.speak) {
                        audio.speak("Diğer yolcular bindi. Tekerlekli sandalyeli yolcunun binebilmesi için U tuşuyla engelli rampasını açınız.");
                    }
                    if (typeof UI !== 'undefined' && UI.showToast) {
                        UI.showToast("♿ Tekerlekli sandalyeli yolcu rampayı bekliyor! (U tuşu)", "info");
                    }
                    return;
                } else {
                    clearInterval(this.boardingTimer);
                    this.boardingTimer = null;
                    this.boardWheelchairPassengerNow();
                    return;
                }
            }

            if (this.passengersOnBoard < seatCapacity) {
                const res = this.automatedTicketProcess(false);
                if (res !== false) {
                    stopData.bekleyenYolcu--;
                    document.getElementById('stop-waiting-count').innerText = stopData.bekleyenYolcu;
                }
            } else if (this.passengersOnBoard < (seatCapacity + maxStanding)) {
                document.getElementById('passenger-dialog').innerText = '"Ayakta giderim sorun değil."';
                const res = this.automatedTicketProcess(true);
                if (res !== false) {
                    stopData.bekleyenYolcu--;
                    document.getElementById('stop-waiting-count').innerText = stopData.bekleyenYolcu;
                }
            } else {
                document.getElementById('passenger-dialog').innerText = '"Otobüs tamamen dolu, bir sonrakine bineceğim."';
                if (typeof window.HumanNpcVoices !== 'undefined') {
                    window.HumanNpcVoices.onBusFullAtStop(this.currentStopIndex);
                }
                document.getElementById('passenger-feedback').innerText = "Kapasite dolu, yolcu binemedi.";
                document.getElementById('passenger-feedback').style.color = '#ef4444';
                stopData.bekleyenYolcu--;
                document.getElementById('stop-waiting-count').innerText = stopData.bekleyenYolcu;
            }

            this.updateHudPassengersDisplay();
            if (typeof audio !== 'undefined' && typeof audio.updateCrowdAmbience === 'function') {
                audio.updateCrowdAmbience(this.passengersOnBoard, this.frontDoorOpen || this.rearDoorOpen, !this.isDriving);
            }
        }, boardingIntervalMs);
    },

    triggerRunningPassenger: function () {
        this.runningPassengerTriggeredAtStop = true;
        this.activeRunningPassenger = true;

        const alertEl = document.getElementById('running-passenger-alert');
        if (alertEl) alertEl.classList.remove('hidden');

        const alertText = document.getElementById('running-passenger-text');
        if (alertText) alertText.innerText = '🏃 Koşan Yolcu: "Hooop durun bekleyin lütfen geliyorum, kapatmayın ön kapıyııı!" (Açmak için PageUp tuşu veya buton)';

        const msg = "Kaptanım dur bekle lütfen geliyorum, kapatma kapıyııı! Durağa doğru koşan bir yolcu var. Kapıyı açmak için Sayfa Yukarı yani PageUp tuşuna veya Ön Kapıyı Aç butonuna basınız.";
        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRunningPassengerAppear())) {
            if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(msg);
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
        }

        if (this.runningPassengerTimer) clearTimeout(this.runningPassengerTimer);
        this.runningPassengerTimer = setTimeout(() => {
            if (this.activeRunningPassenger) {
                this.activeRunningPassenger = false;
                const el = document.getElementById('running-passenger-alert');
                if (el) el.classList.add('hidden');

                const missMsg = "Yolcu durağa yetişemedi: Ah be kaptanım, kıl payı kaçırdım... Bir sonraki aracı bekleyeceğim.";
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onRunningPassengerMissed())) {
                    if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(missMsg);
                    if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(missMsg);
                }

                this.checkAutoDepart();
            }
        }, 4500);
    },

    resolveInsufficientBalance: function (allowed) {
        if (!this.activePassengerEvent || this.activePassengerEvent.type !== 'insufficient_balance') return;
        this.activePassengerEvent = null;

        const choiceBox = document.getElementById('passenger-choice-box');
        if (choiceBox) choiceBox.classList.add('hidden');

        const stopData = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;

        const { seatCapacity } = this.getSeatAndTotalCapacity();
        if (allowed) {
            // İzin verildi (Gönlü Zengin Kaptan)
            const isAllowedStanding = this.passengersOnBoard >= seatCapacity;
            this.passengersOnBoard++;
            this.totalPassengersBoardedInRoute = (this.totalPassengersBoardedInRoute || 0) + 1;
            if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onPassengerBoarded === 'function') {
                window.HumanNpcVoices.onPassengerBoarded('ogrenci', this.currentStopIndex, isAllowedStanding, this.clockMinutes, { silentGreeting: true });
            }
            this.addMoney(50);
            this.addXP(25);
            this.kindnessBonusCount = (this.kindnessBonusCount || 0) + 1;
            this.passengerComfort = Math.min(100, (this.passengerComfort || 90) + 5);

            if (typeof audio !== 'undefined' && typeof audio.playSuccess === 'function') audio.playSuccess();

            const thankMsg = '"Çok sağ olun kaptanım, Allah razı olsun! Bir sonraki durakta hemen yükleyeceğim."';
            const dialogEl = document.getElementById('passenger-dialog');
            if (dialogEl) dialogEl.innerText = thankMsg;
            const feedbackEl = document.getElementById('passenger-feedback');
            if (feedbackEl) {
                feedbackEl.innerText = "❤️ Yolcuya izin verildi. +50 ₺ Gönlü Zengin Kaptan Primi ve +25 XP!";
                feedbackEl.style.color = "#22c55e";
            }

            const announce = "Yolcuya izin verdiniz. Yolcu: Çok sağ olun kaptanım, Allah razı olsun! 50 Lira gönlü zengin kaptan primi kazandınız.";
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onInsufficientBalanceResolved(true))) {
                if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(announce);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(announce);
            }
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("❤️ Kaptan İnsiyatifi (+50 ₺ / +25 XP)", "success");
        } else {
            // İndirildi (Kuralcı Kaptan)
            const rejectMsg = '"Peki kaptanım, canınız sağ olsun. Bir dahakine doldurup binerim, iyi nöbetler."';
            const dialogEl = document.getElementById('passenger-dialog');
            if (dialogEl) dialogEl.innerText = rejectMsg;
            const feedbackEl = document.getElementById('passenger-feedback');
            if (feedbackEl) {
                feedbackEl.innerText = "Yolcu araçtan indirildi.";
                feedbackEl.style.color = "#ef4444";
            }

            const announce = "Yolcuyu indirdiniz. Yolcu: Peki kaptanım, canınız sağ olsun, iyi nöbetler.";
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onInsufficientBalanceResolved(false))) {
                if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(announce);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(announce);
            }
        }

        if (stopData && stopData.bekleyenYolcu > 0) {
            stopData.bekleyenYolcu--;
            const waitEl = document.getElementById('stop-waiting-count');
            if (waitEl) waitEl.innerText = stopData.bekleyenYolcu;
        }

        this.updateHudPassengersDisplay();

        // 1.8 saniye sonra biniş döngüsüne devam et
        setTimeout(() => {
            if (this.frontDoorOpen && !this.isDriving) {
                this.startBoardingLoop();
            }
        }, 1800);
    },

    toggleRearDoor: function () {
        // BUG FIX: Hareket halindeyken kapıların açılmasını engelle (Kapı Güvenlik Kilidi)
        if (!this.rearDoorOpen && this.speed > 5) {
            audio.speak("Güvenlik kilidi devrede. Araç hareket halindeyken arka kapı açılamaz.");
            UI.showToast("Güvenlik Kilidi: Kapılar kilitli!", "error");
            return;
        }
        // Arka kapı pnömatik
        const minAirR = (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)) ? 85 : 0;
        this.airPressure = Math.max(minAirR, this.airPressure - 2);

        this.rearDoorOpen = !this.rearDoorOpen;
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.updateExteriorOcclusion === 'function') {
            window.HumanNpcVoices.updateExteriorOcclusion();
        }
        if (typeof BusConceptGuide !== 'undefined') {
            BusConceptGuide.announceAction('rear_door', this.rearDoorOpen);
        }
        const btn = document.getElementById('btn-rear-door');

        if (this.rearDoorOpen) {
            if (typeof audio !== 'undefined' && typeof audio.playPneumaticDoorOpen === 'function') audio.playPneumaticDoorOpen();
            else audio.playDoorOpen();
            if (btn) btn.innerText = "Arka Kapıyı Kapat";
            if (!this.isDriving) {
                if (this.rearDoorRemindTimer) { clearTimeout(this.rearDoorRemindTimer); this.rearDoorRemindTimer = null; }
                if (this.rearDoorRageTimer) { clearTimeout(this.rearDoorRageTimer); this.rearDoorRageTimer = null; }
                const alightEl = document.getElementById('stop-alighting-count');
                const prevAlight = alightEl ? (parseInt(alightEl.innerText, 10) || 0) : 0;
                if (alightEl) alightEl.innerText = "0";
                if (prevAlight > 0) {
                    this.passengersOnBoard = Math.max(0, (this.passengersOnBoard || 0) - prevAlight);
                    this.pendingAlightingAtStop = 0;
                    this.updateHudPassengersDisplay();
                    const stopDataNow = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
                    const isFinalStopNow = !!(this.activeRouteData && Array.isArray(this.activeRouteData.stops) && (this.currentStopIndex >= this.activeRouteData.stops.length - 1));
                    if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.syncStopArrival === 'function') {
                        window.HumanNpcVoices.syncStopArrival(prevAlight, this.passengersOnBoard, this.lastStopArrivalDelta || 0, this.currentStopIndex, stopDataNow ? stopDataNow.name : '');
                    }
                    if (this.pendingRiotWalkoutCount > 0) {
                        const rw = this.pendingRiotWalkoutCount;
                        this.pendingRiotWalkoutCount = 0;
                        if (typeof UI !== 'undefined' && UI.showToast) {
                            UI.showToast(`💢 Kabin İsyanı: ${rw} öfkeli yolcu kötü sürüş yüzünden sefer bitmeden otobüsü terk etti!`, 'error');
                        }
                    }
                    if (this.passengersOnBoard <= 0 && typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.stopPassengerMurmurIfNeeded === 'function') {
                        RoleplaySystem.stopPassengerMurmurIfNeeded();
                    }
                    if (typeof audio !== 'undefined') {
                        if (typeof audio.updatePassengerCabinMurmur === 'function') audio.updatePassengerCabinMurmur(this.passengersOnBoard, false);
                        if (typeof audio.updateCrowdAmbience === 'function') audio.updateCrowdAmbience(this.passengersOnBoard, this.frontDoorOpen || this.rearDoorOpen, !this.isDriving);
                    }
                    if (isFinalStopNow) {
                        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.evaluateInspectorAtFinalStop === 'function') {
                            window.HumanNpcVoices.evaluateInspectorAtFinalStop(this);
                        }
                        setTimeout(() => {
                            const goodbyeMsg = "Yolcular: 'Eline sağlık kaptan, çok rahat bir seferdi. Hayırlı günler.'";
                            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.canSpeakInCabin())) {
                                if (typeof audio !== 'undefined' && audio.speak) audio.speak(goodbyeMsg);
                            }
                            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("👋 " + goodbyeMsg, "info");
                        }, 600);
                    } else {
                        if (typeof window.HumanNpcVoices !== 'undefined') {
                            window.HumanNpcVoices.onRearDoorAlight(prevAlight);
                        }
                        // İnenler yer açtıysa ve ön kapı halihazırda açıksa bekleyen yolcuların binişini otomatik devam ettir!
                        if (this.frontDoorOpen && !this.isDriving && !this.boardingTimer && stopDataNow && stopDataNow.bekleyenYolcu > 0) {
                            setTimeout(() => {
                                if (this.frontDoorOpen && !this.isDriving && !this.boardingTimer) {
                                    this.startBoardingLoop();
                                }
                            }, 650);
                        }
                    }
                }
            }
        } else {
            if (typeof audio !== 'undefined' && typeof audio.playPneumaticDoorClose === 'function') audio.playPneumaticDoorClose();
            else audio.playDoorClose();
            if (typeof audio !== 'undefined' && typeof audio.updateCrowdAmbience === 'function') {
                audio.updateCrowdAmbience(this.passengersOnBoard, this.frontDoorOpen || this.rearDoorOpen, !this.isDriving);
            }
            if (btn) btn.innerText = "Arka Kapıyı Aç";
            if (!this.isDriving) this.checkAutoDepart();
        }
    },

    automatedTicketProcess: function (isStanding = false, opts = null) {
        const stopObj = (this.activeRouteData && Array.isArray(this.activeRouteData.stops)) ? this.activeRouteData.stops[this.currentStopIndex] : null;
        const currentStopName = ((stopObj && stopObj.name) || "").toLowerCase();
        const isIntercityTrip = !!(this.activeRouteData && this.activeRouteData.isIntercity) || this.isCoachVehicle();
        const validatorActive = !isIntercityTrip && this.isCareerFeatureUnlocked('validator');
        const isWheelchairPass = !!(opts && opts.forceWheelchairFree);

        // FORMÜLE VE DURAK VERİSİNE BAĞLI BİLET TÜRÜ (1. yolcu her zaman ücretsiz yaşlı olmaz; engelli yolcu her zaman ücretsiz serbest kartlıdır!)
        let pType = "tam";
        const nextSeq = ((this.totalPassengersBoardedInRoute || 0) + 1) % 5;
        if (isWheelchairPass) {
            pType = "yasli";
        } else if (isIntercityTrip) {
            pType = (nextSeq === 3) ? "ogrenci" : "tam";
        } else if (stopObj && typeof stopObj.yolcuTipi === 'string') {
            const yt = stopObj.yolcuTipi.toLowerCase();
            if (yt.includes("öğrenci") || yt.includes("ogrenci")) pType = "ogrenci";
            else if (yt.includes("yaşlı") || yt.includes("yasli") || yt.includes("serbest")) pType = (nextSeq === 0 || nextSeq === 2) ? "yasli" : "tam";
            else pType = (nextSeq === 4) ? "yasli" : ((nextSeq === 2) ? "ogrenci" : "tam");
        } else if (currentStopName.includes("üniversite") || currentStopName.includes("okul") || currentStopName.includes("fakülte") || currentStopName.includes("lise")) {
            pType = "ogrenci";
        } else if (currentStopName.includes("hastane") || currentStopName.includes("huzurevi") || currentStopName.includes("sağlık")) {
            pType = (nextSeq === 2) ? "tam" : "yasli";
        } else {
            // Şehir içi 5'li döngü: 1. Tam, 2. Öğrenci, 3. Tam, 4. Serbest, 5. Tam (3 Tam, 1 Öğrenci, 1 Serbest)
            pType = (nextSeq === 4) ? "yasli" : ((nextSeq === 2) ? "ogrenci" : "tam");
        }

        // YETERSİZ BAKİYE AKILLI YOLCU OLAYI (Yalnızca validatörü açık şehir içi hatlarda, şehirlerarası ve engelli binişinde olmaz!)
        const choiceBox = document.getElementById('passenger-choice-box');
        if (!isWheelchairPass && validatorActive && pType === "ogrenci" && choiceBox && !this.insufficientBalanceTriggeredAtStop && !this.isTrainingRoute && Math.random() < 0.18) {
            this.insufficientBalanceTriggeredAtStop = true;
            this.activePassengerEvent = { type: 'insufficient_balance' };
            choiceBox.classList.remove('hidden');
            if (typeof audio !== 'undefined' && typeof audio.playValidatorSound === 'function') {
                audio.playValidatorSound('yetersiz');
            }
            const dEl = document.getElementById('passenger-dialog');
            if (dEl) dEl.innerText = '"Şey çok pardon, öğrenci kartımda bakiye bitmiş de... bu seferlik idare edebilir misiniz?" (Y: İzin Ver / N: İndir)';
            if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onInsufficientBalanceAsk())) {
                if (typeof audio !== 'undefined' && audio.speak) {
                    audio.speak("Kartta bakiye yetersiz! Yolcuya izin vermek için Y tuşuna, indirmek için N tuşuna basınız.");
                }
            }
            return false;
        }

        let fare = 0;
        let pricingMult = 1.0;
        if (typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.ticketPricingMultiplier) {
            pricingMult = CompanySystem.data.ticketPricingMultiplier;
        }
        let fareTicketMult = 1.0;
        if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
            const fareTicketLvl = CompanySystem.getInstitutionLevel(isIntercityTrip ? 'terminal_offices' : 'ticketing_network');
            if (fareTicketLvl === 2) fareTicketMult = 1.15;
            else if (fareTicketLvl >= 3) fareTicketMult = 1.35;
        }
        if (typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.hqUpgrades && CompanySystem.data.hqUpgrades.corporateBrand) {
            fareTicketMult *= 1.25; // Kurumsal Marka Primi (+%25)
        }

        const routeBaseFare = (this.activeRouteData && typeof this.activeRouteData.biletFiyat === 'number' && this.activeRouteData.biletFiyat > 0)
            ? this.activeRouteData.biletFiyat
            : 0;
        const routeFareMult = (this.activeRouteData && typeof this.activeRouteData.biletFiyatMultiplier === 'number' && this.activeRouteData.biletFiyatMultiplier > 0)
            ? this.activeRouteData.biletFiyatMultiplier
            : 1.0;

        if (!validatorActive && !isIntercityTrip) {
            // Akademi 1-4. görevler (Validatör henüz takılmamış stajyer intikali)
            fare = 0;
        } else if (pType === "yasli" && !isIntercityTrip) {
            fare = 0;
        } else if (routeBaseFare > 0) {
            const typeRatio = (pType === "ogrenci") ? 0.75 : 1.0;
            fare = Math.round(routeBaseFare * typeRatio * pricingMult * fareTicketMult);
        } else {
            const cityName = (this.activeRouteData && this.activeRouteData.sehir) || this.currentCity || "Tekirdağ";
            const baseCityFare = (typeof sehirRotalari !== 'undefined' && sehirRotalari[cityName] && sehirRotalari[cityName].ucretler)
                ? sehirRotalari[cityName].ucretler[pType]
                : this.ticketPrices[pType];
            fare = Math.round((baseCityFare || 15) * routeFareMult * pricingMult * fareTicketMult);
        }

        // F1 Yetkili Acente Bayiliği Komisyonu (-%12) kontrolü
        let agencyCut = 0;
        if (fare > 0 && isIntercityTrip && typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.terminalBranches) {
            const curCityNorm = (this.currentCity || '').toLowerCase();
            const matchingBranch = Object.entries(CompanySystem.data.terminalBranches).find(([k, b]) => b && typeof b === 'object' && (k.toLowerCase().includes(curCityNorm) || (b.name && b.name.toLowerCase().includes(curCityNorm))));
            const branchObj = matchingBranch ? matchingBranch[1] : null;
            if (branchObj && branchObj.type === 'agency') {
                agencyCut = Math.round(fare * ((branchObj.commissionRate || 12) / 100));
                fare = Math.max(1, fare - agencyCut);
            }
        }

        let splitRes = null;
        if (fare > 0) {
            splitRes = this.addMoney(fare);
        }
        this.passengersOnBoard++;
        this.totalPassengersBoardedInRoute = (this.totalPassengersBoardedInRoute || 0) + 1;

        if (isIntercityTrip) {
            if (typeof audio !== 'undefined' && typeof audio.playSwitchClick === 'function') {
                audio.playSwitchClick();
            }
        } else if (validatorActive) {
            if (typeof audio !== 'undefined' && typeof audio.playValidatorSound === 'function') {
                audio.playValidatorSound(pType);
            } else {
                audio.playAkbil(pType);
            }
        }

        // Yağmurlu/karlı havada biniş yapan yolcunun şemsiye silkeleme çıtırtısı
        if ((this.weather === 'rainy' || this.weather === 'snowy') && typeof audio !== 'undefined' && typeof audio.playUmbrellaShake === 'function' && Math.random() < 0.45) {
            setTimeout(() => { try { audio.playUmbrellaShake(); } catch (e) { } }, 320);
        }

        let label = isWheelchairPass
            ? "Ücretsiz Engelli Kartı"
            : (isIntercityTrip
                ? (pType === "ogrenci" ? "İndirimli Peron Bileti" : "Tam Peron Bileti")
                : (pType === "tam" ? "Tam" : (pType === "ogrenci" ? "Öğrenci" : "Serbest")));
        const actionVerb = isIntercityTrip ? "kontrol edildi" : (validatorActive ? "basıldı" : "biniş yaptı");
        const agencySuffix = agencyCut > 0 ? ` [-${agencyCut} ₺ F1 Acente Payı]` : '';
        if (fare > 0 && splitRes && splitRes.companyShare > 0) {
            document.getElementById('passenger-feedback').innerText = `${label} ${actionVerb}. ${fare} ₺ (%${splitRes.companySharePercent} Şirket: ${splitRes.companyShare} ₺, Kaptan: ${splitRes.captainShare} ₺)${agencySuffix}.`;
        } else if (!validatorActive && !isIntercityTrip) {
            document.getElementById('passenger-feedback').innerText = `Yolcu biniş yaptı (Stajyer eğitim seferi).`;
        } else {
            document.getElementById('passenger-feedback').innerText = `${label} ${actionVerb}. ${fare > 0 ? fare + ' ₺ alındı' + agencySuffix + '.' : 'Ücretsiz geçiş.'}`;
        }
        document.getElementById('passenger-feedback').style.color = 'var(--secondary)';

        if (!isStanding && !isWheelchairPass) {
            document.getElementById('passenger-dialog').innerText = '"Kolay gelsin."';
        }
        if (typeof window.HumanNpcVoices !== 'undefined') {
            window.HumanNpcVoices.onPassengerBoarded(pType, this.currentStopIndex, isStanding, this.clockMinutes, opts || undefined);
        }
    },

    finishRoute: function (isSuccess = true) {
        this.isDriving = false;
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        audio.stopEngine();
        audio.playMenuMusic();
        if (typeof audio.stopTireScreech === 'function') audio.stopTireScreech();
        if (typeof audio.stopLowAirAlarm === 'function') audio.stopLowAirAlarm();

        // BUG FIX: Görev bittiğinde hava durumu efektlerini, yolcu mırıltısını ve silecekleri kapat
        if (typeof audio.stopWeather === 'function') audio.stopWeather();
        if (audio.isWiperOn) audio.toggleWipers();
        if (typeof RoleplaySystem !== 'undefined' && typeof RoleplaySystem.stopPassengerMurmurIfNeeded === 'function') {
            RoleplaySystem.stopPassengerMurmurIfNeeded();
        }

        // Kalan NPC seslerini ve engelleri de temizle
        if (document.getElementById('obstacles-container')) {
            document.getElementById('obstacles-container').innerHTML = '';
        }
        this.obstacles = [];
        this.stopAndClearActiveNPCs();
        if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.stopAll === 'function') {
            window.HumanNpcVoices.stopAll();
        }

        if (isSuccess) {
            const isEmptyOrTrainingTrip = !!(this.isTrainingRoute || (this.activeRouteData && (this.activeRouteData.isTraining || this.activeRouteData.emptyBus)));
            let cargoEarnings = 0;
            if (!isEmptyOrTrainingTrip) {
                // 7. Lojistik ve İkram Deposu (Catering & Cargo Hub) & Paket Kargo (Boş eğitim seferlerinde verilmez)
                let cargoBaseCount = 4 + Math.floor(Math.random() * 5); // Temel 4-8 koli
                let cargoPerPkg = 140; // Koli başı 140 TL
                if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
                    const cargoHubLvl = Math.max(CompanySystem.getInstitutionLevel('catering_cargo_hub'), CompanySystem.getInstitutionLevel('catering_logistics'));
                    if (cargoHubLvl === 2) {
                        cargoBaseCount = 8 + Math.floor(Math.random() * 7); // 8-14 koli (Soğuk Hava Depolu & Yükleme Rampası)
                    } else if (cargoHubLvl >= 3) {
                        cargoBaseCount = 15 + Math.floor(Math.random() * 9); // 15-23 koli (Mega Dağıtım Merkezi)
                        cargoPerPkg = 160; // VIP Hızlı Kargo primi
                    }
                }
                const cargoPackagesCount = cargoBaseCount;
                cargoEarnings = cargoPackagesCount * cargoPerPkg;
                let agencyNote = "";

                if (typeof CompanySystem !== 'undefined' && CompanySystem.data && CompanySystem.data.terminalBranches) {
                    const branchObj = Object.values(CompanySystem.data.terminalBranches).find(b => typeof b === 'object');
                    if (branchObj && branchObj.type === 'agency') {
                        const agencyCommission = Math.round(cargoEarnings * 0.12);
                        cargoEarnings -= agencyCommission;
                        agencyNote = " (%12 F1 Bayi komisyonu düşüldü)";
                    }
                }

                this.addMoney(cargoEarnings, true);
                if (typeof CompanySystem !== 'undefined' && CompanySystem.recordTransaction) CompanySystem.recordTransaction('income', 'cargo', 'Otogar Emanet Kargo (' + cargoPackagesCount + ' Koli)', cargoEarnings);
                const cargoMsg = `📦 Otogar Yazıhanesi Emanet & Paket Kargo: ${cargoPackagesCount} koli teslim edildi (+${cargoEarnings.toLocaleString('tr-TR')} ₺)${agencyNote}.`;
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(cargoMsg, 'success');
            }
            // Şirket Dinlenme Tesisi Seferi Temettüsü
            let finishDiv = 0;
            if (!isEmptyOrTrainingTrip && typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
                const termOfficeLvl = Math.max(CompanySystem.getInstitutionLevel('terminal_offices'), CompanySystem.getInstitutionLevel('highway_resort'));
                if (termOfficeLvl === 2) finishDiv = 1500;
                else if (termOfficeLvl >= 3) finishDiv = 3500;
                if (finishDiv > 0) {
                    this.addMoney(finishDiv, true);
                    if (typeof CompanySystem !== 'undefined' && CompanySystem.recordTransaction) CompanySystem.recordTransaction('income', 'dividends', 'Otogar Yazıhane & Bekleme Salonu Kâr Payı', finishDiv);
                    const divMsg = `🏢 Otogar Yazıhanesi & VIP Salon kâr payı: +${finishDiv.toLocaleString('tr-TR')} ₺ aktarıldı!`;
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(divMsg, 'success');
                }
            }

            let comfortBonus = 0;
            let comfortMsg = "";
            // 3. Otobüs Yıkama İstasyonu (Bus Wash) Etkisi
            if (!isEmptyOrTrainingTrip && typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
                const washLvl = CompanySystem.getInstitutionLevel('bus_wash');
                if (washLvl === 2) this.passengerComfort = Math.min(100, (this.passengerComfort || 70) + 10);
                else if (washLvl >= 3) this.passengerComfort = Math.min(100, (this.passengerComfort || 70) + 20);
            }
            if (!isEmptyOrTrainingTrip && (this.totalPassengersBoardedInRoute || 0) > 0 && this.passengerComfort >= 80) {
                const curBus = (typeof BusFleet !== 'undefined') ? BusFleet.getSelectedBus() : null;
                const tipBonusPct = (curBus && curBus.tipBonusPercent) ? curBus.tipBonusPercent : 0;
                const baseBonus = Math.round(this.passengerComfort * 1.5);
                const tipBonusAmt = Math.round(baseBonus * (tipBonusPct / 100));
                comfortBonus = baseBonus + tipBonusAmt;
                this.addMoney(comfortBonus);
                if (typeof CompanySystem !== 'undefined' && CompanySystem.recordTransaction) CompanySystem.recordTransaction('income', 'tips', 'Yolcu Konfor & Bahşiş Primi', comfortBonus);
                const tipNote = tipBonusPct > 0 ? ` (+%${tipBonusPct} ${(curBus && curBus.brand) || 'Otobüs'} Lüks Kabin Bonusu)` : "";
                comfortMsg = ` Üstün sürüş kalitesi ve yolcu konfor primi: ${comfortBonus} Lira${tipNote}.`;
            }

            const resComfort = document.getElementById('res-comfort');
            if (resComfort) resComfort.innerText = `%${Math.round(this.passengerComfort)} (${this.getComfortStatus()})`;

            // Sefer Dakikliği ve Zamanlama Karnesi
            let avgDev = 0;
            if (this.timingDeviations && this.timingDeviations.length > 0) {
                const sumDev = this.timingDeviations.reduce((acc, v) => acc + Math.abs(v), 0);
                avgDev = sumDev / this.timingDeviations.length;
            }
            const punctualityScore = Math.max(88, Math.round(100 - (avgDev * 3)));
            const resTiming = document.getElementById('res-timing');
            if (resTiming) resTiming.innerText = `%${punctualityScore} (Zamanında)`;

            let timingRewardMsg = "";
            if (punctualityScore >= 90) {
                this.addMoney(150);
                timingRewardMsg = " Sefer saatine yüksek sadakat ve dakiklik primi: 150 Lira.";
            }

            // Sesli anons ve sonuç raporu completeTask tarafından tek seferde okunur

            if (this.activeRouteData && this.activeRouteData.isIntercity) {
                if (this.activeRouteData.destCity) {
                    this.unlockCity(this.activeRouteData.destCity);
                    this.currentCity = this.activeRouteData.destCity;
                    this.saveData();
                    if (typeof UI !== 'undefined') UI.showToast(`${this.activeRouteData.destCity} Şehrine Ulaştınız ve Kilidi Açıldı!`, 'success');
                }
            }

            const actualEarnedXP = this.completeTask(comfortMsg, timingRewardMsg, punctualityScore); // İlerlemeyi kaydet ve sonuç anonsunu yap

            // ŞOFÖR LİYAKAT VE ROZET SİSTEMİ KONTROLÜ
            if (typeof DriverBadges !== 'undefined' && typeof DriverBadges.checkAfterRoute === 'function') {
                const curBusActive = (typeof BusFleet !== 'undefined' && typeof BusFleet.getSelectedBus === 'function')
                    ? BusFleet.getSelectedBus()
                    : (this.selectedBus || null);
                const punctualityBonus = (punctualityScore >= 90) ? 150 : 0;
                const routeStats = {
                    isSuccess: true,
                    punctualityScore: punctualityScore,
                    passengerComfort: this.passengerComfort,
                    busHealth: (this.busDamage && typeof this.busDamage.health === 'number') ? this.busDamage.health : 100,
                    rampUsed: !!this.rampUsedInRoute,
                    rampsUsedCount: this.rampsUsedCountInRoute || (this.rampUsedInRoute ? 1 : 0),
                    lostItemFound: !!this.hasLostItemFound,
                    isNight: !!this.isNight,
                    isHeadlightsOn: !!(this.isHeadlightsOn || this.headlightsUsedInRoute),
                    headlightsUsed: !!(this.isHeadlightsOn || this.headlightsUsedInRoute),
                    completedTasks: this.completedTasks,
                    totalDrivingSeconds: this.totalDrivingSeconds || 0,
                    retarderUsed: !!this.retarderUsedInRoute,
                    retarderUsesCount: this.retarderUsesCountInRoute || (this.retarderUsedInRoute ? 1 : 0),
                    selectedBus: curBusActive,
                    earnedXP: actualEarnedXP,
                    earnedMoney: cargoEarnings + (comfortBonus || 0) + (finishDiv || 0) + punctualityBonus + (this.sessionMoney || 0),
                    routeDistanceKm: (this.activeRouteData && this.activeRouteData.totalDistanceKm) ? this.activeRouteData.totalDistanceKm : Math.max(1, Math.round((this.totalDistanceCovered || 8000) / 1000)),
                    isIntercity: !!(this.activeRouteData && this.activeRouteData.isIntercity),
                    unlockedCitiesCount: (this.unlockedCities && Array.isArray(this.unlockedCities)) ? this.unlockedCities.length : 1,
                    stopsDiscovered: (typeof StopDiscovery !== 'undefined' && typeof StopDiscovery.getDiscoveredData === 'function') ? Object.keys(StopDiscovery.getDiscoveredData()).length : 0,
                    passengersCarried: this.totalPassengersBoardedInRoute || 0,
                    isRainOrSnow: (this.activeClimateRegime === 'yagmurlu' || this.activeClimateRegime === 'karli' || this.weather === 'rainy' || this.weather === 'snowy')
                };
                DriverBadges.checkAfterRoute(routeStats);
            }
        } else {
            audio.speak("İntikal seferi tamamlanamadı. Alışma devresi kapsamında herhangi bir işletme cezası tatbik edilmemiştir; aracı kontrol edip sefere yeniden başlayabilirsiniz.");
        }

        if (document.getElementById('res-money')) document.getElementById('res-money').innerText = `${this.sessionMoney} ₺`;
        if (document.getElementById('res-penalties')) {
            const penAmt = Math.round(this.sessionPenalties || 0);
            document.getElementById('res-penalties').innerText = penAmt > 0 ? `-${penAmt} ₺ (Kırmızı Işık / Trafik Cezası)` : '0 ₺ (Kural İhlali Yok)';
        }

        // Özel Yolcu Primleri Özeti
        let smartSummaries = [];
        if (this.kindnessBonusCount > 0) smartSummaries.push(`❤️ ${this.kindnessBonusCount} Yetersiz Bakiye İzni (+${this.kindnessBonusCount * 50} ₺)`);
        if (this.runningPassengerBonusCount > 0) smartSummaries.push(`🏃 ${this.runningPassengerBonusCount} Koşan Yolcu Yetiştirildi (+${this.runningPassengerBonusCount * 60} ₺)`);
        if (this.hasLostItemFound && this.lastFoundLostItem) smartSummaries.push(`🎒 Emanet: ${this.lastFoundLostItem.name} (+${this.lastFoundLostItem.reward} ₺)`);

        const smartBox = document.getElementById('res-smart-events-box');
        const smartText = document.getElementById('res-smart-events-text');
        if (smartBox && smartText) {
            if (smartSummaries.length > 0) {
                smartBox.classList.remove('hidden');
                smartText.innerText = smartSummaries.join(" | ");
            } else {
                smartBox.classList.add('hidden');
            }
        }

        const totalDriveSec = Math.round(this.totalDrivingSeconds || 0);
        const driveMins = Math.floor(totalDriveSec / 60);
        const driveSecs = totalDriveSec % 60;
        const totalDurationFormatted = driveMins > 0 ? `${driveMins} Dakika ${driveSecs} Saniye` : `${driveSecs} Saniye`;
        const resDurationEl = document.getElementById('res-duration');
        if (resDurationEl) resDurationEl.innerText = totalDurationFormatted;

        if (typeof UI !== 'undefined') UI.switchScreen('results-screen');
    },

    handleKeyDown: function (e) {
        // Metin kutusu / form alanı odaklıysa veya herhangi bir modal pencere açıksa sürüş kısayolları yazı yazmayı ve menüyü asla bölmez!
        const activeEl = document.activeElement;
        const activeTag = (activeEl && activeEl.tagName) ? activeEl.tagName.toLowerCase() : '';
        const targetTag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        const isTypingInField = ['input', 'textarea', 'select'].includes(activeTag)
            || ['input', 'textarea', 'select'].includes(targetTag)
            || Boolean(activeEl && activeEl.isContentEditable);
        const hasVisibleModal = (typeof audio !== 'undefined' && typeof audio.isAnyModalOverlayOpen === 'function')
            ? audio.isAnyModalOverlayOpen()
            : Boolean(document.querySelector('.modal:not(.hidden), .modal-overlay:not(.hidden)'));
        if (isTypingInField || hasVisibleModal) {
            if (this.keys) {
                this.keys.w = false; this.keys.s = false; this.keys.a = false; this.keys.d = false;
                this.keys.arrowup = false; this.keys.arrowdown = false; this.keys.arrowleft = false; this.keys.arrowright = false;
            }
            return;
        }

        const isKeyN = (e.key === 'n' || e.key === 'N' || e.code === 'KeyN');

        // SEFER SONU VE GENEL HAT NAVİGASYONU (Ctrl + N ve Shift + N)
        // Tarayıcının yeni pencere açmasını engellemek için preventDefault çağrılır
        if ((e.ctrlKey || e.shiftKey) && isKeyN) {
            e.preventDefault();
            this.announceDestinationNavigation();
            return;
        }



        // Eğer sistem kısayolları kullanılıyorsa (NVDA, tarayıcı) oyunu etkilemesin
        if (e.altKey || e.ctrlKey || e.metaKey) return;

        // Eğer oyun sürüş halinde değilse, mola ekranında değilse ve sanayide değilse;
        // bu tuş vuruşları ana menü veya diğer arayüzler içindir. Oyunu ilgilendirmez.
        const isDrivingScreen = document.getElementById('driving-screen') && !document.getElementById('driving-screen').classList.contains('hidden');
        if (!this.isDriving && !isDrivingScreen && document.getElementById('stop-screen').classList.contains('hidden') && !SanayiMechanic.isActive) {
            return;
        }

        const k = e.key.toLowerCase();
        // SHIFT + VİRGÜL (Shift + ,): Rastgele Telsiz Konuşmaları Yükle / Dinlet (Kanal 19)
        // İKRAM VE MUAVİN SERVİSİ (I Tuşu) & HAT TABELASI (Shift + I)
        if (k === 'i' || k === 'ı' || e.code === 'KeyI') {
            e.preventDefault();
            if (e.repeat) return;
            if (e.shiftKey) {
                this.reportIBISStatus();
            } else {
                this.serveCatering();
            }
            return;
        }

        const isCommaKey = (e.key === ',' || e.key === ';' || e.key === '<' || e.code === 'Comma');
        if (e.shiftKey && isCommaKey) {
            e.preventDefault();
            if (e.repeat) return;
            if (typeof Multiplayer !== 'undefined' && typeof Multiplayer.playRandomRadioChatter === 'function') {
                Multiplayer.playRandomRadioChatter();
            }
            return;
        }


        // Sürüş tuşlarını anında güncelle (Shift/Alt/Ctrl basılı değilken)
        if (!e.shiftKey && !e.altKey && !e.ctrlKey) {
            if (k === 'w' || e.code === 'KeyW') this.keys.w = true;
            if (k === 's' || e.code === 'KeyS') { this.keys.s = true; }
            if (k === 'a' || e.code === 'KeyA') this.keys.a = true;
            if (k === 'd' || e.code === 'KeyD') this.keys.d = true;
            if (k === 'arrowup' || e.code === 'ArrowUp') this.keys.arrowup = true;
            if (k === 'arrowdown' || e.code === 'ArrowDown') { this.keys.arrowdown = true; }
            if (k === 'arrowleft' || e.code === 'ArrowLeft') this.keys.arrowleft = true;
            if (k === 'arrowright' || e.code === 'ArrowRight') this.keys.arrowright = true;

            // DURAK EKRANINDAYKEN (!this.isDriving) GAZA BASILIRSA: Hazırsa kalkış yap, değilse neden gitmediğini net söyle!
            const stopScreenOpen = document.getElementById('stop-screen') && !document.getElementById('stop-screen').classList.contains('hidden');
            if (!this.isDriving && stopScreenOpen && !e.repeat && (k === 'w' || e.code === 'KeyW' || k === 'arrowup' || e.code === 'ArrowUp')) {
                if (!audio.isEngineRunning) {
                    const msg = "Motor kapalı. Kalkış için önce Boşluk tuşuyla motoru çalıştırınız.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🔑 " + msg, "warning");
                } else if (this.frontDoorOpen || this.rearDoorOpen) {
                    const humanDoor = (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.onInterlockGasAttempt === 'function')
                        ? window.HumanNpcVoices.onInterlockGasAttempt('doors', this.passengersOnBoard)
                        : false;
                    const msg = this.frontDoorOpen && this.rearDoorOpen
                        ? "Ön ve arka kapılar açık! Kalkış yapmak için PageUp ve PageDown tuşlarıyla kapıları kapatınız."
                        : (this.frontDoorOpen
                            ? "Ön kapı açık! Kalkış yapmak için PageUp (Sayfa Yukarı) tuşuyla ön kapıyı kapatınız."
                            : "Arka kapı açık! Kalkış yapmak için PageDown (Sayfa Aşağı) tuşuyla arka kapıyı kapatınız.");
                    if (!humanDoor && typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚪 " + msg, "warning");
                } else if (this.isRampDeployed) {
                    const msg = "Engelli rampası açık! Kalkış için önce U tuşuyla rampayı kapatınız.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("♿ " + msg, "warning");
                } else {
                    this.checkAutoDepart(true);
                }
            } else if (!this.isDriving && isDrivingScreen && !e.repeat && (k === 'w' || e.code === 'KeyW' || k === 'arrowup' || e.code === 'ArrowUp')) {
                // Yolda yakıt bitmesi veya döngü durması halinde acil yedek bidon + sürüş kurtarma!
                if (typeof this.currentFuelLiters === 'number' && this.currentFuelLiters <= 0) {
                    this.currentFuelLiters = 30;
                    this.fuelWarned15 = false;
                    this.fuelWarned5 = false;
                    this.engineStarted = true;
                    this.isDriving = true;
                    if (typeof audio !== 'undefined' && !audio.isEngineRunning && typeof audio.startEngine === 'function') {
                        audio.startEngine();
                    }
                    this.lastFrameTime = performance.now();
                    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
                    this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
                    const recMsg = "Acil durum yedek mazot bidonu (30 Litre) depoya eklendi ve motor çalıştırıldı, yola devam edebilirsiniz!";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(recMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("⛽ " + recMsg, "success");
                } else if (!this.isBeingTowed) {
                    this.isDriving = true;
                    if (typeof audio !== 'undefined' && !audio.isEngineRunning && typeof audio.startEngine === 'function') {
                        this.engineStarted = true;
                        audio.startEngine();
                    }
                    this.lastFrameTime = performance.now();
                    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
                    this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
                }
            }
        }

        // Sadece oyun içindeysek ekran okuyucu veya sayfa kaydırmasını engellemek için preventDefault kullan
        if (k.startsWith('arrow') || k === ' ') {
            e.preventDefault();
        }

        // Y ve N tuşları: Eğer yetersiz bakiye olayı aktifse kaptan kararı
        if (this.activePassengerEvent && this.activePassengerEvent.type === 'insufficient_balance' && !e.shiftKey) {
            if (k === 'y' || e.code === 'KeyY') {
                e.preventDefault();
                this.resolveInsufficientBalance(true);
                return;
            }
            if (k === 'n' || e.code === 'KeyN') {
                e.preventDefault();
                this.resolveInsufficientBalance(false);
                return;
            }
        }

        // Shift+Oklar Pusula değişimi ui.js/CompassSystem tarafından tek merkezden yönetilir

        if (e.repeat) return; // Basılı tutulduğunda aynı aksiyonun defalarca tetiklenmesini engelle

        // Çekici Yapay Zeka (Otopilot) kontrolü: Oyuncu müdahale edemez
        if (this.isBeingTowed && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k.startsWith('arrow'))) {
            e.preventDefault();
            const currentTime = performance.now();
            if (!this.lastTowDriverWarnTime || currentTime - this.lastTowDriverWarnTime > 5000) {
                this.lastTowDriverWarnTime = currentTime;
                if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.playTowDrivingWarn())) {
                    if (typeof audio.speak === 'function') {
                        audio.speak("Merak etme usta, kontrol bende. Sen işi bana bırak.");
                    }
                }
            }
            return; // Tuş işlemini tamamen iptal et
        }

        if (e.shiftKey && k === 'w') {
            e.preventDefault();
            if (typeof audio !== 'undefined' && typeof audio.toggleWipers === 'function') {
                audio.toggleWipers();
            }
            return;
        }

        if (k === 'k') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof BusConceptGuide !== 'undefined' && typeof BusConceptGuide.openModal === 'function') {
                    BusConceptGuide.openModal();
                }
                return;
            }
            const prevBusTemp = this.busTemperature;
            const isColdCabin = (typeof prevBusTemp === 'number' && prevBusTemp < 20) || (typeof this.temperature === 'number' && this.temperature <= 16);
            this.isACOn = !this.isACOn;
            if (this.isACOn && typeof window.HumanNpcVoices !== 'undefined') {
                window.HumanNpcVoices.onAcTurnedOn(prevBusTemp);
            }
            if (typeof BusConceptGuide !== 'undefined' && BusConceptGuide.announceAction('ac', this.isACOn)) {
                return;
            }
            const msg = this.isACOn
                ? (isColdCabin ? "Kalorifer ve iklimlendirme açıldı. Hedef sıcaklık 22 derece." : "Klima açıldı. Hedef sıcaklık 22 derece.")
                : (isColdCabin ? "Kalorifer kapatıldı." : "Klima kapatıldı.");
            if (typeof audio.speak === 'function') audio.speak(msg);
            if (typeof UI !== 'undefined') UI.showToast(msg, 'info');
            return;
        }

        if (k === 'o' && e.shiftKey) {
            e.preventDefault();
            if (typeof BusConceptGuide !== 'undefined' && typeof BusConceptGuide.toggleEducationalMode === 'function') {
                BusConceptGuide.toggleEducationalMode();
            }
            return;
        }


        // Y TUŞU: Tek tuşla anlık pusula (Y) ve Topoğrafya/Eğim Raporu (Shift+Y)
        if (k === 'y') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof TurkeyGeographyEngine !== 'undefined' && typeof TurkeyGeographyEngine.speakTopographyReport === 'function') {
                    TurkeyGeographyEngine.speakTopographyReport(this);
                }
                return;
            }
            if (typeof CompassSystem !== 'undefined' && typeof CompassSystem.queryCompass === 'function') {
                CompassSystem.queryCompass();
            } else if (typeof CompassNav !== 'undefined' && typeof CompassNav.queryCompass === 'function') {
                CompassNav.queryCompass();
            }
            return;
        }

        // V TUŞU: Telsiz (V) ve Viraj/Geometri Raporu (Shift+V)
        if (k === 'v' || e.code === 'KeyV') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof TurkeyCurvesEngine !== 'undefined' && typeof TurkeyCurvesEngine.speakCurveReport === 'function') {
                    TurkeyCurvesEngine.speakCurveReport(this);
                }
                return;
            }
            if (typeof Multiplayer !== 'undefined' && typeof Multiplayer.startVoiceRadio === 'function') {
                Multiplayer.startVoiceRadio();
            } else if (window.voiceAssistant && window.voiceAssistant.toggleListening) {
                window.voiceAssistant.toggleListening();
            }
            return;
        }

        if (k === 'u') {
            e.preventDefault();
            this.toggleWheelchairRamp();
            return;
        }

        if (k === 'p') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof CityLandmarksEngine !== 'undefined' && typeof CityLandmarksEngine.speakNearbyLandmark === 'function') {
                    CityLandmarksEngine.speakNearbyLandmark(this);
                }
                return;
            }
            this.toggleLuggageBays();
            return;
        }

        // (IBIS Shift+I ve I tuşuyla yukarıda tek merkezden yönetilmektedir)

        if (k === 'z') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof SmartEnvironmentEngine !== 'undefined' && typeof SmartEnvironmentEngine.speakSurfaceReport === 'function') {
                    SmartEnvironmentEngine.speakSurfaceReport(this);
                }
                return;
            }
            this.reportScheduleAdherence();
            return;
        }

        // X TUŞU VE F4: Canlı Kaptan Radarı ve Çok Oyunculu Telsiz (Kanal 19)
        if (k === 'x' || e.code === 'KeyX' || e.key === 'F4') {
            e.preventDefault();
            if (typeof Multiplayer !== 'undefined' && Multiplayer.openRadarModal) {
                Multiplayer.openRadarModal();
            }
            return;
        }

        if (k === 'q' || e.code === 'KeyQ') {
            if (!e.ctrlKey && !e.altKey) {
                e.preventDefault();
                if (e.shiftKey) {
                    if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.speakLivePassengerReport === 'function') {
                        window.HumanNpcVoices.speakLivePassengerReport(this);
                    }
                } else if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.triggerCabinQuietAnons === 'function') {
                    window.HumanNpcVoices.triggerCabinQuietAnons(this);
                }
                return;
            }
        }

        if (k === 'j') {
            if (e.shiftKey) return;
            e.preventDefault();
            this.checkLostAndFound();
            return;
        }

        if (k === 'c' || e.code === 'KeyC') {
            e.preventDefault();
            if (e.shiftKey) {
                // Shift + C: Sıcak Demli Çay Yudumlama
                if (this.isDriving && this.speed > 3) {
                    const warnMsg = "Güvenlik: Seyir halindeyken çay içilmez kaptanım. Durakta veya duraklamada keyifle yudumlayabilirsiniz.";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(warnMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(warnMsg, "warning");
                    return;
                }
                const now = Date.now();
                if (this.lastTeaTime && (now - this.lastTeaTime < 25000)) {
                    const waitSec = Math.ceil((25000 - (now - this.lastTeaTime)) / 1000);
                    const coolMsg = `Çayınızı henüz taze yudumladınız kaptanım. Yeni bir çay demlemek için ${waitSec} saniye bekleyiniz.`;
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(coolMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(coolMsg, "info");
                    return;
                }
                this.lastTeaTime = now;
                if (typeof audio !== 'undefined' && typeof audio.playTeaPourAndSip === 'function') {
                    audio.playTeaPourAndSip(() => {
                        this.passengerComfort = Math.min(100, (this.passengerComfort || 90) + 5);
                        this.addXP(15, "Sıcak Demli Çay Molası");
                        const teaMsg = "Sıcak demli çay yudumlandı. Afiyet olsun kaptanım (+15 tecrübe, +5 konfor).";
                        if (!(typeof window.HumanNpcVoices !== 'undefined' && window.HumanNpcVoices.onCaptainTeaSip(this.passengersOnBoard))) {
                            if (typeof audio.speak === 'function') audio.speak(teaMsg);
                        }
                        if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("☕ Çay Yudumlandı (+15 XP, +5 Konfor)", "success");
                    });
                }
                return;
            }
            const status = this.getComfortStatus();
            const msg = `Yolcu Konfor Endeksi: Yüzde ${Math.round(this.passengerComfort)}. Sürüş kalitesi ${status}.`;
            if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(msg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(msg, 'info');
            return;
        }

        if (k === 't') {
            e.preventDefault();
            if (e.shiftKey) {
                let hh = Math.floor(this.clockMinutes / 60);
                let mm = Math.floor(this.clockMinutes % 60);
                let timeStr = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
                let timeOfDay = "Gece";
                if (this.clockMinutes >= 360 && this.clockMinutes < 720) timeOfDay = "Öğleden Önce";
                else if (this.clockMinutes >= 720 && this.clockMinutes < 1080) timeOfDay = "Gün Ortası";
                else if (this.clockMinutes >= 1080) timeOfDay = "Akşam";

                let durum = this.weather === 'sunny'
                    ? (this.isNight ? 'açık gece' : 'güneşli')
                    : (this.weather === 'rainy' ? `yağmurlu, saatte ${this.rainMmPerHour || 5} milimetre yağış` : 'karlı');
                let uyari = this.weather === 'snowy' ? ' Yollar buzlu.' : (this.weather === 'rainy' ? ' Yollar kaygan.' : '');
                let farDurum = this.isNight ? (this.isHeadlightsOn ? ' Farlarınız açık.' : ' Farlarınız KAPALI, görüş tehlikesi!') : '';

                const safeBusTemp = (typeof this.busTemperature === 'number' && !isNaN(this.busTemperature)) ? Math.floor(this.busTemperature) : 22;
                const safeOutTemp = (typeof this.temperature === 'number' && !isNaN(this.temperature)) ? this.temperature : 18;
                const safePassengers = (typeof this.passengersOnBoard === 'number' && !isNaN(this.passengersOnBoard)) ? this.passengersOnBoard : 0;
                const { totalCapacity: capForWeight } = this.getSeatAndTotalCapacity();
                const loadRatio = safePassengers / Math.max(1, capForWeight || 55);
                let weightCategory = "hafif";
                if (loadRatio > 0.30 && loadRatio <= 0.72) weightCategory = "orta ağırlıkta";
                else if (loadRatio > 0.72) weightCategory = "çok ağır";

                let liveSpeechExtra = "";
                if (typeof LiveWeather !== 'undefined' && LiveWeather.current) {
                    const lw = LiveWeather.current;
                    liveSpeechExtra = ` Canlı meteoroloji: ${lw.city} ${lw.temperature} derece, rüzgar saatte ${lw.windSpeed} kilometre, gökyüzü ${lw.desc}.`;
                }
                const climateLabel = (safeOutTemp <= 15 || safeBusTemp < 19) ? "Kalorifer" : "Klima";
                const msg = `Saat ${timeStr} (${timeOfDay || 'Gündüz'}). Dış sıcaklık ${safeOutTemp} derece, araç içi ${safeBusTemp} derece. Hava ${durum}.${uyari}${farDurum}${liveSpeechExtra} Otobüs şu an ${weightCategory} (${safePassengers} / ${capForWeight} yolcu). ${this.isACOn ? climateLabel + " açık." : climateLabel + " kapalı."}`;
                if (typeof audio !== 'undefined' && typeof audio.speak === 'function') audio.speak(msg);
                if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(msg, 'info');
                return;
            }
            this.handleRadioDispatch();
            return;
        }


        if (k === 'g') {
            e.preventDefault();
            const r = this.activeRouteData;
            if (r) {
                const startStop = r.startStop || (r.stops[0] ? r.stops[0].name : "Başlangıç");
                const endStop = r.endStop || (r.stops[r.stops.length - 1] ? r.stops[r.stops.length - 1].name : "Son Durak");
                const nextStop = r.stops[this.currentStopIndex];
                const kalanDurak = r.stops.length - this.currentStopIndex;
                const remDist = Math.max(0, Math.floor(this.currentDistanceToNext));
                const distStr = remDist >= 1000 ? (remDist / 1000).toFixed(1) + " kilometre" : remDist + " metre";
                const msg = "Mevcut Görev Durumu: " + r.name + ". Kalkış noktanız: " + startStop + ". Sıradaki durulacak durak: " + (nextStop ? nextStop.name : endStop) + ", yaklaşık " + distStr + " kaldı. Kalan durak sayısı: " + kalanDurak + ". Gitmeniz gereken son durak: " + endStop + ".";
                if (typeof audio.speak === "function") audio.speak(msg);
                if (typeof audio.updateNvdaLiveRegion === "function") audio.updateNvdaLiveRegion(msg);
            }
            return;
        }

        // B TUŞU: KADEMELİ RETARDER KOLU (0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 0 | Shift+B: Sıfırla)
        if (k === 'b' || e.code === 'KeyB') {
            e.preventDefault();
            if (e.shiftKey) {
                this.retarderLevel = 0;
            } else {
                this.retarderLevel = ((this.retarderLevel || 0) + 1) % 6;
            }

            const isEngaged = (this.retarderLevel > 0);
            this.retarderUsedInRoute = true;
            if (isEngaged) this.retarderUsesCountInRoute = (this.retarderUsesCountInRoute || 0) + 1;
            if (typeof audio !== 'undefined') {
                audio.isRetarderManuallyEngaged = isEngaged;
                if (typeof audio.playDoorButtonTick === 'function') audio.playDoorButtonTick();
                if (isEngaged && typeof audio.playRetarder === 'function' && this.speed > 15) {
                    audio.playRetarder(this.retarderLevel * 2, this.speed);
                } else if (!isEngaged && typeof audio.stopRetarder === 'function') {
                    audio.stopRetarder();
                }
            }

            const retEl = document.getElementById('hud-retarder');
            if (retEl) {
                if (isEngaged) {
                    retEl.innerText = `⚡ RETARDER: KADEME ${this.retarderLevel}`;
                    retEl.style.display = 'inline-block';
                } else {
                    retEl.style.display = 'none';
                }
            }

            if (typeof BusConceptGuide !== 'undefined' && BusConceptGuide.announceAction('retarder', isEngaged, { level: this.retarderLevel })) {
                return;
            }
            const msg = isEngaged ? `Retarder ${this.retarderLevel}` : "Retarder kapalı";
            if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) audio.updateNvdaLiveRegion(msg);
            if (typeof UI !== 'undefined' && UI.showToast) {
                UI.showToast(isEngaged ? `⚡ Retarder Kademe ${this.retarderLevel} Devrede` : `⚡ Retarder Devre Dışı`, isEngaged ? "success" : "info");
            }
            return;
        }

        if (k === 'n') {
            e.preventDefault();
            this.announceNextStopNavigation();
            return;
        }

        if (k === 'r') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof PowertrainDynamicsEngine !== 'undefined' && typeof PowertrainDynamicsEngine.speakTelemetryReport === 'function') {
                    PowertrainDynamicsEngine.speakTelemetryReport(this);
                }
                return;
            }
            // SADECE RAKAMSAL HIZ ("65", "0", "82") - Ekran okuyucuda hızlı ve net!
            const speedOnly = String(Math.round(this.speed || 0));
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
                audio.updateNvdaLiveRegion(speedOnly);
            }
            return;
        }

        if (k === 'h') {
            e.preventDefault();
            if (e.shiftKey) {
                if (typeof LiveWeather !== 'undefined') {
                    LiveWeather.announceWeatherReport("assertive");
                }
                return;
            }
            const cap = (typeof this.getFuelCapacity === 'function') ? this.getFuelCapacity() : (this.fuelTankCapacity || 500);
            const currentFuel = (this.currentFuelLiters !== undefined) ? this.currentFuelLiters : cap;
            const liters = Math.max(0, Math.floor(currentFuel));
            const pct = Math.max(0, Math.min(100, Math.floor((currentFuel / cap) * 100)));

            let fuelSpeech = `Mevcut yakıt seviyeniz yüzde ${pct}, ${liters} litre. `;
            if (pct <= 15) {
                fuelSpeech += "⚠️ Dikkat, düşük yakıt ikazı! ";
            }

            let msg = fuelSpeech + `Genel araç sağlığı yüzde ${Math.floor(this.busDamage.health)}. `;
            const d = this.busDamage;

            // Parçaları sağlamlık gruplarına göre doğal dille raporla
            const g1Damages = [];
            if (d.leftWindow > 0) g1Damages.push(`Sol cam yüzde ${Math.floor(d.leftWindow)}`);
            if (d.rightWindow > 0) g1Damages.push(`Sağ cam yüzde ${Math.floor(d.rightWindow)}`);
            if (d.headlights > 0) g1Damages.push(`Farlar yüzde ${Math.floor(d.headlights)}`);
            if (d.wipers > 0) g1Damages.push(`Silecekler yüzde ${Math.floor(d.wipers)}`);

            const g2Damages = [];
            if (d.exhaust > 0) g2Damages.push(`Egzoz ve DPF yüzde ${Math.floor(d.exhaust)}`);
            if (d.suspension > 0) g2Damages.push(`Havalı süspansiyon körükleri yüzde ${Math.floor(d.suspension)}`);
            if (d.brakes > 0) g2Damages.push(`Fren balataları ve körükleri yüzde ${Math.floor(d.brakes)}`);

            const g3Damages = [];
            if (d.front > 0) g3Damages.push(`Ön çelik tampon ve kaporta yüzde ${Math.floor(d.front)}`);
            if (d.transmission > 0) g3Damages.push(`Şanzıman ve retarder yüzde ${Math.floor(d.transmission)}`);

            const g4Damages = [];
            if (d.engine > 0) g4Damages.push(`Dizel motor bloğu yüzde ${Math.floor(d.engine)}`);
            if (d.chassis > 0) g4Damages.push(`Ana çelik şasi yüzde ${Math.floor(d.chassis)}`);

            const groupReports = [];
            if (g1Damages.length > 0) groupReports.push(`Dış cam ve aydınlatma: ${g1Damages.join(", ")} hasarlı`);
            if (g2Damages.length > 0) groupReports.push(`Alt takım ve yürüyen aksam: ${g2Damages.join(", ")} yıpranmış`);
            if (g3Damages.length > 0) groupReports.push(`Ön gövde ve şanzıman: ${g3Damages.join(", ")} hasarlı`);
            if (g4Damages.length > 0) groupReports.push(`Motor ve ana şasi: ${g4Damages.join(", ")} hasarlı`);

            if (groupReports.length > 0) {
                msg += "Parça durumu: " + groupReports.join(". ") + ".";
            } else {
                msg += "Camlar, alt takım, süspansiyon körükleri, frenler, şanzıman, motor ve ana şasi dahil tüm parçalar yüzde 100 sağlam.";
            }

            if (typeof audio.speak === 'function') audio.speak(msg);
            if (typeof UI !== 'undefined' && UI.showToast) {
                const toastType = pct <= 15 ? 'warning' : 'info';
                UI.showToast(`⛽ Yakıt: %${pct} (${liters}/${cap} L) | 🛠️ Sağlık: %${Math.floor(this.busDamage.health)}`, toastType);
            }
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') {
                audio.updateNvdaLiveRegion(msg);
            }
            return;
        }

        if (e.shiftKey && (k === 'a')) {
            e.preventDefault();
            if (typeof MissionReader !== 'undefined') MissionReader.readNextStep();
            return;
        }
        if (k === 'escape') {
            if (typeof MissionReader !== 'undefined') MissionReader.exit();
            return;
        }
        if (!e.shiftKey && !e.altKey && !e.ctrlKey && this.keys.hasOwnProperty(k)) this.keys[k] = true;

        // Shift + Boşluk: Mekanik İmdat / Park Freni (Maxi Brake)
        if (e.shiftKey && e.code === 'Space') {
            e.preventDefault();
            this.isHandbrakeOn = !this.isHandbrakeOn;
            if (typeof audio !== 'undefined' && typeof audio.playHandbrakeAir === 'function') {
                audio.playHandbrakeAir();
            }
            const hbHud = document.getElementById('hud-handbrake');
            if (hbHud) {
                hbHud.style.display = this.isHandbrakeOn ? 'inline-block' : 'none';
            }
            if (this.isHandbrakeOn && this.speed < 8) {
                this.speed = 0;
            }
            if (typeof BusConceptGuide !== 'undefined' && typeof BusConceptGuide.announceAction === 'function' && BusConceptGuide.announceAction('handbrake', this.isHandbrakeOn)) {
                return;
            }
            const hbMsg = this.isHandbrakeOn ? "İmdat çekildi" : "İmdat indirildi";
            if (typeof audio !== 'undefined' && typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(hbMsg);
            if (typeof UI !== 'undefined' && UI.showToast) UI.showToast(this.isHandbrakeOn ? "🅿️ İmdat Freni Çekildi" : "🅿️ İmdat Freni İndirildi", this.isHandbrakeOn ? "warning" : "info");
            return;
        }

        // Özel aksiyonlar (M veya Boşluk tuşu: Motor Çalıştırma)
        if (k === 'm' || e.code === 'KeyM' || e.code === 'Space') {
            e.preventDefault();
            if (audio.isEngineRunning) {
                this.engineStarted = false;
                audio.stopEngine();
                if (typeof audio.playHandbrakeAir === 'function') audio.playHandbrakeAir();
                if (typeof audio.speak === 'function') audio.speak("Motor durduruldu.");
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🛑 Motor Durduruldu", "warning");
            } else {
                this.engineStarted = true;
                audio.startEngine();
                if (typeof audio.speak === 'function') audio.speak("Motor çalıştırıldı.");
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🔑 Motor Çalıştırıldı", "success");
            }
            if (!this.isDriving) this.checkAutoDepart();
        }
        if (k === 'l' || e.code === 'KeyL') {
            e.preventDefault();
            if (typeof audio !== 'undefined' && typeof audio.playHorn === 'function') {
                // Karşıdan gelen meslektaş kornasına selam verme
                if (this.colleagueGreetingActive) {
                    this.colleagueGreetingActive = false;
                    this.addMoney(25);
                    this.addXP(15);
                    const greetMsg = "Meslektaşınıza selam verdiniz! Karşı hattan selektör ve dostça korna aldınız (+25 ₺, +15 XP).";
                    if (typeof audio !== 'undefined' && audio.speak) audio.speak(greetMsg);
                    if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🚌 Meslektaşa Selam Verildi (+25 ₺, +15 XP)", "success");
                }
                audio.playHorn();
                if (typeof Multiplayer !== 'undefined' && Multiplayer.broadcastHorn) {
                    Multiplayer.broadcastHorn();
                }
                const hasAheadHazard = Array.isArray(this.activeNPCs) && this.activeNPCs.some(n => !n.hasCollided && ((n.type === 'ahead' && n.y > 0 && n.y < 220) || (n.type === 'hazard' && n.y > 0 && n.y < 380)));
                if (typeof window.HumanNpcVoices !== 'undefined') {
                    window.HumanNpcVoices.onHornPressed(this.passengersOnBoard, hasAheadHazard);
                }
            }
            // Öndeki yavaş aracı veya şeridimize taşmış hatalı sollayan (hazard) aracı korna ile uyar!
            if (this.activeNPCs && this.activeNPCs.length > 0) {
                (this.activeNPCs || []).forEach(npc => {
                    if (!npc.hasCollided && npc.type === 'ahead' && npc.y > 0 && npc.y < 220) {
                        npc.targetX = (this.lanePosition > 60) ? 24 : 82; // Boş şeride çevik kaçış
                        npc.evasive = true;
                        if (!npc.horned) {
                            npc.horned = true;
                            npc.baseSpeed = Math.min(115, Math.max(npc.baseSpeed + 25, this.speed + 22));
                            if (audio.playNPCHorn) {
                                setTimeout(() => audio.playNPCHorn((npc.x - this.lanePosition) / 30), 350);
                            }
                        }
                    } else if (!npc.hasCollided && npc.type === 'hazard' && npc.y > 20 && npc.y < 460) {
                        npc.targetX = 20;    // Hatalı sollayan karşı araç çevik manevrayla kendi sol şeridine kaçar!
                        npc.evasive = true;
                        if (!npc.horned) {
                            npc.horned = true;
                            if (audio.playNPCHorn) {
                                setTimeout(() => audio.playNPCHorn((npc.x - this.lanePosition) / 30), 280);
                            }
                            if (typeof UI !== 'undefined' && UI.showToast) {
                                UI.showToast("📯 Kornanızla uyardınız; karşıdaki araç kendi şeridine kaçtı!", "success");
                            }
                        }
                    }
                });
            }
        }
        if (k === 'e' && e.shiftKey) {
            e.preventDefault();
            if (typeof SolarPrayerEngine !== 'undefined' && typeof SolarPrayerEngine.speakVakitReport === 'function') {
                SolarPrayerEngine.speakVakitReport(this);
            }
            return;
        }
        if (k === 'pageup') {
            e.preventDefault();
            this.toggleFrontDoor();
        }
        if (k === 'pagedown') {
            e.preventDefault();
            this.toggleRearDoor();
        }
        if (k === 'home') {
            e.preventDefault();
            if (typeof audio !== 'undefined') {
                if (audio.playWindowSound) audio.playWindowSound(true);
                audio.setWindowOpen(true);
                audio.updateAcoustics(this.busDamage.leftWindow, this.busDamage.rightWindow);
                const winMsg = "Kaptan camı açıldı. Dış sesler ve serin hava kokpite doluyor.";
                if (typeof audio.speak === 'function') audio.speak(winMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🪟 Sol Cam Açıldı (Home)", "info");
                if (typeof window.HumanNpcVoices !== 'undefined') {
                    if (typeof window.HumanNpcVoices.updateExteriorOcclusion === 'function') {
                        window.HumanNpcVoices.updateExteriorOcclusion();
                    }
                    window.HumanNpcVoices.onDriverWindowOpened(this);
                }
            }
            return;
        }
        if (k === 'f') { // Farlar
            e.preventDefault();
            if (this.busDamage.headlights >= 100) {
                audio.playHeadlightBust(); // Farlar bozuk sesi
                audio.speak("Farlar çalışmıyor. Ampuller patlamış veya tesisat hasarlı.");
                this.isHeadlightsOn = false;
            } else {
                this.isHeadlightsOn = !this.isHeadlightsOn;
                audio.playSwitchClick(); // Şalter sesi
                if (this.isHeadlightsOn) {
                    this.headlightsUsedInRoute = true;
                    audio.speak("Farlar açıldı.");
                } else {
                    audio.speak("Farlar kapatıldı.");
                }
            }
        }
        // (Hava & Saat Shift+T, Telsiz T tuşu ile yukarıda yönetilmektedir)
        if (k === 'k' || k === 'h' || k === 'v' || k === 't' || k === 'l') {
            e.preventDefault();
        }
        if (k === 'end') {
            e.preventDefault();
            if (typeof audio !== 'undefined') {
                if (audio.playWindowSound) audio.playWindowSound(false);
                audio.setWindowOpen(false);
                audio.updateAcoustics(this.busDamage.leftWindow, this.busDamage.rightWindow);
                const winMsg = "Kaptan camı kapatıldı. Kabin yalıtımı sağlandı.";
                if (typeof window.HumanNpcVoices !== 'undefined' && typeof window.HumanNpcVoices.updateExteriorOcclusion === 'function') {
                    window.HumanNpcVoices.updateExteriorOcclusion();
                }
                if (typeof audio.speak === 'function') audio.speak(winMsg);
                if (typeof UI !== 'undefined' && UI.showToast) UI.showToast("🪟 Sol Cam Kapatıldı (End)", "info");
            }
            return;
        }
    },

    handleKeyUp: function (e) {
        const k = e.key.toLowerCase();

        if (k === 'w' || e.code === 'KeyW') this.keys.w = false;
        if (k === 's' || e.code === 'KeyS') { this.keys.s = false; }
        if (k === 'a' || e.code === 'KeyA') this.keys.a = false;
        if (k === 'd' || e.code === 'KeyD') this.keys.d = false;
        if (k === 'arrowup' || e.code === 'ArrowUp') this.keys.arrowup = false;
        if (k === 'arrowdown' || e.code === 'ArrowDown') { this.keys.arrowdown = false; }
        if (k === 'arrowleft' || e.code === 'ArrowLeft') this.keys.arrowleft = false;
        if (k === 'arrowright' || e.code === 'ArrowRight') this.keys.arrowright = false;
        if (this.keys.hasOwnProperty(k)) this.keys[k] = false;

        if (!this.keys.s && !this.keys.arrowdown) {
            this._startedBrakingWhileMoving = false;
            this._stoppedBrakeHoldTime = 0;
            if (typeof audio !== 'undefined' && typeof audio.stopReverseBeep === 'function') {
                audio.stopReverseBeep();
            }
        }

        if (k === 'l') {
            if (typeof audio !== 'undefined' && typeof audio.stopHorn === 'function') {
                audio.stopHorn();
            }
        }
    },

    showWarning: function (msg, silentSpeech = false) {
        const warningEl = document.getElementById('hud-warnings');
        if (warningEl) warningEl.innerText = msg;

        // EKRAN OKUYUCU DÜZELTMESİ (A11Y): İnsan sesli kaza/olay devrede değilken robotik TTS ile oku (üst üste binmeyi önler!)
        if (!silentSpeech && typeof audio !== 'undefined' && audio.speak) {
            audio.speak(msg);
        }

        setTimeout(() => { if (warningEl && warningEl.innerText === msg) warningEl.innerText = ""; }, 2000);
    }
};

window.addEventListener('keydown', (e) => {
    // Sefer Sonu Navigasyonu (Ctrl + N ve Shift + N) - Global Tarayıcı Koruması
    if ((e.ctrlKey || e.shiftKey) && (e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) {
        e.preventDefault();
        if (typeof Game !== 'undefined' && typeof Game.announceDestinationNavigation === 'function') {
            Game.announceDestinationNavigation();
        }
        return;
    }
    if (e.key === 'F1') {
        e.preventDefault();
        if (window.voiceAssistant && window.voiceAssistant.toggleTutorialModal) {
            window.voiceAssistant.toggleTutorialModal();
        }
        return;
    }
    if (e.key === 'F2') {
        e.preventDefault();
        if (typeof BusConceptGuide !== 'undefined' && typeof BusConceptGuide.openModal === 'function') {
            BusConceptGuide.openModal();
        }
        return;
    }
    if (SanayiMechanic.isActive) {
        SanayiMechanic.handleKeyDown(e);
    } else {
        Game.handleKeyDown(e);
    }
});
window.addEventListener('keyup', (e) => Game.handleKeyUp(e));
window.addEventListener('blur', () => {
    if (typeof Game !== 'undefined' && Game.keys) {
        Game.keys.w = false;
        Game.keys.s = false;
        Game.keys.a = false;
        Game.keys.d = false;
        Game.keys.arrowup = false;
        Game.keys.arrowdown = false;
        Game.keys.arrowleft = false;
        Game.keys.arrowright = false;
        Game.isBrakeKeyDown = false;
    }
});

// BUG FIX: Sekme değiştiğinde veya pencere odağı kaybolduğunda takılı kalan tuşları (Hayalet Girdi) temizle
window.addEventListener('blur', () => {
    Object.keys(Game.keys).forEach(k => Game.keys[k] = false);
    Game.isBrakeKeyDown = false; // Fren cezasını da sıfırla
    if (typeof audio !== 'undefined') {
        if (audio.stopHorn) audio.stopHorn();
        if (audio.stopReverseBeep) audio.stopReverseBeep();
    }
});

// ==========================================
// SANAYİ (MECHANIC) SİSTEMİ
// ==========================================
const SanayiMechanic = {
    isActive: false,
    parts: [],
    currentIndex: 0,
    state: 'greeting', // greeting, report, repair

    start: function () {
        this.isActive = true;
        this.state = 'greeting';
        if (typeof UI !== 'undefined' && typeof UI.switchScreen === 'function') {
            UI.switchScreen('sanayi-screen');
        }

        const dialogEl = document.getElementById('sanayi-dialog');
        const reportContainer = document.getElementById('sanayi-report-container');
        const statusEl = document.getElementById('sanayi-status');

        reportContainer.classList.add('hidden');
        statusEl.innerText = "Araç Durumu İnceleniyor...";

        const greetingText = "Merhabalar efendim. Görünüşe göre aracınız ciddi bir kazaya maruz kalmış. Hemen aracınızın bir röntgenini çekeceğim ve size bir rapor sunacağım. Devam etmek için Enter tuşuna basın.";
        dialogEl.innerText = greetingText;
        if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.playSanayiWelcome();
        if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(greetingText);
    },

    showReport: function () {
        this.state = 'report';
        this.currentIndex = 0;

        // Hasarlı parçaları sağlamlık sırasına (Dış donanım -> Alt takım -> Gövde/Aktarma -> Motor/Şasi) göre tespit et
        this.parts = [];
        const d = Game.busDamage || {};
        // Hassas ve Kırılgan Dış Donanım (Dayanım: 1.0x)
        if (d.leftWindow > 0) this.parts.push({ id: 'leftWindow', groupTier: 1, groupName: 'Dış Cam ve Aydınlatma', name: 'Sol Yan Akustik Camlar', damage: d.leftWindow, effect: 'Kabin ses yalıtımını ve klima ısıtma/soğutma etkisini bozar.', toRepair: false });
        if (d.rightWindow > 0) this.parts.push({ id: 'rightWindow', groupTier: 1, groupName: 'Dış Cam ve Aydınlatma', name: 'Sağ Yan & Kapı Camları', damage: d.rightWindow, effect: 'Kabin akustik yalıtımını ve iklimlendirmeyi bozar.', toRepair: false });
        if (d.headlights > 0) this.parts.push({ id: 'headlights', groupTier: 1, groupName: 'Dış Cam ve Aydınlatma', name: 'Ön Farlar ve LED Aydınlatma', damage: d.headlights, effect: 'Gece ve tünellerde görüşü düşürür.', toRepair: false });
        if (d.wipers > 0) this.parts.push({ id: 'wipers', groupTier: 1, groupName: 'Dış Cam ve Aydınlatma', name: 'Cam Silecek Motoru', damage: d.wipers, effect: 'Yağmur ve karda ön camın temizlenmesini engeller.', toRepair: false });

        // Orta Dayanımlı Alt Takım & Aşınma Parçaları (Dayanım: 1.75x)
        if (d.exhaust > 0) this.parts.push({ id: 'exhaust', groupTier: 2, groupName: 'Alt Takım ve Yürüyen Aksam', name: 'Egzoz ve Euro 6 DPF/SCR Sistemi', damage: d.exhaust, effect: 'Tıslama/sürtünme sesi yapar ve motor çekişini düşürür.', toRepair: false });
        if (d.suspension > 0) this.parts.push({ id: 'suspension', groupTier: 2, groupName: 'Alt Takım ve Yürüyen Aksam', name: 'Pnömatik Havalı Süspansiyon Körükleri', damage: d.suspension, effect: 'Viraj savrulmasını artırır, çukurlarda yolcu konforunu düşürür.', toRepair: false });
        if (d.brakes > 0) this.parts.push({ id: 'brakes', groupTier: 2, groupName: 'Alt Takım ve Yürüyen Aksam', name: 'Pnömatik Disk Fren Balataları & Körükleri', damage: d.brakes, effect: 'Fren mesafesini uzatır ve hava basıncını daha hızlı tüketir.', toRepair: false });

        // Yüksek Dayanımlı Gövde & Aktarma Organları (Dayanım: 2.6x)
        if (d.front > 0) this.parts.push({ id: 'front', groupTier: 3, groupName: 'Gövde ve Aktarma Organları', name: 'Ön Çelik Tampon ve Darbe Traversi', damage: d.front, effect: 'Önden darbeleri emerek motor ve radyatörü korur.', toRepair: false });
        if (d.transmission > 0) this.parts.push({ id: 'transmission', groupTier: 3, groupName: 'Gövde ve Aktarma Organları', name: 'Şanzıman Dişli Kutusu & Retarder', damage: d.transmission, effect: 'Vites geçişlerini zorlaştırır ve Retarder yokuş frenini zayıflatır.', toRepair: false });

        // Ana Omurga ve Motor Bloğu (Dayanım: 4.0x)
        if (d.engine > 0) this.parts.push({ id: 'engine', groupTier: 4, groupName: 'Motor ve Ana Şasi', name: 'Dizel Motor Bloğu, Turbo ve Radyatör', damage: d.engine, effect: 'Motor çekiş gücünü düşürür ve harareti hızlandırır.', toRepair: false });
        if (d.chassis > 0) this.parts.push({ id: 'chassis', groupTier: 4, groupName: 'Motor ve Ana Şasi', name: 'Ana Çelik Şasi Kafesi ve Dingiller', damage: d.chassis, effect: 'Aracın ana omurgasıdır; hasarlandığında şerit tutuşu zorlaşır.', toRepair: false });

        const dialogEl = document.getElementById('sanayi-dialog');
        const reportContainer = document.getElementById('sanayi-report-container');
        const listEl = document.getElementById('sanayi-parts-list');
        const statusEl = document.getElementById('sanayi-status');

        statusEl.innerText = "Araç Ekspertiz ve Hasar Raporu";
        dialogEl.innerText = "Hasarlı parçalar dış donanımdan ana şasiye doğru sıralandı. Aşağı-Yukarı oklarla inceleyip Enter ile onarım listesine ekleyin.";
        if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.playSanayiReport();
        if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("Röntgen tamamlandı. Hasarlı parçalar listelendi. Aşağı yukarı yön tuşlarıyla parçaları ve sürüşe etkilerini inceleyip, onarmak istediğiniz parçanın üzerinde enter tuşuna basın.");

        reportContainer.classList.remove('hidden');

        this.renderList();
    },

    renderList: function () {
        const listEl = document.getElementById('sanayi-parts-list');
        listEl.innerHTML = '';

        this.parts.forEach((part, index) => {
            const li = document.createElement('li');
            li.className = 'route-item' + (index === this.currentIndex ? ' selected' : '');
            li.innerHTML = `<span style="color:#38bdf8; font-weight:bold;">[${part.groupName}]</span> ${part.name} - Hasar: %${Math.floor(part.damage)} ${part.toRepair ? '<span style="color:var(--primary)">[ONARILACAK]</span>' : ''}<div style="font-size:0.82rem; color:#94a3b8; margin-top:2px;">⚙️ Dinamik Etki: ${part.effect || ''}</div>`;
            listEl.appendChild(li);
        });

        // Add "İşlemi Tamamla" option at the end
        const btnLi = document.createElement('li');
        btnLi.className = 'route-item' + (this.currentIndex === this.parts.length ? ' selected' : '');
        btnLi.innerHTML = `<strong style="color:var(--secondary)">İşlemi Tamamla (Onarımı Başlat)</strong>`;
        listEl.appendChild(btnLi);

        this.announceCurrentSelection();
    },

    announceCurrentSelection: function () {
        if (this.currentIndex < this.parts.length) {
            const part = this.parts[this.currentIndex];
            let text = `${part.groupName}: ${part.name}. Yüzde ${Math.floor(part.damage)} hasarlı. Sürüş dinamiğine etkisi: ${part.effect || ''}`;
            if (part.toRepair) text += " Onarım listesine eklendi.";
            if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(text);
        } else {
            if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("İşlemi Tamamla ve onarımı başlat.");
        }
    },

    handleKeyDown: function (e) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;

        if (this.state === 'greeting') {
            if (e.key === 'Enter') {
                audio.playSelect();
                this.showReport();
            }
        }
        else if (this.state === 'report') {
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                audio.playNav();
                this.currentIndex = Math.min(this.currentIndex + 1, this.parts.length);
                this.renderList();
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                audio.playNav();
                this.currentIndex = Math.max(this.currentIndex - 1, 0);
                this.renderList();
            } else if (e.key === 'Enter') {
                audio.playSelect();
                if (this.currentIndex < this.parts.length) {
                    const selectedPart = this.parts[this.currentIndex];
                    if (selectedPart.toRepair) {
                        if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("Bu parça zaten onarım listesinde.");
                    } else {
                        // Parça seçimi
                        this.state = 'confirm';
                        if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("Bu parçayı onarmak ister misiniz? Onaylamak için enter'a basın.");
                    }
                } else {
                    // İşlemi Tamamla
                    this.startRepair();
                }
            }
        }
        else if (this.state === 'confirm') {
            if (e.key === 'Enter') {
                audio.playSelect();
                this.parts[this.currentIndex].toRepair = true;
                this.state = 'report';
                this.renderList();
            } else if (e.key === 'Escape' || e.key === 'Backspace') {
                this.state = 'report';
                this.announceCurrentSelection();
            }
        }
    },

    startRepair: function () {
        if (this.state === 'repair') return; // BUG FIX: Çift tıklama veya çoklu Enter spam koruması
        this.state = 'repair';
        const partsToRepair = this.parts.filter(p => p.toRepair);

        if (partsToRepair.length === 0) {
            if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.playSanayiSkip();
            if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("Hiçbir parçayı onarmadınız. İşler bitti patron. Sonra görüşürüz. Daha bakılacak çok araba var.");
            setTimeout(() => this.finishRepair(), 5000);
            return;
        }

        document.getElementById('sanayi-parts-list').innerHTML = '';

        let currentRepairIndex = 0;
        let totalCost = 0;

        const repairNext = () => {
            if (currentRepairIndex >= partsToRepair.length) {
                // EĞİTİM VE GARANTİ DESTEĞİ: Sıfır masraf, belediye eğitim desteği
                const finalMsg = "Tüm onarımlar kaptanlık akademisi kasko ve garanti desteği kapsamında ücretsiz olarak karşılandı. Aracınız hazır kaptan, iyi görevler!";
                document.getElementById('sanayi-dialog').innerText = finalMsg;
                if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.playSanayiDone();
                if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(finalMsg);
                setTimeout(() => this.finishRepair(), 5500);
                return;
            }

            const part = partsToRepair[currentRepairIndex];
            const cost = Math.floor(part.damage * 15);
            totalCost += cost;

            const msg = "Şu an " + part.name + " parçasını onarıyorum.";
            document.getElementById('sanayi-dialog').innerText = msg;
            if (typeof window.HumanNpcVoices !== 'undefined') window.HumanNpcVoices.playSanayiWrench();
            if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(msg);

            // Kademe Binası Seviyesine Göre Onarım Süresi (Hatta Geri Dönme Hızı)
            let repairDuration = 2000;
            if (typeof CompanySystem !== 'undefined' && typeof CompanySystem.getInstitutionLevel === 'function') {
                const kademeLvl = CompanySystem.getInstitutionLevel('maintenance_depot');
                if (kademeLvl === 2) repairDuration = 1000; // %50 Daha Hızlı Onarım (Liftler & Diagnostik)
                else if (kademeLvl >= 3) repairDuration = 500;  // %75 Hızlı Ekspres Onarım (Mega Revizyon Üssü)
            }

            setTimeout(() => {
                // Hasarı sıfırla
                Game.busDamage[part.id] = 0;
                audio.updateAcoustics(Game.busDamage.leftWindow, Game.busDamage.rightWindow);

                const doneMsg = `${part.name} onarımı tamamlandı.`;
                document.getElementById('sanayi-dialog').innerText = doneMsg;
                if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion(doneMsg);

                currentRepairIndex++;
                setTimeout(repairNext, 1200);
            }, repairDuration);
        };

        repairNext();
    },

    finishRepair: function () {
        this.isActive = false;

        // Canı tekrar fulleyelim çünkü tamirden çıktık
        Game.busDamage.health = 100;
        if (typeof Game.refuel === 'function') Game.refuel();

        const btnResume = document.getElementById('btn-start-game');
        if (btnResume) {
            btnResume.style.display = 'flex';
            btnResume.classList.remove('hidden');
            btnResume.removeAttribute('aria-hidden');
            const lbl = document.getElementById('btn-start-game-label');
            if (lbl) lbl.innerText = "Kaldığın Yerden Devam Et";
            else btnResume.innerText = "🛠️ Kaldığın Yerden Devam Et";
        }

        UI.switchScreen('title-screen');
        if (typeof KeyboardNav !== 'undefined' && typeof KeyboardNav.initForScreen === 'function') {
            KeyboardNav.initForScreen();
        }
        // Erişilebilirlik için butona direkt odaklan
        if (btnResume) {
            try { btnResume.focus(); } catch (e) { }
        }
        if (typeof audio.updateNvdaLiveRegion === 'function') audio.updateNvdaLiveRegion("Ana menüye döndünüz. Ekrandaki 'Kaldığın Yerden Devam Et' düğmesine tıklayarak veya enter tuşuna basarak yarım kalan seferinize devam edebilirsiniz.");
    }
};



if (typeof window !== 'undefined') {
    window.Game = Game;
    window.game = Game;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Game;
}

// =========================================================================
// OTOMATİK YENİDEN BAĞLANTI & ÇEVRİMDİŞİ KUYRUK EŞİTLEYİCİSİ
// İnternet koptuğunda yapılan her şey yerelde birikir, internet geldiği an
// saniyesinde Firebase'e aktarılır. Hiçbir emek asla kaybolmaz!
// =========================================================================
if (typeof window !== 'undefined') {
    // 1. Tarayıcı Ağ Olayı: İnternet geri geldiğinde anında kaydet
    window.addEventListener('online', () => {
        console.log('[Ağ Kalkanı] İnternet bağlantısı sağlandı. Çevrimdışı kazanımlar buluta aktarılıyor...');
        if (typeof Game !== 'undefined' && typeof Game.saveData === 'function') {
            Game.saveData(true);
        }
    });

    // 2. Firebase Canlı Soket Kontrolü (.info/connected)
    document.addEventListener('DOMContentLoaded', () => {
        try {
            if (window.db && typeof window.db.ref === 'function') {
                window.db.ref('.info/connected').on('value', (snap) => {
                    if (snap && snap.val() === true) {
                        console.log('[Firebase Canlı Zırh] Sunucuya bağlanıldı, yerel veriler bulutla senkronize ediliyor...');
                        if (typeof Game !== 'undefined' && typeof Game.saveData === 'function') {
                            Game.saveData(true);
                        }
                    }
                });
            }
        } catch (e) { }
    });
}
