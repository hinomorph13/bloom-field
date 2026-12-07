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
