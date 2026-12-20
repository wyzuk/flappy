/**
 * FLAPPY WYZUK - BACKGROUND MUSIC AND SYNTHESIZED EFFECTS
 * Author: Wyzuk (https://github.com/wyzuk)
 * Repository: https://github.com/wyzuk/flappy
 */

const AudioManager = (() => {
    let audioCtx = null;
    let masterGain = null;
    let sfxGain = null;
    const music = new Audio('assets/Angry Birds Theme Song.mp3');
    music.loop = true;
    music.preload = 'none';
    let musicGain = null;
    let state = 'menu';

    function init() {
        if (audioCtx) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            audioCtx = new AudioContextClass();

            masterGain = audioCtx.createGain();
            sfxGain = audioCtx.createGain();
            sfxGain.connect(masterGain);
            masterGain.connect(audioCtx.destination);

            // Local files can play directly but may be silenced by a Web Audio
            // media source because browsers treat file URLs as opaque origins.
            if (location.protocol !== 'file:') {
                musicGain = audioCtx.createGain();
                musicGain.gain.value = 0;
                audioCtx.createMediaElementSource(music).connect(musicGain).connect(masterGain);
            }
            applySettings();
        } catch (e) {
            console.warn('Web Audio API not supported', e);
        }
    }

    function ensureContext() {
        if (!audioCtx) init();
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function applySettings() {
        if (!masterGain) return;
        const { masterSound, sfxVolume, ambientMusic, musicVolume } = StorageManager.get().settings;
        const now = audioCtx.currentTime;
        const enabled = masterSound && ambientMusic && musicVolume > 0 && !document.hidden;
        masterGain.gain.setTargetAtTime(masterSound ? 1 : 0, now, 0.012);
        sfxGain.gain.setTargetAtTime(sfxVolume * 0.004, now, 0.012);
        const duck = state === 'paused' ? 0.25 : state === 'over' ? 0.55 : 1;
        const level = enabled ? Math.min(1, musicVolume / 100) * duck : 0;
        if (musicGain) musicGain.gain.setTargetAtTime(level, now, 0.04);
        else music.volume = level;

        if (!enabled) {
            music.pause();
        } else if (music.paused) {
            music.play().catch((error) => {
                if (error.name !== 'AbortError') console.warn('Music playback unavailable', error);
            });
        }
    }

    function setState(next) {
        state = next;
        applySettings();
    }

    document.addEventListener('visibilitychange', applySettings);
    function playJump() {
        ensureContext();
        if (!audioCtx || !sfxGain) return;
        const now = audioCtx.currentTime;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.12);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, now);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(sfxGain);

        osc.start(now);
        osc.stop(now + 0.16);
    }

    function playScore() {
        ensureContext();
        if (!audioCtx || !sfxGain) return;
        const now = audioCtx.currentTime;

        const osc1 = audioCtx.createOscillator();
        const gain1 = audioCtx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(587.33, now); // D5
        osc1.frequency.exponentialRampToValueAtTime(880, now + 0.08); // A5

        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc1.connect(gain1);
        gain1.connect(sfxGain);
        osc1.start(now);
        osc1.stop(now + 0.26);

        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1174.66, now + 0.06); // D6
        gain2.gain.setValueAtTime(0.2, now + 0.06);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc2.connect(gain2);
        gain2.connect(sfxGain);
        osc2.start(now + 0.06);
        osc2.stop(now + 0.36);
    }

    function playHit() {
        ensureContext();
        if (!audioCtx || !sfxGain) return;
        const now = audioCtx.currentTime;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.25);

        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now);
        osc.stop(now + 0.31);

        const bufferSize = audioCtx.sampleRate * 0.12;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = audioCtx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(800, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(100, now + 0.12);

        const noiseGain = audioCtx.createGain();
        noiseGain.gain.setValueAtTime(0.4, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(sfxGain);

        noise.start(now);
    }

    function playNewBest() {
        ensureContext();
        if (!audioCtx || !sfxGain) return;
        const now = audioCtx.currentTime;
        const notes = [587.33, 739.99, 880, 1174.66]; // D5, F#5, A5, D6

        notes.forEach((freq, idx) => {
            const time = now + idx * 0.08;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);

            gain.gain.setValueAtTime(0.35, time);
            gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);

            osc.connect(gain);
            gain.connect(sfxGain);

            osc.start(time);
            osc.stop(time + 0.42);
        });
    }

    function playClick() {
        ensureContext();
        if (!audioCtx || !sfxGain) return;
        const now = audioCtx.currentTime;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        osc.connect(gain);
        gain.connect(sfxGain);

        osc.start(now);
        osc.stop(now + 0.05);
    }

    return {
        init,
        ensureContext,
        applySettings,
        setState,
        playJump,
        playScore,
        playHit,
        playNewBest,
        playClick,
    };
})();
