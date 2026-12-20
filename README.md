# Flappy Wyzuk

[Play online](https://flpybrd.netlify.app/) · [Source](https://github.com/wyzuk/flappy) · [Wyzuk](https://github.com/wyzuk)

![Flappy Wyzuk’s sunny sky menu](assets/preview.webp)

Choose one of 12 aviators and 11 worlds. Fly through the bronze-rimmed gates for one point each. The gaps narrow as the flight speeds up, and the gates start moving at 15 points.

## Controls

| Action | Control |
| --- | --- |
| Choose an aviator | Menu arrows, Left / Right, or Birds |
| Start | Play or Space |
| Flap | Tap, click, Space, W, or Up |
| Pause and resume | Pause button, P, or Escape |
| Toggle audio | Speaker button or M |

The original soundtrack, **Cloudskip**, starts after you interact with the game. The first flap brings in the drums, and pausing softens the mix. Adjust music and effects volume separately in Settings.

Settings also include particle density, camera shake and reduced motion. Scores, flight statistics, settings and selections stay in the current browser under the original `wyzuk_flappy_data_v1` storage key.

## Local play and development

Open `index.html` directly or serve the repository root with a static web server. No build step is required. Run `node --test` to exercise the physics and save compatibility checks.

- `js/game.js` runs the state machine and fixed 60 Hz simulation. Flight uses a 700-unit logical height so gravity stays consistent across screens.
- `js/birds.js` builds the aviator from animated meshes. `js/renderer.js` handles WebGL 2 rendering and the Canvas fallback, which uses still renders of the same models.
- `js/backgrounds.js` and `js/particles.js` layer clouds, flocks, weather and other effects over illustrated panoramas. The [artwork notes](assets/artwork.md) document the title and scenery.
- `js/music.js` contains the 32-bar score and instruments. `js/audio.js` mixes them with the game effects using Web Audio.
- `js/catalog.js` maps the saved bird and world IDs to their palettes and effects. `js/ui.js` controls the menus, keyboard shortcuts and dialogs.

## Credits and licenses

Created by [Wyzuk](https://github.com/wyzuk). Game code is distributed under the [MIT License](LICENSE).

The game bundles [Three.js r180](assets/vendor/three-LICENSE.txt), a subset of Google’s [Material Symbols Rounded](assets/fonts/symbols-LICENSE.txt), [Nunito](assets/fonts/nunito-LICENSE.txt) and [Lilita One](assets/fonts/lilita-LICENSE.txt). These assets load locally.
