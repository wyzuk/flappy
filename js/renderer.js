class GameRenderer {
    constructor() {
        this.canvas = document.querySelector('#models');
        this.preview = document.querySelector('#preview');
        this.fx = document.querySelector('#effects').getContext('2d');
        this.sky = new Sky();
        this.gates = [];
        this.menu = true;
        this.canvas.addEventListener('webglcontextlost', () => this.fallback());
        if (!this.canvas.getContext('webgl2', { alpha: true, antialias: true })) {
            this.fallback();
            return;
        }
        this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 5000);
        this.camera.position.z = 1000;
        this.scene = new THREE.Scene();
        this.scene.add(new THREE.HemisphereLight(0xfffaff, 0xffd3c0, 1.36));
        place(this.scene, new THREE.DirectionalLight(0xfff2d5, 2.08), -4, 6, 4);
        place(this.scene, new THREE.DirectionalLight(0xc4edff, 0.79), 4, 2, 3);
        place(this.scene, new THREE.DirectionalLight(0xfff4cc, 3.05), 1, 3, -4);
        this.model = new Aviator(this.scene);
        this.enamel = paint(0x16a17e, 52, 0x7f9997);
        this.gate = this.buildGate();
    }

    fallback() {
        this.gl = null;
        document.body.classList.add('fallback');
    }

    // One unit is one gate width. Local +Y extends away from the open end.
    buildGate() {
        const gate = new THREE.Group();
        const brass = paint(0xe79532, 46, 0xffebaa);
        const bronze = paint(0x693d22, 28);
        const profile = [
            [0.39, 0],
            [0.466, 0],
            [0.494, 0.022],
            [0.5, 0.06],
            [0.5, 0.32],
            [0.48, 0.36],
            [0.414, 0.376],
            [0.407, 0.43],
            [0.41, 0.49],
            [0.421, 0.54],
            [0.421, 12],
        ];
        mesh(
            gate,
            new THREE.LatheGeometry(
                profile.map((p) => new THREE.Vector2(...p)),
                48
            ),
            this.enamel,
            0,
            0,
            0
        );
        for (const [radius, y, size, mat] of [
            [0.47, 0.03, 0.032, brass],
            [0.49, 0.302, 0.016, brass],
            [0.415, 0.39, 0.018, bronze],
            [0.419, 0.5, 0.014, brass],
            [0.42, 0.56, 0.008, brass],
        ]) {
            mesh(gate, new THREE.TorusGeometry(radius, size, 8, 44), mat, 0, y, 0).rotation.x = Math.PI / 2;
        }
        for (let n = 0; n < 10; n++) {
            const a = (n * Math.PI) / 5;
            oval(gate, brass, 0.491 * Math.sin(a), 0.167, 0.491 * Math.cos(a), 0.033, 0.033, 0.033);
        }
        return gate;
    }

    resize(menu) {
        this.menu = menu;
        this.height = 700;
        this.width = (innerWidth / innerHeight) * this.height;
        this.sky.resize(this.width, this.height);
        const px = Math.min(devicePixelRatio, 1.75);
        this.fx.canvas.width = innerWidth * px;
        this.fx.canvas.height = innerHeight * px;
        const scale = this.fx.canvas.height / this.height;
        this.fx.setTransform(scale, 0, 0, scale, 0, 0);
        if (!this.gl) return;
        this.gl.setPixelRatio(px);
        const w = menu ? Math.min(innerWidth * 0.74, innerHeight * 0.46) : innerWidth;
        this.gl.setSize(w, menu ? w * 0.75 : innerHeight, false);
        const c = this.camera;
        c.left = menu ? -2.24 : 0;
        c.right = menu ? 2.24 : this.width;
        c.top = menu ? 1.68 : this.height;
        c.bottom = menu ? -1.68 : 0;
        c.updateProjectionMatrix();
    }

    select(bird, world) {
        this.preview.src = 'assets/birds/' + birds.indexOf(bird) + '.webp';
        this.sky.select(world);
        if (!this.gl) return;
        this.model.dress(bird);
        this.enamel.color.set(world.enamel);
    }

    render(physics, particles, t, motion) {
        const { bird, pipes, pipeWidth, scrollDistance } = physics;
        const ctx = this.fx;
        ctx.clearRect(0, 0, this.width, this.height);
        this.sky.draw(t, motion, scrollDistance, this.menu);
        particles.render(ctx);
        if (!this.gl) {
            if (!this.menu) this.drawFallback(physics);
            else this.preview.style.translate = '0 ' + (motion ? Math.sin(t * 3) * 7 : 0) + 'px';
            return;
        }

        const count = this.menu ? 0 : pipes.length * 2;
        while (this.gates.length < count) this.gates.push(place(this.scene, this.gate.clone(), 0, 0, 0));
        this.gates.forEach((gate, i) => {
            gate.visible = i < count;
            if (!gate.visible) return;
            const p = pipes[Math.floor(i / 2)];
            gate.position.set(p.x + pipeWidth / 2, this.height - p.topHeight - (i % 2 ? p.gap : 0), 0);
            gate.scale.setScalar(pipeWidth);
            gate.rotation.x = i % 2 ? Math.PI : 0;
        });
        const model = this.model;
        const idle = motion ? t : 0.34;
        model.pose(idle, !this.menu, bird.flapPhase, bird.angle, motion ? this.sky.look : 0);
        model.root.scale.setScalar(this.menu ? 1 : bird.radius * 1.04);
        if (this.menu) model.root.position.set(0, motion ? Math.sin(t * 3) * 0.076 : 0, 0);
        else model.root.position.set(bird.x, this.height - bird.y, 70);
        this.gl.render(this.scene, this.camera);
    }

    drawFallback({ bird, pipes, pipeWidth: w }) {
        const ctx = this.fx;
        for (const p of pipes) {
            const g = ctx.createLinearGradient(p.x, 0, p.x + w, 0);
            g.addColorStop(0, '#163148');
            g.addColorStop(0.22, this.sky.world.enamel);
            g.addColorStop(0.33, '#9ce9ee');
            g.addColorStop(0.46, this.sky.world.enamel);
            g.addColorStop(1, '#102944');
            ctx.fillStyle = g;
            for (const dir of [-1, 1]) {
                const y = p.topHeight + (dir === 1 ? p.gap : 0);
                ctx.fillRect(p.x + 5, y, w - 10, dir * this.height);
                ctx.fillRect(p.x, y, w, dir * 23);
                ctx.strokeStyle = '#ffc763';
                ctx.strokeRect(p.x, y, w, dir * 23);
            }
        }
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.rotate(bird.angle);
        ctx.drawImage(this.preview, -36, -27, 72, 54);
        ctx.restore();
    }
}
