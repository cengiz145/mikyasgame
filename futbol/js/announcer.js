// announcer.js
// Görme engelliler için optimize edilmiş 0 Hata (Zero-Crash) Akıllı Spiker Yapay Zekası

if (typeof window.speechEnabled === 'undefined') {
    window.speechEnabled = true;
}

// Akıllı Bağlamsal Spiker Yorum Katmanı
function processAICommentary(text) {
    if (typeof window.matchMinute === 'undefined' || window.matchMinute === null || window.matchMinute <= 0) {
        return text;
    }

    const minute = window.matchMinute;
    const pScore = window.playerScore || 0;
    const eScore = window.enemyScore || 0;

    const lower = text.toLowerCase();
    const isGoal = lower.includes("goool") || lower.includes("gool") || lower.includes("top ağlarda") || lower.includes("top ağlarımızda") || lower.includes("golü buldu");
    const isMiss = lower.includes("dışarı çıktı") || lower.includes("auta çıktı") || lower.includes("direkten döndü");

    let aiCommentary = "";

    if (isGoal) {
        if (pScore === eScore) {
            aiCommentary += "Ve maça denge geldi! Gerçekten inanılmaz bir mücadele! ";
        } else if (Math.abs(pScore - eScore) >= 3) {
            aiCommentary += "Fark giderek açılıyor, sahada adeta tek taraflı bir resital var! ";
        } else if (Math.abs(pScore - eScore) === 1 && minute > 75) {
            aiCommentary += "Son anlara girilirken gelen bu gol, skoru çok kritik bir noktaya taşıdı! ";
        }

        if (minute >= 88) {
            aiCommentary += "Son dakikalar! Kalpler duracak gibi! Bu anı unutmak mümkün değil! ";
        }
    } else if (isMiss && minute > 85 && pScore === eScore) {
        aiCommentary += "Son anlarda böyle bir gol kaçar mı? Taraftar saç baş yoluyor! ";
    }

    return aiCommentary + text;
}

window.speechQueue = [];
window.isSpeakingNow = false;
window.activeUtterance = null;

window.speak = function(text, priority = false) {
    if (!text) return;
    text = processAICommentary(text);

    try {
        const uiText = document.getElementById('announcer-text');
        if (uiText) uiText.textContent = text;
        const liveRegion = document.getElementById('live-announcer');
        if (liveRegion) liveRegion.textContent = text;

        if (window.speechEnabled && 'speechSynthesis' in window) {
            if (priority) {
                window.speechSynthesis.cancel();
                window.speechQueue = [];
                window.isSpeakingNow = false;
            }

            const chunks = text.match(/[^.!?]+[.!?]+/g) || [text];
            chunks.forEach(chunk => {
                if (chunk.trim()) window.speechQueue.push(chunk.trim());
            });

            processSpeechQueue();
        }
    } catch (e) {
        console.error("Spiker motorunda hata:", e);
    }
};

function processSpeechQueue() {
    if (window.isSpeakingNow || window.speechQueue.length === 0) return;

    const nextText = window.speechQueue.shift();
    window.isSpeakingNow = true;

    const utterance = new SpeechSynthesisUtterance(nextText);
    window.activeUtterance = utterance;
    utterance.lang = 'tr-TR';
    utterance.rate = 1.1;
    const voices = window.speechSynthesis.getVoices();
    const trVoice = voices.find(v => v.lang === 'tr-TR');
    if (trVoice) utterance.voice = trVoice;

    utterance.onend = function() {
        window.isSpeakingNow = false;
        processSpeechQueue();
    };

    utterance.onerror = function() {
        window.isSpeakingNow = false;
        processSpeechQueue();
    };

    window.speechSynthesis.speak(utterance);
}

// Spikerin Sahayı İzleyen Taktik Beyni
class AnnouncerBrain {
    constructor() {
        this.lastSpeakTime = 0;
        this.cooldown = 3500;
        this.memory = {
            lastPlayerWithBall: null,
            shotsMissed: 0,
            consecutivePasses: 0,
            lastEvent: null
        };
    }

    canSpeak(override = false) {
        if (override) return true;
        const now = Date.now();
        return (now - this.lastSpeakTime > this.cooldown);
    }

    setSpeakTime() {
        this.lastSpeakTime = Date.now();
    }

