/* ==========================================================================
   TÜRKİYE TURNESİ - SESLERİ GÖSTER & SES GALERİSİ (SOUND-GALLERY.JS)
   7 Farklı Akustik Rölanti Grubu, Akbil Sesleri ve Mekanik Efektler
   ========================================================================== */

const SoundGallery = {
    currentAudioNode: null,
    currentGainNode: null,
    currentHtmlAudio: null,
    activeTimer: null,
    countdownInterval: null,
    remainingSeconds: 0,
    currentlyPlayingId: null,
    currentTab: 'all',

    // Ses Listesi Veritabanı
    sounds: [
        // --- 10 GRUP MODEL VE MOTOR BİREBİR EŞLEŞTİRİLMİŞ GERÇEK RÖLANTİ SESLERİ ---
        // GRUP 1: MERCEDES-BENZ TRAVEGO & SETRA TOPCLASS (SAF DAIMLER OM 470/471 V6)
        {
            id: 'engine_pure_v6_travego',
            category: 'engine',
            soundGroup: 'Grup 1: Saf Daimler V6 Rölantisi',
            title: 'Grup 1: Mercedes Travego 16 SHD & Setra S 516',
            busId: 'mercedes_travego_16shd',
            icon: '⚙️',
            specs: 'OM 470 / OM 471 BlueTec Euro 6 - Kesintisiz Saf Rölanti',
            desc: 'Daimler V6/sıralı 6 motorunun pürüzsüz, ritmik uzun yol dizel tınısı (tır-tır-tır). [Travego ve Setra TopClass VIP]',
            type: 'pure_v6',
            file: 'sounds/freesound_pure_bus_idle.mp3',
            playbackRate: 1.0,
            bassBoost: 4
        },
        // GRUP 2: MERCEDES-BENZ TOURISMO (OTOGAR PERON RÖLANTİSİ VE HAVA TAHLİYESİ)
        {
            id: 'engine_terminal_tourismo',
            category: 'engine',
            soundGroup: 'Grup 2: Otogar Peron Rölantisi',
            title: 'Grup 2: Mercedes-Benz Tourismo 16 RHD',
            busId: 'mercedes_tourismo_16rhd',
            icon: '🛣️',
            specs: 'OM 936 Euro 6, 354 HP - Orijinal Peron Kalkış ve Hava Tahliyeli Ses',
            desc: 'Otogar peronunda kalkış öncesi hava tahliye tıslaması ve ardından devam eden tok uzun yol dizel rölantisi.',
            type: 'coach_terminal',
            file: 'sounds/freesound_coach_idle.mp3',
            playbackRate: 1.0,
            bassBoost: 4
        },
        // GRUP 3: MERCEDES-BENZ O 403 RHD (EFSANEVİ OM 442 V8 ÇİFT EGZOZ BASI)
        {
            id: 'engine_v8_o403',
            category: 'engine',
            soundGroup: 'Grup 3: Efsane V8 Derin Bas',
            title: 'Grup 3: Mercedes-Benz O 403 RHD (Yolların Efsanesi V8)',
            busId: 'mercedes_o403_rhd',
            icon: '⭐',
            specs: 'OM 442 LA V8 Turbo Intercooler, 381 HP - Efsanevi V8 Çift Egzoz Bas Sesi',
            desc: '90 ve 2000\'lerin kralı. Yeri göğü titreten o meşhur derin V8 çift egzoz bas homurtusu. Sadece gerçek O 403\'e özeldir.',
            type: 'v8_bass',
            file: 'sounds/bassrolanti.mp3',
            playbackRate: 0.91,
            bassBoost: 7
        },
        // GRUP 4: OTOKAR KENT LF & BMC NEOCITY (CUMMINS ISB BELEDİYE)
        {
            id: 'engine_city_kent',
            category: 'engine',
            soundGroup: 'Grup 4: Cummins Şehir İçi Belediye',
            title: 'Grup 4: Otokar Kent LF & BMC Neocity (Cummins ISB)',
            busId: 'otokar_kent_lf',
            icon: '🏙️',
            specs: 'Cummins ISB6.7 & 4.5L Euro 6 - Alçak Tabanlı Şehir İçi',
            desc: 'Alçak tabanlı şehir içi belediye otobüsünün durağa yanaşırken ve dururken çıkardığı Cummins turbo/dizel sesi.',
            type: 'city_cummins',
            file: 'sounds/freesound_new_bus_idle.mp3',
            playbackRate: 1.0,
            bassBoost: 1
        },
        // GRUP 5: MERCEDES-BENZ CONECTO 12M SOLO (OM 936 SOLO ŞEHİR İÇİ)
        {
            id: 'engine_conecto_solo',
            category: 'engine',
            soundGroup: 'Grup 5: Mercedes Solo Belediye',
            title: 'Grup 5: Mercedes-Benz Conecto 12M Solo (OM 936)',
            busId: 'mercedes_conecto_12m',
            icon: '🚌',
            specs: 'OM 936 Euro 6, 299 HP - 12 Metre Solo Belediye',
            desc: '12 metrelik solo Conecto\'nun tok ve pürüzsüz Alman OM 936 motor sesi ve sessiz şehir içi rölantisi.',
            type: 'conecto_solo',
            file: 'sounds/freesound_engine_city.mp3',
            playbackRate: 1.0,
            bassBoost: 3
        },
        // GRUP 6: MERCEDES-BENZ CONECTO G 18M KÖRÜKLÜ (AĞIR TRANSİT BASI)
        {
            id: 'engine_articulated_conecto',
            category: 'engine',
            soundGroup: 'Grup 6: 18m Körüklü Ağır Transit',
            title: 'Grup 6: Mercedes-Benz Conecto G (18m Körüklü Transit Bası)',
            busId: 'mercedes_conecto_g',
            icon: '🚃',
            specs: 'OM 470, 360 HP - 18 Metre Körüklü Ağır Metropol Bası',
            desc: '18 metrelik ağır körüklü gövdeyi çeken 10.7 litrelik motorun devasa kütleli ve hırıltılı transit rölantisi.',
            type: 'articulated',
            file: 'sounds/freesound_articulated_idle.mp3',
            playbackRate: 0.90,
            bassBoost: 5
        },
        // GRUP 7: MAN LION\'S COACH & NEOPLAN CITYLINER (MAN D2676 BAVYERA DİZELİ)
        {
            id: 'engine_man_d26',
            category: 'engine',
            soundGroup: 'Grup 7: MAN D26 Ağır Bavyera',
            title: 'Grup 7: MAN Lion\'s Coach & Neoplan Cityliner',
            busId: 'man_lions_coach',
            icon: '🦁',
            specs: 'MAN D2676 Euro 6, 470 HP - Endüstriyel Bavyera Dizeli',
            desc: 'Sert, otoriter, doğrudan motor ızgarasından gelen kalın ve gür Bavyera dizel homurtusu. Neoplan MAN üretimi olduğu için D26 kullanır.',
            type: 'man_d26',
            file: 'sounds/freesound_heavy_man_idle.mp3',
            playbackRate: 0.96,
            bassBoost: 5
        },
        // GRUP 8: TEMSA SAFİR PLUS (DAF PACCAR MX-11 450 HP)
        {
            id: 'engine_daf_safir',
            category: 'engine',
            soundGroup: 'Grup 8: DAF PACCAR Uzun Yol',
            title: 'Grup 8: Temsa Safir Plus (DAF PACCAR MX-11)',
            busId: 'temsa_safir_plus',
            icon: '💎',
            specs: 'DAF PACCAR MX-11 Euro 6, 450 HP - 6 Silindir Ağır Dizel',
            desc: 'Temsa Safir\'in hak ettiği orijinal DAF motoru. Tok ve gırtlaktan gelen 6 silindir DAF homurtusu. Asla V8 değildir.',
            type: 'daf_paccar',
            file: 'sounds/freesound_daf_paccar_idle.mp3',
            playbackRate: 1.0,
            bassBoost: 5
        },
        // GRUP 9: SCANIA IRIZAR i8 VIP (SCANIA DC13 13 LITRE DERİN İSVEÇ TORKU)
        {
            id: 'engine_scania_dc13',
            category: 'engine',
            soundGroup: 'Grup 9: Scania DC13 İsveç Torku',
            title: 'Grup 9: Scania Irizar i8 VIP (Otogar Peron Kralı)',
            busId: 'scania_irizar_i8',
            icon: '👑',
            specs: 'Scania DC13 Euro 6, 490 HP - 13 Litre Dev İsveç Dizeli',
            desc: 'İsveç mühendisliği 13 litrelik dev Scania motorunun o meşhur düşük devirli, derin göğüslü tork homurtusu.',
            type: 'scania_dc13',
            file: 'sounds/freesound_scania_dc13_idle.mp3',
            playbackRate: 0.98,
            bassBoost: 6
        },
        // GRUP 10: ISUZU NOVO LUX (4 SILINDIR SERI KASABA MİDİBÜSÜ)
        {
            id: 'engine_midibus_novo',
            category: 'engine',
            soundGroup: 'Grup 10: Çevik Midibüs Rölantisi',
            title: 'Grup 10: Isuzu Novo Lux Midibüs (4HK1)',
            busId: 'isuzu_novo_lux',
            icon: '🚐',
            specs: 'Isuzu 4HK1-TCS, 190 HP - 4 Silindir Japon Dizeli',
            desc: 'Trakya kasaba ve köy hatlarının küçük hacimli, daha seri ve tiz vuran 4 silindirli dizel midibüs sesi.',
            type: 'midibus',
            file: 'sounds/freesound_midibus_idle.mp3',
            playbackRate: 1.05,
            bassBoost: 1
        },
        
        // --- TÜRKİYE GENELİ GERÇEK OTOBÜS KART VALİDATÖR SESLERİ ---
        {
            id: 'akbil_tam',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Tam Biniş (Net Tekil Bip)',
            icon: '💳',
            specs: 'Orijinal Fiziksel Validatör Kaydı (Tekirdağ, İstanbul & Tüm Türkiye)',
            desc: 'Türkiye belediye ve halk otobüslerinde tam kart okutulduğunda çıkan o net, tok, sıfır boğukluklu birebir orijinal "Bip!" onay sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilTam) audio.playAkbilTam();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('tam');
            }
        },
        {
            id: 'akbil_ogrenci',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Öğrenci (Seri Çift Dı-Dıt)',
            icon: '🎓',
            specs: 'Orijinal Fiziksel Validatör Kaydı (Birebir İkili Seri Bip)',
            desc: 'Türkiye genelinde otobüse öğrenci veya indirimli kart basıldığında validatörden çıkan o hızlı, ayırt edici ve net çift "Dı-Dıt!" biniş sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilOgrenci) audio.playAkbilOgrenci();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('ogrenci');
            }
        },
        {
            id: 'akbil_ucretsiz',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Ücretsiz (İki Tonlu "Düü-Düüüt" Si-Mi)',
            icon: '👵',
            specs: 'Orijinal Validatör Melodisi (Si - Mi: 988 Hz - 1318 Hz)',
            desc: '65 yaş üstü, engelli ve serbest kartlar için Türkiye genelindeki otobüslerde çalan o meşhur melodik iki tonlu "Düü-Düüüt" (Si-Mi) sinyali.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilUcretsiz) audio.playAkbilUcretsiz();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('ucretsiz');
            }
        },
        {
            id: 'akbil_aktarma',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Aktarma Biniş Sinyali',
            icon: '🔄',
            specs: 'Orijinal Fiziksel Validatör Aktarma Kaydı',
            desc: 'Hattan hatta aktarma yaparken validatörün çaldığı orijinal indirimli aktarma biniş sinyali.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilAktarma) audio.playAkbilAktarma();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('aktarma');
            }
        },
        {
            id: 'akbil_aylik',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Aylık / Abonman Paso',
            icon: '🎫',
            specs: 'Orijinal Fiziksel Validatör Abonman Kaydı',
            desc: 'Aylık sınırsız paso veya kurumsal personel kartı basıldığında validatörden çıkan tok onay sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilAylik) audio.playAkbilAylik();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('aylik');
            }
        },
        {
            id: 'akbil_hata',
            category: 'akbil',
            title: 'Gerçek Otobüs Kartı: Yetersiz Bakiye Uyarısı',
            icon: '❌',
            specs: 'Orijinal Toplu Taşıma Yetersiz Bakiye Kaydı',
            desc: 'Kartta bakiye kalmadığında veya kart reddedildiğinde duyulan gerçek sesli uyarı sinyali.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAkbilHata) audio.playAkbilHata();
                else if (typeof audio !== 'undefined' && audio.playValidatorSound) audio.playValidatorSound('yetersiz');
            }
        },

        // --- PNÖMATİK & MEKANİK EFEKTLER ---
        {
            id: 'fx_air_brake',
            category: 'effect',
            title: 'Gerçek Havalı Fren (Air Brake Release)',
            icon: '💨',
            specs: 'Freesound InspectorJ #415510 Orijinal Kayıt',
            desc: 'Otobüs durduğunda veya frene basıldığında çıkan meşhur pnömatik hava tahliye ve tıslama sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAirBrake) audio.playAirBrake();
                else if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.airBrake) audio.sounds.airBrake.play();
            }
        },
        {
            id: 'fx_door',
            category: 'effect',
            title: 'Gerçek Otobüs Pnömatik Kapı Sesi',
            icon: '🚪',
            specs: 'Freesound Robinhood76 #489370 Orijinal Kayıt',
            desc: 'İki kanatlı pnömatik yolcu kapısının açılma, hava tahliyesi ve kapanma kilitlenme sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.doorOpen) {
                    audio.sounds.doorOpen.play();
                } else {
                    const a = new Audio('sounds/freesound_bus_door.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_window_open',
            category: 'effect',
            title: 'Freesound Kaptan Camı Açılma (Elektrikli Motor)',
            icon: '🪟',
            specs: 'Freesound scriotxstudios #354003 Stüdyo Kaydı',
            desc: 'Kaptan sol penceresinin elektrikli motor ve ray sesi eşliğinde aşağı inişi (Kısayol: Home tuşu).',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playWindowSound) {
                    audio.playWindowSound(true);
                } else {
                    const a = new Audio('sounds/freesound_window_open.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_window_close',
            category: 'effect',
            title: 'Freesound Kaptan Camı Kapanma & Akustik Yalıtım',
            icon: '🪟',
            specs: 'Freesound scriotxstudios #354002 Stüdyo Kaydı',
            desc: 'Kaptan sol penceresinin yukarı kapanışı ve kauçuk fitille kabin yalıtımı kilitleme sesi (Kısayol: End tuşu).',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playWindowSound) {
                    audio.playWindowSound(false);
                } else {
                    const a = new Audio('sounds/freesound_window_close.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_ramp_deploy',
            category: 'effect',
            title: 'Freesound Engelli Rampası İniş & Kaldırım Teması',
            icon: '🛹',
            specs: 'Freesound SoundsofTheMachine #784981 Stüdyo Kaydı',
            desc: 'Tekerlekli sandalyeli yolcular için otobüs tabanından uzanan hidrolik rampanın inişi ve kaldırıma kilitlenme sesi (Kısayol: U veya R tuşu).',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playRampDeploy) {
                    audio.playRampDeploy();
                } else {
                    const a = new Audio('sounds/freesound_ramp_deploy.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_ramp_retract',
            category: 'effect',
            title: 'Freesound Engelli Rampası Toplanma & Şasi Kilidi',
            icon: '🛹',
            specs: 'Freesound #637009 HD Mekanizma Kaydı',
            desc: 'Yolcu binişi sonrası rampanın elektrikli motorla yukarı toplanıp otobüs şasisine kilitlenme sesi (Kısayol: U veya R tuşu).',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playRampRetract) {
                    audio.playRampRetract();
                } else {
                    const a = new Audio('sounds/freesound_ramp_retract.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_passenger_shock',
            category: 'effect',
            title: 'Freesound Yolcu Sert Fren İrkilme & Şok Çığlığı',
            icon: '😱',
            specs: 'Freesound #324895 Stüdyo Kaydı (CC0)',
            desc: 'Sert frende veya ani savrulmada arka koltuktaki yolcuların ses tellerinden çıkan gerçek şok, irkilme ve panik çığlığı ("Hooop! N\'oluyor!").',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playPassengerShock) {
                    audio.playPassengerShock();
                } else {
                    const a = new Audio('sounds/freesound_passenger_shock.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_passenger_bump',
            category: 'effect',
            title: 'Freesound Yolcu Kasis Zıplama & Sarsıntı İniltisi',
            icon: '💥',
            specs: 'Freesound #324897 Stüdyo Kaydı (CC0)',
            desc: 'Kasise veya çukura hızlı girildiğinde koltukta zıplayan yolcuların gerçek bedensel "Ooff!", "Ah!" iniltisi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playPassengerBump) {
                    audio.playPassengerBump();
                } else {
                    const a = new Audio('sounds/freesound_passenger_bump.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_passenger_discontent',
            category: 'effect',
            title: 'Freesound Yolcu Huzursuzluk & Homurdanma Uğultusu',
            icon: '😠',
            specs: 'Freesound #144903 Stüdyo Kaydı (CC0)',
            desc: 'Sürüş konforu düştüğünde veya otobüs sıcak olduğunda arka sıralardan gelen şikayet mırıldanmaları ve homurtular.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playPassengerDiscontent) {
                    audio.playPassengerDiscontent();
                } else {
                    const a = new Audio('sounds/freesound_passenger_discontent.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_passenger_groan',
            category: 'effect',
            title: 'Freesound Yolcu Bekleme Bıkkınlığı & "Of Ya" İç Çekişi',
            icon: '⏱️',
            specs: 'Freesound #150956 Stüdyo Kaydı (CC-BY)',
            desc: 'Durakta, ışıkta veya trafikte uzun süre hareketsiz kalınca yolcuların toplu bıkkınlık homurtusu ve iç çekişi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playPassengerGroan) {
                    audio.playPassengerGroan();
                } else {
                    const a = new Audio('sounds/freesound_passenger_groan.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_passenger_murmur',
            category: 'effect',
            title: 'Freesound Yolcu Doğal Kabin İçi Sohbet & Mırıltı Ambiyansı',
            icon: '👥',
            specs: 'Freesound #260122 Stüdyo Kaydı (CC0 - Kesintisiz Döngü)',
            desc: 'Otobüste yolcu varken arkadan gelen o dertsiz, huzurlu kabin içi sohbet ve mırıltı atmosferi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.passengerMurmur) {
                    audio.updatePassengerCabinMurmur(30, true);
                    SoundGallery._scheduleSubTimer(() => {
                        audio.updatePassengerCabinMurmur(0, false);
                    }, 8000);
                } else {
                    const a = new Audio('sounds/freesound_passenger_murmur_loop.mp3');
                    SoundGallery.currentHtmlAudio = a;
                    a.volume = 0.5;
                    a.play().catch(() => {});
                    SoundGallery._scheduleSubTimer(() => a.pause(), 8000);
                }
            }
        },
        {
            id: 'fx_station_chime',
            category: 'effect',
            title: 'Freesound Otogar Peron Anons Çanı & Melodik Gong',
            icon: '🔔',
            specs: 'Freesound #419491 Stüdyo Kaydı (CC0)',
            desc: 'Otogarda perona yanaşırken ve kalkış öncesi peron hoparlörlerinden çalan 3 tonlu melodik otogar anons çanı.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playStationChime) audio.playStationChime();
                else { const a = new Audio('sounds/freesound_station_chime.mp3'); SoundGallery.currentHtmlAudio = a; a.play().catch(()=>{}); }
            }
        },
        {
            id: 'fx_tea_service',
            category: 'effect',
            title: 'Freesound Yol Boyu Çay İkramı & Kaşık Şıngırtısı',
            icon: '☕',
            specs: 'Freesound #657675 & #665189 Stüdyo Kaydı (CC0)',
            desc: 'Muavinin termostan karton bardağa taze çay döküşü ve ardından ince belli bardakta çay kaşığı şıngırtısı.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playFullRefreshmentService) audio.playFullRefreshmentService();
                else {
                    const a1 = new Audio('sounds/freesound_tea_pour.mp3');
                    SoundGallery.currentHtmlAudio = a1;
                    a1.play().catch(()=>{});
                    SoundGallery._scheduleSubTimer(() => {
                        const a2 = new Audio('sounds/freesound_tea_stir.mp3');
                        SoundGallery.currentHtmlAudio = a2;
                        a2.play().catch(()=>{});
                    }, 1800);
                }
            }
        },
        {
            id: 'fx_luggage_suitcase',
            category: 'effect',
            title: 'Freesound Tekerlekli Valiz & Peron Bagaj Yükleme',
            icon: '🧳',
            specs: 'Freesound #423703 HD Kayıt (CC0)',
            desc: 'Yolcuların peronda valiz sürüklemesi ve otobüsün alt bagaj haznesine bavulların yerleştirilme sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playLuggageSuitcase) audio.playLuggageSuitcase();
                else new Audio('sounds/freesound_luggage_suitcase.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_police_siren',
            category: 'effect',
            title: 'Yol Emniyet & Denetim Kontrol Sireni',
            icon: '🚨',
            specs: 'Freesound #853022 Stüdyo Kaydı (CC0)',
            desc: 'Şehir girişindeki denetim noktasında veya otoyolda kenara çekme esnasında çalan kısa polis sireni.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playPoliceSiren) audio.playPoliceSiren();
                else new Audio('sounds/freesound_police_siren.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_tachograph_print',
            category: 'effect',
            title: 'Freesound Takograf Termal Kağıt Yazdırma & Çıktı',
            icon: '📄',
            specs: 'Freesound #413838 HD Mekanizma (CC0)',
            desc: 'Polis kontrolünde takograf cihazından sürüş süresi ve hız fişi basıp yırtma sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playTachographPrint) audio.playTachographPrint();
                else new Audio('sounds/freesound_tachograph_print.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_thunderclap',
            category: 'effect',
            title: 'Freesound Gece Fırtınası & Derin Gök Gürültüsü',
            icon: '⛈️',
            specs: 'Freesound #534023 Doğa Kaydı (CC0)',
            desc: 'Yağmurlu gece sürüşlerinde gökyüzünde yankılanan heybetli şimşek ve gök gürültüsü sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playThunderclap) audio.playThunderclap();
                else new Audio('sounds/freesound_thunderclap.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_distant_foghorn',
            category: 'effect',
            title: 'Freesound Boğaz / Köprü Geçişi Vapur Sis Düdüğü',
            icon: '🚢',
            specs: 'Freesound #507471 Deniz Kaydı (CC0)',
            desc: 'Köprülerden geçerken veya Marmara sahili boyunca sisli havada uzaktan gelen nostaljik gemi sis düdüğü.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playDistantFoghorn) audio.playDistantFoghorn();
                else new Audio('sounds/freesound_distant_foghorn.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_radio_squelch',
            category: 'effect',
            title: 'Freesound CB Şoför Telsizi Mandal Bırakma Cızırtısı',
            icon: '📻',
            specs: 'Freesound #524205 Telsiz Kaydı (CC0)',
            desc: 'Şoförler arası telsiz anonsu bittiğinde mandalı bırakırken çıkan o gerçekçi radyo paraziti (squelch).',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playRadioSquelchSound) audio.playRadioSquelchSound();
                else new Audio('sounds/freesound_radio_squelch.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_reverse_beep',
            category: 'effect',
            title: 'Ağır Vasıta Geri Vites İkaz Düdüğü (Reverse Beeper)',
            icon: '⏮️',
            specs: 'Freesound #523672 Orijinal Ağır Vasıta Geri Vites İkazı (CC0)',
            desc: 'Otobüs geri vitese takıldığında dışarıya ve yayalara güvenlik amacıyla öten o meşhur ritmik güvenlik bip sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.toggleReverseBeepDemo) audio.toggleReverseBeepDemo();
                else new Audio('sounds/freesound_reverse_beep.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_handbrake_air',
            category: 'effect',
            title: 'İmdat / El Freni Pnömatik Hava Tahliyesi',
            icon: '🅿️',
            specs: 'Freesound #725109 Pnömatik Basınç Boşalması (CC0)',
            desc: 'Otobüs durup el freni (imdat) çekildiğinde veya motor kapatıldığında hava tüplerinden boşalan derin tıslama sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playHandbrakeAir) audio.playHandbrakeAir();
                else new Audio('sounds/freesound_handbrake_air.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_crowd_walla',
            category: 'effect',
            title: 'Kalabalık Yolcu & Durak Ortam Uğultusu (Crowd Walla)',
            icon: '🗣️',
            specs: 'Freesound #733849 Doğal İnsan Uğultusu & Konuşma Ambiyansı (CC0)',
            desc: 'Otobüs içi yolcuların ve duraktaki kalabalığın yaşayan, canlı fısıltı ve konuşma ambiyansı.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.toggleCrowdDemo) audio.toggleCrowdDemo();
                else new Audio('sounds/freesound_crowd_walla.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_diner_ambience',
            category: 'effect',
            title: 'Gece Dinlenme Tesisi / Lokanta Ortamı (Rest Stop Ambience)',
            icon: '🍽️',
            specs: 'Freesound #573770 Mola Tesisi & Lokanta Ortamı (CC0)',
            desc: 'Şehirlerarası mola verildiğinde dinlenme tesisindeki çay bardakları, kaşık sesleri ve gece lokantası uğultusu.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.toggleDinerDemo) audio.toggleDinerDemo();
                else new Audio('sounds/freesound_diner_ambience.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_trolley_cart',
            category: 'effect',
            title: 'Muavin İkram Servis Arabası (Trolley Cart)',
            icon: '🛒',
            specs: 'Freesound #570075 Halı & Koridor Tekerlek Yuvarlanışı (CC0)',
            desc: 'Muavinin koridorda ikram arabasını iterken halı zemin üzerinde çıkan tekerlek sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playTrolleyCart) audio.playTrolleyCart();
                else new Audio('sounds/freesound_trolley_cart.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_snack_wrapper',
            category: 'effect',
            title: 'Atıştırmalık & Kek Paketi Hışırtısı',
            icon: '🧁',
            specs: 'Freesound #37167 Ambalaj Açılma Hışırtısı (CC0)',
            desc: 'İkram sırasında yolculara dağıtılan taze kek veya bisküvi paketinin açılma çıtırtısı.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playSnackWrapper) audio.playSnackWrapper();
                else new Audio('sounds/freesound_snack_wrapper.mp3').play().catch(()=>{});
            }
        },
        {
            id: 'fx_air_horn',
            category: 'effect',
            title: 'Ağır Vasıta Endüstriyel Havalı Korna',
            icon: '📯',
            specs: 'Freesound mcpable #397858 Orijinal Kayıt',
            desc: 'Şehirlerarası otobüslerin ve tırların o heybetli, gür ve yankılanan havalı kornası.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.airHorn) {
                    audio.sounds.airHorn.play();
                } else {
                    const a = new Audio('sounds/freesound_industrial_horn.mp3');
                    a.play().catch(() => {});
                }
            }
        },
        {
            id: 'fx_retarder',
            category: 'effect',
            title: 'Voith / ZF Hidrolik Retarder Düdüğü',
            icon: '🎶',
            specs: '10 Saniyelik Dinamik Retarder Simülasyonu',
            desc: 'Ağır vasıta yüksek hızdan yavaşlarken şanzımandan gelen o meşhur elektrikli ıslık ve düdük sesi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playRetarder) {
                    audio.playRetarder(10, 90);
                }
            }
        },
        {
            id: 'fx_governor',
            category: 'effect',
            title: 'Kompresör Hava Tahliye Valfi (Air Governor)',
            icon: '⚙️',
            specs: '120 PSI Basınç Tahliye Boşalması',
            desc: 'Hava tüpleri dolduğunda tahliye regülatörünün attığı o keskin "çuf-tısss" sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playAirGovernorCutoff) {
                    audio.playAirGovernorCutoff();
                }
            }
        },
        {
            id: 'fx_emergency_lock',
            category: 'effect',
            title: 'İmdat Freni Kilitlenme ve Boşalma',
            icon: '🛑',
            specs: 'Mekanik Mandal ve Pnömatik İmdat Sistemi',
            desc: 'El freni mandalı çekildiğinde arka tekerleklerin zınk diye kilitlenme ve hava boşalma sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playEmergencyBrakeLock) {
                    audio.playEmergencyBrakeLock();
                }
            }
        },
        // --- FREESOUND YOL VE ÇEVRE SESLERİ ---
        {
            id: 'road_asphalt',
            category: 'effect',
            title: 'Freesound Asfalt Yol & Kabin Lastik Yuvarlanması',
            icon: '🛣️',
            specs: 'Freesound #566284 Orijinal Pürüzsüz Asfalt Sürüş Kaydı',
            desc: 'Otobüs asfalt yolda seyrederken kabin içine gelen pürüzsüz ve gerçekçi lastik yuvarlanma sesi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.roadAsphalt) {
                    audio.sounds.roadAsphalt.volume(0.65);
                    audio.sounds.roadAsphalt.rate(1.0);
                    audio.sounds.roadAsphalt.play();
                }
            }
        },
                {
            id: 'bus_cabin_ambience',
            category: 'effect',
            title: 'Freesound Otobüs İçi Yolcu & Kabin Ambiyansı',
            icon: '👥',
            specs: 'Freesound #379370 Orijinal Otobüs Yolcu Kabin Kaydı',
            desc: 'Otobüs seyir halindeyken içeride oluşan gerçekçi yolcu hareketleri, hafif uğultu ve doğal kabin atmosferi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.cabinAmbience) {
                    audio.sounds.cabinAmbience.volume(0.65);
                    audio.sounds.cabinAmbience.play();
                }
            }
        },
        {
            id: 'city_ambience',
            category: 'effect',
            title: 'Freesound Sakin Şehir & Mahalle Çevre Ambiyansı',
            icon: '🌳',
            specs: 'Freesound #135074 Orijinal Şehir & Kuş Cıvıltısı Kaydı',
            desc: 'Otobüs durakta beklerken veya şehir içinde sakince ilerlerken dışarıdan gelen huzurlu kuş sesleri, hafif esinti ve sakin cadde atmosferi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.cityAmbience) {
                    audio.sounds.cityAmbience.volume(0.65);
                    audio.sounds.cityAmbience.play();
                }
            }
        },
        {
            id: 'road_gravel',
            category: 'effect',
            title: 'Freesound Çakıllı Yol Sürüşü',
            icon: '🪨',
            specs: 'Freesound #251662 Orijinal Çakıl Zemin Lastik Kaydı',
            desc: 'Otobüsün çakıllı ve taşlı yollarda ilerlerken lastiklerin altından gelen çıtır çıtır çakıl ezilme sesi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.roadGravel) {
                    audio.sounds.roadGravel.volume(0.70);
                    audio.sounds.roadGravel.rate(1.0);
                    audio.sounds.roadGravel.play();
                }
            }
        },
        {
            id: 'road_sand_dirt',
            category: 'effect',
            title: 'Freesound Kumlu ve Toprak Yol Sürüşü',
            icon: '🏜️',
            specs: 'Freesound #637192 Orijinal Toprak Yol Kabin Kaydı',
            desc: 'Kumlu, gevşek zeminlerde ve toprak yollarda tekerleklerin çıkardığı yumuşak ve hışırtılı sürüş sesi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.roadGravelAsphalt) {
                    audio.sounds.roadGravelAsphalt.volume(0.70);
                    audio.sounds.roadGravelAsphalt.rate(1.0);
                    audio.sounds.roadGravelAsphalt.play();
                }
            }
        },
        {
            id: 'tire_screech',
            category: 'effect',
            title: 'Freesound Gerçek Lastik Kayma & Savrulma',
            icon: '🛑',
            specs: 'Freesound #271337 Orijinal Lastik Kayma Kaydı',
            desc: 'Sert fren yapıldığında veya virajlarda tekerleklerin asfaltta çıkardığı gerçek sürtünme sesi.',
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.playTireScreech) {
                    audio.playTireScreech(1.0);
                }
            }
        },
        {
            id: 'snow_tires',
            category: 'effect',
            title: 'Freesound Karda Sürüş & Kar Ezilme Sesi',
            icon: '❄️',
            specs: 'Freesound #71099 Orijinal Kar Zemin Lastik Kaydı',
            desc: 'Karlı havalarda lastiklerin altındaki taze karın ezilmesiyle oluşan çıtır çıtır kış sürüşü sesi.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.snowTires) {
                    audio.sounds.snowTires.volume(0.70);
                    audio.sounds.snowTires.play();
                }
            }
        },
        {
            id: 'road_wind',
            category: 'effect',
            title: 'Freesound Doğal Çevre Rüzgar Esintisi',
            icon: '💨',
            specs: 'Freesound #697217 Orijinal Doğal Rüzgar Esintisi Kaydı',
            desc: 'Hızlandıkça kabin etrafında esen aerodinamik rüzgar sesi ve sürücü penceresi açıldığında içeri dolan canlı hava akımı.',
            is10Seconds: true,
            playFn: () => {
                if (typeof audio !== 'undefined' && audio.sounds && audio.sounds.roadWind) {
                    audio.sounds.roadWind.volume(0.65);
                    audio.sounds.roadWind.rate(1.0);
                    audio.sounds.roadWind.play();
                }
            }
        },
        {
            id: "human_taxi_left",
            category: "human",
            icon: "🚕",
            title: "Sinirli Sol Şerit Sürücüsü (Çarpışma)",
            specs: "ElevenLabs v4 Türkçe • 3B Sol Kulaklık (-0.85)",
            desc: "Sol şeritteki araca sürttüğünüzde sol kulaklıktan bağıran öfkeli sürücü.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("npc_crash_left_01.mp3", { pan: -0.85, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_ped_right",
            category: "human",
            icon: "🚶‍♀️",
            title: "Çığlık Atan Kaldırım Yayası",
            specs: "ElevenLabs v4 Türkçe • 3B Sağ Kulaklık (+0.85)",
            desc: "Kaldırıma veya yaya geçidine tehlikeli yaklaştığınızda çığlık atıp kızan yaya.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("npc_pedestrian_right_01.mp3", { pan: 0.85, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_teyze_angry",
            category: "human",
            icon: "👵",
            title: "Tansiyonu Fırlayan Tonton Teyze (Sabır Taşması)",
            specs: "Hafızalı Yolcu Sabır Sistemi",
            desc: "Üst üste sert fren ve kasisten sonra sabrı taşan yaşlı teyze tepkisi.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("warn_angry_01.mp3", { pan: 0, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_amca_med",
            category: "human",
            icon: "👴",
            title: "Sitem Eden Emekli Amca (Sert Sitem)",
            specs: "Hafızalı Yolcu Sabır Sistemi",
            desc: "İkinci sarsıntıda çuval mı taşıyorsun diye sitem eden emekli amca.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("warn_medium_01.mp3", { pan: -0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_runner",
            category: "human",
            icon: "🏃",
            title: "Durağa Nefes Nefese Koşan Yolcu",
            specs: "Akıllı Durak Etkileşimi (PageUp)",
            desc: "Kapı kapandığı an arkadan yetişmeye çalışan genç yolcunun seslenişi.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("runner_wait.mp3", { pan: 0.65, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_student_bal",
            category: "human",
            icon: "🎓",
            title: "Bakiyesi Biten Üniversiteli Öğrenci",
            specs: "Kaptan İnsiyatifi (Y / N Kararı)",
            desc: "Sınava yetişirken kartında bakiye kalmayan öğrencinin mahcup ricası.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("student_no_balance.mp3", { pan: 0.3, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_police",
            category: "human",
            icon: "👮",
            title: "Bölge Trafik Polisi Takograf Denetimi",
            specs: "Alt + Z Rol Yapma Denetimi",
            desc: "Takograf fişinizi ve hız kaydınızı inceleyen bölge trafik memuru.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("police_clean.mp3", { pan: -0.4, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_dispatch_crash",
            category: "human",
            icon: "📻",
            title: "Acil Hareket Merkezi Kaza Çağrısı",
            specs: "Telsiz Dispeçer (Uğur Işık)",
            desc: "Ağır darbe sensörü tetiklendiğinde merkezden gelen acil telsiz anonsu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("dispatch_crash.mp3", { pan: -0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_ch19",
            category: "human",
            icon: "🚛",
            title: "Kanal 19 Karşı Şerit Usta Kaptan",
            specs: "Uzun Yol Telsiz Muhabbeti",
            desc: "Bolu Dağı sis uyarısı veren karşı şeritteki emektar otobüs kaptanı.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("ch19_01.mp3", { pan: -0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_sanayi",
            category: "human",
            icon: "🔧",
            title: "Sanayi Baş Ustası Teslimat Konuşması",
            specs: "Sanayi ve Ekspertiz Ekranı",
            desc: "Kasko garantisiyle tüm parçaları sıfırlayıp otobüsü teslim eden usta.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("sanayi_done.mp3", { pan: 0, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_tow",
            category: "human",
            icon: "🪝",
            title: "Kurtarıcı Çekici Ustası",
            specs: "Ağır Hasar Yol Yardım Sistemi",
            desc: "Otobüs pert olduğunda çelik halatı bağlayıp sanayiye çeken kurtarıcı.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("tow_arrive.mp3", { pan: -0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_fuel",
            category: "human",
            icon: "⛽",
            title: "Akaryakıt İstasyonu Pompacı Usta",
            specs: "Mazot Dolum & Tabanca Sesi",
            desc: "Depoyu mazotla fulleyip kapağı kilitleyen neşeli istasyon ustası.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("fuel_filled.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_tea",
            category: "human",
            icon: "☕",
            title: "Dinlenme Tesisi Çaycı Usta",
            specs: "Shift + J Karayolu Mola Tesisi",
            desc: "Yol yorgunluğunu alan tavşan kanı demli Rize çayı ikramı.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("tea_served.mp3", { pan: 0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_muavin_break",
            category: "human",
            icon: "🎙️",
            title: "Şehirlerarası Muavin 30 Dk Mola Anonsu",
            specs: "Shift + J Tesis Giriş Anonsu",
            desc: "Dinlenme tesisine girerken muavinin yaptığı klasik 30 dakika mola anonsu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("muavin_break_start.mp3", { pan: 0.15, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_ibis_hosp",
            category: "human",
            icon: "🏥",
            title: "TEKULAŞ Kurumsal Durak Anons Spikeri",
            specs: "20 Ana Durak & Terminal Stüdyo Sesi",
            desc: "Tekirdağ Şehir Hastanesi durağında acil şifalar dileyen kurumsal anons.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("stop_sehir_hastanesi.mp3", { pan: 0, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_kid_col",
            category: "human",
            icon: "🧴",
            title: "Limon Kolonyasına Sevinen Çocuk Yolcu",
            specs: "Alt + V İkram Servisi",
            desc: "Muavin kolonya dağıttığında neşeyle teşekkür eden çocuk yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("kid_cologne.mp3", { pan: 0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_dark_warn",
            category: "human",
            icon: "💡",
            title: "Gece Farları Hatırlatan Yolcu",
            specs: "Akıllı Kabin Güvenlik Uyarısı",
            desc: "Gece karanlıkta farları açmayı unuttuğunuzda uyaran yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("dark_headlights_warn.mp3", { pan: 0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_academy",
            category: "human",
            icon: "🎓",
            title: "Kaptanlık Akademisi Baş Eğitmeni",
            specs: "F1 Akademi & F2 Başucu Sözlüğü",
            desc: "Retarder ve ağır vasıta sürüş sırlarını anlatan baş eğitmen.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("concept_retarder.mp3", { pan: 0, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_curve_teyze",
            category: "human",
            icon: "↩️",
            title: "Sert Virajda Savrulan Tonton Teyze",
            specs: "Merkezkaç Fiziği & Viraj Savrulması",
            desc: "Viraja aşırı hızlı girdiğinizde koltukta yana savrulup korkan teyze.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("curve_panic_f1.mp3", { pan: -0.55, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_praise_amca",
            category: "human",
            icon: "🌟",
            title: "Pamuk Sürüşü Öven Usta Şoför Amca",
            specs: "Sarsıntısız Sürüş Ödülü (+20 ₺ / +15 XP)",
            desc: "Uzun süre sarsmadan pamuk gibi sürdüğünüzde takdir eden emekli kaptan.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("praise_smooth_01.mp3", { pan: 0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_tea_kid",
            category: "human",
            icon: "🫖",
            title: "Taze Çay Kokusuna İmrenen Çocuk",
            specs: "Shift + C Çay Molası Tepkisi",
            desc: "Durakta sıcak çay yudumladığınızda canı simit çeken sevimli çocuk.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("tea_smell_kid.mp3", { pan: 0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_horn_mom",
            category: "human",
            icon: "📯",
            title: "Kornaya Kızan Bebekli Anne",
            specs: "Üst Üste Korna (L) Sitemi",
            desc: "Trafikte gereksiz yere peş peşe kornaya bastığınızda bebeği uyanan anne.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("horn_spam_02.mp3", { pan: -0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_stop_bell",
            category: "human",
            icon: "🔔",
            title: "Duracak Zili Çalınca Seslenen Teyze",
            specs: "220m Durak İstek Anonsu",
            desc: "İnecek var zili çaldığında arkadan nazikçe seslenen yaşlı yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("stop_bell_01.mp3", { pan: -0.3, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_alight_bless",
            category: "human",
            icon: "👋",
            title: "Arka Kapıdan İnerken Hayır Duası",
            specs: "PageDown İniş Nezaketi",
            desc: "Durakta arka kapıyı açtığınızda ellerin dert görmesin diye dua eden yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("alight_thank_01.mp3", { pan: -0.45, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_coffee_spill",
            category: "human",
            icon: "☕",
            title: "Gömleğine Kahve Dökülen Yolcu (Sert Sitem)",
            specs: "Hafızalı Yolcu Sabır Sistemi",
            desc: "Sert fren ve çukurda üstüne kahve dökülüp sitem eden yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("warn_medium_03.mp3", { pan: 0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_beyaz_masa",
            category: "human",
            icon: "😠",
            title: "Beyaz Masaya Şikayet Eden Öfkeli Yolcu",
            specs: "Hafızalı Yolcu Öfkesi",
            desc: "Üst üste sarsıntılardan sonra plakanızı almaya kalkan öfkeli yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("warn_angry_03.mp3", { pan: -0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_seat_offer",
            category: "human",
            icon: "💺",
            title: "Yaşlı Teyzeye Yer Veren Kibar Genç",
            specs: "Doğal Kabin İçi Yaşam Sohbeti",
            desc: "Seyir halinde arka koltuklarda yaşlı yolcuya cam kenarını veren genç.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("ambient_seat_offer.mp3", { pan: -0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_thunder",
            category: "human",
            icon: "⛈️",
            title: "Gök Gürleyince İrkilen Teyze",
            specs: "Sağanak Yağış & Fırtına Atmosferi",
            desc: "Dışarıda şiddetli gök gürlediğinde otobüsün içinde dua eden teyze.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("weather_thunder_01.mp3", { pan: 0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_riot_stop",
            category: "human",
            icon: "🚨",
            title: "Kabin İsyanı & Kapı Yumruklama",
            specs: "Cama Yumruk Sesi + Öfkeli İsyan (-50 ₺ Ceza)",
            desc: "Üst üste 5 ağır sarsıntıda kapıyı yumruklayıp otobüsü durdurmanızı isteyen öfkeli yolcu.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.45, volume: 0.9, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_cabin_uproar.mp3", { pan: 0, volume: 0.55, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("riot_stop_m1.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true }), 420); } }
        },
        {
            id: "human_agg_lvl4",
            category: "human",
            icon: "🤬",
            title: "Çileden Çıkan Öfkeli Kadın Yolcu",
            specs: "Şiddetli Agresif Sabır Taşması",
            desc: "Dördüncü sert frende çantaları savrulunca bağırarak tepki gösteren yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("agg_lvl4_f1.mp3", { pan: 0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_reardoor_bang",
            category: "human",
            icon: "👊",
            title: "Arka Kapıyı Yumruklayıp Bağıran Yolcu",
            specs: "13. Saniye Kapı Unutma Tepkisi",
            desc: "Durakta arka kapıyı 13 saniye boyunca açmadığınızda camı yumruklayan yolcu.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.55, volume: 0.9, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("reardoor_rage_f1.mp3", { pan: -0.5, volume: 1.0, force: true, interrupt: true }), 420); } }
        },
        {
            id: "human_crash_rage",
            category: "human",
            icon: "💥",
            title: "Kaza Sonrası Şoföre Gürleyen Yolcu",
            specs: "Kabin İçi Ağır Kaza Öfkesi",
            desc: "Yolculu otobüsle kaza yaptığınızda arkadan şoföre bağıran öfkeli vatandaş.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("crash_rage_m1.mp3", { pan: -0.15, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_speed_rage",
            category: "human",
            icon: "🏎️",
            title: "100+ km/s Ölüm Korkusu Çığlığı",
            specs: "Aşırı Hız Panik & Öfke Patlaması",
            desc: "İbre yüzü geçtiğinde kalp krizi geçireceğiz diye bağıran yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("speed_rage_f1.mp3", { pan: 0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_bicker",
            category: "human",
            icon: "💢",
            title: "Otobüste Birbiriyle Tartışan Yolcular",
            specs: "Kalabalık & Gergin Kabin Kavgası",
            desc: "Tıklım tıklım ve sarsıntılı otobüste arka sırada birbirine çıkışan yolcular.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("bicker_crowd_m1.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_berserk_chaos",
            category: "human",
            icon: "🔥",
            title: "TAM ÇILDIRMA KAOSU (Çoklu Çığlık + 112 İhbarı + Acil Mandal)",
            specs: "Üst Üste Binen 3B Çift Yolcu + Devrilen Pazar Arabası + Ağlayan Bebek",
            desc: "Sürekli sarsıntı ve kazadan sonra otobüsün zıvanadan çıkıp 112 Acil'i aradığı ve acil kapı mandalını kopardığı tam kaos anı!",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_bags_crash_aisle.mp3", { pan: 0.65, volume: 0.85, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.6, volume: 0.9, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_cabin_uproar.mp3", { pan: 0, volume: 0.7, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_baby_crying_bus.mp3", { pan: 0.35, volume: 0.6, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("berserk_valve_m1.mp3", { pan: -0.6, volume: 1.0, force: true, interrupt: true }), 260); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("berserk_112_f1.mp3", { pan: 0.6, volume: 0.96, force: true, backgroundSfx: true }), 2100); } }
        },
        {
            id: "human_berserk_live",
            category: "human",
            icon: "📱",
            title: "Canlı Yayın Açıp Çıldıran Yolcu & Bayılan Teyze",
            specs: "Çift Katmanlı Panik & Acil Tahliye Alarmı",
            desc: "Sosyal medyada canlı yayın açıp bağıran öğrenci ile tansiyonu fırlayıp imdat isteyen teyzenin üst üste binen feryadı.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_emergency_valve_alarm.mp3", { pan: -0.45, volume: 0.8, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("berserk_live_f1.mp3", { pan: -0.55, volume: 1.0, force: true, interrupt: true }), 220); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("berserk_faint_f1.mp3", { pan: 0.55, volume: 0.95, force: true, backgroundSfx: true }), 2200); } }
        },
        {
            id: "human_slang_terlik",
            category: "human",
            icon: "🥿",
            title: "Terlik Fırlatmakla Tehdit Eden Mahalle Teyzesi",
            specs: "Mahalle Argosu & Kaba İsyan",
            desc: "Ayağından terliği çıkarıp şoför tarafına fırlatmakla tehdit eden zıvanadan çıkmış teyze.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.45, volume: 0.85, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("slang_riot_f2.mp3", { pan: 0.3, volume: 1.0, force: true, interrupt: true }), 350); } }
        },
        {
            id: "human_slang_bakkal",
            category: "human",
            icon: "🪪",
            title: "Ehliyeti Bakkaldan Promosyon mu Aldın?! (Ters Esnaf)",
            specs: "Mahalle Argosu Fren Tepkisi",
            desc: "Sert frende duvara mı tosladın at arabası mı sürüyorsun diye çıkışan kaba mahalle esnafı.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("slang_jolt_m2.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_slang_kabadayi",
            category: "human",
            icon: "🤜",
            title: "Şoför Mahalline Dalmaya Kalkan Kabadayı + Mahalle Ablası",
            specs: "Çift Sesli Mahalle Kavgası Kaosu",
            desc: "Sağa çekmezsen şoför kabinine dalacağını söyleyen bıçkın yolcu ve bilet parasını haram eden abla.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.55, volume: 0.9, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_cabin_uproar.mp3", { pan: 0, volume: 0.65, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("slang_riot_m1.mp3", { pan: -0.6, volume: 1.0, force: true, interrupt: true }), 260); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("slang_riot_f1.mp3", { pan: 0.6, volume: 0.95, force: true, backgroundSfx: true }), 2200); } }
        },
        {
            id: "human_slang_bicker",
            category: "human",
            icon: "💢",
            title: "Ensende Boza Pişirtme Adama! (Arka Sıra Mahalle Kavgası)",
            specs: "Kaba Yolcu İtiş Kakış Tartışması",
            desc: "Kalabalık ve sarsıntılı otobüste arka sırada birbirine papaz olan mahalleliler.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("slang_bicker_m1.mp3", { pan: -0.5, volume: 1.0, force: true, interrupt: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("slang_bicker_f1.mp3", { pan: 0.5, volume: 0.96, force: true, backgroundSfx: true }), 2600); } }
        },
        {
            id: "human_rude_tea",
            category: "human",
            icon: "🍵",
            title: "Paşam Çay Höpürdetiyor! Zıkkımlanmayı Bırak da Yürü! (Shift+C)",
            specs: "Hödük Yolcu Çay Molası Azarı",
            desc: "Durakta çay yudumladığınızda keyfine bak zıkkımlanmayı bırak da gaza bas diye laf sokan huysuz yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("rude_tea_scold.mp3", { pan: -0.3, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_rude_dangalak",
            category: "human",
            icon: "🤬",
            title: "Dağdan mı İndin Şehre, El Arabası Teslim Edilmez Sana!",
            specs: "Ağır Kaba Sarsıntı & Fren Azarı",
            desc: "Sert fren ve çukurda beynimiz kafatasımıza çarptı diye gürleyen zorba yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("rude_hard_m1.mp3", { pan: -0.4, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_rude_kabin_baskin",
            category: "human",
            icon: "👊",
            title: "Şoför Kabinine Yürüyen Zorba & Tımarhane Kaosu (Çift Ses)",
            specs: "En Ağır Kaba İsyan & Kapı Kırma",
            desc: "İn o koltuktan aşağı gel buraya diyen kabadayı ile tımarhaneden mi kaçtın diye bağıran yolcu.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: -0.6, volume: 0.92, force: true, backgroundSfx: true }); window.HumanNpcVoices.playClip("sfx_bags_crash_aisle.mp3", { pan: 0.6, volume: 0.85, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("rude_berserk_m1.mp3", { pan: -0.6, volume: 1.0, force: true, interrupt: true }), 250); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("rude_berserk_f1.mp3", { pan: 0.6, volume: 0.96, force: true, backgroundSfx: true }), 2100); } }
        },
        {
            id: "human_rude_ac_cimri",
            category: "human",
            icon: "🥵",
            title: "Lan Açsana Şu Klimayı, Cimrilik mi Yapıyorsun Mazot Gitmesin Diye?!",
            specs: "Kaba Klima & Sıcaklık Tepkisi",
            desc: "Otobüs ısındığında kibar rica yerine mazot cimriliğiyle suçlayan kaba yolcu.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("rude_ac_hot.mp3", { pan: -0.25, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_smart_ally",
            category: "human",
            icon: "🛡️",
            title: "Şoförü Savunan Tonton Teyze vs Kaba Zorba (Çift Cephe)",
            specs: "Akıllı Dost Yolcu Savunma Sistemi",
            desc: "Daha önce yaşlılara ve öğrencilere iyilik yaptığınızda, kaba bir zorba size bağırınca karşı koltuktan teyze zorbayı azarlayıp sizi korur!",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("rude_mild_m1.mp3", { pan: -0.55, volume: 0.96, force: true, interrupt: true, onend: () => { SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("ally_defend_f1.mp3", { pan: 0.55, volume: 1.0, force: true }), 320); } }); } }
        },
        {
            id: "human_smart_inspector",
            category: "human",
            icon: "🕵️",
            title: "Gizli Sivil Belediye Müfettişi (Ağır Disiplin Tutanağı)",
            specs: "Sefer Boyu Gizli Denetim & Son Durak Karnesi",
            desc: "Normal yolcu gibi binip tüm kaza, kırmızı ışık ve sarsıntılarınızı not alan sivil müfettişin son duraktaki baskını.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("insp_fail.mp3", { pan: 0.2, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_smart_phone",
            category: "human",
            icon: "📱",
            title: "Telefonda Halısaha Maçı Bağıran Görgüsüz & Q İkazı",
            specs: "Canlı Kabin Gürültü Olayı (Q Tuşu)",
            desc: "Otobüste avaz avaz bağıra bağıra telefonla konuşup diğer yolcuları çıldırtan görgüsüz yolcu.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("annoy_phone_loud.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true, onend: () => { SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("annoy_passengers_complain.mp3", { pan: 0.35, volume: 0.95, force: true }), 280); } }); } }
        },
        {
            id: "human_smart_doorslam",
            category: "human",
            icon: "🚪",
            title: "Yüzüne Kapı Çarpılan Durak Yolcusu",
            specs: "Akıllı Erken Kapı Kapatma Algılayıcısı",
            desc: "Durakta sırada bekleyen yolcu varken ön kapıyı erken kapattığınızda dışarıdan cama vurup bağıran vatandaş.",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("sfx_door_fist_bang.mp3", { pan: 0.7, volume: 0.9, force: true, backgroundSfx: true }); SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("door_slammed_face.mp3", { pan: 0.7, volume: 1.0, force: true, interrupt: true }), 320); } }
        },
        {
            id: "human_stunt_window_occlusion",
            category: "human",
            icon: "🪟",
            title: "Canlı Cam Akustiği İllüzyonu (Cümle Ortasında Cam Açılma!)",
            specs: "Gerçek Zamanlı 620Hz Boğuk Cam -> 18.5kHz Canlı HD Filtre",
            desc: "Dışarıda bağıran sürücünün sesi kapalı cam arkasından boğuk gelir; cümle ortasında sol cam açıldığı an (Home tuşu) ses gerçek zamanlı netleşir!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.demoWindowOcclusionStunt) window.HumanNpcVoices.demoWindowOcclusionStunt(); }
        },
        {
            id: "human_stunt_walking_aisle",
            category: "human",
            icon: "👣",
            title: "Koridordan Yürüyüp Ensenize Dikilen Yolcu (3B Adım İllüzyonu)",
            specs: "En Arkadan (+0.68) 6 Adımda Sol Omuz Arkasına (-0.16) 3B Yaklaşma",
            desc: "En arka koltuktan uzaktan bağırarak kalkan öfkeli yolcu, koridorda tıkır tıkır yürüyerek yaklaşıp tam ensenizin dibinde konuşur!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playWalkingAngryConfrontation) window.HumanNpcVoices.playWalkingAngryConfrontation(true); }
        },
        {
            id: "human_stunt_trio_cut",
            category: "human",
            icon: "🗣️",
            title: "Milisaniyelik Laf Kesmeli 3'lü Klima ve Cam Kavgası",
            specs: "3 Ayrı Karakter Birbirinin Cümlesini Keserek Üst Üste Tartışır",
            desc: "Sol sıradaki üşüyen teyzenin lafını sağ sıradaki terleyen yolcu keser; orta sıradaki bıkkın yolcu ikisini birden bastırır!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playInterruptingTrioFight) window.HumanNpcVoices.playInterruptingTrioFight(true); }
        },
        {
            id: "human_stunt_whisper_gossip",
            category: "human",
            icon: "🤫",
            title: "Arka Koltukta Şoförün Dedikodusunu Fısıldaşan İkili",
            specs: "ElevenLabs v4 Gerçek Fısıltı (Whisper) & Mikro İnsan Tepkisi",
            desc: "Gece veya yorgun sürüşte arka sağ koltukta fısıltıyla şoförü çekiştiren iki yolcu.",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playWhisperGossipPair) window.HumanNpcVoices.playWhisperGossipPair(true); }
        },
        {
            id: "human_stunt_tsk_sigh",
            category: "human",
            icon: "😒",
            title: "Sözsüz Mikro Tepki: Dil Şaklatıp 'Cık Cık' İç Çeken Yaşlı Yolcu",
            specs: "ElevenLabs Doğal Nefes & Dil Şaklatma (Cık Cık Cık... Püff...)",
            desc: "Hafif sarsıntıda uzun cümle kurmak yerine dilini şaklatıp derin nefes vererek sabır çeken teyze.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("micro_tsk_sigh.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_stunt_goal_radio",
            category: "human",
            icon: "⚽",
            title: "90+4 Gol Çığlığı Atan Taraftar & Korkudan Sıçrayan Teyze",
            specs: "Sürpriz Kabin Mini-Tiyatrosu (Çift Karakter Anlık Tepki)",
            desc: "Gizlice maç dinlerken bir anda GOOOL diye bağıran yolcu ve yüreğine inip onu azarlayan yan koltuktaki teyze!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playGoalRadioDrama) window.HumanNpcVoices.playGoalRadioDrama(true); }
        },
        {
            id: "human_stunt_wheeze_male",
            category: "human",
            icon: "🤣",
            title: "Telefonda Ciğeri Hırıldayarak Katıla Katıla Gülen Adam ('Terlik Uçtu!')",
            specs: "ElevenLabs v4 Nefesi Kesilerek Hırıltılı Kahkaha + Telefonda Hikaye Anlatma",
            desc: "Telefonda arkadaşına otobüse koşan adamın ayağından fırlayan terliği anlatırken nefes alamayıp hırıldayarak gülme krizine giren yolcu ve yan koltuğun tepkisi!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playWheezeLaughPhoneDrama) window.HumanNpcVoices.playWheezeLaughPhoneDrama("m", true); }
        },
        {
            id: "human_stunt_wheeze_female",
            category: "human",
            icon: "😂",
            title: "Telefonda Boğularak Gülme Krizine Giren Genç Kız ('Pantolonu Cırt Diye Yırtıldı!')",
            specs: "ElevenLabs v4 Gözünden Yaş Gelerek Kahkaha Krizi + Q İkaz Tepkisi",
            desc: "Telefonda arkadaşına kapıya sıkışan çantayı anlatırken nefesi kesilip katıla katıla gülen yolcu (Seferde Q tuşuyla susturulunca gülmesini zor tutarak telefonu kapatır!).",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playWheezeLaughPhoneDrama) window.HumanNpcVoices.playWheezeLaughPhoneDrama("f", true); }
        },
        {
            id: "human_deniz_wheeze_laugh",
            category: "human",
            icon: "🤣",
            title: "Atarlı Mahalle Ablası Deniz: Katıla Katıla Kahkaha Krizi ('Pazar Arabası Fırladı!')",
            specs: "Saf Tek Çekim Orijinal Deniz Sesi • Sıfır Efekt / Sıfır Kurgu",
            desc: "Deniz ablamızın hiçbir dış efekt veya montaj olmadan kendi saf sesiyle katıla katıla dalağı şişerek güldüğü tek parça orijinal kayıt!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.playWheezeLaughPhoneDrama) window.HumanNpcVoices.playWheezeLaughPhoneDrama("deniz", true); }
        },
        {
            id: "human_deniz_shutup_laugh",
            category: "human",
            icon: "🤭",
            title: "Deniz Abla Q İkaz Anonsu Sonrası Gülmesini Zor Tutarak Kapatıyor!",
            specs: "Saf Tek Çekim Orijinal Deniz Sesi (deniz_shutup_laugh.mp3)",
            desc: "Şoför Q tuşuyla ikaz anonsu geçince Deniz ablanın gülmesini zor tutarak 'Ay tamam be yemeyin adamı sustuk işte, kız kapat otobüsten atacak şimdi beni hahaha!' deyişi.",
            playFn: () => { if (window.HumanNpcVoices) window.HumanNpcVoices.playClip("deniz_shutup_laugh.mp3", { pan: 0.42, volume: 1.0, force: true, interrupt: true }); }
        },
        {
            id: "human_smart_fuel_overheat",
            category: "human",
            icon: "⛽",
            title: "Akıllı Mekanik Farkındalık: Mazot Bitip Yolda Kalma & Motor Hararet Kokusu",
            specs: "Canlı Motor Termodinamiği (105°C+) ve Yakıt Deposu Algılayıcısı",
            desc: "Mazota bakmadan çıkıp yolda kaldığınızda veya motor hararet yapıp arka koltukların altı ısındığında yolcular durumu anında anlar!",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("smart_out_of_fuel.mp3", { pan: -0.35, volume: 1.0, force: true, interrupt: true, onend: () => { SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("smart_engine_overheat.mp3", { pan: 0.52, volume: 0.96, force: true }), 350); } }); } }
        },
        {
            id: "human_smart_rain_interlock",
            category: "human",
            icon: "🌧️",
            title: "Akıllı Durak Zekası: Yağmurda Kapı Bekletme & Açık Rampa Uyarısı",
            specs: "Hava Durumu + Engelli Rampası / El Freni / Kapı Kilidi Algılayıcısı",
            desc: "Yağmurda durakta kapıyı açmayı geciktirirseniz veya rampayı/el frenini açık unutarak gaza basarsanız yolcular neyi unuttuğunuzu nokta atışı söyler!",
            playFn: () => { if (window.HumanNpcVoices) { window.HumanNpcVoices.playClip("smart_rain_open_door.mp3", { pan: 0.65, volume: 1.0, force: true, interrupt: true, onend: () => { SoundGallery._scheduleSubTimer(() => window.HumanNpcVoices.playClip("smart_ramp_open_warn.mp3", { pan: 0.45, volume: 0.96, force: true }), 350); } }); } }
        },
        {
            id: "human_stunt_street_fight",
            category: "human",
            icon: "🥊",
            title: "Yolda Yanından Geçtiğimiz 3B Sokak / Trafik Kavgası + Yolcu Tepkisi!",
            specs: "Gerçek Zamanlı 3B Yaklaşma -> Cam Yanından Geçiş -> Uzaklaşma + L Korna Etkileşimi",
            desc: "Yolda ilerlerken sağ kaldırımda kavga eden 2 adamın sesleri uzaktan yaklaşıp tam camınızın dibinden geçerek arkada kalır (Seferde L ile korna çalarsanız dönüp size de bağırır!), ardından otobüsteki yolcu yorum yapar!",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.triggerRoadsideFight) window.HumanNpcVoices.triggerRoadsideFight(true); }
        },
        {
            id: "human_stunt_police_chase",
            category: "human",
            icon: "🚨",
            title: "3B Sert Polis Kovalamacası, Megafon İhtarı & Barikat Kıskacı Aksiyon Sahnesi!",
            specs: "3B Siren Yaklaşması + Megafon İhtarı + Yolcu Çığlığı + Ön Barikat Kıskacı",
            desc: "Ağır ihlalde veya 106+ km/s radarda arkadan ekip otosu sirenle yaklaşır ve megafondan 'DERHAL SAĞA ÇEK!' diye bağırır; S ile durursanız sert komiser fırçalar, kaçmaya devam ederseniz barikat kurulup otobüsün önü kesilir! (Kısayol: Alt + K)",
            playFn: () => { if (window.HumanNpcVoices && window.HumanNpcVoices.startPolicePursuit) window.HumanNpcVoices.startPolicePursuit("demo", true); }
        }
    ],

    init: function() {
        const btnOpen = document.getElementById('btn-open-sound-gallery');
        if (btnOpen) {
            btnOpen.addEventListener('click', () => this.openModal());
        }

        const btnClose = document.getElementById('btn-sound-gallery-close');
        if (btnClose) {
            btnClose.addEventListener('click', () => this.closeModal());
        }

        const btnStopAll = document.getElementById('btn-sound-gallery-stop-all');
        if (btnStopAll) {
            btnStopAll.addEventListener('click', () => this.stopCurrentSound(true));
        }

        const tabAll = document.getElementById('tab-sound-all');
        const tabEngine = document.getElementById('tab-sound-engine');
        const tabAkbil = document.getElementById('tab-sound-akbil');
        const tabFx = document.getElementById('tab-sound-fx');
        const tabHuman = document.getElementById('tab-sound-human');

        if (tabAll) tabAll.addEventListener('click', () => this.switchTab('all'));
        if (tabEngine) tabEngine.addEventListener('click', () => this.switchTab('engine'));
        if (tabAkbil) tabAkbil.addEventListener('click', () => this.switchTab('akbil'));
        if (tabFx) tabFx.addEventListener('click', () => this.switchTab('effect'));
        if (tabHuman) tabHuman.addEventListener('click', () => this.switchTab('human'));

        // Klavye Kısayolları: [S] ile Açma, [Boşluk] ile Çal/Durdur, [ESC] ile Kapatma
        window.addEventListener('keydown', (e) => {
            const modal = document.getElementById('sound-gallery-modal');
            const isModalOpen = (modal && !modal.classList.contains('hidden'));

            // Galeri açıkken Boşluk (Space) tuşu ile odaklanılan sesi başlat veya durdur
            if (isModalOpen && (e.key === ' ' || e.code === 'Space')) {
                const activeEl = document.activeElement;
                if (activeEl && activeEl.id && activeEl.id.startsWith('btn-sound-')) {
                    e.preventDefault();
                    e.stopPropagation();
                    activeEl.click();
                    return;
                }
                // Odak bir ses butonunda olmasa dahi çalan ses varsa Boşluk ile durdur
                if (this.currentlyPlayingId) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.stopCurrentSound(true);
                    return;
                }
            }

            const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
            if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;
            if (e.ctrlKey || e.altKey || e.metaKey) return;

            if (!e.shiftKey && (e.key === 's' || e.key === 'S')) {
                const titleScreen = document.getElementById('title-screen');
                if (titleScreen && !titleScreen.classList.contains('hidden')) {
                    const anyOpenModal = document.querySelector('.modal:not(.hidden), .modal-overlay:not(.hidden)');
                    if (!anyOpenModal && modal && modal.classList.contains('hidden')) {
                        e.preventDefault();
                        this.openModal();
                    }
                }
            } else if (e.key === 'Escape') {
                if (isModalOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.closeModal();
                }
            }
        });
    },

    openModal: function() {
        const modal = document.getElementById('sound-gallery-modal');
        if (!modal) return;
        modal.classList.remove('hidden');

        // AudioContext uyandır
        if (typeof audio !== 'undefined' && audio.ctx && audio.ctx.state === 'suspended') {
            if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
        }

        // Dinamik sekme sayılarını ve ekran okuyucu aria-label etiketlerini güncelle
        const countAll = this.sounds.length;
        const countEngine = this.sounds.filter(s => s.category === 'engine').length;
        const countAkbil = this.sounds.filter(s => s.category === 'akbil').length;
        const countFx = this.sounds.filter(s => s.category === 'effect').length;
        const elAll = document.getElementById('tab-sound-all');
        if (elAll) {
            elAll.innerHTML = `📋 Tüm Sesler (${countAll})`;
            elAll.setAttribute('aria-label', `Tüm Sesler (${countAll} ses)`);
        }
        const elEngine = document.getElementById('tab-sound-engine');
        if (elEngine) {
            elEngine.innerHTML = `🚌 Motor Sesleri (${countEngine} Ses - 10 Sn)`;
            elEngine.setAttribute('aria-label', `Motor Sesleri (${countEngine} ses, 10 saniye)`);
        }
        const elAkbil = document.getElementById('tab-sound-akbil');
        if (elAkbil) {
            elAkbil.innerHTML = `💳 Gerçek Otobüs Kartı (${countAkbil})`;
            elAkbil.setAttribute('aria-label', `Gerçek Otobüs Kartı Sesleri (${countAkbil} ses)`);
        }
        const elFx = document.getElementById('tab-sound-fx');
        if (elFx) {
            elFx.innerHTML = `💨 Havalı Fren & Çevre (${countFx})`;
            elFx.setAttribute('aria-label', `Havalı Fren ve Çevre Efektleri (${countFx} ses)`);
        }
        const countHuman = this.sounds.filter(s => s.category === 'human').length;
        const elHuman = document.getElementById('tab-sound-human');
        if (elHuman) {
            elHuman.innerHTML = `🗣️ Canlı İnsan & NPC (${countHuman})`;
            elHuman.setAttribute('aria-label', `Canlı İnsan ve NPC Karakter Sesleri (${countHuman} ses)`);
        }

        this.renderModal(this.currentTab);

        const welcomeText = "Sesleri Göster galerisi açıldı. 7 farklı otobüs grubunun rölanti motor seslerini 10 saniye boyunca dinleyebilir veya akbil, mekanik ve canlı insan seslerini test edebilirsiniz.";
        if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak(welcomeText);
        }

        if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },

    closeModal: function() {
        this.stopCurrentSound(false);
        const modal = document.getElementById('sound-gallery-modal');
        if (modal) modal.classList.add('hidden');

        if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak("Ses galerisi kapatıldı, ana menüye dönüldü.");
        }

        if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },

    switchTab: function(tab) {
        this.currentTab = tab;
        ['tab-sound-all', 'tab-sound-engine', 'tab-sound-akbil', 'tab-sound-fx', 'tab-sound-human'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.style.background = 'rgba(255,255,255,0.08)';
                el.style.borderColor = 'rgba(255,255,255,0.2)';
                el.style.color = '#94a3b8';
            }
        });

        const activeId = tab === 'engine' ? 'tab-sound-engine' : (tab === 'akbil' ? 'tab-sound-akbil' : (tab === 'effect' ? 'tab-sound-fx' : (tab === 'human' ? 'tab-sound-human' : 'tab-sound-all')));
        const activeEl = document.getElementById(activeId);
        if (activeEl) {
            activeEl.style.background = 'rgba(168,85,247,0.3)';
            activeEl.style.borderColor = '#c084fc';
            activeEl.style.color = '#fff';
        }

        this.renderModal(tab);
        if (typeof KeyboardNav !== "undefined" && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },


    updatePlayingUI: function(activeId) {
        this.sounds.forEach(s => {
            const btn = document.getElementById("btn-sound-" + s.id);
            if (!btn) return;
            const isPlaying = (s.id === activeId);
            btn.style.border = isPlaying ? '2.5px solid #a855f7' : '1px solid rgba(255,255,255,0.15)';
            btn.style.background = isPlaying ? 'rgba(168, 85, 247, 0.25)' : 'rgba(15, 23, 42, 0.7)';
            
            const badgeContainer = document.getElementById('badge-container-' + s.id);
            if (badgeContainer) {
                if (isPlaying) {
                    badgeContainer.innerHTML = '<span id="badge-countdown-' + s.id + '" style="background: linear-gradient(135deg, #a855f7, #7e22ce); color: #fff; font-weight: bold; padding: 6px 12px; border-radius: 20px; font-size: 0.95rem; animation: pulse 1s infinite;">' +
                        '🔊 ÇALIYOR (' + this.remainingSeconds + ' sn) [Durdurmak İçin Boşluk]</span>';
                } else {
                    badgeContainer.innerHTML = s.category === 'engine'
                        ? '<span style="background: rgba(168,85,247,0.25); color: #e9d5ff; font-weight: bold; padding: 5px 12px; border-radius: 20px; font-size: 0.88rem;">▶️ 10 Saniye Dinle</span>'
                        : '<span style="background: rgba(56,189,248,0.2); color: #7dd3fc; font-weight: bold; padding: 5px 12px; border-radius: 20px; font-size: 0.88rem;">▶️ Efekti Çal</span>';
                }
            }

            const actionTip = isPlaying 
                ? 'Şu anda çalıyor. Durdurmak için Boşluk veya Enter tuşuna basın.' 
                : (s.category === 'engine' ? '10 saniye boyunca dinlemek için Boşluk veya Enter tuşuna basın.' : 'Efekti dinlemek için Boşluk veya Enter tuşuna basın.');
            const ariaLabel = s.title + '. ' + s.specs + '. ' + s.desc + '. ' + actionTip;
            btn.setAttribute('aria-label', ariaLabel);
        });
    },
    renderModal: function(tab = 'all') {
        const listEl = document.getElementById('sound-gallery-list');
        if (!listEl) return;
        listEl.innerHTML = '';

        const filtered = this.sounds.filter(s => {
            if (tab === 'engine') return s.category === 'engine';
            if (tab === 'akbil') return s.category === 'akbil';
            if (tab === 'effect') return s.category === 'effect';
            if (tab === 'human') return s.category === 'human';
            return true;
        });

        filtered.forEach(s => {
            const li = document.createElement('li');
            li.style.marginBottom = "12px";

            const isPlaying = this.currentlyPlayingId === s.id;

            const btn = document.createElement('button');
            btn.className = 'menu-btn nav-item';
            btn.id = "btn-sound-" + s.id;
            btn.style.width = '100%';
            btn.style.flexDirection = 'column';
            btn.style.alignItems = 'stretch';
            btn.style.textAlign = 'left';
            btn.style.padding = '14px 18px';
            btn.style.border = isPlaying ? '2.5px solid #a855f7' : '1px solid rgba(255,255,255,0.15)';
            btn.style.background = isPlaying ? 'rgba(168, 85, 247, 0.22)' : 'rgba(15, 23, 42, 0.7)';
            btn.style.borderRadius = '10px';
            btn.style.transition = 'all 0.2s ease';

            let categoryTag = '';
            if (s.category === 'engine') {
                categoryTag = '<span style="color: #c084fc; font-size: 0.85rem; font-weight: bold; background: rgba(168,85,247,0.2); padding: 3px 8px; border-radius: 4px;">⏱️ ' + (s.soundGroup || 'Motor Rölantisi') + '</span>';
            } else if (s.category === 'akbil') {
                categoryTag = '<span style="color: #38bdf8; font-size: 0.85rem; font-weight: bold; background: rgba(56,189,248,0.2); padding: 3px 8px; border-radius: 4px;">💳 Akbil & Kart Okuyucu</span>';
            } else if (s.category === 'human') {
                categoryTag = '<span style="color: #f472b6; font-size: 0.85rem; font-weight: bold; background: rgba(236,72,153,0.2); padding: 3px 8px; border-radius: 4px;">🗣️ ElevenLabs Gerçek İnsan & NPC</span>';
            } else {
                categoryTag = '<span style="color: #34d399; font-size: 0.85rem; font-weight: bold; background: rgba(16,185,129,0.2); padding: 3px 8px; border-radius: 4px;">💨 Havalı & Mekanik Efekt</span>';
            }

            let playBadge = '';
            if (isPlaying) {
                playBadge = '<span id="badge-countdown-' + s.id + '" style="background: linear-gradient(135deg, #a855f7, #7e22ce); color: #fff; font-weight: bold; padding: 6px 12px; border-radius: 20px; font-size: 0.95rem; animation: pulse 1s infinite;">' +
                    '🔊 ÇALIYOR (' + this.remainingSeconds + ' sn)</span>';
            } else {
                playBadge = s.category === 'engine'
                    ? '<span style="background: rgba(168,85,247,0.25); color: #e9d5ff; font-weight: bold; padding: 5px 12px; border-radius: 20px; font-size: 0.88rem;">▶️ 10 Saniye Dinle</span>'
                    : '<span style="background: rgba(56,189,248,0.2); color: #7dd3fc; font-weight: bold; padding: 5px 12px; border-radius: 20px; font-size: 0.88rem;">▶️ Efekti Çal</span>';
            }

            const ariaAction = isPlaying 
                ? 'Şu anda çalıyor. Durdurmak için Boşluk veya Enter tuşuna basın.' 
                : (s.category === 'engine' ? '10 saniye boyunca dinlemek için Boşluk veya Enter tuşuna basın.' : 'Efekti dinlemek için Boşluk veya Enter tuşuna basın.');
            const ariaLabel = s.title + '. ' + s.specs + '. ' + s.desc + '. ' + ariaAction;
            btn.setAttribute('aria-label', ariaLabel);

            btn.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 8px;">
                    <div>
                        <span style="font-size: 1.2rem; font-weight: bold; color: #fff;">
                            ${s.icon} ${s.title}
                        </span>
                        <div style="margin-top: 4px;">${categoryTag}</div>
                    </div>
                    <div id="badge-container-${s.id}">${playBadge}</div>
                </div>
                <div style="font-size: 0.92rem; color: #cbd5e1; margin-bottom: 4px;">
                    ⚙️ <strong>Özellikler:</strong> <span style="color: #facc15;">${s.specs}</span>
                </div>
                <div style="font-size: 0.88rem; color: #94a3b8; line-height: 1.4;">
                    💡 ${s.desc}
                </div>
            `;

            btn.onclick = () => {
                if (this.currentlyPlayingId === s.id) {
                    this.stopCurrentSound(true);
                } else {
                    this.playSoundItem(s);
                }
            };

            li.appendChild(btn);
            listEl.appendChild(li);
        });

        if (typeof KeyboardNav !== 'undefined' && KeyboardNav.initForScreen) {
            KeyboardNav.initForScreen();
        }
    },

    playSoundItem: function(s) {
        this.stopCurrentSound(false);

        this.currentlyPlayingId = s.id;
        const statusBanner = document.getElementById('sound-gallery-current-status');
        const statusText = document.getElementById('sound-gallery-status-text');
        const countdownEl = document.getElementById('sound-gallery-countdown-num');

        if (s.category === 'engine') {
            this.playEngineFor10Seconds(s);
        } else if (s.is10Seconds) {
            this.play10SecondEffect(s);
        } else {
            if (statusBanner && statusText) {
                statusBanner.style.display = 'flex';
                statusText.innerText = '▶️ Çalıyor: ' + s.title;
            }
            if (countdownEl) countdownEl.innerText = '🔊';
            if (s.category !== 'human' && typeof audio !== 'undefined' && audio.speak) {
                audio.speak(s.title + ' çalınıyor.');
            }
            if (typeof s.playFn === 'function') {
                s.playFn();
            }
            // NVDA odak korunumu: listEl.innerHTML sıfırlayan renderModal yerine yalnızca aktif rozeti ve aria-label'ı yerinde güncelle!
            this.updatePlayingUI(s.id);
            const activeItemId = s.id;
            let elapsedTicks = 0;
            this.effectWatchTimer = setInterval(() => {
                elapsedTicks++;
                if (this.currentlyPlayingId !== activeItemId) {
                    clearInterval(this.effectWatchTimer);
                    this.effectWatchTimer = null;
                    return;
                }
                const humanStillPlaying = (s.category === 'human' && typeof window.HumanNpcVoices !== 'undefined')
                    && (window.HumanNpcVoices.isPlayingNow()
                        || !!(window.HumanNpcVoices.activePoliceChase && window.HumanNpcVoices.activePoliceChase.active)
                        || !!(window.HumanNpcVoices.activeStreetFight && window.HumanNpcVoices.activeStreetFight.active && !window.HumanNpcVoices.activeStreetFight.brawlFinished));
                const minTicks = (s.category === 'human') ? 6 : 5; // en az ~3 sn, uzun NPC sahnelerinde ise bitene kadar (azami 24 sn)
                if ((!humanStillPlaying && elapsedTicks >= minTicks) || elapsedTicks >= 48) {
                    clearInterval(this.effectWatchTimer);
                    this.effectWatchTimer = null;
                    this.currentlyPlayingId = null;
                    if (statusBanner) statusBanner.style.display = 'none';
                    this.updatePlayingUI(null);
                }
            }, 500);
        }
    },

    playEngineFor10Seconds: function(s) {
        this.remainingSeconds = 10;
        const statusBanner = document.getElementById('sound-gallery-current-status');
        const statusText = document.getElementById('sound-gallery-status-text');
        const countdownEl = document.getElementById('sound-gallery-countdown-num');

        if (statusBanner) statusBanner.style.display = 'flex';
        if (statusText) statusText.innerText = '▶️ 10 Saniye Motor Dinleniyor: ' + s.title;
        if (countdownEl) countdownEl.innerText = '10';

        const speechNotice = s.title + ' motor sesi 10 saniye boyunca dinletiliyor.';
        if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak(speechNotice);
        }
        if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) {
            audio.updateNvdaLiveRegion(speechNotice);
        }

        try {
            const ctx = (typeof audio !== 'undefined' && audio.ctx) ? audio.ctx : (Howler.ctx || new (window.AudioContext || window.webkitAudioContext)());
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});

            let targetBuffer = null;
            if (typeof audio !== 'undefined') {
                if (audio.groupBuffers && audio.groupBuffers[s.type]) {
                    targetBuffer = audio.groupBuffers[s.type];
                } else if (s.type === 'pure_v6') {
                    targetBuffer = audio.pureIdleBuffer || audio.idleBuffer;
                } else if (s.type === 'coach_terminal') {
                    targetBuffer = audio.coachTerminalIdleBuffer || audio.pureIdleBuffer || audio.idleBuffer;
                } else if (s.type === 'v8_bass') {
                    targetBuffer = audio.bassIdleBuffer || audio.pureIdleBuffer || audio.idleBuffer;
                } else {
                    targetBuffer = audio.cityIdleBuffer || audio.pureIdleBuffer || audio.idleBuffer;
                }
            }

            if (targetBuffer) {
                const volScale = (typeof audio !== 'undefined' && audio.isMuted)
                    ? 0
                    : ((typeof audio !== 'undefined' && typeof audio.gameSoundVolume === 'number') ? audio.gameSoundVolume : 1.0);
                const source = ctx.createBufferSource();
                source.buffer = targetBuffer;
                source.loop = true;
                source.loopStart = 0.05;
                source.loopEnd = Math.max(0.1, targetBuffer.duration - 0.05);
                source.playbackRate.value = s.playbackRate || 1.0;

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.001, ctx.currentTime);
                gain.gain.linearRampToValueAtTime(Math.max(0.001, volScale), ctx.currentTime + 0.15);

                const bassFilter = ctx.createBiquadFilter();
                bassFilter.type = 'lowshelf';
                bassFilter.frequency.value = 130;
                bassFilter.gain.value = s.bassBoost || 3;

                const lowpass = ctx.createBiquadFilter();
                lowpass.type = 'lowpass';
                lowpass.frequency.value = 6500;

                source.connect(bassFilter);
                bassFilter.connect(lowpass);
                lowpass.connect(gain);
                gain.connect(ctx.destination);

                source.start(0);
                this.currentAudioNode = source;
                this.currentGainNode = gain;
            } else {
                const volScale = (typeof audio !== 'undefined' && audio.isMuted)
                    ? 0
                    : ((typeof audio !== 'undefined' && typeof audio.gameSoundVolume === 'number') ? audio.gameSoundVolume : 1.0);
                this.currentHtmlAudio = new Audio(s.file || 'sounds/freesound_pure_bus_idle.mp3');
                this.currentHtmlAudio.loop = true;
                this.currentHtmlAudio.volume = Math.max(0, Math.min(1, volScale));
                this.currentHtmlAudio.play().catch(() => {});
            }
        } catch (e) {
            console.error("Motor sesi başlatılırken hata:", e);
        }

        this.updatePlayingUI(s.id);

        this.countdownInterval = setInterval(() => {
            this.remainingSeconds--;
            if (countdownEl) countdownEl.innerText = this.remainingSeconds;
            
            const badge = document.getElementById('badge-countdown-' + s.id);
            if (badge) {
                badge.innerText = '🔊 ÇALIYOR (' + this.remainingSeconds + ' sn)';
            }

            if (this.remainingSeconds === 1) {
                if (this.currentGainNode && typeof audio !== 'undefined' && audio.ctx) {
                    try {
                        this.currentGainNode.gain.linearRampToValueAtTime(0.001, audio.ctx.currentTime + 0.9);
                    } catch(e) {}
                }
            }

            if (this.remainingSeconds <= 0) {
                this.finish10Seconds(s);
            }
        }, 1000);
    },

    play10SecondEffect: function(s) {
        this.remainingSeconds = 10;
        const statusBanner = document.getElementById('sound-gallery-current-status');
        const statusText = document.getElementById('sound-gallery-status-text');
        const countdownEl = document.getElementById('sound-gallery-countdown-num');

        if (statusBanner) statusBanner.style.display = 'flex';
        if (statusText) statusText.innerText = '▶️ 10 Saniye Dinleniyor: ' + s.title;
        if (countdownEl) countdownEl.innerText = '10';

        if (typeof s.playFn === 'function') {
            s.playFn();
        }

        this.updatePlayingUI(s.id);

        this.countdownInterval = setInterval(() => {
            this.remainingSeconds--;
            if (countdownEl) countdownEl.innerText = this.remainingSeconds;
            const badge = document.getElementById('badge-countdown-' + s.id);
            if (badge) badge.innerText = '🔊 ÇALIYOR (' + this.remainingSeconds + ' sn)';

            if (this.remainingSeconds <= 0) {
                this.finish10Seconds(s);
            }
        }, 1000);
    },

    finish10Seconds: function(s) {
        this.stopCurrentSound(false);

        const doneMessage = s.title + ' 10 saniyelik dinleme tamamlandı.';
        if (typeof audio !== 'undefined' && audio.speak) {
            audio.speak(doneMessage);
        }
        if (typeof audio !== 'undefined' && audio.updateNvdaLiveRegion) {
            audio.updateNvdaLiveRegion(doneMessage);
        }

        const statusBanner = document.getElementById('sound-gallery-current-status');
        const statusText = document.getElementById('sound-gallery-status-text');
        const countdownEl = document.getElementById('sound-gallery-countdown-num');
        if (statusBanner) statusBanner.style.display = 'flex';
        if (countdownEl) countdownEl.innerText = '✅';
        if (statusText) {
            statusText.innerText = '✅ ' + s.title + ' 10 saniyelik dinleme bitti.';
        }

        setTimeout(() => {
            const sb = document.getElementById('sound-gallery-current-status');
            if (sb && !this.currentlyPlayingId) {
                sb.style.display = 'none';
            }
        }, 3000);

        this.updatePlayingUI(null);
    },

    _subTimers: [],
    _scheduleSubTimer: function(fn, delayMs) {
        if (!this._subTimers) this._subTimers = [];
        const tid = setTimeout(() => {
            if (Array.isArray(this._subTimers)) {
                const idx = this._subTimers.indexOf(tid);
                if (idx !== -1) this._subTimers.splice(idx, 1);
            }
            fn();
        }, delayMs);
        this._subTimers.push(tid);
        return tid;
    },

    stopCurrentSound: function(notify = true) {
        if (this._subTimers && Array.isArray(this._subTimers)) {
            this._subTimers.forEach(t => clearTimeout(t));
            this._subTimers = [];
        }
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
        if (this.effectWatchTimer) {
            clearInterval(this.effectWatchTimer);
            this.effectWatchTimer = null;
        }

        if (this.currentAudioNode) {
            try {
                this.currentAudioNode.stop();
                this.currentAudioNode.disconnect();
            } catch(e) {}
            this.currentAudioNode = null;
        }

        if (this.currentGainNode) {
            try { this.currentGainNode.disconnect(); } catch(e){}
            this.currentGainNode = null;
        }

        if (this.currentHtmlAudio) {
            try {
                this.currentHtmlAudio.pause();
                this.currentHtmlAudio.currentTime = 0;
            } catch(e) {}
            this.currentHtmlAudio = null;
        }

        if (typeof audio !== 'undefined') {
            if (audio.stopRetarder) { try { audio.stopRetarder(); } catch(e){} }
            if (audio.stopReverseBeep) { try { audio.stopReverseBeep(); } catch(e){} }
            if (audio.stopTireScreech) { try { audio.stopTireScreech(); } catch(e){} }
            if (audio.sounds) {
                ['passengerMurmur', 'crowdWalla', 'dinerAmbience', 'teaPour', 'teaStir', 'trolleyCart', 'snowTires', 'roadAsphalt', 'roadGravel', 'roadGravelAsphalt', 'roadWind', 'cabinAmbience', 'cityAmbience'].forEach(k => {
                    if (audio.sounds[k] && typeof audio.sounds[k].stop === 'function') {
                        try { audio.sounds[k].stop(); } catch(e){}
                    }
                });
            }
        }
        if (window.HumanNpcVoices) { try { window.HumanNpcVoices.stopAll(); } catch(e){} }

        const wasPlaying = this.currentlyPlayingId;
        this.currentlyPlayingId = null;
        this.remainingSeconds = 0;

        const statusBanner = document.getElementById('sound-gallery-current-status');
        if (statusBanner) statusBanner.style.display = 'none';

        if (notify && wasPlaying) {
            const msg = "Ses çalması durduruldu.";
            if (typeof audio !== 'undefined' && audio.speak) audio.speak(msg);
        }

        this.updatePlayingUI(null);
    }
};

if (typeof window !== 'undefined') {
    window.SoundGallery = SoundGallery;
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                SoundGallery.init();
            });
        } else {
            SoundGallery.init();
        }
    }
}
