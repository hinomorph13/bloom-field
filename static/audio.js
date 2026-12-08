window.createNatureAudio = function () {
    let ctx = null;
    let windGain = null;
    let isMuted = true;

    function init() {
        if (ctx) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();

        // Генератор мягкого шелеста ветра (розовый шум через низкочастотный фильтр)
        const bufferSize = ctx.sampleRate * 3;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.03;
            b6 = white * 0.115926;
        }

        const windSource = ctx.createBufferSource();
        windSource.buffer = noiseBuffer;
        windSource.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 340;

        windGain = ctx.createGain();
        windGain.gain.value = 0;

        windSource.connect(filter);
        filter.connect(windGain);
        windGain.connect(ctx.destination);
        windSource.start();
    }

    function toggle() {
        init();
        if (!ctx) return false;
        if (ctx.state === "suspended") ctx.resume();
        isMuted = !isMuted;
        if (windGain) {
            windGain.gain.setTargetAtTime(isMuted ? 0 : 0.16, ctx.currentTime, 0.4);
        }
        return !isMuted;
    }

    function playBirdChirp() {
        if (isMuted) return;
        init();
        if (!ctx) return;
        if (ctx.state === "suspended") ctx.resume();

        const now = ctx.currentTime;
        // Двойная трель лесной птички
        new Array(0, 0.14).forEach((offset, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";

            const baseFreq = idx === 0 ? 1950 : 2350;
            osc.frequency.setValueAtTime(baseFreq, now + offset);
            osc.frequency.exponentialRampToValueAtTime(baseFreq + 650, now + offset + 0.06);
            osc.frequency.exponentialRampToValueAtTime(baseFreq - 200, now + offset + 0.12);

            gain.gain.setValueAtTime(0.001, now + offset);
            gain.gain.linearRampToValueAtTime(0.055, now + offset + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + 0.13);
        });
    }

    return { toggle, playBirdChirp };
};

    // --- МУЗЫКАЛЬНЫЕ НОТЫ ПРИ НАЖАТИИ НА ЦВЕТЫ (ПЕНТАТОНИКА) ---
    const PENTA_NOTES = [
        261.63, // C4 (До)
        293.66, // D4 (Ре)
        329.63, // E4 (Ми)
        392.00, // G4 (Соль)
        440.00, // A4 (Ля)
        523.25, // C5 (До 2-й октавы)
        587.33, // D5 (Ре 2-й октавы)
        659.25, // E5 (Ми 2-й октавы)
        783.99, // G5 (Соль 2-й октавы)
        880.00  // A5 (Ля 2-й октавы)
    ];

    window.playFlowerNote = function(flowerIndex = 0) {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!window._pianoCtx) window._pianoCtx = new AudioCtx();
            const ctx = window._pianoCtx;
            if (ctx.state === "suspended") ctx.resume();

            const freq = PENTA_NOTES[flowerIndex % PENTA_NOTES.length];
            const now = ctx.currentTime;

            // Основной тон (мягкое пианино / калимба)
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = "triangle";
            osc1.frequency.setValueAtTime(freq, now);

            // Лёгкий обертон октавой выше для звонкости
            osc2.type = "sine";
            osc2.frequency.setValueAtTime(freq * 2, now);

            const subGain = ctx.createGain();
            subGain.gain.setValueAtTime(0.18, now);

            // Плавная атака и долгое затухание как у нажатой клавиши пианино
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.28, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

            osc1.connect(gain);
            osc2.connect(subGain);
            subGain.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 1.45);
            osc2.stop(now + 1.45);
        } catch (e) {
            console.warn("Audio error:", e);
        }
    };
