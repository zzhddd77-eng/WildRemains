<p align="center"><a href="README.md">简体中文</a>　·　<b>English</b></p>
<h1 align="center">WILD REMAINS</h1>
<p align="center">Pick up a branch on the beach, build a fire before the storm, and follow a trail of journals to a radio high above the bay in this first-person island survival game.</p>

<p align="center"><strong><a href="https://zzhddd77-eng.github.io/WildRemains/">Play in browser</a> · <a href="https://github.com/zzhddd77-eng/WildRemains/releases/download/v0.1.0/WildRemains-v0.1.0-Windows.zip">Download for Windows</a> · <a href="https://github.com/zzhddd77-eng/WildRemains/releases/tag/v0.1.0">v0.1.0 release</a></strong></p>

[![A deer returns to the tree line as the campfire burns outside a coastal cabin. In-game photograph.](screenshots/44-林鹿归来.png)](https://zzhddd77-eng.github.io/WildRemains/demo/#en)

<p align="center">
  <a href="https://zzhddd77-eng.github.io/WildRemains/demo/#en"><b>Watch A Day at White Sail Bay</b></a> · 53.7 seconds of gameplay · Game audio · English and Chinese subtitles
  <br>
  <a href="screenshots/README.md">45 screenshots</a> · <a href="examples/README.md">Three playable camps</a> · <a href="docs/releases/v0.1.0.md">v0.1.0 release notes</a> · <a href="TESTS.md">Test results</a>
</p>

## Start playing

Wild Remains is a single-player game with a **Simplified Chinese interface**. You need a desktop browser with WebGL 2, a keyboard and a mouse. The menu labels below match the game.

- **Play online** — [Open the island](https://zzhddd77-eng.github.io/WildRemains/). Progress stays in this browser. Export your world as JSON before switching to offline play.
- **Player ZIP** — Extract all of `WildRemains-v0.1.0-Windows.zip`. Run `启动游戏.cmd` on Windows or open `dist/index.html` in desktop Edge or Chrome. The game runs offline and needs no account, runtime installer or game engine.
- **Source checkout** — Follow the [local build instructions](#local-build). The repository excludes generated files.
- **Start with a home** — Choose **存档管理** (saves) → **导入存档** (import), then pick a JSON file from `examples/`. Try White Sail Bay for cooking and storage, Pinewind House for a two-storey cabin, or White Stone Farm for crops ready to harvest. Each import creates its own world.

> Use **Esc → 导出当前存档** to export a JSON save before upgrading, moving the folder, changing browsers or clearing site data. The game reads format 1 worlds from the internal 1.0 and 1.0.1 builds.

## Life on the island

<table>
<tr>
<td width="50%"><img alt="A two-storey wooden house with exterior stairs" src="screenshots/17-松风小楼.jpg"><br><b>Build a second floor</b><br>Snap walls and stairs to a foundation. Stow supplies, sleep through the night and check on the fire in the morning.</td>
<td width="50%"><img alt="A fishing float dips on a bend in the river" src="screenshots/22-鱼咬钩.jpg"><br><b>Follow the river</b><br>Reel in when the float dips. Cook the catch back at camp. Water your crops by hand or let the rain do it.</td>
</tr>
<tr>
<td width="50%"><img alt="A diver recovering lost supplies underwater" src="screenshots/23-海底寻物.jpg"><br><b>Survive a bad day</b><br>Keep warm, watch your oxygen and check food for spoilage. Back away from a charging boar. After death, use the marker to recover your gear.</td>
<td width="50%"><img alt="A shipwreck in the shallows" src="screenshots/26-白帆号残骸.jpg"><br><b>Get a signal out</b><br>Search six landmarks for journals and supplies. Repair the relay on North Peak, tune the radio and send a distress call. You can keep playing afterward.</td>
</tr>
</table>

The island has seven weather states, six animal species, 42 items, 28 recipes and 19 structures and facilities. See the [feature list in Chinese](FEATURES.md).

## Your first night

1. Select **创建新世界** (new world), enter a name and use seed **7124**. Click **踏上岛屿** and allow pointer lock. Look down at loose branches and stones and press **E**.
2. Open the pack with **Tab**. Craft a stone axe (石斧) from two branches and two stones. Select it and hold the left mouse button at a tree trunk. Use a pick for ore.
3. Save two more branches and stones for a campfire (篝火). Open construction with **B**, then right-click when the preview turns green. Cook nearby and press **G** to add fuel. Drink fresh water from streams.
4. On level ground, build a foundation, walls and a roof. Leave space for a door. Craft a bed from two wood and three fibre. Sleeping in it sets your respawn point.

**Getting cold?** Get out of the water and press **F** to light a torch. It stays in your off hand when you switch tools. Cold damage stops once your temperature reaches 33°C. Seek cover or a campfire at high altitude or in heavy rain. Diving puts out the flame.

**Facing a wolf or boar?** Check the direction indicator. Retreat, close a door or interrupt the attack with your axe. A struck animal briefly flashes red and recoils. The number next to the axe shows durability. The lower-left message identifies any damage to you.

## Controls

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| WASD · Shift | Move, sprint | Mouse · arrows | Look around |
| Space · C | Jump or surface, crouch or dive | E | Gather, drink, open or interact |
| Left · right click | Use held item, place or interact | 1–9 · wheel | Select hotbar slot |
| Tab | Pack and crafting, right-click to split stacks | B · R | Build, rotate |
| X · G | Manage a structure, add firewood | M · H | Map and journals, toggle hints |
| F · F2 | Torch, save a clean landscape shot | Esc | Cancel preview, back, pause and save |

If pointer lock is blocked, hold the left mouse button and drag to look around. The included Chinese handbook (`玩家手册.html`) has a recipe finder, a materials planner and a local inventory check for a save you select.

## Local build

Use Node.js 24 and pnpm 11.25.0. Clone the repository with Git, or extract the source ZIP and open the folder containing `package.json`.

```sh
git clone https://github.com/zzhddd77-eng/WildRemains.git
cd WildRemains
```

Run these commands in the project folder. Skip the first command if you already have the matching pnpm version. The first install needs access to the npm registry.

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm run dev
```

Open the local URL printed in the terminal. Stop the dev server before running the full build.

```sh
pnpm run verify
pnpm run package:player
```

`verify` runs type checks and logic tests, builds the game, handbook and benchmark charts, validates the package contents and stages the site in `artifacts/pages/`. `package:player` writes a playable ZIP and its SHA-256 checksum to `artifacts/`. To build just the game, use `pnpm run build`. [Browser and endurance tests](TESTS.md) run separately.

## Technology and layout

Three.js and WebGL 2 render the island. Web Audio synthesizes the soundscape. The simulation is written in TypeScript. Vite inlines the game and third-party notice into one HTML file. IndexedDB stores world snapshots alongside a localStorage mirror.

| Location | Contents |
| --- | --- |
| [src/](src/) | Terrain, wildlife, collisions, survival, building, saves, rendering and UI |
| [guide/](guide/) · [examples/](examples/) | Offline handbook, chart templates and format 1 example worlds |
| [tests/](tests/) · [scripts/](scripts/) | Logic checks, browser scenarios and packaging |
| [screenshots/](screenshots/) · [docs/](docs/) | In-game captures, gameplay video, release notes and measurements |
| [Vite configuration](vite.config.js) · [Pages workflow](.github/workflows/pages.yml) | Single-file bundle and an opt-in deployment job |

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Pages deployment and saves](docs/PAGES.md) · [Changelog](CHANGELOG.md)

## Limitations and plans

The game targets desktop keyboard and mouse. Forests, high resolutions and dense settlements may cause slow frames. Reduce view distance and shadows first. There is no cloud save. Clearing site data can remove both local copies.

Priorities include testing lower-end devices and additional browsers, improving recovery on difficult terrain and making save status clearer. See [known issues](KNOWN_ISSUES.md) and the [roadmap](ROADMAP.md).

## Credits

| Role | Credit |
| --- | --- |
| Producer | 赵子涵 |
| AI-assisted development | OpenAI Codex |
| Creative discussion and technical advisor | ChatGPT |

OpenAI Codex assisted with programming, procedural artwork, testing and release documentation. ChatGPT contributed to design discussions and technical advice. The source is public. All rights to original project content are reserved, with no project-level open-source license. See [licensing and asset provenance](docs/LICENSING.md) and the [Three.js notice](THIRD_PARTY_NOTICES.txt).
