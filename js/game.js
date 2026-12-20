class GameEngine {
    constructor() {
        const data = StorageManager.loadData();
        this.bird = birds.find((b) => b.id === data.selectedBirdId) || birds[0];
        this.world = worlds.find((w) => w.id === data.selectedThemeId) || worlds[0];
        this.renderer = new GameRenderer();
        this.physics = new PhysicsEngine();
        this.particles = new ParticleEngine();
        this.ui = new Interface(this);
        this.time = 0;
        this.last = 0;
        this.pending = 0;
        this.home();
        this.renderer.select(this.bird, this.world);
        this.ui.sync();
        this.bind();
        requestAnimationFrame((t) => this.loop(t));
    }

    setState(state) {
        this.state = state;
        AudioManager.setState(state);
        this.dirty = true;
        document.body.dataset.state = state;
        $('#best').disabled = state !== 'menu';
        $('#pause').setAttribute('aria-label', state === 'ready' ? 'Flight options' : 'Pause');
    }

    weather() {
        this.dirty = true;
        const { width, height } = this.renderer;
        this.particles.setWeather(this.world.weather, width, height);
    }

    choose(type, index) {
        if (type === 'birds') {
            this.bird = birds[index];
            StorageManager.setSelectedBird(this.bird.id);
        } else {
            this.world = worlds[index];
            StorageManager.setSelectedTheme(this.world.id);
        }
        this.renderer.select(this.bird, this.world);
        this.ui.sync();
    }

    cycle(direction) {
        this.choose('birds', (birds.indexOf(this.bird) + direction + birds.length) % birds.length);
    }

    home() {
        this.ui.close();
        this.setState('menu');
        this.renderer.resize(true);
        this.physics.scrollDistance = 0;
        this.particles.particles.length = 0;
        this.weather();
    }

    ready() {
        this.ui.close();
        AudioManager.ensureContext();
        this.setState('ready');
        this.renderer.resize(false);
        this.physics.reset(this.renderer.width, this.renderer.height);
        this.particles.particles.length = 0;
        this.weather();
        $('#score').textContent = 0;
    }

    flap() {
        if (this.state === 'ready') {
            this.setState('playing');
            StorageManager.incrementGames();
        }
        if (this.state !== 'playing') return;
        this.physics.flap();
        AudioManager.playJump();
    }

    pause() {
        if (!['ready', 'playing'].includes(this.state)) return;
        this.beforePause = this.state;
        this.setState('paused');
        this.ui.show('pause');
    }

    resume() {
        this.ui.close();
        this.setState(this.beforePause);
        this.last = performance.now();
    }

    resize() {
        const menu = this.state === 'menu';
        const oldX = this.physics.bird.x;
        this.renderer.resize(menu);
        this.weather();
        if (!menu) {
            const x = Math.max(64, this.renderer.width * 0.25);
            this.physics.bird.x = x;
            for (const p of this.physics.pipes) p.x += x - oldX;
        }
    }

    bind() {
        window.addEventListener('resize', () => this.resize());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.state === 'playing') this.pause();
        });
        window.addEventListener('pointerdown', (e) => {
            if (e.button || this.ui.active || e.target.closest('button')) return;
            this.flap();
        });
        $('#flap').onpointerdown = (e) => {
            if (!e.button) this.flap();
        };
        $('#flap').onclick = (e) => {
            if (!e.detail) this.flap();
        };
        window.addEventListener('keydown', (e) => {
            if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
            if (this.ui.active) {
                if (this.ui.active === 'pause' && e.code === 'KeyP') this.resume();
                return;
            }
            if (e.code === 'KeyM') this.ui.mute();
            if (e.code === 'KeyP' || e.code === 'Escape') {
                e.preventDefault();
                this.pause();
            }
            if (this.state === 'menu' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
                this.cycle(e.code === 'ArrowLeft' ? -1 : 1);
            }
            if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
                if (e.code === 'Space' && e.target.closest('button:focus-visible') && this.state === 'menu')
                    return;
                e.preventDefault();
                if (this.state === 'menu') this.ready();
                else this.flap();
            }
        });
    }

    crash() {
        this.setState('over');
        const { bird, score } = this.physics;
        this.newBest = StorageManager.updateHighScore(score);
        $('#record').textContent = StorageManager.get().highScore;
        AudioManager.playHit();
        const s = this.ui.settings;
        if (!s.reducedMotion) {
            if (s.screenShake)
                $('#stage').animate(
                    [
                        { transform: 'translateX(-5px)' },
                        { transform: 'translateX(5px)' },
                        { transform: 'translateX(0)' },
                    ],
                    { duration: 80, iterations: 3 }
                );
            this.particles.emitCrashImpact(bird.x, bird.y);
            if (this.newBest) this.particles.emitConfetti(this.renderer.width, this.renderer.height);
        }
        setTimeout(
            () => {
                this.ui.show('over');
                if (this.newBest) AudioManager.playNewBest();
            },
            s.reducedMotion ? 0 : 490
        );
    }

    tick() {
        if (this.state === 'paused') return;
        this.time += 1 / 60;
        const { width, height } = this.renderer;
        const reduced = this.ui.settings.reducedMotion;
        if (this.state === 'playing' || (this.state === 'ready' && !reduced)) {
            const { event } = this.physics.update(width, height, this.state === 'playing');
            const { bird, score } = this.physics;
            if (event === 'crash') this.crash();
            else if (event === 'score') {
                AudioManager.playScore();
                $('#score').textContent = score;
                if (!reduced) this.particles.emitScoreBurst(bird.x, bird.y - 16, this.bird.primary);
            }
            if (!reduced && this.state === 'playing')
                this.particles.emitBirdTrail(bird.x - 17, bird.y, this.bird.primary, 'spark');
        }
        if (!reduced) this.particles.update(width, height);
    }

    loop(now) {
        // Simulate at the original 60 Hz even on high refresh rate displays.
        this.pending += Math.min(100, Math.max(0, now - this.last));
        this.last = now;
        while (this.pending >= 1000 / 60) {
            this.tick();
            this.pending -= 1000 / 60;
        }
        const motion = !this.ui.settings.reducedMotion;
        const moving = this.state === 'playing' || (motion && this.state !== 'paused');
        if (this.dirty || moving) {
            this.renderer.render(this.physics, this.particles, this.time, motion);
            this.dirty = false;
        }
        requestAnimationFrame((t) => this.loop(t));
    }
}

window.FlappyApp = new GameEngine();
