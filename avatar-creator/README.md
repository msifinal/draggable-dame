# Dame avatar creator

A reusable avatar creator module. It builds a cartoon avatar from geometric
parts and gives the user a Customize panel to change the hair, face, body
pieces, colours and size. No dependencies.

The module works as an ES module in a browser, in a bundler, or in Node.
`createAvatarCreator` needs a browser DOM. The data helpers (`isFullLook`,
`normalizeAvatar`, `avatarColours`, `AVATAR_PRESETS`, `AVATAR_GROUPS`,
`AVATAR_STYLES`, `AVATAR_SLIDERS`) also work in Node.

There are no hidden defaults. Every option is required, and the starting look
must be a preset name or a full look. Pass `null` for an option you do not
use. Bad options throw a `TypeError` with a clear message.

## Use it

```html
<div id="avatar" style="width: 320px; min-height: 480px"></div>
<script type="module">
  import { createAvatarCreator } from "./avatar-creator.js";

  const avatar = createAvatarCreator(document.getElementById("avatar"), {
    preset: "dame",                 // custom, dame, pixie or val
    state: null,                    // partial look on top of preset, or null
    storageKey: "myApp.avatar",     // null = do not save
    panel: true,                    // false = no Customize button or panel
    panelOpen: false,
    uiVisible: true,
    svgRoot: null,
    varsTarget: null,               // null = colours stay on the avatar
    label: "Your avatar",
    onChange(state) {
      console.log(state);
    },
    onPanelToggle: null,
  });
</script>
```

The module adds its own styles once per page and keeps the palette colours
inside the avatar, so several avatars can live on one page.

Open `demo.html` for a working example with two avatars.

## Install from GitHub

Each release tag `vX.Y.Z` on
[msifinal/draggable-dame](https://github.com/msifinal/draggable-dame) has a
packed tarball attached:

```sh
npm install https://github.com/msifinal/draggable-dame/releases/download/v1.0.0/dame-avatar-creator-1.0.0.tgz
```

In a browser you can also import the module file straight from the tag:

```js
import { createAvatarCreator } from "https://cdn.jsdelivr.net/gh/msifinal/draggable-dame@v1.0.0/avatar-creator/avatar-creator.js";
```

## Options

All options are required.

| Option | Value | Meaning |
| --- | --- | --- |
| `preset` | preset name or `null` | Starting look: `custom`, `dame`, `pixie` or `val`. |
| `state` | object or `null` | Partial look applied on top of `preset`. When `preset` is `null`, `state` must be a full look. |
| `storageKey` | string or `null` | `localStorage` key that saves and loads the look. `null` turns saving off. |
| `panel` | boolean | `true` builds the Customize button and panel. `false` builds none. |
| `panelOpen` | boolean | `true` opens the panel at the start. Must be `false` when `panel` is `false`. |
| `uiVisible` | boolean | `false` starts with the Customize button hidden. Must be `false` when `panel` is `false`. |
| `svgRoot` | `<svg>` or `null` | Existing `<svg>` to put the artwork `<g>` into. Use it when a host moves the parts itself, as the Draggable Dame game does. |
| `varsTarget` | element or `null` | Element that gets the palette CSS variables. `null` keeps them on the avatar's own root. Pass `document.documentElement` to share the colours with the page. |
| `label` | string or `null` | `aria-label` for the standalone `<svg>`. Must be `null` when `svgRoot` is given. |
| `onChange` | function or `null` | Called as `onChange(state, avatar)` after every change. |
| `onPanelToggle` | function or `null` | Called as `onPanelToggle(open, avatar)` when the panel opens or closes. |

## Controller

| Method | Meaning |
| --- | --- |
| `getState()` | A copy of the current look. |
| `setState(patch)` | Change only the fields you pass. Pass `{ preset: "pixie" }` to load a preset. Changing any field other than `preset` turns a preset look into `"custom"`. |
| `applyPreset(name)` | Load a full preset: `custom`, `dame`, `pixie` or `val`. |
| `reset()` | Load the `custom` preset look. |
| `setPanelOpen(open)` | Open or close the panel. |
| `isPanelOpen()` | True while the panel is open. |
| `setUiVisible(visible)` | Show or hide the Customize button. Hiding also closes the panel. |
| `getArtwork()` | The `<g>` element that holds the avatar parts. |
| `destroy()` | Remove the avatar and the UI it created. |

## Look fields

`preset` (`custom`, `dame`, `pixie`, `val`), `hairStyle` (`bob`, `bow`,
`short`, `pony`, `puff`, `puffback`), `faceStyle` (`happy`, `sleepy`, `grin`),
`torso`, `chest`, `hips` (each `dame`, `pixie` or `val`), `arms` (`sleeve`,
`muscle`, `thin`), `legs` (`long`, `boots`, `cones`), palette indexes
`hairColor` (0-9), `top` (0-8), `pants` (0-9), `skin` (0-6), sliders `width`
(80-120), `head` (85-115), `legLen` (85-120).

## Data helpers

```js
import {
  AVATAR_PRESETS,
  normalizeAvatar,
  avatarColours,
  isFullLook,
} from "./avatar-creator.js";

const look = normalizeAvatar(userLook, AVATAR_PRESETS.custom); // bad fields fall back to the base you pass
const ok = isFullLook(look);                                   // true
const colours = avatarColours(look);                           // { "--c-hair-0": "#ffe38a", ... }
```

`normalizeAvatar(input, base)` and `avatarColours(look)` need a full, valid
look (or base). They throw a `TypeError` when one is missing or incomplete.

## Artwork for hosts

The artwork is one `<g>` with one `<g class="body" data-body="PART">` group
per part (`torso`, `head`, `hairBack`, `chestL`, `chestR`, `sleeveL`,
`sleeveR`, `handL`, `handR`, `hipL`, `hipR`, `legL`, `legR`). Design space is
520 x 840 units. Piece styles are variant groups (`[data-v]`) and the size
sliders move the `.fit` wrappers. Gradient ids are prefixed per instance.

## License

MIT. See `LICENSE`.
