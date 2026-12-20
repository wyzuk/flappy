// Model space is Y-up. The bird faces +Z before yaw is applied.
const sphere = new THREE.SphereGeometry(1, 40, 28);
const smallSphere = new THREE.SphereGeometry(1, 20, 14);
const paint = (color, shine = 16, specular = 0x151515) =>
    new THREE.MeshPhongMaterial({ color, specular, shininess: shine });
const bright = (color) => new THREE.MeshBasicMaterial({ color });

function place(parent, object, x, y, z) {
    parent.add(object);
    object.position.set(x, y, z);
    return object;
}
const group = (parent, ...xyz) => place(parent, new THREE.Group(), ...xyz);
const mesh = (parent, geometry, material, ...xyz) =>
    place(parent, new THREE.Mesh(geometry, material), ...xyz);

function oval(parent, material, x, y, z, w, h, d) {
    const part = mesh(parent, Math.max(w, h, d) > 0.24 ? sphere : smallSphere, material, x, y, z);
    part.scale.set(w, h, d);
    return part;
}

// Bake soft contact shadows from the goggles, eyes, and beak onto the head.
function shadeFace(x, y, z) {
    const eye = (Math.abs(x) - 0.39) ** 2 + (y - 0.02) ** 2;
    const bill = x * x + (y + 0.18) ** 2;
    const goggles = Math.abs(y - 0.4);
    const shade =
        0.58 * Math.exp(-goggles * goggles * 65) +
        Math.max(0, z) * (0.65 * Math.exp(-eye * 19) + 0.44 * Math.exp(-bill * 22));
    return Math.max(0.32, 1 - shade);
}

function shadeSurface(part, ambient) {
    part.geometry = part.geometry.clone();
    const vertices = part.geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < vertices.count; i++) {
        const s = ambient(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
        colors.push(s, s, s);
    }
    part.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    part.material.vertexColors = true;
}

// Fine tapered down catches the rim light along the silhouette.
function downCoat(material) {
    const positions = [],
        normals = [],
        colors = [];
    const count = 27000;
    for (let i = 0; i < count; i++) {
        const y = (2 * i) / count - 1;
        const r = Math.sqrt(1 - y * y),
            a = 2.399963 * i;
        const x = r * Math.cos(a),
            z = r * Math.sin(a);
        const length = 0.012 + 0.032 * Math.random(),
            shade = shadeFace(x, y, z) * (0.8 + 0.32 * Math.random());
        for (const j of [1, -1, 0]) {
            const extent = j === 0 ? 1 + length * 0.76 : 0.998;
            positions.push(
                x * extent + z * j * 0.01,
                y * extent - (j ? 0 : 0.024),
                z * extent - x * j * 0.01
            );
            normals.push(x, y, z);
            colors.push(shade, shade, shade);
        }
    }
    const fur = new THREE.BufferGeometry();
    fur.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    fur.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    fur.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const fibers = material.clone();
    fibers.vertexColors = true;
    return new THREE.Mesh(fur, fibers);
}

