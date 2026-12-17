<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" alt="Nightfall Blades · 斩夜行" width="480" />
</picture>

**Pixel-art wuxia · Solo or local co-op · Offline in one HTML file**

[简体中文](README.md) · [**English**](README_EN.md)

[**Play online ↗**](https://nightfall.linzai.org/)

<img src="docs/home-en.jpg" alt="Nightfall Blades Key Art" width="100%" />

</div>

> A hundred families vanish from Qinglan Village overnight. A temple bell rings for the first time in a century. Chiyan and Canglei follow a red thread to the bell and hear a girl calling from inside.

**Nightfall Blades** is a side-scrolling martial arts brawler. Play solo or share one keyboard with a friend. Two gamepads work too, as does a keyboard and gamepad together.

## Co-op ultimate · Thunder & Fire

Chiyan sweeps his blade up from the ground as Canglei dives from above. With both rage meters full, trigger your ultimates within **0.45 seconds** of each other to make the blades meet.

<p align="center">
  <img src="docs/showcase/fusion.gif" alt="Fusion Ultimate: Thunder & Fire" width="90%" />
  <br />
  <sub>Try it in Training (演武训练). Press <code>J</code> to join, then time <code>Y</code> and <code>O</code> together.</sub>

</p>

| Chiyan · **Pillars of Fire** | Canglei · **Lightning Storm** |
| :---: | :---: |
| <img src="docs/showcase/fire.gif" alt="Pillars of Fire" width="100%" /> | <img src="docs/showcase/thunder.gif" alt="Lightning Storm" width="100%" /> |

---

## Chapter 1 · Moonlit Return

Fight through **5 stages, 25 areas and 5 bosses**, from the bamboo grove to the altar.

![Developer level select showing all 25 areas and 5 bosses in Chapter 1](docs/level-select-en.jpg)

*The screenshot shows Stage Select in the developer build. In the player build, choose a starting stage on the character selection screen.*

| Stage | Locale | Boss |
| :---: | :---: | :--- |
| Act I | Bamboo Grove (竹林) | **Ghost General** (镇山鬼将) |
| Act II | Ruined Temple (古寺) | **Fallen Abbot** (堕魔方丈) |
| Act III | Snow Peak (雪山) | **Frost Maiden** (凝霜雪姬) |
| Act IV | Molten Citadel (熔城) | **Magma Bull** (熔岩牛魔) |
| Act V | Altar (祭坛) | **Eclipse Demon** (蚀月天魔) |

Share experience and coins, but choose your own techniques at each level. Of the **14 techniques**, six are shared and four are unique to each hero. Try **Endless Challenge** (无尽挑战) to see how many waves you can survive.

On Normal, stand next to a fallen partner and hold Block for **2 seconds**. Each player can be revived once per area.

## Saves and moving devices

Adventure mode saves automatically when you reach a new area. Near the start of an area, you can also choose **Save at Lantern** at the travelling merchant. Solo and co-op each have a separate save slot.

**Upgrading from a version without export**? Close the game, keep a copy of the old HTML, and replace it with the new file at the same path and filename. Open it in the same browser profile and check the journal. The game automatically converts compatible saves it can find. If a slot looks empty, check the path and browser profile before starting a new run. A copy of the HTML alone does not back up your saves.

Open **Journal & Saves → Manage Saves** from the main menu. Before updating, moving the offline file or switching browsers, export `Nightfall-Blades-Save.json`. Import it in the new game and check the team, area and level before confirming. The file contains the latest lantern saves, badges and records. Badges are combined and the best records kept.

You can preview and restore the last three previous saves per team in the current browser. Clearing browser data may erase both current saves and backups, so keep your exported file somewhere safe. Device settings and backup history stay on the original device.

## Controls

To join mid-run, press Light Attack on the unused side of the keyboard or Start on a gamepad.

| Action | Left | Right | Gamepad |
| --- | --- | --- | --- |
| Move | WASD | Arrows | Left stick / D-pad |
| Light attack | F | J | X |
| Heavy attack | G | K | Y |
| Jump | Space | L | A |
| Dodge | H | ; | B |
| Block / Revive | R | U | LB |
| Elemental skill | T | I | RB |
| Ultimate | Y | O | RT |
| Pause | Esc | Esc | Start |

## Quick Start & Standalone Build

With Node.js 22.12 or later installed, run these commands from the project root and open the local URL printed in your terminal.

```bash
npm ci
npm run dev
```

### Offline Single-File Build

```bash
npm run build
```

The build compresses images losslessly. If FFmpeg is available, it also converts WAV sound effects to lossless FLAC. Otherwise it keeps the original WAV files.

### Player and Developer Builds

`npm run build` creates two standalone HTML files. Both run offline in **desktop Chrome**. **To share the game with a friend, send just `dist/Nightfall-Blades.html`.**

Both builds include Solo Adventure, Local Co-op, Endless Challenge, Training, and Chinese and English menus and dialogue. PixelFX stays on in both builds.

| Feature | Player build | Developer build |
| --- | --- | --- |
| Output file | `dist/Nightfall-Blades.html` | `output/Nightfall-Blades-DEV.html` |
| Launch screen | Main menu | Stage Select, with an option to return to the main menu |
| Starting point | Start at the beginning of any stage | Also jump to any intro, any of the 25 areas, or any of the 5 boss fights |
| Invincibility and unlimited skills | Training only | Also available during adventure testing |
| Debugging and recording | No Demo Tools | Spawn enemies, add or remove techniques, move the camera freely, change speed, step through frames, hide the HUD, or show FPS |
| Combat feedback | Default effects | Toggle hit stop, screen shake, combat particles, dynamic lighting, layered audio, and controller vibration individually |
| Saves and records | Regular adventures can save progress, earn achievements, and set records | Test runs started from Stage Select leave saves, achievements, and records untouched |

**Developer shortcuts**　Press `0` for Stage Select or `Tab` during combat for Demo Tools. Use `1` to toggle the HUD, `3` for slow motion, `4` to spawn enemies, `5` to freeze or resume, and `6` to advance one frame. During test runs, use `[` and `]` to switch areas or `Backspace` to retry.

When running `npm run dev` locally, append `?dev=1` to the URL to open Stage Select. For public hosting, deploy only `dist/`. Both the production website and the standalone player build ignore this parameter.

For architecture notes, project layout, and development guidelines, see [DEVELOPMENT.md](DEVELOPMENT.md) *(in Simplified Chinese)*.

---

## Licenses and privacy

- **Original code**, including the audio generation scripts, is available under [MIT](LICENSE).
- **Original artwork and story** use [CC BY-NC 4.0](ASSETS.md). Credit the creator and identify changes.
- **Original music and synthesized effects** may travel with the game and its noncommercial adaptations. Standalone use requires permission. Use the **logos** only to identify the original project. See the [asset terms](ASSETS.md).
- **Third-party code, fonts and recordings** retain [their own licenses](public/THIRD_PARTY_NOTICES.txt). Keep the notices when sharing. Choose **Settings → Download Licenses** in the game to get the full text.

The game needs no account and stores progress and preferences locally. See [Local data in Nightfall Blades](PRIVACY.md).