    watchPitch(activePlayer, ball, isHomeTeamAttack) {
        if (!activePlayer || !ball) return;
        if (!this.canSpeak(false)) return;

        const x = activePlayer.x;
        const distanceToTargetGoal = isHomeTeamAttack ? (800 - x) : x;

        if (this.memory.lastPlayerWithBall !== activePlayer.name) {
            this.memory.lastPlayerWithBall = activePlayer.name;

            if (distanceToTargetGoal < 200) {
                window.speak(`${activePlayer.name} ceza sahası yakınlarında topla buluştu! Tehlikeli bölge!`, true);
                this.setSpeakTime();
                return;
            } else if (distanceToTargetGoal > 600) {
                window.speak(`${activePlayer.name} kendi yarı alanından topla oyun kuruyor.`);
                this.setSpeakTime();
                return;
            } else {
                window.speak(`Top şimdi ${activePlayer.name} ayağında.`);
                this.setSpeakTime();
                return;
            }
        }
    }

    onInjury(player, severity) {
        this.memory.consecutivePasses = 0;
        if (severity === 3) {
            window.speak(`Eyvah eyvah! Stadyumda inanılmaz bir sessizlik var. Çok kötü bir darbe geldi, ${player.name} acı içinde kıvranıyor!`, true);
        } else if (severity === 2) {
            window.speak(`Aman Allah'ım, ${player.name}'in dizi çok kötü döndü! Sağlık görevlileri hemen sahaya giriyor!`, true);
        } else {
            window.speak(`Sert bir müdahale, ${player.name} için ufak bir zedelenme gibi duruyor.`, true);
        }
        this.setSpeakTime();
    }

    onPass(fromPlayer, toPlayer, distance) {
        this.memory.consecutivePasses++;
        if (distance > 300) {
            window.speak(`${fromPlayer.name}'den harika bir diyagonal uzun top!`, true);
            this.setSpeakTime();
            return;
        }

        if (this.memory.consecutivePasses >= 4 && this.canSpeak()) {
            window.speak("Takım çok iyi organize oldu, üst üste seri ve isabetli paslarla rakip yarı sahaya yerleşiyor!");
            this.setSpeakTime();
        } else if (this.canSpeak()) {
            window.speak(`${fromPlayer.name}, ${toPlayer ? toPlayer.name + " yönüne " : ""}pasını aktardı.`);
            this.setSpeakTime();
        }
    }

    onIntercept(interceptingPlayer) {
        this.memory.consecutivePasses = 0;
        if (this.canSpeak(true)) {
            window.speak(`Pas kanalını kapatan isim ${interceptingPlayer.name}! Çok kritik bir top kesme!`, true);
            this.setSpeakTime();
        }
    }

    onShot(shooter, distance, speed) {
        this.memory.consecutivePasses = 0;

        if (speed >= 25) {
            window.speak(`${shooter.name} inanılmaz sert vurdu! Korkunç bir füze!`, true);
        } else if (speed < 16) {
            window.speak(`${shooter.name} kaleyi yokladı ama cılız bir vuruş geldi.`, true);
        } else if (distance > 300) {
            window.speak(`${shooter.name} çok uzaklardan kaleyi denedi! Cesur bir şut!`, true);
        } else {
            window.speak(`${shooter.name} açıyı buldu ve sert vuruyor!`, true);
        }
        this.setSpeakTime();
    }

    onHeader(shooter, distance) {
        this.memory.consecutivePasses = 0;
        if (distance > 200) {
            window.speak(`${shooter.name} ceza sahası dışından zor bir kafa vuruşu deniyor!`, true);
        } else {
            window.speak(`${shooter.name} iyi yükseldi ve kafa vuruşunu yaptı!`, true);
        }
        this.setSpeakTime();
    }

    onMiss(shooter) {
        this.memory.shotsMissed++;
        if (this.memory.shotsMissed > 2 && shooter) {
            window.speak(`${shooter.name} bu maçta şanssızlık yaşıyor, yine çerçeveyi bulamadı!`, true);
            this.memory.shotsMissed = 0;
        } else {
            window.speak("Top az farkla dışarı çıkıyor! Savunma derin bir nefes aldı.", true);
        }
        this.setSpeakTime();
    }
}

window.announcerBrain = new AnnouncerBrain();
