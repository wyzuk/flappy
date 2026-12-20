// Cloudskip — 32 bars in D major. Each character is a swung sixteenth note.
// Numbers are scale degrees, starting at D4. A dash sustains the last note.
const Cloudskip = (() => {
    const beat = 60 / 114;
    const bar = 4 * beat;
    const chords = {
        D: [38, 54, 57, 61, 64], // Dmaj9
        F: [42, 52, 57, 61, 64], // F#m7
        G: [43, 54, 57, 59, 62], // Gmaj9
        A: [45, 52, 57, 59, 61], // Aadd9
        B: [35, 54, 57, 61, 62], // Bm9
        E: [40, 52, 55, 59, 62], // Em7
        S: [33, 52, 55, 57, 62], // A7sus4
    };
    const scale = [0, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81];
    const harmony = 'DFGABFGS' + 'DAGFBGEA' + 'GBFGEFAS' + 'DBGAEFGS';
    const tune = [
        '5-..3-5-6--.8-..',
        '9---7-..5---..3-',
        '6--.5-3-2---1-..',
        '..2-3-5-2---....',
        '5-..3-5-6--.8-..',
        '7--.5-3-2---..3-',
        '4-3-2-1-6---5-..',
        '2-------..3-2-..',

        '8---..5-6-5-3-..',
        '7-..5-2-9---7-..',
        '6--.5-3-1---..2-',
        '3-5-7---5---....',
        '8--.9-a-9-8-..5-',
        '6-5-3-..2-1-..3-',
        '4---6-8-9-8-6-..',
        '7---5-..2-------',

        '..3-4-5-6---..8-',
        '5-------....3-..',
        '2-..3-5-7---5-..',
        '6-------....1-..',
        '..2-4-6-8-6-4-..',
        '3---..2-3-5-7-..',
        '9---..8-7---..5-',
        '4---2---..3-4-..',

        '5-..3-5-6--.8-..',
        'a---9-..8---..5-',
        '6--.5-3-2---1-..',
        '..2-3-5-7---9-..',
        '8-..6-4-6-8-9-..',
        'a---9-7-5---..3-',
        '4-3-2-1-6---5-..',
        '2-------....3-2-',
    ];

    // Synthesize the short drum samples once, independently of the device rate.
    function kit(ctx) {
        let seed = 743;
        const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;
        function sample(length, wave) {
            const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) {
                const t = i / ctx.sampleRate;
                data[i] = wave(t) * Math.min(1, t * 900, (length - t) * 100);
            }
            return buffer;
        }
        const { sin, exp, PI } = Math;
        const kick = sample(
            0.4,
            (t) =>
                sin(2 * PI * (55 * t + 2.6 * (1 - exp(-52 * t)))) * exp(-11 * t) +
                0.18 * noise() * exp(-240 * t)
        );
        let last = 0;
        const hat = sample(0.16, (t) => {
            const n = noise();
            const high = n - last;
            last = n;
            return high * exp(-48 * t);
        });
        let low = 0;
        const clap = sample(0.28, (t) => {
            const n = noise();
            low += 0.37 * (n - low);
            const taps = t < 0.026 ? exp(-155 * (t % 0.013)) : 0.8 * exp(-22 * (t - 0.026));
            return 0.46 * sin(2 * PI * 195 * t) * exp(-33 * t) + (n - low) * taps;
        });
        return { kick, hat, clap };
    }

    class Track {
        constructor(ctx, output) {
            this.ctx = ctx;
            this.samples = kit(ctx);
            this.out = ctx.createGain();
            this.out.connect(output);
            this.drums = ctx.createGain();
            this.drums.connect(this.out);
            this.keys = ctx.createGain();
            this.keys.connect(this.out);
            this.drums.gain.value = 0.13;
            const wave = (partials) =>
                ctx.createPeriodicWave(
                    new Float32Array(partials.length + 1),
                    Float32Array.from([0, ...partials])
                );
            this.waves = {
                tine: wave([1, 0.19, 0.09, 0.03, 0.035, 0.018]),
                pluck: wave([1, 0.36, 0.21, 0.13, 0.074, 0.05, 0.04, 0.02]),
                reed: wave([1, 0.12, 0.18, 0.035, 0.05]),
                bass: wave([1, 0.37, 0.16, 0.075]),
                air: wave([1, 0.23, 0.14, 0.08, 0.05, 0.03]),
            };

            // A pair of filtered, beat-synced reflections widens the keys.
            for (const side of [-1, 1]) {
                const echo = ctx.createDelay();
                echo.delayTime.value = beat * (side < 0 ? 0.75 : 1.25);
                const level = ctx.createGain();
                level.gain.value = side < 0 ? 0.19 : 0.125;
                const tone = ctx.createBiquadFilter();
                tone.frequency.value = 2350;
                const pan = ctx.createStereoPanner();
                pan.pan.value = side * 0.77;
                this.keys.connect(echo).connect(tone).connect(level).connect(pan).connect(this.out);
            }
        }

        setState(state) {
            const flying = state === 'playing';
            const now = this.ctx.currentTime;
            this.drums.gain.setTargetAtTime(flying ? 1 : 0.13, now, flying ? 0.06 : 0.21);
            this.out.gain.setTargetAtTime(state === 'paused' ? 0.24 : state === 'over' ? 0.55 : 1, now, 0.12);
        }

        note(bus, type, midi, time, length, volume, pan, attack, release, detune = 0) {
            const ctx = this.ctx;
            const osc = ctx.createOscillator();
            osc.setPeriodicWave(this.waves[type]);
            osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
            osc.detune.setValueAtTime(detune + (type === 'reed' ? -22 : 4), time);
            osc.detune.linearRampToValueAtTime(detune, time + 0.047);
            const env = ctx.createGain();
            const end = time + length;
            const tail = type === 'tine' || type === 'pluck' ? 0.23 : 0.8;
            env.gain.setValueAtTime(0, time);
            env.gain.linearRampToValueAtTime(volume, time + attack);
            env.gain.exponentialRampToValueAtTime(volume * tail, end);
            env.gain.setTargetAtTime(0, end, release / 5);
            const panner = ctx.createStereoPanner();
            panner.pan.value = pan;
            osc.connect(env).connect(panner).connect(bus);
            osc.start(time);
            osc.stop(end + release);
        }

        hit(name, time, volume, rate = 1) {
            const source = this.ctx.createBufferSource();
            source.buffer = this.samples[name];
            source.playbackRate.value = rate;
            const amp = this.ctx.createGain();
            amp.gain.value = volume;
            source.connect(amp).connect(this.drums);
            source.start(time);
        }

        schedule(index, start) {
            const n = index % tune.length;
            const [root, ...notes] = chords[harmony[n]];
            const bridge = n >= 16 && n < 24;
            const at = (step) => start + ((step + (step % 2) * 0.085) * beat) / 4;
            const phrase = tune[n];

            // An electric piano under a slow, detuned stereo chord swell.
            notes.forEach((midi, i) => {
                const pan = (i % 2 ? 1 : -1) * (0.32 + i * 0.1);
                this.note(this.keys, 'tine', midi, start + i * 0.011, beat * 1.5, 0.055, pan, 0.012, 0.6);
                this.note(this.out, 'air', midi, start, bar * 0.91, 0.033, -pan, 0.32, 0.68, pan * 10);
                this.note(this.keys, 'tine', midi, at(10) + i * 0.008, beat * 0.55, 0.025, pan, 0.012, 0.36);
            });
            const pattern = n % 2 ? [2, 1, 3, 2] : [1, 3, 2, 0];
            pattern.forEach((voice, i) => {
                this.note(
                    this.keys,
                    'pluck',
                    notes[voice] + 12,
                    at(i * 4 + 2),
                    beat * 0.53,
                    i === 0 ? 0.044 : 0.033,
                    i % 2 ? -0.51 : 0.54,
                    0.004,
                    0.24
                );
            });

            for (let step = 0; step < 16; step++) {
                const degree = parseInt(phrase[step], 16);
                if (!degree) continue;
                let span = 1;
                while (phrase[step + span] === '-') span++;
                const length = ((span * beat) / 4) * 0.91;
                const pitch = scale[degree];
                const voice = bridge ? 0.81 : 1;
                this.note(this.keys, 'tine', pitch, at(step), length, 0.115 * voice, 0.06, 0.006, 0.44);
                this.note(this.keys, 'reed', pitch, at(step), length, 0.062 * voice, -0.09, 0.042, 0.31, -6);
                if (step % 4 === 0)
                    this.note(this.keys, 'tine', pitch + 12, at(step), 0.14, 0.026, 0.31, 0.004, 0.28, 4);
            }

            const bass = root > 42 ? root - 12 : root;
            this.note(this.out, 'bass', bass, start, beat * 1.27, 0.185, 0, 0.014, 0.19);
            this.note(this.out, 'bass', bass + 12, at(6), beat * 0.35, 0.095, 0, 0.008, 0.1);
            this.note(this.out, 'bass', bass, at(8), beat * 0.89, 0.14, 0, 0.014, 0.18);
            this.note(this.out, 'bass', bass + 7, at(13), beat * 0.51, 0.085, 0, 0.007, 0.14);

            for (const step of bridge ? [0, 10] : [0, 6, 8, 14]) {
                this.hit('kick', at(step), step % 4 ? 0.14 : 0.31);
            }
            for (const step of [4, 12]) this.hit('clap', at(step), 0.166);
            for (let step = 0; step < 16; step += 2) {
                this.hit('hat', at(step), step % 4 ? 0.068 : 0.032, step % 4 ? 0.83 : 1.18);
            }
            if (n % 4 === 3) {
                this.hit('clap', at(11), 0.052, 1.12);
                this.hit('hat', at(15), 0.046, 1.24);
            }
        }

        start() {
            // The audio clock sets the beat. The timer only queues upcoming bars.
            this.next = this.ctx.currentTime + 0.035;
            this.index = 0;
            const queue = () => {
                const now = this.ctx.currentTime;
                if (this.next < now) this.next = now + 0.035;
                if (this.next < now + 0.55) {
                    this.schedule(this.index++, this.next);
                    this.next += bar;
                }
            };
            queue();
            this.timer = setInterval(queue, 200);
        }

        stop() {
            clearInterval(this.timer);
            this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012);
            setTimeout(() => this.out.disconnect(), 100);
        }
    }
    return { Track, bar };
})();