class Aviator {
    constructor(scene) {
        this.root = group(scene, 0, 0, 0);
        const bird = (this.body = group(this.root, 0, -0.05, 0));
        this.wings = [];
        this.eyes = [];
        this.tails = [];
        const plumage = (this.main = paint(0xffc204, 9, 0x090601));
        const tips = (this.tips = paint(0xfb8a04));
        const scarf = (this.scarf = paint(0xdf1c10));
        const cream = paint(0xffedc4),
            leather = paint(0x532213);
        const copper = paint(0xe68425, 45, 0xffe2af),
            brass = paint(0xffca62, 52, 0xffe8bf);
        const black = paint(0x0e0911, 50, 0x23203b),
            white = bright(0xffffff);
        const beak = paint(0xff7511, 35, 0x553421);

        oval(bird, plumage, 0, -0.26, -0.14, 0.87, 0.74, 0.91);
        const belly = oval(bird, cream.clone(), 0, -0.43, 0.185, 0.77, 0.586, 0.743);
        shadeSurface(belly, (x, y) => 0.98 - 0.56 * Math.exp(-y * y * 13));
        const head = group(bird, 0, 0.22, 0.11);
        const face = (this.face = oval(head, plumage.clone(), 0, 0, 0, 0.947, 0.844, 0.875));
        shadeSurface(face, shadeFace);
        this.down = place(head, downCoat(plumage), 0, 0, 0);
        this.down.scale.copy(face.scale);

        const belt = mesh(head, new THREE.TorusGeometry(0.82, 0.102, 18, 64), leather, 0, 0.361, 0);
        belt.rotation.x = Math.PI / 2;
        belt.scale.set(1.01, 0.96, 1);
        oval(head, copper, 0, 0.542, 0.632, 0.184, 0.042, 0.059);

        // Three swept plumes behind the goggles.
        for (let i = -1; i <= 1; i++) {
            const plume = oval(
                head,
                i === 1 ? tips : plumage,
                i * 0.173,
                0.87 - i * i * 0.07,
                -0.26,
                0.143,
                0.149,
                0.412 - i * i * 0.074
            );
            plume.rotation.set(0.54, -0.23 * i, 0);
        }
        for (const side of [-1, 1]) {
            const eye = group(head, side * 0.37, 0.017, 0.798);
            eye.rotation.y = side * 0.325;
            this.eyes.push(eye);
            oval(eye, paint(0x7d380f), 0, 0, 0, 0.198, 0.244, 0.084);
            oval(eye, black, 0, 0.008, 0.021, 0.189, 0.231, 0.117);
            oval(eye, paint(0x6f381a), 0, -0.039, 0.066, 0.156, 0.171, 0.078);
            oval(eye, black, 0, 0.005, 0.088, 0.14, 0.168, 0.073);
            oval(eye, white, -0.066, 0.094, 0.147, 0.052, 0.056, 0.025);
            oval(eye, white, 0.043, 0.025, 0.164, 0.022, 0.024, 0.015);
            oval(head, paint(0xff8137), side * 0.57, -0.191, 0.674, 0.127, 0.058, 0.028).rotation.y =
                side * 0.61;

            const goggle = group(head, side * 0.344, 0.576, 0.587);
            goggle.rotation.set(-0.67, side * 0.383, side * 0.18, 'YXZ');
            oval(goggle, leather, 0, 0, 0, 0.344, 0.337, 0.115);
            mesh(goggle, new THREE.TorusGeometry(0.272, 0.052, 16, 52), copper, 0, 0, 0.079);
            mesh(goggle, new THREE.TorusGeometry(0.292, 0.014, 12, 48), brass, 0, 0, 0.113);
            oval(goggle, paint(0x102239, 40), 0, 0, 0.09, 0.244, 0.244, 0.099);
            oval(goggle, paint(0x146081, 50, 0x7cdaff), 0, 0.033, 0.114, 0.22, 0.2, 0.084);
            oval(goggle, bright(0x87e6ff), -0.053, 0.094, 0.181, 0.132, 0.037, 0.01).rotation.z = 0.39;
            oval(goggle, white, -0.142, 0.045, 0.182, 0.035, 0.033, 0.01);
            oval(head, copper, side * 0.894, 0.345, 0.09, 0.072, 0.087, 0.101);

            const wing = group(bird, side * 0.76, -0.14, 0.026);
            this.wings.push({ wing, side });
            oval(wing, plumage, side * 0.355, 0, 0, 0.5, 0.228, 0.32);
            for (let i = 0; i < 4; i++) {
                const quill = oval(
                    wing,
                    i === 0 ? tips : plumage,
                    side * (0.71 - 0.085 * i),
                    0.137 - 0.096 * i,
                    0.08 - 0.127 * i,
                    0.535 - 0.048 * i,
                    0.115,
                    0.142
                );
                quill.rotation.z = side * (0.28 - i * 0.113);
            }
            for (let i = 0; i < 3; i++) {
                oval(
                    wing,
                    plumage,
                    side * (0.43 + 0.058 * i),
                    0.063 * i,
                    0.212 - 0.045 * i,
                    0.316,
                    0.101,
                    0.125
                ).rotation.z = side * 0.13 * i;
            }

            const foot = group(bird, side * 0.322, -0.99, 0.13);
            foot.rotation.y = side * 0.38;
            for (let toe = -1; toe <= 1; toe++) {
                oval(
                    foot,
                    beak,
                    toe * 0.079,
                    0,
                    0.089,
                    0.072,
                    0.091,
                    0.185 - 0.034 * Math.abs(toe)
                ).rotation.y = toe * 0.24;
            }
            const streamer = group(bird, side * 0.332, -0.401, -0.788);
            this.tails.push(streamer);
            oval(streamer, scarf, 0, 0, -0.58, 0.118, 0.141, 0.845 + side * 0.16);
        }

        oval(head, paint(0x671315), 0, -0.166, 0.924, 0.25, 0.131, 0.206);
        oval(head, beak, 0, -0.24, 0.967, 0.226, 0.087, 0.211).rotation.x = 0.105;
        oval(head, paint(0xff7482), 0, -0.196, 1.05, 0.155, 0.046, 0.124);
        oval(head, beak, 0, -0.106, 0.992, 0.282, 0.096, 0.252).rotation.x = -0.079;
        oval(head, bright(0xffdb92), -0.065, -0.05, 1.169, 0.067, 0.013, 0.02);

        const wrap = mesh(bird, new THREE.TorusGeometry(0.767, 0.126, 16, 64), scarf, 0, -0.304, 0.026);
        wrap.rotation.set(1.59, -0.094, 0);
        wrap.scale.set(1.027, 1.085, 1);
        oval(bird, scarf, -0.657, -0.36, 0.506, 0.192, 0.16, 0.146);
        this.halo = mesh(bird, new THREE.TorusGeometry(0.517, 0.042, 12, 56), brass, 0, 1.55, 0);
        this.halo.rotation.x = 1.35;
        this.horns = group(bird, 0, 0, 0);
        this.headset = group(bird, 0, 0, 0);
        this.flower = group(bird, -0.77, 0.7, 0.581);
        for (const side of [-1, 1]) {
            const horn = mesh(
                this.horns,
                new THREE.CylinderGeometry(0.018, 0.17, 0.52, 16),
                brass,
                side * 0.58,
                1,
                -0.1
            );
            horn.rotation.z = -side * 0.54;
            oval(this.headset, black, side * 0.91, 0.42, 0.13, 0.145, 0.274, 0.247);
            oval(this.headset, copper, side * 1.018, 0.42, 0.13, 0.066, 0.196, 0.178);
            oval(this.headset, bright(0x91faff), side * 1.064, 0.42, 0.13, 0.031, 0.12, 0.112);
        }
        for (let j = 0; j < 5; j++) {
            const petal = group(this.flower, 0, 0, 0);
            petal.rotation.z = j * Math.PI * 0.4;
            oval(petal, cream, 0, 0.136, 0, 0.083, 0.119, 0.056);
        }
        oval(this.flower, brass, 0, 0, 0.063, 0.096, 0.096, 0.053);
        this.flower.rotation.y = -0.67;
    }

