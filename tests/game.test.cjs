const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function load(save = {}) {
    const localStorage = {
        getItem() {
            return JSON.stringify(save);
        },
        setItem(key, data) {
            assert.equal(key, 'wyzuk_flappy_data_v1');
            save = JSON.parse(data);
        },
    };
    const files = ['storage', 'physics', 'catalog'].map((name) =>
        fs.readFileSync(path.join(__dirname, '../js/', name + '.js'), 'utf8')
    );
    return vm.runInNewContext(files.join('\n') + '\n({ StorageManager, PhysicsEngine, birds, worlds })', {
        localStorage,
        window: { matchMedia: () => ({ matches: false }) },
    });
}

test('existing saves retain settings and IDs when records are reset', () => {
    const {
        StorageManager: storage,
        birds,
        worlds,
    } = load({
        highScore: 8,
        selectedBirdId: 'pink',
        selectedThemeId: 'rain',
        settings: { masterSound: false },
    });
    assert.equal(storage.updateHighScore(6), false);
    assert.equal(storage.get().highScore, 8);
    storage.resetStats();
    const data = storage.loadData();
    assert.equal(data.highScore, 0);
    assert.ok(birds.some((b) => b.id === data.selectedBirdId));
    assert.ok(worlds.some((w) => w.id === data.selectedThemeId));
    assert.equal(data.settings.masterSound, false);
    assert.equal(data.settings.sfxVolume, 80);
});

test('music volume defaults for older saves and mute toggles follow the live settings', () => {
    const { StorageManager: storage } = load({ settings: { sfxVolume: 45 } });
    const settings = storage.get().settings;
    assert.equal(settings.musicVolume, 10);
    storage.updateSettings({ masterSound: !settings.masterSound, musicVolume: 32 });
    assert.equal(settings.masterSound, false);
    storage.updateSettings({ masterSound: !settings.masterSound });
    assert.equal(settings.masterSound, true);
    const saved = storage.loadData().settings;
    assert.equal(saved.musicVolume, 32);
    assert.equal(saved.sfxVolume, 45);
});

test('the new recording starts quietly without raising an older muted volume', () => {
    for (const [previous, expected] of [[70, 10], [5, 5], [0, 0]]) {
        const { StorageManager: storage } = load({ settings: { musicVolume: previous } });
        assert.equal(storage.get().settings.musicVolume, expected);
    }
});

test('each gate scores once, including after moving gates activate', () => {
    const { PhysicsEngine, StorageManager } = load();
    const game = new PhysicsEngine();
    game.reset(1200, 700);
    for (let i = 0; i < 5000 && game.score < 50; i++) {
        const target = game.pipes.find((p) => p.x + game.pipeWidth > game.bird.x - 16);
        game.bird.y = target.topHeight + target.gap / 2;
        game.bird.vy = 0;
        assert.notEqual(game.update(1200, 700).event, 'crash');
    }
    assert.equal(game.score, 50);
    assert.equal(StorageManager.get().totalPipes, 50);
    assert.equal(game.getDifficultyParams(50).gap, game.minPipeGap);
});

test('idle flight holds the gates, a flap lifts the bird and a collision ends flight', () => {
    const { PhysicsEngine } = load();
    const game = new PhysicsEngine();
    game.reset(320, 700);
    const pipe = game.pipes[0];
    const start = pipe.x;
    game.update(320, 700, false);
    assert.equal(pipe.x, start);
    game.flap();
    const y = game.bird.y;
    game.update(320, 700);
    assert.ok(game.bird.y < y);
    pipe.x = game.bird.x;
    game.bird.y = 50;
    assert.equal(game.update(320, 700).event, 'crash');
    game.reset(320, 700);
    game.bird.y = 699;
    assert.equal(game.update(320, 700).event, 'crash');
});
