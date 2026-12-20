class Sky {
    constructor() {
        this.land = document.querySelector('#landscape');
        this.ctx = document.querySelector('#sky').getContext('2d');
        this.look = 0;
        this.target = 0;
        window.addEventListener('pointermove', (e) => {
            if (e.pointerType === 'mouse') this.target = (e.clientX / innerWidth) * 2 - 1;
        });
        this.motes = Array.from({ length: 64 }, () => ({
            x: Math.random(),
            y: Math.random(),
            depth: Math.random(),
            phase: Math.random() * 6.28,
        }));
        this.clouds = Array.from({ length: 3 }, () => this.cloud());
    }

    // Cache sunlight and shadow in cloud banks, then move them at different depths.
    cloud() {
        const canvas = document.createElement('canvas');
        canvas.width = 768;
        canvas.height = 340;
        const ctx = canvas.getContext('2d');
        const puffs = Array.from({ length: 140 }, () => {
            const x = Math.random() * 570 - 285;
            const f = Math.sqrt(1 - Math.abs(x) / 285);
            return { x: x + 384, y: 215 - Math.random() * 95 * f, r: 28 + Math.random() * 66 * f };
        });
        for (const { x, y, r } of puffs.sort((a, b) => a.y - b.y)) {
            const g = ctx.createRadialGradient(x - r * 0.19, y - r * 0.46, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,251,.86)');
            g.addColorStop(0.53, 'rgba(247,252,255,.71)');
            g.addColorStop(0.8, 'rgba(188,217,249,.44)');
            g.addColorStop(1, 'rgba(163,211,244,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        return canvas;
    }

    atmosphere(t, drift, menu) {
        const ctx = this.ctx,
            w = this.w;
        if (['sunny', 'snow', 'mountains', 'desert'].includes(this.world.id)) {
            for (let i = 0; i < 6; i++) {
                const near = i % 2;
                const width = near ? 600 : 280;
                const span = w + width;
                const x =
                    span -
                    (((i / 6) * span + t * (6 + near * 11) + drift * (0.12 + near * 0.36)) % span) -
                    width;
                const y = (near ? 531 : 375) + 31 * Math.sin(i * 8 + t * 0.18);
                ctx.globalAlpha = menu ? 0.23 : 0.56;
                ctx.drawImage(this.clouds[i % 3], x, y, width, width * 0.44);
            }
        } else if (['space', 'night', 'sunset', 'rain'].includes(this.world.id)) {
            // A short meteor crosses the upper sky once per cycle.
            const phase = t % 7;
            if (phase < 1.4) {
                const x = w * (0.87 - phase * 0.46),
                    y = 21 + phase * 137;
                ctx.globalAlpha = Math.sin((phase * Math.PI) / 1.4);
                const streak = ctx.createLinearGradient(x, y, x + 138, y - 54);
                streak.addColorStop(0, 'white');
                streak.addColorStop(1, '#8ee9ff00');
                ctx.strokeStyle = streak;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + 138, y - 54);
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
    }

    select(world) {
        this.world = world;
        const portrait = world.id === 'sunny' && innerWidth < innerHeight;
        this.land.style.backgroundImage =
            'url(assets/worlds/' + (portrait ? 'portrait' : world.id) + '.webp)';
    }

    resize(width, height) {
        this.w = width;
        this.h = height;
        this.ctx.canvas.width = innerWidth;
        this.ctx.canvas.height = innerHeight;
        this.ctx.setTransform(innerHeight / height, 0, 0, innerHeight / height, 0, 0);
        if (this.world) this.select(this.world);
    }

    draw(time, motion, distance, menu) {
        const ctx = this.ctx,
            w = this.w,
            h = this.h;
        const t = motion ? time : 0;
        this.look += (this.target - this.look) * 0.044;
        const pan = motion ? (menu ? this.look : Math.sin(distance * 0.00065)) : 0;
        this.land.style.transform = 'translate(' + -pan * 1.4 + '%, ' + 0.75 * Math.sin(t * 0.41) + '%)';
        ctx.clearRect(0, 0, w, h);
        if (!menu) {
            ctx.fillStyle = '#072d532e';
            ctx.fillRect(0, 0, w, h);
        }
        const drift = motion ? distance : 0;
        this.atmosphere(t, drift, menu);
        if (['sunny', 'desert', 'forest', 'snow', 'mountains'].includes(this.world.id)) {
            // A small flock follows a separate flight path behind the player.
            for (let i = 0; i < 7; i++) {
                const span = w + 170;
                const x = ((((w * 0.78 + 120 + t * 9 - drift * 0.05) % span) + span) % span) - 120 + i * 14;
                const y = h * 0.337 - Math.abs(3 - i) * 7 + 7 * Math.sin(t + i * 0.5);
                const flap = 4 * Math.sin(t * 4 + i * 0.76);
                ctx.strokeStyle = 'rgba(29,72,102,.62)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(x - 6, y - flap);
                ctx.quadraticCurveTo(x - 2, y - 2, x, y + 1.4);
                ctx.quadraticCurveTo(x + 3, y - 3, x + 6, y - flap - 1);
                ctx.stroke();
            }
        }
        for (const p of this.motes) {
            const x = (((p.x * w - (t * 13 + drift * 0.21) * (0.35 + p.depth)) % w) + w) % w;
            const y = (p.y * h + 7 * Math.sin(t + p.phase) + t * 3) % h;
            ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 1.6 + p.phase);
            ctx.fillStyle = p.depth > 0.6 ? '#fff6ae' : '#ffffff';
            ctx.beginPath();
            ctx.arc(x, y, 0.7 + p.depth * 1.65, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (menu && this.world.id === 'sunny') {
            // Leaves tumble at different depths across the two foreground edges.
            for (let i = 0; i < 11; i++) {
                const y = ((i * 137 + t * (17 + i)) % 770) - 35;
                const x = w * (i % 2 ? 0.85 : 0.12) + Math.sin(i * 4 + t * 0.51) * w * 0.115 - pan * 21;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(i * 7 + t * 0.75);
                const size = ((i % 4) + 1) * 1.65;
                ctx.scale(size, size * (0.64 + 0.36 * Math.cos(i + t * 2.5)));
                ctx.fillStyle = i % 2 ? '#99c534' : '#81b11e';
                ctx.beginPath();
                ctx.moveTo(-2, 0);
                ctx.quadraticCurveTo(0.3, -2, 2, 0);
                ctx.quadraticCurveTo(-0.3, 2, -2, 0);
                ctx.fill();
                ctx.fillStyle = '#cce75d';
                ctx.beginPath();
                ctx.moveTo(-2, 0);
                ctx.quadraticCurveTo(0.3, -2, 2, 0);
                ctx.fill();
                ctx.restore();
            }
        }
    }
}