    dress(skin) {
        this.main.color.set(skin.primary);
        this.face.material.color.copy(this.main.color);
        this.down.material.color.copy(this.main.color);
        this.tips.color.set(skin.secondary);
        this.scarf.color.set(skin.scarf);
        this.halo.visible = skin.id === 'white';
        this.horns.visible = skin.id === 'emerald' || skin.id === 'crimson';
        this.headset.visible = ['cyber', 'shadow', 'galaxy'].includes(skin.id);
        this.flower.visible = skin.id === 'pink';
    }

    pose(t, flight, phase, tilt = 0, look = 0) {
        this.down.visible = !flight;
        this.root.rotation.z = flight ? -tilt : 0.057 * Math.sin(t * 2 + 0.5);
        this.body.rotation.y = flight ? 1.19 : 0.43 + 0.095 * Math.sin(t * 1.6) + look * 0.24;
        this.body.rotation.x = flight ? -0.061 : 0.035 * Math.cos(t * 2);
        const beat = flight ? 0.25 + 0.83 * Math.cos(phase) : 0.32 + 0.38 * Math.sin(t * 6);
        for (const { wing, side } of this.wings) {
            wing.rotation.z = side * beat;
            wing.rotation.y = side * (flight ? 0.91 : -0.035);
        }
        for (const eye of this.eyes) eye.scale.y = Math.min(1, 0.08 + Math.abs((t % 4.1) - 3.8) * 12);
        this.tails.forEach((tail, i) => {
            tail.rotation.x = 0.17 + 0.17 * Math.sin(8 * t + i * 2);
            tail.rotation.y = 0.56 + 0.17 * i;
        });
    }
}
