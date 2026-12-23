// Web Audio API Context & PES 2013 Entegre Ses Motoru
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

// Geriye dönük uyumluluk için global referanslar
let crowdNoiseSource = null;
let crowdGainNode = null;

const audioEngine = {
    crowdEnabled: true,
    masterGain: null,

    initMenuSounds: function() {
        if (!this.menuClickSound && typeof Howl !== 'undefined') {
            this.menuClickSound = new Howl({
                src: ['sounds/menuclick24.wav'],
                volume: 0.7
            });
            this.menuEnterSound = new Howl({
                src: ['sounds/menuenter21.wav'],
                volume: 0.7
            });
        }
        if (!this.kickHowl && typeof Howl !== 'undefined') {
            this.kickHowl = new Howl({
                src: ['sounds/kick.mp3'],
                volume: 0.65
            });
        }
        if (!this.refWhistleHowl && typeof Howl !== 'undefined') {
            this.refWhistleHowl = new Howl({
                src: ['sounds/pes_crowd/pes_ref_kickoff.mp3'],
                volume: 0.8
            });
        }
    },

    playClickSound: function() {
        if (!this.menuClickSound) this.initMenuSounds();
        if (this.menuClickSound) {
            this.menuClickSound.play();
        }
    },

    playEnterSound: function() {
        if (!this.menuEnterSound) this.initMenuSounds();
        if (this.menuEnterSound) {
            this.menuEnterSound.play();
        }
    },

    // 1. PES 2013 Taraftar Atmosferi Köprüsü (Eski sentetik beyaz gürültü yerine gerçek PES stadyum katmanları)
    initCrowd: function() {
        if (!this.crowdEnabled) return;
        if (typeof gameActive !== 'undefined' && gameActive && window.AudioManager && window.AudioManager.startAmbiance) {
            window.AudioManager.startAmbiance();
        }
    },

    // Heyecana (topun kaleye yakınlığına veya maç olaylarına) göre PES taraftar coşkusunu artır
    updateCrowdExcitement: function(level) {
        if (!this.crowdEnabled) return;
        if (window.AudioManager && typeof window.AudioManager.setExternalExcitementBoost === 'function') {
            window.AudioManager.setExternalExcitementBoost(level);
        }
    },

    playRainSound: function() {
        if (audioCtx.state === 'suspended') return;
        if (this.rainNoise) {
            try { this.rainNoise.stop(); } catch (e) {}
            this.rainNoise = null;
        }

        const bufferSize = audioCtx.sampleRate * 2;
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        this.rainNoise = audioCtx.createBufferSource();
        this.rainNoise.buffer = noiseBuffer;
        this.rainNoise.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1000;

        this.rainGain = audioCtx.createGain();
        this.rainGain.gain.value = 0.08;

        this.rainNoise.connect(filter);
        filter.connect(this.rainGain);
        this.rainGain.connect(audioCtx.destination);

        this.rainNoise.start(0);
    },

    stopRainSound: function() {
        if (this.rainNoise) {
            try { this.rainNoise.stop(); } catch (e) {}
            this.rainNoise = null;
        }
    },

    // 3D Mekansal Ses (Stereo Panning) Sinyalleri — panValue: -1 (Tam Sol), 0 (Orta), 1 (Tam Sağ)
    playSpatialBeep: function(panValue, frequency = 600, type = 'sine') {
        if (audioCtx.state === 'suspended') return;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const panner = audioCtx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, panValue));

        osc.type = type;
        osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);

        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(audioCtx.destination);

        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    },

    // 2. Topa Vuruş (Pas / Şut / Kafa) Sesi
    playKickSound: function() {
        if (window.AudioManager && window.AudioManager.isMuted) return;
        if (!this.kickHowl) this.initMenuSounds();
        if (this.kickHowl) {
            const id = this.kickHowl.play();
            this.kickHowl.rate(0.92 + Math.random() * 0.16, id);
            return;
        }
        if (audioCtx.state === 'suspended') return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

        gain.gain.setValueAtTime(0.9, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    },

    // 3. Direk Sesi + PES 2013 Direkten Dönme Tribün Tepkisi ("OOOOOH!")
    playPostSound: function() {
        if (!(window.AudioManager && window.AudioManager.isMuted) && audioCtx.state !== 'suspended') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(820, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.85, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.28);

            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + 0.28);
        }
        if (window.AudioManager && typeof window.AudioManager.playMiss === 'function') {
            window.AudioManager.playMiss(true);
        }
    },

    // 4. Hakem Düdüğü (PES 2013 Orijinal Hakem Düdüğü)
    playGoalSound: function() {
        if (window.AudioManager && window.AudioManager.isMuted) return;
        if (!this.refWhistleHowl) this.initMenuSounds();
        if (this.refWhistleHowl) {
            this.refWhistleHowl.play();
            return;
        }
        if (audioCtx.state === 'suspended') return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
        gain.gain.setValueAtTime(0, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.6, audioCtx.currentTime + 0.05);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
    },

    // Kullanıcı ilk etkileşime girdiğinde ses motorunu hazırla (menüdeyken stadyum sesini başlatmaz)
    resumeContext: function() {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        this.initMenuSounds();
        this.initWhistle();
    },

    // --- PES 2013 DİNAMİK RAKİP BASKI ISLIĞI SİSTEMİ ---
    initWhistle: function() {
        if (!this.whistleSound && typeof Howl !== 'undefined') {
            this.whistleSound = new Howl({
                src: ['sounds/pes_crowd/pes_whistle_loop.mp3', 'sounds/islik.mp3'],
                loop: true,
                volume: 0.0,
                rate: 1.0
            });
        }
    },

    updateWhistle: function(intensity, pitch = 1.0) {
        if (!this.whistleSound) this.initWhistle();
        if (!this.whistleSound) return;

        const muted = !this.crowdEnabled ||
            (window.AudioManager && window.AudioManager.isMuted) ||
            (typeof gameActive !== 'undefined' && !gameActive) ||
            (typeof isPaused !== 'undefined' && isPaused) ||
            window.isSilentProtest ||
            window.abandonmentAnnounced;

        if (muted || intensity <= 0.015) {
            if (this.whistleSound.playing()) {
                this.whistleSound.volume(0);
                this.whistleSound.pause();
            }
            return;
        }

        const clampedVol = Math.max(0, Math.min(0.85, intensity));
        const clampedRate = Math.max(0.88, Math.min(1.22, pitch || 1.0));
        if (!this.whistleSound.playing()) {
            this.whistleSound.play();
        }
        this.whistleSound.volume(clampedVol);
        this.whistleSound.rate(clampedRate);
    },

    stopWhistle: function() {
        if (this.whistleSound && this.whistleSound.playing()) {
            this.whistleSound.volume(0);
            this.whistleSound.stop();
        }
    },

    // --- İSTİKLAL MARŞI (SEREMONİ) SİSTEMİ ---
    initAnthem: function() {
        if (!this.anthemSound && typeof Howl !== 'undefined') {
            this.anthemSound = new Howl({
                src: ['sounds/istiklal_marsi.mp3'],
                volume: 1.0,
                loop: false
            });
        }
    },

    playAnthem: function() {
        if (this.anthemSound && !this.anthemSound.playing()) {
            this.anthemSound.play();
            this.anthemSound.fade(0, 1.0, 1000);
        }
    },

    stopAnthem: function() {
        if (this.anthemSound && this.anthemSound.playing()) {
            this.anthemSound.fade(1.0, 0.0, 3000);
            setTimeout(() => {
                if (this.anthemSound) this.anthemSound.stop();
            }, 3000);
        }
    }
};

window.audioEngine = audioEngine;
