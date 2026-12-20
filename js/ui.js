const $ = (selector) => document.querySelector(selector);
const icon = (name) => '<i aria-hidden="true">' + name + '</i>';
const action = (id, label, symbol, primary = false) =>
    '<button data-action="' +
    id +
    '" class="' +
    (primary ? 'gold' : 'secondary') +
    '">' +
    icon(symbol) +
    label +
    '</button>';
const row = (name, value) =>
    '<div class="row">' + name + '<strong>' + Number(value).toLocaleString() + '</strong></div>';

class Interface {
    constructor(game) {
        this.game = game;
        this.panel = $('dialog');
        this.content = $('#content');
        this.data = StorageManager.get();
        this.settings = this.data.settings;
        $('#play').onclick = () => game.ready();
        $('#best').onclick = () => this.show('stats');
        $('#settings').onclick = () => this.show('settings');
        $('#pause').onclick = () => game.pause();
        $('#previous').onclick = () => game.cycle(-1);
        $('#next').onclick = () => game.cycle(1);
        $('#mute').onclick = () => this.mute();
        $('#close').onclick = () => this.back();
        this.panel.oncancel = (e) => {
            e.preventDefault();
            this.back();
        };
        this.panel.onclick = (e) => {
            if (e.target === this.panel) {
                const rect = this.panel.getBoundingClientRect();
                if (
                    e.clientX < rect.left ||
                    e.clientX > rect.right ||
                    e.clientY < rect.top ||
                    e.clientY > rect.bottom
                )
                    this.back();
            }
        };
        this.content.onclick = (e) => {
            const button = e.target.closest('button');
            if (!button) return;
            const { index, action } = button.dataset;
            if (index !== undefined) {
                game.choose(this.active, Number(index));
                this.close();
            } else this.perform(action);
        };
        this.content.oninput = (e) => {
            const input = e.target;
            const value =
                input.type === 'checkbox'
                    ? input.checked
                    : input.type === 'range'
                      ? Number(input.value)
                      : input.value;
            StorageManager.updateSettings({ [input.name]: value });
            if (this.settings.masterSound) AudioManager.ensureContext();
            if (input.name === 'ambientMusic') {
                this.content.querySelector('[name=musicVolume]').disabled = !value;
            }
            this.sync();
        };
        document.querySelectorAll('[data-panel]').forEach((button) => {
            button.onclick = () => this.show(button.dataset.panel);
        });
        document.addEventListener(
            'click',
            (e) => {
                if (e.target.closest('button') && this.settings.masterSound) AudioManager.playClick();
            },
            true
        );
        $('#fullscreen').hidden = !document.fullscreenEnabled;
        $('#fullscreen').onclick = async () => {
            try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
            } catch {
                this.toast('Fullscreen is unavailable');
            }
        };
        document.onfullscreenchange = () => {
            this.setIcon(
                'fullscreen',
                document.fullscreenElement ? 'fullscreen_exit' : 'fullscreen',
                document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
            );
        };
    }

    setIcon(id, symbol, label) {
        const button = $('#' + id);
        button.innerHTML = icon(symbol);
        button.title = label;
        button.setAttribute('aria-label', label);
    }

    sync() {
        const s = this.settings;
        this.setIcon(
            'mute',
            s.masterSound ? 'volume_up' : 'volume_off',
            s.masterSound ? 'Mute audio (M)' : 'Enable audio (M)'
        );
        $('#record').textContent = this.data.highScore;
        $('#selected').textContent = this.game.bird.name;
        document.body.classList.toggle('reduced', s.reducedMotion);
        this.game.particles.setDensity(s.particleDensity);
        this.game.weather();
        AudioManager.applySettings();
    }

    mute() {
        StorageManager.updateSettings({ masterSound: !this.settings.masterSound });
        if (this.settings.masterSound) AudioManager.ensureContext();
        this.sync();
    }

    close() {
        this.active = null;
        this.panel.close();
        document.activeElement.blur();
    }

    back() {
        if (this.active === 'reset') return this.show('stats');
        if (this.active === 'pause') return this.game.resume();
        if (this.active === 'over') return this.game.home();
        if (this.game.state === 'paused') return this.show('pause');
        this.close();
    }

    perform(id) {
        switch (id) {
            case 'resume':
                return this.game.resume();
            case 'home':
                return this.game.home();
            case 'restart':
                return this.game.ready();
            case 'share':
                return this.share();
            case 'confirm':
                StorageManager.resetStats();
                this.sync();
                return this.show('stats');
            default:
                this.show(id);
        }
    }

    async share() {
        const text = 'I scored ' + this.game.physics.score + ' in Flappy Wyzuk! https://flpybrd.netlify.app/';
        try {
            if (navigator.share) return await navigator.share({ title: 'Flappy Wyzuk', text });
            await navigator.clipboard.writeText(text);
            $('[data-action=share]').textContent = 'Score copied';
        } catch (error) {
            if (error.name !== 'AbortError' && this.active === 'over') {
                $('[data-action=share]').outerHTML =
                    '<input readonly aria-label="Copy score" value="' + text + '">';
                this.content.querySelector('input').select();
            }
        }
    }

    toast(msg) {
        $('#toast').textContent = msg;
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => ($('#toast').textContent = ''), 1800);
    }

    choices(isBird) {
        return (isBird ? birds : worlds)
            .map((item, i) => {
                const selected = item === (isBird ? this.game.bird : this.game.world);
                const file = isBird ? 'birds/' + i : 'worlds/' + item.id;
                return (
                    '<button class="choice ' +
                    (isBird ? '' : 'scene') +
                    '" aria-pressed="' +
                    selected +
                    '" data-index="' +
                    i +
                    '">' +
                    '<img src="assets/' +
                    file +
                    '.webp" alt="">' +
                    item.name +
                    (selected ? icon('check') : '') +
                    '</button>'
                );
            })
            .join('');
    }

    preferences() {
        const s = this.settings;
        const toggle = (key, label) =>
            '<label class="row">' +
            label +
            '<input type="checkbox" role="switch" name="' +
            key +
            '" ' +
            (s[key] ? 'checked' : '') +
            '></label>';
        const options = ['low', 'medium', 'high', 'ultra'].map(
            (level) =>
                '<option value="' +
                level +
                '" ' +
                (s.particleDensity === level ? 'selected' : '') +
                '>' +
                level[0].toUpperCase() +
                level.slice(1) +
                '</option>'
        );
        return (
            toggle('masterSound', 'Sound') +
            '<label class="row">Effects volume<input type="range" min="0" max="100" name="sfxVolume" value="' +
            Number(s.sfxVolume) +
            '"></label>' +
            toggle('ambientMusic', 'Music') +
            '<label class="row">Music volume<input type="range" min="0" max="100" name="musicVolume" value="' +
            Number(s.musicVolume) +
            '"' +
            (s.ambientMusic ? '' : ' disabled') +
            '></label>' +
            toggle('screenShake', 'Camera shake') +
            toggle('reducedMotion', 'Reduce motion') +
            '<label class="row">Particles<select name="particleDensity">' +
            options.join('') +
            '</select></label>'
        );
    }

    show(id) {
        const { highScore, totalGames, totalFlaps, totalPipes } = this.data;
        const score = this.game.physics.score;
        const home = action('home', 'Main menu', 'home');
        const pages = {
            birds: ['Choose a bird', () => this.choices(true)],
            worlds: ['Choose a world', () => this.choices(false)],
            stats: [
                'Flight stats',
                () =>
                    row('Best score', highScore) +
                    row('Flights', totalGames) +
                    row('Flaps', totalFlaps) +
                    row('Gates cleared', totalPipes) +
                    action('reset', 'Reset records', 'restart_alt'),
            ],
            reset: [
                'Reset records?',
                () =>
                    '<p>This clears your best score and flight stats on this device. Your bird, world and settings stay saved.</p>' +
                    action('stats', 'Keep records', 'arrow_back', true) +
                    action('confirm', 'Clear records', 'restart_alt'),
            ],
            settings: ['Settings', () => this.preferences()],
            guide: [
                'How to play',
                () =>
                    '<p class="guide">' +
                    icon('touch_app') +
                    'Tap, click, or press Space, W or ↑ to flap. Let go to dive.</p>' +
                    '<p class="guide">' +
                    icon('star') +
                    'Fly between the gates for one point each. Avoid the rims and the bottom of the screen.</p>' +
                    '<p class="guide">' +
                    icon('pause') +
                    'Press P or Esc to pause. Press M to toggle sound.</p>' +
                    '<footer>Made by <a href="https://github.com/wyzuk" target="_blank" rel="noopener">Wyzuk</a> · ' +
                    '<a href="https://github.com/wyzuk/flappy" target="_blank" rel="noopener">View on GitHub</a></footer>',
            ],
            pause: [
                'Paused',
                () =>
                    row('Score', score) +
                    action('resume', 'Resume', 'play_arrow', true) +
                    action('restart', 'Restart', 'refresh') +
                    action('settings', 'Settings', 'settings') +
                    home,
            ],
            over: [
                this.game.newBest ? 'New best!' : 'Game over',
                () =>
                    row('Score', score) +
                    row('Best', highScore) +
                    action('restart', 'Play again', 'refresh', true) +
                    action('share', 'Share score', 'share') +
                    home,
            ],
        };
        this.active = id;
        this.panel.classList.toggle('wide', id === 'birds' || id === 'worlds');
        $('#panel-title').textContent = pages[id][0];
        this.content.innerHTML = pages[id][1]();
        if (!this.panel.open) this.panel.showModal();
        this.panel.scrollTop = 0;
        (this.content.querySelector('.gold') || $('#close')).focus({ preventScroll: true });
    }
}
