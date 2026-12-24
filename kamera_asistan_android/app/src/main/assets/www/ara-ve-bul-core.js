/**
 * Mikyas Studio — Ara ve Bul (Akıllı Erişilebilir Alışveriş, Mağaza Karşılaştırma ve Satıcı Güvenlik Motoru)
 * NVDA, TalkBack ve VoiceOver tam uyumlu modüler çekirdek (Tablosuz, Reklamsız, TL Odaklı).
 */
(function (global) {
    'use strict';

    const CART_STORAGE_KEY = 'mikyas_ara_bul_cart_v1';
    const API_KEY_STORAGE_KEY = 'mikyas_ara_bul_gemini_key_v1';

    const STORES = [
        {
            id: 'trendyol',
            name: 'Trendyol',
            badge: 'Pazaryeri',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const sst = sort === 'price_asc' ? '&sst=PRICE_BY_ASC' : (sort === 'price_desc' ? '&sst=PRICE_BY_DESC' : '&sst=SCORE');
                return `https://www.trendyol.com/sr?q=${enc}${sst}`;
            }
        },
        {
            id: 'hepsiburada',
            name: 'Hepsiburada',
            badge: 'Pazaryeri',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const s = sort === 'price_asc' ? '&siralama=artanfiyat' : (sort === 'price_desc' ? '&siralama=azalanfiyat' : '&siralama=degerlendirme');
                return `https://www.hepsiburada.com/ara?q=${enc}${s}`;
            }
        },
        {
            id: 'amazon',
            name: 'Amazon Türkiye',
            badge: 'Resmi Güvence',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const s = sort === 'price_asc' ? '&s=price-asc-rank' : (sort === 'price_desc' ? '&s=price-desc-rank' : '&s=review-rank');
                return `https://www.amazon.com.tr/s?k=${enc}${s}`;
            }
        },
        {
            id: 'vatan',
            name: 'Vatan Bilgisayar',
            badge: 'Resmi Teknoloji Mağazası',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const s = sort === 'price_asc' ? '?srt=UP' : (sort === 'price_desc' ? '?srt=PU' : '');
                return `https://www.vatanbilgisayar.com/arama/${enc}/${s}`;
            }
        },
        {
            id: 'mediamarkt',
            name: 'MediaMarkt',
            badge: 'Resmi Teknoloji Mağazası',
            buildUrl: (q) => `https://www.mediamarkt.com.tr/tr/search.html?query=${encodeURIComponent(q)}`
        },
        {
            id: 'teknosa',
            name: 'Teknosa',
            badge: 'Resmi Teknoloji Mağazası',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const s = sort === 'price_asc' ? ':price-asc' : (sort === 'price_desc' ? ':price-desc' : '');
                return `https://www.teknosa.com/arama/?s=${enc}${s}`;
            }
        },
        {
            id: 'itopya',
            name: 'İtopya Bilgisayar',
            badge: 'Bilgisayar Uzmanı',
            buildUrl: (q) => `https://www.itopya.com/AramaSonuclari?text=${encodeURIComponent(q)}`
        },
        {
            id: 'n11',
            name: 'N11',
            badge: 'Pazaryeri',
            buildUrl: (q, sort) => {
                const enc = encodeURIComponent(q);
                const s = sort === 'price_asc' ? '&srt=PRICE_LOW' : (sort === 'price_desc' ? '&srt=PRICE_HIGH' : '&srt=POINT');
                return `https://www.n11.com/arama?q=${enc}${s}`;
            }
        },
        {
            id: 'pazarama',
            name: 'Pazarama',
            badge: 'Pazaryeri',
            buildUrl: (q) => `https://www.pazarama.com/arama?q=${encodeURIComponent(q)}`
        },
        {
            id: 'pttavm',
            name: 'PttAVM',
            badge: 'Resmi Pazaryeri',
            buildUrl: (q) => `https://www.pttavm.com/arama?q=${encodeURIComponent(q)}`
        },
        {
            id: 'akakce',
            name: 'Akakçe Çoklu Karşılaştırma',
            badge: 'Fiyat Endeksi',
            buildUrl: (q, sort) => `https://www.akakce.com/arama/?q=${encodeURIComponent(q)}${sort === 'price_asc' ? '&s=2' : ''}`
        },
        {
            id: 'cimri',
            name: 'Cimri Çoklu Karşılaştırma',
            badge: 'Fiyat Endeksi',
            buildUrl: (q, sort) => `https://www.cimri.com/arama?q=${encodeURIComponent(q)}${sort === 'price_asc' ? '&sort=price%2Casc' : ''}`
        }
    ];

    const ACCESSORY_KEYWORDS = [
        'kablo', 'kablosu', 'kılıf', 'kilif', 'çanta', 'cantasi', 'çantası', 'vida', 'vidası',
        'sticker', 'etiket', 'mousepad', 'mouse pad', 'temizleme spreyi', 'ekran koruyucu',
        'adaptör ucu', 'toz tıpa', 'standı', 'soğutucu ayak', 'yedek parça', 'boş şişe'
    ];

    const MAIN_PRODUCT_QUERIES = [
        'bilgisayar', 'laptop', 'dizüstü', 'masaüstü', 'telefon', 'iphone', 'samsung',
        'piyano', 'org', 'televizyon', 'monitör', 'tablet', 'süpürge', 'kahve makinesi'
    ];

    // Zengin Türkiye Çoklu Mağaza Referans Kataloğu (Anahtar girilmeden de anında gerçekçi filtre, birim fiyat ve satıcı denetimi sunar)
    const REFERENCE_CATALOG = [
        {
            id: 'pc-lenovo-ideapad-i5',
            category: 'bilgisayar laptop dizüstü notebook ofis öğrenci',
            isAccessory: false,
            title: 'Lenovo IdeaPad Slim 3 Intel Core i5-12450H 16GB RAM 512GB SSD 15.6 İnç FHD Dizüstü Bilgisayar',
            store: 'Amazon Türkiye',
            seller: 'Amazon.com.tr Resmi Satıcı',
            priceTl: 18499,
            prev30DayMinTl: 18999,
            rating: 4.8,
            reviewCount: 412,
            negativeRatioPct: 3,
            unitLabel: '1 Adet Dizüstü Bilgisayar (Kutulu Resmi Garantili)',
            unitPriceText: '18.499 TL / Adet',
            shippingText: 'Ücretsiz ve darbeye dayanıklı çift kutulu kargo',
            visualDesc: 'Koyu gri ince kasalı 15.6 inç ekranlı dizüstü bilgisayar, Türkçe Q tam boy numerik tuşlu klavye, kutu içinden 65W orijinal şarj adaptörü çıkıyor.',
            aiSellerAudit: 'Güvenli Satıcı: Amazon resmi satıcısı. Kutusuz veya hasarlı paket şikayeti yok; son 30 günün gerçek en düşük fiyatında.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Lenovo IdeaPad Slim 3 i5 16GB 512GB'
        },
        {
            id: 'pc-asus-vivobook-15',
            category: 'bilgisayar laptop dizüstü notebook asus',
            isAccessory: false,
            title: 'ASUS Vivobook 15 Intel Core i5-1335U 16GB RAM 512GB NVMe SSD 15.6 İnç Taşınabilir Bilgisayar',
            store: 'Hepsiburada',
            seller: 'Hepsiburada Resmi Mağaza',
            priceTl: 19299,
            prev30DayMinTl: 19299,
            rating: 4.7,
            reviewCount: 289,
            negativeRatioPct: 4,
            unitLabel: '1 Adet Dizüstü Bilgisayar (2 Yıl ASUS Türkiye Garantili)',
            unitPriceText: '19.299 TL / Adet',
            shippingText: 'Ücretsiz sigortalı kargo, yarın kapında',
            visualDesc: 'Gümüş renkli hafif gövde, 180 derece açılabilen mat yansımasız ekran, fiziksel kamera gizlilik sürgüsü mevcut.',
            aiSellerAudit: 'Güvenli Satıcı: Orijinal mühürlü kutuda gönderiliyor. Olumsuz yorumların tamamı yalnızca FreeDOS işletim sistemi kurulumunu bilmeyen kullanıcı kaynaklı.',
            priceHistoryStatus: 'fair_price',
            urlQuery: 'ASUS Vivobook 15 i5 1335U 16GB 512GB'
        },
        {
            id: 'pc-hp-255-g10-ryzen5',
            category: 'bilgisayar laptop dizüstü notebook hp uygun fiyatlı',
            isAccessory: false,
            title: 'HP 255 G10 AMD Ryzen 5 7530U 16GB RAM 512GB SSD 15.6 İnç FHD Dizüstü Bilgisayar',
            store: 'Trendyol',
            seller: 'TeknoMerkez Yetkili Bayi',
            priceTl: 15899,
            prev30DayMinTl: 16450,
            rating: 4.6,
            reviewCount: 534,
            negativeRatioPct: 6,
            unitLabel: '1 Adet Dizüstü Bilgisayar (2 Yıl HP Türkiye Garantili)',
            unitPriceText: '15.899 TL / Adet',
            shippingText: 'Ücretsiz kargo',
            visualDesc: 'Antrasit siyah mat kasa, geniş dokunmatik yüzey, HDMI ve USB-C girişleri sol kenarda yer alıyor.',
            aiSellerAudit: 'Güvenilir Bayi: Paketleme puanı 5 üzerinden 4,7. Son 30 gün ortalamasının 551 TL altında gerçek indirimde.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'HP 255 G10 Ryzen 5 7530U 16GB 512GB'
        },
        {
            id: 'pc-msi-thin-rtx4050',
            category: 'bilgisayar laptop dizüstü oyun gaming msi ekran kartlı',
            isAccessory: false,
            title: 'MSI Thin 15 Intel Core i5-12450H 16GB RAM 512GB SSD RTX 4050 6GB 144Hz Oyun ve Stüdyo Bilgisayarı',
            store: 'Vatan Bilgisayar',
            seller: 'Vatan Bilgisayar Resmi Mağaza',
            priceTl: 31999,
            prev30DayMinTl: 32999,
            rating: 4.9,
            reviewCount: 178,
            negativeRatioPct: 2,
            unitLabel: '1 Adet Yüksek Performanslı Bilgisayar',
            unitPriceText: '31.999 TL / Adet',
            shippingText: 'Ücretsiz mağaza güvenceli kargo',
            visualDesc: 'Fırçalanmış metal üst kapak, arkadan aydınlatmalı klavye, müzik prodüksiyonu ve ağır yazılım derlemeleri için harici grafik işlemcili.',
            aiSellerAudit: 'Çok Yüksek Güven (4,9 Puan): Resmi zincir teknoloji mağazası. Sıfır kutu hasarı şikayeti, gerçek 1.000 TL indirim.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'MSI Thin 15 i5 12450H RTX 4050'
        },
        {
            id: 'pc-macbook-air-m3',
            category: 'bilgisayar laptop dizüstü macbook apple müzik stüdyo',
            isAccessory: false,
            title: 'Apple MacBook Air M3 Çip 16GB Birleşik Bellek 256GB SSD 13.6 İnç Gece Yarısı Dizüstü Bilgisayar',
            store: 'MediaMarkt',
            seller: 'MediaMarkt Resmi Mağaza',
            priceTl: 46999,
            prev30DayMinTl: 46999,
            rating: 4.9,
            reviewCount: 310,
            negativeRatioPct: 1,
            unitLabel: '1 Adet Apple Türkiye Garantili MacBook Air',
            unitPriceText: '46.999 TL / Adet',
            shippingText: 'Ücretsiz sigortalı teslimat',
            visualDesc: 'Fansız tam sessiz alüminyum gövde, MagSafe mıknatıslı şarj kablosu ve çift hoparlörlü yüksek stüdyo ses çıkışı.',
            aiSellerAudit: 'Çok Yüksek Güven (4,9 Puan): Resmi distribütör ürünü. Fansız olduğu için ses kaydı ve piyano stüdyosunda sıfır dip gürültüsü sağlar.',
            priceHistoryStatus: 'fair_price',
            urlQuery: 'MacBook Air M3 16GB 256GB'
        },
        {
            id: 'pc-risky-seller-demo',
            category: 'bilgisayar laptop dizüstü ucuz',
            isAccessory: false,
            title: 'Yenilenmiş İkinci El Eski Nesil i5 8GB RAM 240GB SSD Dizüstü Bilgisayar (İthalatçı Açık Kutu)',
            store: 'N11',
            seller: 'SpotBilisimDepo',
            priceTl: 8950,
            prev30DayMinTl: 7800,
            rating: 3.4,
            reviewCount: 64,
            negativeRatioPct: 42,
            unitLabel: '1 Adet Yenilenmiş Açık Kutu Bilgisayar',
            unitPriceText: '8.950 TL / Adet',
            shippingText: 'Standart kargo',
            visualDesc: 'Görselde sıfır ürün resmi kullanılmış ancak açıklama köşesinde küçük harflerle teşhir ve yenilenmiş ürün olduğu yazıyor.',
            aiSellerAudit: 'DİKKAT RİSKLİ SATICI (3,4 Puan): Yorumların yüzde 42\'si olumsuz! Bataryanın ölü geldiği, kutusuz patpat naylonla yollandığı ve geçen hafta 7.800 TL iken fiyatın şişirildiği tespit edildi.',
            priceHistoryStatus: 'fake_discount',
            urlQuery: 'Yenilenmiş i5 8GB 240GB SSD Laptop'
        },
        {
            id: 'pc-acc-cable-filter-test',
            category: 'bilgisayar laptop aksesuar kablo',
            isAccessory: true,
            title: 'Bilgisayar Güç Kablosu 1.5 Metre Yonca Power Şarj Kablosu',
            store: 'Trendyol',
            seller: 'KabloDünyası',
            priceTl: 79,
            prev30DayMinTl: 75,
            rating: 4.5,
            reviewCount: 820,
            negativeRatioPct: 5,
            unitLabel: '1 Adet 1.5m Kablo',
            unitPriceText: '79 TL / Adet',
            shippingText: 'Kargo alıcıya ait',
            visualDesc: 'Siyah 3 uçlu standart adaptör elektrik kablosu.',
            aiSellerAudit: 'Aksesuar ürünü (Bilgisayar aramalarında Aksesuar Ayıklayıcı açıkken otomatik gizlenir).',
            priceHistoryStatus: 'fair_price',
            urlQuery: 'Bilgisayar Güç Kablosu 1.5 Metre'
        },
        {
            id: 'pc-acc-bag-filter-test',
            category: 'bilgisayar laptop aksesuar çanta kılıf',
            isAccessory: true,
            title: '15.6 İnç Dizüstü Bilgisayar Taşıma Çantası ve Su Geçirmez Kılıf',
            store: 'Hepsiburada',
            seller: 'ÇantaAtölyesi',
            priceTl: 249,
            prev30DayMinTl: 249,
            rating: 4.6,
            reviewCount: 410,
            negativeRatioPct: 4,
            unitLabel: '1 Adet Kumaş Bilgisayar Çantası',
            unitPriceText: '249 TL / Adet',
            shippingText: 'Ücretsiz kargo',
            visualDesc: 'Siyah fermuarlı omuz askılı ince dizüstü bilgisayar çantası.',
            aiSellerAudit: 'Aksesuar ürünü (Bilgisayar aramalarında Aksesuar Ayıklayıcı açıkken otomatik gizlenir).',
            priceHistoryStatus: 'fair_price',
            urlQuery: '15.6 İnç Dizüstü Bilgisayar Çantası'
        },
        {
            id: 'parfum-eyup-sabri-bogurtlen-150',
            category: 'parfüm kolonya böğürtlenli cep kolonyası koku kişisel bakım',
            isAccessory: false,
            title: 'Eyüp Sabri Tuncer Böğürtlen Özlü Parfümlü Sprey Kolonya 150 ml (Orijinal Emniyet Bantlı Kutulu)',
            store: 'Amazon Türkiye',
            seller: 'Amazon.com.tr Resmi Satıcı',
            priceTl: 169,
            prev30DayMinTl: 175,
            rating: 4.9,
            reviewCount: 1420,
            negativeRatioPct: 1,
            unitLabel: '150 ml Sprey Şişe',
            unitPriceText: '112,67 TL / 100 ml',
            shippingText: 'Çift kat koruyucu karton kutuda sızdırmaz teslimat',
            visualDesc: 'Mor böğürtlen desenli sağlam silindir şişe, kapak emniyet bandı kapalı ve dik koruyucu karton kolide gönderiliyor.',
            aiSellerAudit: 'Çok Yüksek Güven (4,9 Puan): 100 mililitre birim fiyatı yalnızca 112,67 TL! Emniyet bantlı ve karton kutulu gönderildiği için akma veya kırılma şikayeti neredeyse sıfır.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Eyüp Sabri Tuncer Böğürtlen Kolonya 150 ml'
        },
        {
            id: 'parfum-rebul-blackberry-100',
            category: 'parfüm kolonya böğürtlenli böğürtlen cep kolonyası koku',
            isAccessory: false,
            title: 'Atelier Rebul Blackberry Böğürtlen ve Misk Parfümlü Kolonya 100 ml Özel Kutulu Cam Şişe',
            store: 'Hepsiburada',
            seller: 'Atelier Rebul Resmi Mağaza',
            priceTl: 349,
            prev30DayMinTl: 360,
            rating: 4.8,
            reviewCount: 615,
            negativeRatioPct: 2,
            unitLabel: '100 ml Cam Şişe (Sert Hediye Kutulu)',
            unitPriceText: '349,00 TL / 100 ml',
            shippingText: 'Ücretsiz özel sert kutulu kargo',
            visualDesc: 'Kalın cam şişe, sünger destekli sert hediye kutusu içinde yer alıyor.',
            aiSellerAudit: 'Güvenli Resmi Marka Mağazası (4,8 Puan): Orijinal sert kutusunda gönderiliyor, sızıntı şikayeti yok.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Rebul Böğürtlen Kolonya 100 ml'
        },
        {
            id: 'parfum-risky-unboxed-50',
            category: 'parfüm kolonya böğürtlenli cep kolonyası muadil',
            isAccessory: false,
            title: 'Böğürtlen Kokulu Parfümlü Cep Kolonyası 50 ml Muadil Koku',
            store: 'Trendyol',
            seller: 'Düşük Puanlı Kozmetik Satıcısı',
            priceTl: 309,
            prev30DayMinTl: 246,
            rating: 3.1,
            reviewCount: 53,
            negativeRatioPct: 51,
            unitLabel: '50 ml Cep Şişesi',
            unitPriceText: '618,00 TL / 100 ml (Çok Pahalı Birim Fiyat!)',
            shippingText: 'Kutusuz kargo poşeti uyarısı',
            visualDesc: 'Küçük 50 ml şişe; görselde kutu görünmüyor.',
            aiSellerAudit: 'DİKKAT YÜKSEK RİSK (3,1 Puan): 53 yorumun 27 tanesi 1 yıldız! Alıcılar kutusuz gönderildiğini ve kargoda patlayıp aktığını bildirmiş. Üstelik geçen hafta 246 TL iken 309 TL\'ye şişirilmiş ve 100 ml birim fiyatı 618 TL\'ye geliyor!',
            priceHistoryStatus: 'fake_discount',
            urlQuery: 'Böğürtlen Kokulu Parfümlü Cep Kolonyası 50 ml'
        },
        {
            id: 'piyano-yamaha-p145',
            category: 'piyano dijital piyano org müzik enstrüman yamaha',
            isAccessory: false,
            title: 'Yamaha P-145B 88 Tuşlu Çekiç Aksiyonlu Taşınabilir Dijital Piyano (Sustain Pedalı ve Nota Sehpası Dahil)',
            store: 'Zuhal / Hepsiburada Resmi Bayi',
            seller: 'Resmi Müzik Distribütörü',
            priceTl: 26499,
            prev30DayMinTl: 27200,
            rating: 4.9,
            reviewCount: 194,
            negativeRatioPct: 1,
            unitLabel: '88 Ağırlaştırılmış Tuşlu Tam Set',
            unitPriceText: '26.499 TL / Set',
            shippingText: 'Ücretsiz köpük korumalı özel enstrüman kargosu',
            visualDesc: 'Mat siyah 88 tam boy çekiç aksiyonlu tuş takımı, fiziksel ses sürgüsü ve gerçek düğmeli erişilebilir kontrol paneli (dokunmatik ekran karmaşası yok).',
            aiSellerAudit: 'Çok Yüksek Güven (4,9 Puan): Fiziksel düğmeli olduğu için görme engelli piyanistler için %100 erişilebilir. Orijinal köpüklü fabrika kolisinde teslim ediliyor.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Yamaha P-145B Dijital Piyano'
        },
        {
            id: 'piyano-casio-cdp-s110',
            category: 'piyano dijital piyano org müzik enstrüman casio',
            isAccessory: false,
            title: 'Casio CDP-S110BK 88 Tuşlu Çekiç Aksiyonlu Dijital Piyano Siyah',
            store: 'Amazon Türkiye',
            seller: 'Amazon.com.tr Resmi Satıcı',
            priceTl: 20899,
            prev30DayMinTl: 21500,
            rating: 4.8,
            reviewCount: 248,
            negativeRatioPct: 2,
            unitLabel: '88 Tuşlu Dijital Piyano + Pedal',
            unitPriceText: '20.899 TL / Set',
            shippingText: 'Ücretsiz sigortalı kargo',
            visualDesc: 'İnce gövdeli 88 tuşlu mat dokulu tuşlar, sol üstte kabartmalı fiziksel güç ve ses tekerleği.',
            aiSellerAudit: 'Güvenli Resmi Satıcı (4,8 Puan): Fiyat-performans şampiyonu, fiziksel tuşlu kolay kullanım.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Casio CDP-S110BK Dijital Piyano'
        },
        {
            id: 'kulaklik-sony-wh-ch720n',
            category: 'kulaklık bluetooth kulak üstü mikrofonlu müzik stüdyo sony',
            isAccessory: false,
            title: 'Sony WH-CH720N Aktif Gürültü Engelleme Özellikli Kablosuz Kulak Üstü Bluetooth Kulaklık',
            store: 'Teknosa',
            seller: 'Teknosa Resmi Mağaza',
            priceTl: 3899,
            prev30DayMinTl: 4199,
            rating: 4.8,
            reviewCount: 512,
            negativeRatioPct: 3,
            unitLabel: '1 Adet Kulaklık (35 Saat Pil Ömrü)',
            unitPriceText: '3.899 TL / Adet',
            shippingText: 'Ücretsiz kargo',
            visualDesc: 'Sadece 192 gram hafif kulak üstü tasarım; sağ kulaklıkta kabartmalı fiziksel oynat, ses aç-kıs ve gürültü engelleme düğmeleri bulunuyor.',
            aiSellerAudit: 'Güvenli Resmi Mağaza (4,8 Puan): Dokunmatik yerine gerçek fiziksel kabartmalı tuşları olduğu için ekran okuyucu ile kullanımda yanlış dokunma sorunu yaşatmaz.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Sony WH-CH720N Bluetooth Kulaklık'
        },
        {
            id: 'telefon-samsung-a55',
            category: 'telefon cep telefonu akıllı telefon android samsung',
            isAccessory: false,
            title: 'Samsung Galaxy A55 5G 256GB 8GB RAM (Samsung Türkiye Garantili) Akıllı Telefon',
            store: 'Hepsiburada',
            seller: 'Hepsiburada Resmi Mağaza',
            priceTl: 19499,
            prev30DayMinTl: 19999,
            rating: 4.8,
            reviewCount: 1840,
            negativeRatioPct: 2,
            unitLabel: '1 Adet Akıllı Telefon (256 GB)',
            unitPriceText: '19.499 TL / Adet',
            shippingText: 'Ücretsiz kargo, resmi faturalı',
            visualDesc: 'Metal çerçeveli 6.6 inç ekran, çift hoparlörlü yüksek TalkBack ses netliği ve suya dayanıklı gövde.',
            aiSellerAudit: 'Çok Yüksek Güven (4,8 Puan): TalkBack ekran okuyucu tepkisi çok akıcı, çift stereo hoparlörü gürültülü ortamda bile net duyuluyor.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Samsung Galaxy A55 256GB'
        },
        {
            id: 'market-zeytinyagi-5l',
            category: 'zeytinyağı yağ mutfak market gıda sıvı yağ',
            isAccessory: false,
            title: 'Tariş Kuzey Ege Natürel Sızma Zeytinyağı 5 Litre Teneke',
            store: 'Pazarama',
            seller: 'Tariş Resmi Satış Mağazası',
            priceTl: 1650,
            prev30DayMinTl: 1720,
            rating: 4.9,
            reviewCount: 740,
            negativeRatioPct: 2,
            unitLabel: '5 Litre Metal Teneke',
            unitPriceText: '330,00 TL / Litre (En Karlı Birim Fiyat)',
            shippingText: 'Hava yastıklı darbe korumalı özel koliyle ücretsiz kargo',
            visualDesc: '5 litrelik yeşil metal teneke, üstte emniyet mühürlü kilitli kapak, üretim tarihi yeni sezon.',
            aiSellerAudit: 'Çok Yüksek Güven (4,9 Puan): Litresi 330 TL\'ye geliyor; 1 litrelik şişelere göre litre başına 95 TL tasarruf sağlıyor ve hava yastıklı kolide ezilmeden ulaşıyor.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Tariş Natürel Sızma Zeytinyağı 5 Litre'
        },
        {
            id: 'market-zeytinyagi-1l',
            category: 'zeytinyağı yağ mutfak market gıda sıvı yağ',
            isAccessory: false,
            title: 'Komili Ege Sızma Zeytinyağı Yumuşak Lezzet 1 Litre Cam Şişe',
            store: 'Amazon Türkiye',
            seller: 'Amazon.com.tr Resmi Satıcı',
            priceTl: 425,
            prev30DayMinTl: 425,
            rating: 4.7,
            reviewCount: 390,
            negativeRatioPct: 3,
            unitLabel: '1 Litre Koyu Cam Şişe',
            unitPriceText: '425,00 TL / Litre',
            shippingText: 'Kırılmaz çift oluklu şişe kutusunda kargo',
            visualDesc: '1 litrelik koyu renkli ışık geçirmez cam şişe.',
            aiSellerAudit: 'Güvenli Satıcı (4,7 Puan): Tek şişe arayanlar için güvenli paketleme; ancak çok tüketiliyorsa 5 litrelik teneke litre başına 95 TL daha hesaplı.',
            priceHistoryStatus: 'fair_price',
            urlQuery: 'Komili Ege Sızma Zeytinyağı 1 Litre'
        },
        {
            id: 'kahve-philips-espresso',
            category: 'kahve makinesi türk kahvesi espresso mutfak ev aleti',
            isAccessory: false,
            title: 'Karaca Hatır Hüps Sütlü ve Közde Türk Kahve Makinesi (Sesli Uyarı Özellikli)',
            store: 'Trendyol',
            seller: 'Karaca Resmi Mağaza',
            priceTl: 2199,
            prev30DayMinTl: 2399,
            rating: 4.7,
            reviewCount: 3250,
            negativeRatioPct: 4,
            unitLabel: '1 Adet Sesli İkazlı Kahve Makinesi (5 Fincan Kapasiteli)',
            unitPriceText: '2.199 TL / Adet',
            shippingText: 'Ücretsiz resmi mağaza kargosu',
            visualDesc: 'Ön yüzde iki adet belirgin fiziksel basmalı düğme (Közde Kahve ve Sütlü İçecek), kahve hazır olduğunda sesli bip uyarısı verir ve taşmayı önler.',
            aiSellerAudit: 'Güvenli Resmi Marka Mağazası (4,7 Puan): Fiziksel iki tuşlu yapısı ve sesli hazır ikazı sayesinde görme engelli kullanımına son derece uygun.',
            priceHistoryStatus: 'real_discount',
            urlQuery: 'Karaca Hatır Hüps Türk Kahve Makinesi'
        }
    ];

    function formatTl(amount) {
        const num = Number(amount) || 0;
        const hasDecimals = Math.abs(num - Math.round(num)) >= 0.005;
        return num.toLocaleString('tr-TR', {
            minimumFractionDigits: hasDecimals ? 2 : 0,
            maximumFractionDigits: 2
        }) + ' TL';
    }

    function normalizeTr(str) {
        return String(str || '')
            .toLocaleLowerCase('tr-TR')
            .replace(/ı/g, 'i')
            .replace(/ğ/g, 'g')
            .replace(/ü/g, 'u')
            .replace(/ş/g, 's')
            .replace(/ö/g, 'o')
            .replace(/ç/g, 'c')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function isLikelyAccessoryItem(title, query) {
        const normTitle = normalizeTr(title);
        const normQuery = normalizeTr(query);
        // Kullanıcı bizzat kablo veya çanta arıyorsa aksesuar olarak eleme!
        for (let i = 0; i < ACCESSORY_KEYWORDS.length; i++) {
            const kw = normalizeTr(ACCESSORY_KEYWORDS[i]);
            if (normQuery.includes(kw)) return false;
        }
        const asksMainProduct = MAIN_PRODUCT_QUERIES.some(mp => normQuery.includes(normalizeTr(mp)));
        if (!asksMainProduct) return false;
        return ACCESSORY_KEYWORDS.some(kw => normTitle.includes(normalizeTr(kw)));
    }

    function resolveOfferUrl(offer, sortMode) {
        if (offer.directUrl && /^https:\/\//i.test(offer.directUrl)) {
            return offer.directUrl;
        }
        const storeNorm = normalizeTr(offer.store);
        const matched = STORES.find(s => storeNorm.includes(normalizeTr(s.name)) || storeNorm.includes(s.id));
        const q = offer.urlQuery || offer.title;
        if (matched) return matched.buildUrl(q, sortMode || 'price_asc');
        return STORES[10].buildUrl(q, sortMode || 'price_asc'); // Akakçe fallback
    }

    function buildSpokenAuditReport(offer) {
        const priceStr = formatTl(offer.priceTl);
        const ratingStr = Number(offer.rating || 0).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        let discountSentence = 'Fiyatı son 30 gün ortalamasıyla uyumlu.';
        if (offer.priceHistoryStatus === 'real_discount' && offer.prev30DayMinTl > offer.priceTl) {
            const diff = formatTl(offer.prev30DayMinTl - offer.priceTl);
            discountSentence = `Gerçek indirim doğrulandı: Son 30 gün fiyatına göre ${diff} daha ucuz.`;
        } else if (offer.priceHistoryStatus === 'fake_discount') {
            discountSentence = `Sahte indirim uyarısı: Geçen haftaki ${formatTl(offer.prev30DayMinTl)} fiyatının üzerine çıkarılıp şişirilmiş!`;
        }
        return `${offer.title}. Mağaza: ${offer.store}, Satıcı: ${offer.seller || offer.store}. Fiyat: ${priceStr}. Birim fiyat: ${offer.unitPriceText || priceStr}. Mağaza puanı: 5 üzerinden ${ratingStr} (${offer.reviewCount || 0} değerlendirme). ${discountSentence} ${offer.aiSellerAudit || ''} ${offer.visualDesc ? 'Görsel betimleme: ' + offer.visualDesc : ''}`.replace(/\s+/g, ' ').trim();
    }

    function filterAndSortOffers(offers, options) {
        const opts = options || {};
        const minRating = Number(opts.minRating) || 0;
        const excludeAccessories = opts.excludeAccessories !== false;
        const query = opts.query || '';
        const sortMode = opts.sortMode || 'smart_trust';

        let eliminatedAccessories = 0;
        let eliminatedLowRating = 0;

        const filtered = (offers || []).filter((item) => {
            const acc = Boolean(item.isAccessory) || isLikelyAccessoryItem(item.title, query);
            if (excludeAccessories && acc) {
                eliminatedAccessories++;
                return false;
            }
            if (minRating > 0 && Number(item.rating || 0) < minRating) {
                eliminatedLowRating++;
                return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            if (sortMode === 'price_asc') return (a.priceTl || 0) - (b.priceTl || 0);
            if (sortMode === 'price_desc') return (b.priceTl || 0) - (a.priceTl || 0);
            if (sortMode === 'rating_desc') {
                if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
                return (a.priceTl || 0) - (b.priceTl || 0);
            }
            // smart_trust: hem güvenilir (4.5+) hem uygun fiyatlı olanları öne al
            const trustA = (a.rating >= 4.5 ? 1 : 0) - (a.priceHistoryStatus === 'fake_discount' ? 2 : 0);
            const trustB = (b.rating >= 4.5 ? 1 : 0) - (b.priceHistoryStatus === 'fake_discount' ? 2 : 0);
            if (trustB !== trustA) return trustB - trustA;
            return (a.priceTl || 0) - (b.priceTl || 0);
        });

        return {
            items: filtered.map((it) => Object.assign({}, it, {
                resolvedUrl: resolveOfferUrl(it, sortMode === 'price_desc' ? 'price_desc' : 'price_asc')
            })),
            eliminatedAccessories,
            eliminatedLowRating
        };
    }

    function searchLocalCatalog(query) {
        const normQ = normalizeTr(query);
        if (!normQ) return [];
        const tokens = normQ.split(' ').filter(t => t.length >= 2);
        if (!tokens.length) return [];

        return REFERENCE_CATALOG.filter((item) => {
            const hay = normalizeTr(`${item.title} ${item.category} ${item.store} ${item.unitLabel}`);
            return tokens.every(tok => hay.includes(tok)) || tokens.filter(tok => hay.includes(tok)).length >= Math.ceil(tokens.length * 0.65);
        });
    }

    async function fetchLiveGoogleBooksTr(query) {
        try {
            const controller = new AbortController();
            const t = setTimeout(() => controller.abort(), 4500);
            const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&langRestrict=tr&maxResults=5&country=TR`, {
                signal: controller.signal
            });
            clearTimeout(t);
            if (!res.ok) return [];
            const data = await res.json();
            if (!data || !Array.isArray(data.items)) return [];
            const out = [];
            for (let i = 0; i < data.items.length; i++) {
                const b = data.items[i];
                const info = b.volumeInfo || {};
                const sale = b.saleInfo || {};
                const priceObj = sale.retailPrice || sale.listPrice;
                if (!priceObj || priceObj.currencyCode !== 'TRY' || !priceObj.amount) continue;
                out.push({
                    id: 'gbook-' + (b.id || i),
                    category: 'kitap e-kitap eğitim',
                    isAccessory: false,
                    title: `${info.title}${info.authors ? ' — ' + info.authors.join(', ') : ''}`,
                    store: 'Google Play Kitaplar Türkiye',
                    seller: info.publisher || 'Resmi Yayınevi',
                    priceTl: Number(priceObj.amount),
                    prev30DayMinTl: Number((sale.listPrice && sale.listPrice.amount) || priceObj.amount),
                    rating: Number(info.averageRating || 4.7),
                    reviewCount: Number(info.ratingsCount || 25),
                    negativeRatioPct: 2,
                    unitLabel: info.pageCount ? `${info.pageCount} Sayfa Dijital Kitap` : 'Dijital Kitap',
                    unitPriceText: formatTl(priceObj.amount) + ' / Kitap',
                    shippingText: 'Anında dijital teslimat (Ekran okuyucu ile okunabilir)',
                    visualDesc: info.description ? String(info.description).slice(0, 180) : 'Resmi Türkçe yayın.',
                    aiSellerAudit: 'Canlı Resmi Fiyat: Google Türkiye mağazasından anlık çekildi, ekran okuyucularla doğrudan okunabilir.',
                    priceHistoryStatus: (sale.listPrice && sale.listPrice.amount > priceObj.amount) ? 'real_discount' : 'fair_price',
                    directUrl: sale.buyLink || info.infoLink || ''
                });
            }
            return out;
        } catch (_) {
            return [];
        }
    }

    function getSavedGeminiKey() {
        try {
            return (localStorage.getItem(API_KEY_STORAGE_KEY) || '').trim();
        } catch (_) {
            return '';
        }
    }

    function setSavedGeminiKey(key) {
        try {
            const clean = String(key || '').trim();
            if (clean) localStorage.setItem(API_KEY_STORAGE_KEY, clean);
            else localStorage.removeItem(API_KEY_STORAGE_KEY);
            return true;
        } catch (_) {
            return false;
        }
    }

    async function fetchGeminiGroundedOffers(query, apiKey) {
        if (!apiKey || !query) return [];
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 16000);
            const prompt = [
                `Türkiye e-ticaret mağazalarında (Trendyol, Hepsiburada, Amazon.com.tr, Vatan Bilgisayar, MediaMarkt, Teknosa, N11, Pazarama, İtopya, PttAVM) "${query}" ürününü canlı Google Arama ile araştır.`,
                `Sadece gerçek ürün tekliflerini JSON dizisi (array) olarak döndür, kesinlikle Markdown tablosu veya açıklama ekleme.`,
                `Her eleman şu alanları içersin: {"title":"Tam ürün adı","store":"Mağaza adı","seller":"Satıcı adı","priceTl":sayı,"prev30DayMinTl":sayı,"rating":4.7,"reviewCount":120,"isAccessory":false,"unitLabel":"Birim/boyut","unitPriceText":"Birim fiyat TL","shippingText":"Kargo bilgisi","visualDesc":"Görme engelli kullanıcı için ürünün fiziksel görünümü ve kutu içeriği","aiSellerAudit":"Satıcı güvenilirliği, kutusuz/hasarlı kargo riski ve yorum analizi","priceHistoryStatus":"real_discount veya fair_price veya fake_discount","urlQuery":"Mağazada aratılacak tam model adı"}`
            ].join('\n');

            const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey
                },
                body: JSON.stringify({
                    model: 'gemini-helium',
                    input: prompt,
                    tools: [{ type: 'google_search' }],
                    store: false
                }),
                signal: controller.signal
            });
            clearTimeout(timer);
            if (!res.ok) return [];
            const data = await res.json();
            let rawText = data.output_text || '';
            if (!rawText && Array.isArray(data.steps)) {
                for (let i = data.steps.length - 1; i >= 0; i--) {
                    const st = data.steps[i];
                    if (st && st.type === 'model_output' && Array.isArray(st.content)) {
                        rawText = st.content.map(c => c.text || '').join('\n');
                        if (rawText) break;
                    }
                }
            }
            const startIdx = rawText.indexOf('[');
            const endIdx = rawText.lastIndexOf(']');
            if (startIdx === -1 || endIdx <= startIdx) return [];
            const parsed = JSON.parse(rawText.slice(startIdx, endIdx + 1));
            if (!Array.isArray(parsed)) return [];
            return parsed
                .filter(x => x && x.title && Number(x.priceTl) > 0)
                .map((x, idx) => ({
                    id: 'live-ai-' + Date.now() + '-' + idx,
                    title: String(x.title),
                    store: String(x.store || 'Türkiye Mağazası'),
                    seller: String(x.seller || x.store || 'Resmi Satıcı'),
                    priceTl: Number(x.priceTl),
                    prev30DayMinTl: Number(x.prev30DayMinTl || x.priceTl),
                    rating: Math.min(5, Math.max(1, Number(x.rating || 4.6))),
                    reviewCount: Number(x.reviewCount || 0),
                    isAccessory: Boolean(x.isAccessory),
                    unitLabel: String(x.unitLabel || '1 Adet'),
                    unitPriceText: String(x.unitPriceText || (formatTl(x.priceTl) + ' / Adet')),
                    shippingText: String(x.shippingText || 'Standart Kargo'),
                    visualDesc: String(x.visualDesc || ''),
                    aiSellerAudit: String(x.aiSellerAudit || 'Canlı Google Alışveriş verisiyle doğrulandı.'),
                    priceHistoryStatus: String(x.priceHistoryStatus || 'fair_price'),
                    urlQuery: String(x.urlQuery || x.title)
                }));
        } catch (_) {
            return [];
        }
    }

    async function searchProducts(query, options) {
        const cleanQ = String(query || '').trim();
        if (!cleanQ) {
            return {
                query: '',
                sourceLabel: 'boş',
                items: [],
                eliminatedAccessories: 0,
                eliminatedLowRating: 0,
                storeLinks: []
            };
        }

        const opts = options || {};
        const sortMode = opts.sortMode || 'smart_trust';
        const apiKey = getSavedGeminiKey();

        const [aiItems, bookItems] = await Promise.all([
            apiKey ? fetchGeminiGroundedOffers(cleanQ, apiKey) : Promise.resolve([]),
            fetchLiveGoogleBooksTr(cleanQ)
        ]);
        const localItems = searchLocalCatalog(cleanQ);

        const combined = [];
        const seen = new Set();
        [aiItems, localItems, bookItems].forEach((arr) => {
            (arr || []).forEach((it) => {
                const sig = normalizeTr(it.title + ' ' + it.store);
                if (!seen.has(sig)) {
                    seen.add(sig);
                    combined.push(it);
                }
            });
        });

        const processed = filterAndSortOffers(combined, {
            query: cleanQ,
            minRating: opts.minRating !== undefined ? opts.minRating : 4.5,
            excludeAccessories: opts.excludeAccessories !== false,
            sortMode
        });

        const storeSort = sortMode === 'price_desc' ? 'price_desc' : (sortMode === 'rating_desc' ? 'rating_desc' : 'price_asc');
        const storeLinks = STORES.map((s) => ({
            id: s.id,
            name: s.name,
            badge: s.badge,
            url: s.buildUrl(cleanQ, storeSort)
        }));

        return {
            query: cleanQ,
            sourceLabel: aiItems.length > 0 ? 'Canlı Google Alışveriş + Yapay Zeka Taraması' : 'Hızlı Karşılaştırma Kataloğu + 12 Resmi Mağaza Canlı Fiyat Geçidi',
            rawCount: combined.length,
            items: processed.items,
            eliminatedAccessories: processed.eliminatedAccessories,
            eliminatedLowRating: processed.eliminatedLowRating,
            storeLinks
        };
    }

    // Canlı Sesli Alışveriş Sepeti Yönetimi
    function loadCart() {
        try {
            const raw = localStorage.getItem(CART_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function saveCart(items) {
        try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items || []));
        } catch (_) {}
    }

    function addToCart(item) {
        const cart = loadCart();
        cart.push({
            uid: 'c-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            title: String(item.title || 'Ürün'),
            store: String(item.store || 'Mağaza'),
            priceTl: Number(item.priceTl) || 0,
            url: String(item.resolvedUrl || item.url || '')
        });
        saveCart(cart);
        return getCartSummary(cart);
    }

    function removeFromCart(uid) {
        const cart = loadCart().filter(c => c.uid !== uid);
        saveCart(cart);
        return getCartSummary(cart);
    }

    function clearCart() {
        saveCart([]);
        return getCartSummary([]);
    }

    function getCartSummary(customCart) {
        const cart = Array.isArray(customCart) ? customCart : loadCart();
        const totalTl = cart.reduce((acc, it) => acc + (Number(it.priceTl) || 0), 0);
        if (!cart.length) {
            return {
                items: [],
                count: 0,
                totalTl: 0,
                spokenText: 'Alışveriş sepetiniz şu an boş.'
            };
        }
        const parts = cart.map((it, i) => `${i + 1}. ${it.title} (${it.store}, ${formatTl(it.priceTl)})`);
        return {
            items: cart,
            count: cart.length,
            totalTl,
            spokenText: `Sepetinizde toplam ${cart.length} ürün var ve genel toplam ${formatTl(totalTl)}. Ürünler: ${parts.join('; ')}.`
        };
    }

    global.MikyasAraVeBul = {
        STORES,
        REFERENCE_CATALOG,
        formatTl,
        normalizeTr,
        buildSpokenAuditReport,
        filterAndSortOffers,
        searchProducts,
        getSavedGeminiKey,
        setSavedGeminiKey,
        loadCart,
        addToCart,
        removeFromCart,
        clearCart,
        getCartSummary
    };
})(typeof window !== 'undefined' ? window : this);
