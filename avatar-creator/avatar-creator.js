/*
 * Dame avatar creator
 * -------------------
 * A reusable, dependency-free module that builds a cartoon avatar from
 * geometric parts and lets a person change its look with a Customize panel.
 *
 * Browser (ES module):
 *   import { createAvatarCreator } from "./avatar-creator.js";
 *   const avatar = createAvatarCreator(document.querySelector("#avatar"), {
 *     preset: "dame",              // start from: custom, dame, pixie or val
 *     state: null,                 // optional partial look on top of preset
 *     storageKey: "myApp.avatar",  // null = do not save
 *     panel: true,                 // false = no Customize button or panel
 *     panelOpen: false,
 *     uiVisible: true,
 *     svgRoot: null,
 *     varsTarget: null,            // null = keep the colours on the avatar
 *     label: "Your avatar",
 *     onChange: null,              // function(state, controller) or null
 *     onPanelToggle: null,         // function(open, controller) or null
 *   });
 *
 * There are no hidden defaults. Every option is required, and the starting
 * look must be a preset name or a full look in state.
 *
 * Node (data helpers only, no DOM is touched at import time):
 *   import { normalizeAvatar, avatarColours, AVATAR_PRESETS } from "./avatar-creator.js";
 *
 * The artwork is inserted as one <g> whose parts are <g class="body" data-body="...">
 * groups, so a host can animate the parts (the Draggable Dame game runs its
 * spring physics on them). createAvatarCreator needs a browser DOM; every
 * other export works anywhere.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const STYLE_ID = "dame-avatar-styles";

/* ------------------------------------------------------------------ *
 * Palettes. Each group is a list of palettes; a palette sets the CSS
 * variables that the artwork gradients read. names label the choices.
 * ------------------------------------------------------------------ */
export const AVATAR_GROUPS = {
  hairColor: {
    label: "Hair color",
    vars: ["--c-hair-0", "--c-hair-1", "--c-hair-2", "--c-hair-shine"],
    names: ["Auburn", "Black", "Blonde", "Pink", "Blue", "Green", "Red", "Silver", "Purple", "Dark brown"],
    palettes: [
      ["#7e3d32", "#632b24", "#491d18", "#9b5141"], // auburn
      ["#4a4d55", "#26282e", "#111216", "#6a6e7a"], // black
      ["#ffe38a", "#e6bb52", "#b0822a", "#fff3c4"], // blonde
      ["#ffa9d8", "#e96bb0", "#b04284", "#ffd0ec"], // pink
      ["#7fc4ef", "#3f7fc0", "#234f86", "#b5e0fb"], // blue
      ["#7fd08a", "#3e9a56", "#216238", "#b6ecc0"], // green
      ["#ff7a5c", "#d8402e", "#92221b", "#ffb199"], // red
      ["#ffffff", "#dfe3e8", "#9aa1ad", "#ffffff"], // silver
      ["#b58cf0", "#7c4fc4", "#4c2b85", "#d7c0fa"], // purple
      ["#4e3a34", "#33241f", "#1e1512", "#806458"], // dark brown
    ],
  },
  top: {
    label: "Top",
    vars: ["--c-top-0", "--c-top-1", "--c-top-2", "--c-top-3"],
    names: ["Red", "Teal", "Yellow", "Purple", "Lime", "Orange", "White", "Black", "Aqua"],
    palettes: [
      ["#ff8a7a", "#e2503f", "#b3362a", "#7c211a"], // red
      ["#7ab6cf", "#4a8ca8", "#356f88", "#234b5f"], // teal
      ["#ffe98a", "#f3c62f", "#c99a1a", "#8f6a0d"], // yellow
      ["#c9a6f5", "#8d5fd3", "#673fa8", "#422771"], // purple
      ["#b9e87a", "#7fbf3f", "#5a9128", "#3b6217"], // lime
      ["#ffb36b", "#f0862f", "#c2601a", "#823f0d"], // orange
      ["#ffffff", "#e3e6e0", "#b9bfba", "#8a938e"], // white
      ["#5c6068", "#383c43", "#22252a", "#111316"], // black
      ["#8fd6de", "#3fa6b8", "#2a7a8c", "#174b58"], // aqua
    ],
  },
  pants: {
    label: "Pants",
    vars: ["--c-pants-0", "--c-pants-1", "--c-pants-2", "--c-pants-3"],
    names: ["Navy", "Charcoal", "Olive", "Brown", "Purple", "Red", "Green", "White", "Denim", "Yellow"],
    palettes: [
      ["#4a5d8f", "#2f3f6a", "#1f2b4a", "#131b30"], // navy
      ["#5d5e60", "#3f4042", "#2c2d2e", "#1f2021"], // charcoal
      ["#8a8f56", "#63683b", "#454a28", "#2c3019"], // olive
      ["#9a7350", "#74522f", "#52381f", "#332312"], // brown
      ["#8a6fb5", "#5f4787", "#412f5e", "#291c3d"], // purple
      ["#a34a44", "#7c2f2b", "#57201d", "#371311"], // red
      ["#5c9a6a", "#3d7350", "#2a5339", "#183523"], // green
      ["#f2f3ee", "#d3d6cf", "#a9aea7", "#7d837d"], // white
      ["#6f8fa8", "#45657f", "#2c4559", "#182937"], // denim
      ["#fff38a", "#f0c824", "#d4a413", "#a87d0b"], // yellow
    ],
  },
  skin: {
    label: "Skin",
    vars: ["--c-skin-0", "--c-skin-1", "--c-skin-2"],
    names: ["Light peach", "Cream", "Tan", "Brown", "Deep brown", "Green", "Blue"],
    palettes: [
      ["#fff1e0", "#f8d9bd", "#d3a887"], // light peach
      ["#fffee6", "#fbf6d7", "#dcd5af"], // cream
      ["#ffe3c2", "#efc193", "#bf8a5f"], // tan
      ["#e8b98f", "#c98e5f", "#8f5c3a"], // brown
      ["#b9805a", "#8f5a3c", "#5e3824"], // deep brown
      ["#cfe9d2", "#9fd0a8", "#5f9a70"], // green
      ["#c9d6f5", "#93a7e0", "#5a6fb0"], // blue
    ],
  },
};

/* ------------------------------------------------------------------ *
 * Look: presets, styles and size limits.
 * There is no hidden default look. A caller passes a preset name or a full
 * look.
 * ------------------------------------------------------------------ */
// Torso, chest and hips each pick their own shape by its source puppet:
// dame, pixie or val.
export const AVATAR_STYLES = {
  hairStyle: ["bob", "bow", "short", "pony", "puff", "puffback"],
  faceStyle: ["happy", "sleepy", "grin"],
  torso: ["dame", "pixie", "val"],
  chest: ["dame", "pixie", "val"],
  hips: ["dame", "pixie", "val"],
  arms: ["sleeve", "muscle", "thin"],
  legs: ["long", "boots", "cones"],
};

// Named looks. custom is the neutral look (light peach skin, blonde bob,
// happy face, Dame torso, chest and hips, red top, long sleeves, navy pants,
// long legs, all sizes at 100). dame, pixie and val rebuild the three
// existing puppets. Index names: skin 1 = cream; hair 0 = auburn, 3 = pink,
// 9 = dark brown; top 0 = red, 1 = teal, 6 = white; pants 1 = charcoal,
// 2 = olive, 9 = yellow.
export const AVATAR_PRESETS = {
  custom: { preset: "custom", hairStyle: "bob", hairColor: 2, faceStyle: "happy", skin: 0, torso: "dame", chest: "dame", hips: "dame", top: 0, arms: "sleeve", pants: 0, legs: "long", width: 100, head: 100, legLen: 100 },
  dame: { preset: "dame", hairStyle: "bow", hairColor: 0, faceStyle: "happy", skin: 1, torso: "dame", chest: "dame", hips: "dame", top: 1, arms: "sleeve", pants: 1, legs: "long", width: 100, head: 100, legLen: 100 },
  pixie: { preset: "pixie", hairStyle: "puffback", hairColor: 3, faceStyle: "sleepy", skin: 1, torso: "pixie", chest: "pixie", hips: "pixie", top: 0, arms: "thin", pants: 9, legs: "cones", width: 100, head: 100, legLen: 100 },
  val: { preset: "val", hairStyle: "pony", hairColor: 9, faceStyle: "grin", skin: 1, torso: "val", chest: "val", hips: "val", top: 6, arms: "muscle", pants: 2, legs: "boots", width: 100, head: 100, legLen: 100 },
};

// Size sliders: [min, max, step].
export const AVATAR_SLIDERS = {
  width: [80, 120, 2],
  head: [85, 115, 1],
  legLen: [85, 120, 1],
};

// Select rows in panel order: [key, label, names].
const SELECT_FIELDS = {
  preset: { label: "Start from", names: { custom: "Custom", dame: "Dame", pixie: "Pixie", val: "Val" } },
  hairStyle: { label: "Hair", names: { bob: "Bob", bow: "Bob + bow", short: "Short", pony: "Ponytail", puff: "Puff", puffback: "Puff + back" } },
  faceStyle: { label: "Face", names: { happy: "Happy", sleepy: "Sleepy", grin: "Grin" } },
  torso: { label: "Torso", names: { dame: "Oval", pixie: "Crop", val: "Tank" } },
  chest: { label: "Chest", names: { dame: "Round", pixie: "None", val: "Small" } },
  arms: { label: "Arms", names: { sleeve: "Long sleeves", muscle: "Bare arms", thin: "Thin arms" } },
  hips: { label: "Hips", names: { dame: "Oval", pixie: "Egg", val: "Sturdy" } },
  legs: { label: "Legs", names: { long: "Long", boots: "Boots", cones: "Cones" } },
};

const RANGE_LABELS = { width: "Width", head: "Head size", legLen: "Leg length" };

// Panel rows top to bottom.
const PANEL_ORDER = [
  "preset", "hairStyle", "hairColor", "faceStyle", "skin", "torso", "top",
  "chest", "arms", "hips", "pants", "legs", "width", "head", "legLen",
];

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/* ------------------------------------------------------------------ *
 * Pure data helpers. These also work in Node.
 * ------------------------------------------------------------------ */

// True when look holds every field with a valid value.
export function isFullLook(look) {
  if (!look || typeof look !== "object") return false;
  if (typeof look.preset !== "string" || !Object.hasOwn(AVATAR_PRESETS, look.preset)) return false;
  for (const [group, def] of Object.entries(AVATAR_GROUPS)) {
    if (!Number.isInteger(look[group]) || look[group] < 0 || look[group] >= def.palettes.length) return false;
  }
  for (const [key, list] of Object.entries(AVATAR_STYLES)) {
    if (!list.includes(look[key])) return false;
  }
  for (const [key, range] of Object.entries(AVATAR_SLIDERS)) {
    const v = look[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < range[0] || v > range[1]) return false;
  }
  return true;
}

// Return a full, valid look built on base, keeping only good fields from input.
// base is required: there is no built-in starting look.
export function normalizeAvatar(input, base) {
  if (!isFullLook(base)) throw new TypeError("normalizeAvatar needs a full, valid look as its base.");
  const out = { ...base };
  if (!input || typeof input !== "object") return out;
  for (const [group, def] of Object.entries(AVATAR_GROUPS)) {
    const i = Number(input[group]);
    if (Number.isInteger(i) && i >= 0 && i < def.palettes.length) out[group] = i;
  }
  for (const [key, list] of Object.entries(AVATAR_STYLES)) {
    if (list.includes(input[key])) out[key] = input[key];
  }
  if (typeof input.preset === "string" && Object.hasOwn(AVATAR_PRESETS, input.preset)) out.preset = input.preset;
  for (const [key, range] of Object.entries(AVATAR_SLIDERS)) {
    const v = Number(input[key]);
    if (Number.isFinite(v)) out[key] = clamp(Math.round(v), range[0], range[1]);
  }
  return out;
}

// CSS variable values for a full look, e.g. { "--c-hair-0": "#ffe38a", ... }.
export function avatarColours(look) {
  if (!isFullLook(look)) throw new TypeError("avatarColours needs a full, valid look.");
  const vars = {};
  for (const [group, def] of Object.entries(AVATAR_GROUPS)) {
    const palette = def.palettes[look[group]];
    def.vars.forEach((name, i) => {
      vars[name] = palette[i];
    });
  }
  return vars;
}

/* ------------------------------------------------------------------ *
 * Artwork. The gradients read the CSS variables and the piece styles are
 * variant groups ([data-v]) that the panel swaps. Each part has a .fit
 * wrapper that carries the size sliders. The defs and parts are filled in
 * from the game's custom puppet artwork below.
 * ------------------------------------------------------------------ */
const ART_DEFS = `
        <!-- Custom puppet gradients: the stop colours are CSS variables set by
             game.js, so one colour change repaints the whole piece group. -->
        <radialGradient id="cSkin" cx="34%" cy="24%" r="88%">
          <stop offset="0" style="stop-color: var(--c-skin-0)"/>
          <stop offset=".55" style="stop-color: var(--c-skin-1)"/>
          <stop offset="1" style="stop-color: var(--c-skin-2)"/>
        </radialGradient>
        <linearGradient id="cHair" x1="180" y1="62" x2="308" y2="220" gradientUnits="userSpaceOnUse">
          <stop offset="0" style="stop-color: var(--c-hair-0)"/>
          <stop offset=".46" style="stop-color: var(--c-hair-1)"/>
          <stop offset="1" style="stop-color: var(--c-hair-2)"/>
        </linearGradient>
        <radialGradient id="cBow" cx="32%" cy="24%" r="90%">
          <stop offset="0" style="stop-color: var(--c-hair-0)"/>
          <stop offset=".55" style="stop-color: var(--c-hair-1)"/>
          <stop offset="1" style="stop-color: var(--c-hair-2)"/>
        </radialGradient>
        <radialGradient id="cTop" cx="34%" cy="18%" r="90%">
          <stop offset="0" style="stop-color: var(--c-top-0)"/>
          <stop offset=".38" style="stop-color: var(--c-top-1)"/>
          <stop offset=".72" style="stop-color: var(--c-top-2)"/>
          <stop offset="1" style="stop-color: var(--c-top-3)"/>
        </radialGradient>
        <radialGradient id="cTopChest" cx="34%" cy="20%" r="88%">
          <stop offset="0" style="stop-color: var(--c-top-0)"/>
          <stop offset=".4" style="stop-color: var(--c-top-1)"/>
          <stop offset=".76" style="stop-color: var(--c-top-2)"/>
          <stop offset="1" style="stop-color: var(--c-top-3)"/>
        </radialGradient>
        <linearGradient id="cCollar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--c-top-0)"/>
          <stop offset="1" style="stop-color: var(--c-top-3)"/>
        </linearGradient>
        <linearGradient id="cSleeve" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0" style="stop-color: var(--c-top-0)"/>
          <stop offset=".52" style="stop-color: var(--c-top-1)"/>
          <stop offset="1" style="stop-color: var(--c-top-3)"/>
        </linearGradient>
        <radialGradient id="cHipL" cx="68%" cy="23%" r="86%">
          <stop offset="0" style="stop-color: var(--c-pants-0)"/>
          <stop offset=".34" style="stop-color: var(--c-pants-1)"/>
          <stop offset=".7" style="stop-color: var(--c-pants-2)"/>
          <stop offset="1" style="stop-color: var(--c-pants-3)"/>
        </radialGradient>
        <radialGradient id="cHipR" cx="44%" cy="19%" r="90%">
          <stop offset="0" style="stop-color: var(--c-pants-0)"/>
          <stop offset=".34" style="stop-color: var(--c-pants-1)"/>
          <stop offset=".7" style="stop-color: var(--c-pants-2)"/>
          <stop offset="1" style="stop-color: var(--c-pants-3)"/>
        </radialGradient>
        <radialGradient id="cLeg" cx="56%" cy="14%" r="96%">
          <stop offset="0" style="stop-color: var(--c-pants-0)"/>
          <stop offset=".34" style="stop-color: var(--c-pants-1)"/>
          <stop offset=".72" style="stop-color: var(--c-pants-2)"/>
          <stop offset="1" style="stop-color: var(--c-pants-3)"/>
        </radialGradient>
`;
const ART_PARTS = `
        <!-- Back hair for the Puff + back style; lowest layer, casts no shadow. -->
        <g class="body body--c-hair-back" data-puppet="custom" data-body="hairBack">
          <g class="fit">
            <g data-v="back-puffback">
              <path d="M 270 250 C 286 252 306 260 326 276 C 350 284 368 300 374 322 C 378 333 380 346 377 358 C 374 373 368 386 358 395 C 352 400 344 401 336 398 C 322 392 306 376 294 354 C 280 330 268 300 270 282 C 271 270 271 258 270 250 Z" fill="url(#cHair)"/>
            </g>
          </g>
        </g>

        <g class="body body--c-leg-l" data-puppet="custom" data-body="legL">
          <g class="fit">
            <g data-v="legs-long">
              <path d="M 97 594 L 188 602 Q 197 603 194 614 L 145 752 Q 141 766 125 765 L 102 764 Q 87 763 87 748 L 88 604 Q 88 592 97 594 Z" fill="url(#cLeg)"/>
            </g>
            <g data-v="legs-boots">
              <path d="M 104 570 L 208 578 Q 218 579 215 592 L 172 760 Q 168 774 152 773 L 122 771 Q 106 770 106 754 L 102 582 Q 102 568 104 570 Z" fill="url(#cLeg)"/>
              <path d="M 112 588 L 206 596" fill="none" stroke-width="4.2"/>
            </g>
            <g data-v="legs-cones">
              <path d="M 146 536 Q 174 522 204 538 L 118 750 Q 112 754 111 744 Z" fill="url(#cLeg)"/>
              <path d="M 149 541 Q 175 552 201 543" fill="none" stroke-width="4.2"/>
            </g>
          </g>
        </g>
        <g class="body body--c-leg-r" data-puppet="custom" data-body="legR">
          <g class="fit">
            <g data-v="legs-long">
              <path d="M 238 612 Q 235 600 247 602 L 340 616 Q 353 618 349 630 L 302 758 Q 297 774 281 772 L 258 769 Q 243 767 242 751 Z" fill="url(#cLeg)"/>
            </g>
            <g data-v="legs-boots">
              <path d="M 356 570 L 252 578 Q 242 579 245 592 L 288 760 Q 292 774 308 773 L 338 771 Q 354 770 354 754 L 358 582 Q 358 568 356 570 Z" fill="url(#cLeg)"/>
              <path d="M 348 588 L 254 596" fill="none" stroke-width="4.2"/>
            </g>
            <g data-v="legs-cones">
              <path d="M 314 536 Q 286 522 256 538 L 342 750 Q 348 754 349 744 Z" fill="url(#cLeg)"/>
              <path d="M 311 541 Q 285 552 259 543" fill="none" stroke-width="4.2"/>
            </g>
          </g>
        </g>

        <!-- Hips: Oval (Dame), Egg (Pixie) or sturdy (Val). -->
        <g class="body body--c-hip-l" data-puppet="custom" data-body="hipL">
          <g class="fit">
            <g data-v="hips-dame"><ellipse cx="149" cy="489" rx="72" ry="101" fill="url(#cHipL)"/></g>
            <g data-v="hips-pixie"><ellipse cx="166" cy="462" rx="62" ry="98" transform="rotate(-5 166 462)" fill="url(#cHipL)"/></g>
            <g data-v="hips-val"><ellipse cx="168" cy="492" rx="78" ry="86" transform="rotate(-4 168 492)" fill="url(#cHipL)"/></g>
          </g>
        </g>
        <g class="body body--c-hip-r" data-puppet="custom" data-body="hipR">
          <g class="fit">
            <g data-v="hips-dame"><ellipse cx="309" cy="495" rx="94" ry="107" fill="url(#cHipR)"/></g>
            <g data-v="hips-pixie"><ellipse cx="294" cy="468" rx="66" ry="104" transform="rotate(5 294 468)" fill="url(#cHipR)"/></g>
            <g data-v="hips-val"><ellipse cx="294" cy="496" rx="82" ry="90" transform="rotate(4 294 496)" fill="url(#cHipR)"/></g>
          </g>
        </g>

        <!-- Arms: long sleeves (top colour), bare muscular arms or thin arms. -->
        <g class="body body--c-sleeve-l" data-puppet="custom" data-body="sleeveL">
          <g class="fit">
            <g data-v="arm-sleeve">
              <path d="M 178 218 L 139 230 L 27 348 L 50 365 L 158 284 L 180 234 Z" fill="url(#cSleeve)"/>
            </g>
            <g data-v="arm-muscle">
              <ellipse cx="174" cy="262" rx="35" ry="40" transform="rotate(-8 174 262)" fill="url(#cSkin)"/>
              <ellipse cx="128" cy="322" rx="27" ry="52" transform="rotate(47 128 322)" fill="url(#cSkin)"/>
              <path d="M 104 354 L 80 336 L 42 372 L 64 394 Z" fill="url(#cSkin)"/>
            </g>
            <g data-v="arm-thin">
              <circle cx="166" cy="252" r="23" fill="url(#cSkin)"/>
              <path d="M 158 264 L 132 250 L 38 358 L 54 376 Z" fill="url(#cSkin)"/>
            </g>
          </g>
        </g>
        <g class="body body--c-sleeve-r" data-puppet="custom" data-body="sleeveR">
          <g class="fit">
            <g data-v="arm-sleeve">
              <path d="M 282 218 L 321 230 L 433 348 L 410 365 L 302 284 L 280 234 Z" fill="url(#cSleeve)"/>
            </g>
            <g data-v="arm-muscle">
              <ellipse cx="286" cy="262" rx="35" ry="40" transform="rotate(8 286 262)" fill="url(#cSkin)"/>
              <ellipse cx="332" cy="322" rx="27" ry="52" transform="rotate(-47 332 322)" fill="url(#cSkin)"/>
              <path d="M 356 354 L 380 336 L 418 372 L 396 394 Z" fill="url(#cSkin)"/>
            </g>
            <g data-v="arm-thin">
              <circle cx="294" cy="252" r="23" fill="url(#cSkin)"/>
              <path d="M 302 264 L 328 250 L 422 358 L 406 376 Z" fill="url(#cSkin)"/>
            </g>
          </g>
        </g>

        <!-- Torso: Oval (Dame), Crop (Pixie: short top and bare midriff) or
             Tank (Val: bare shoulders, cropped tank and ab lines). -->
        <g class="body body--c-torso" data-puppet="custom" data-body="torso">
          <g class="fit">
            <g data-v="torso-dame">
              <ellipse cx="230" cy="405" rx="116" ry="74" fill="url(#cTop)"/>
              <path d="M 219 213 L 272 217 Q 278 218 280 225 L 285 247 L 206 251 L 210 220 Q 211 214 219 213 Z" fill="url(#cCollar)"/>
            </g>
            <g data-v="torso-pixie">
              <path d="M 194 296 L 266 296 L 284 388 Q 232 404 176 388 Z" fill="url(#cSkin)"/>
              <path d="M 206 312 Q 212 340 204 362" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="5"/>
              <path d="M 192 214 Q 230 206 268 214 Q 276 218 274 230 L 262 290 Q 258 298 250 298 L 210 298 Q 202 298 198 290 L 186 230 Q 184 218 192 214 Z" fill="url(#cTop)"/>
            </g>
            <g data-v="torso-val">
              <path d="M 214 202 C 196 205 172 214 158 230 C 152 238 150 248 152 260 L 164 334 L 296 334 L 308 260 C 310 248 308 238 302 230 C 288 214 264 205 246 202 Z" fill="url(#cSkin)"/>
              <path d="M 178 340 L 282 340 C 286 372 283 404 287 432 C 267 442 193 442 173 432 C 177 404 174 372 178 340 Z" fill="url(#cSkin)"/>
              <path d="M 230 374 L 230 424" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="5"/>
              <path d="M 208 380 C 205 393 205 408 208 422" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="5"/>
              <path d="M 252 380 C 255 393 255 408 252 422" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="5"/>
              <path d="M 184 238 L 202 226 C 206 252 216 266 230 266 C 244 266 254 252 258 226 L 276 238 C 294 264 298 300 294 326 C 292 342 290 354 288 364 C 266 374 194 374 172 364 C 170 354 168 342 166 326 C 162 300 166 264 184 238 Z" fill="url(#cTop)"/>
              <path d="M 196 348 C 214 356 246 356 264 348" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="4"/>
            </g>
          </g>
        </g>

        <g class="body body--c-head" data-puppet="custom" data-body="head">
          <g class="fit">
            <!-- Hair styles: bob, short sweep, ponytail (tie in top colour), puff. -->
            <g data-v="hair-bob">
              <path d="M 242 54 C 282 52 315 69 327 101 C 336 123 333 151 321 177 C 313 194 301 208 286 218 L 269 205 L 209 206 C 196 206 186 210 178 228 C 166 210 156 190 153 166 C 148 138 153 108 168 85 C 183 65 210 55 242 54 Z" fill="url(#cHair)"/>
              <path d="M 184 87 C 199 70 222 62 250 60" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".45"/>
            </g>
            <g data-v="hair-bow">
              <path d="M 242 54 C 282 52 315 69 327 101 C 336 123 333 151 321 177 C 313 194 301 208 286 218 L 269 205 L 209 206 C 196 206 186 210 178 228 C 166 210 156 190 153 166 C 148 138 153 108 168 85 C 183 65 210 55 242 54 Z" fill="url(#cHair)"/>
              <path d="M 184 87 C 199 70 222 62 250 60" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".45"/>
              <path d="M 318 82 Q 320 59 326 40 Q 329 31 338 32 Q 347 33 354 39 L 321 84 Z" fill="url(#cBow)"/>
              <path d="M 322 84 L 355 40 Q 365 32 376 39 Q 387 47 389 61 Q 391 68 383 70 L 321 86 Z" fill="url(#cBow)"/>
            </g>
            <g data-v="hair-short">
              <path d="M 172 178 C 152 138 162 80 216 58 C 280 40 336 74 338 120 C 339 142 332 162 324 178 C 318 160 310 144 296 132 C 280 118 258 116 238 126 C 224 132 208 130 196 120 C 192 138 188 158 186 178 Z" fill="url(#cHair)"/>
              <path d="M 190 96 C 200 74 222 62 250 58" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".45"/>
            </g>
            <g data-v="hair-pony" transform="translate(14 8)">
              <path d="M 160 190 C 146 170 140 148 140 126 C 140 82 178 48 230 48 C 276 48 304 74 306 112 C 308 140 300 172 284 194 C 276 204 262 212 248 214 L 232 200 L 188 200 Z" fill="url(#cHair)"/>
              <path d="M 170 118 C 176 84 200 64 236 62" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".5"/>
              <path d="M 286 70 C 296 46 322 34 344 44 C 364 54 374 84 368 116 C 362 148 344 176 316 190 C 324 172 330 152 330 132 C 330 108 324 88 310 78 C 302 72 294 70 286 70 Z" fill="url(#cHair)"/>
              <path d="M 326 62 C 344 74 352 98 348 126" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".5"/>
              <ellipse cx="292" cy="68" rx="15" ry="11" transform="rotate(-42 292 68)" fill="url(#cTop)"/>
              <path d="M 204 72 C 236 62 274 70 292 94 C 298 102 302 112 302 122 C 290 100 268 86 242 84 C 230 83 216 84 204 90 Z" fill="url(#cHair)"/>
            </g>
            <g data-v="hair-puff">
              <ellipse cx="232" cy="130" rx="88" ry="78" fill="url(#cHair)"/>
              <path d="M 170 100 C 180 74 206 58 238 56" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".45"/>
            </g>
            <g data-v="hair-puffback">
              <ellipse cx="232" cy="130" rx="88" ry="78" fill="url(#cHair)"/>
              <path d="M 170 100 C 180 74 206 58 238 56" fill="none" style="stroke: var(--c-hair-shine)" stroke-width="5" opacity=".45"/>
              <g transform="translate(6 4)" fill="#23262a">
                <path d="M 104 62 L 162 80 L 164 100 Z"/>
                <path d="M 148 14 L 180 84 L 156 98 Z"/>
                <circle cx="166" cy="93" r="15"/>
              </g>
            </g>

            <path d="M 188 99 C 208 95 247 101 276 116 C 291 124 300 135 298 148 L 283 184 C 278 197 269 204 256 204 L 209 199 C 192 196 181 182 180 164 L 180 116 C 180 106 183 100 188 99 Z" fill="url(#cSkin)"/>

            <!-- Faces: happy, sleepy or grinning. -->
            <g class="face" fill="none" stroke-width="4.4" data-v="face-happy">
              <path d="M 190 115 C 190 110 196 107 204 107 L 221 106"/>
              <path d="M 190 114 C 186 126 187 140 193 150 C 199 158 212 160 221 154 L 225 148"/>
              <path d="M 225 154 L 227 145"/>
              <path d="M 232 109 C 238 101 249 98 258 100 C 268 103 274 112 275 125"/>
              <path d="M 226 151 C 231 159 239 165 250 166 C 262 167 270 160 273 149 C 274 142 275 135 275 128"/>
              <path d="M 275 126 L 280 131"/>
              <ellipse cx="211" cy="185" rx="7.5" ry="13" transform="rotate(32 211 185)" style="fill: var(--c-skin-0)" stroke-width="4.2"/>
              <path d="M 214 178 Q 217 185 211 192" stroke-width="3.4"/>
            </g>
            <g class="face" fill="none" stroke-width="4.4" data-v="face-sleepy">
              <path d="M 190 130 C 187 142 192 154 204 156 C 214 156 221 148 224 140"/>
              <path d="M 208 141 C 205 147 200 152 194 154"/>
              <path d="M 244 128 C 242 140 248 152 258 154 C 268 154 276 146 280 134"/>
              <path d="M 262 140 C 258 146 253 151 246 153"/>
              <ellipse cx="222" cy="180" rx="6.5" ry="10" transform="rotate(-18 222 180)" fill="#0b0f11" stroke="none"/>
            </g>
            <g class="face" fill="none" stroke-width="4.4" data-v="face-grin" transform="translate(12 3)">
              <path d="M 182 120 C 190 109 204 105 218 108" stroke-width="5.4"/>
              <path d="M 244 107 C 258 102 272 105 280 115" stroke-width="5.4"/>
              <path d="M 190 137 C 195 126 209 123 218 132"/>
              <path d="M 218 132 C 221 134 223 137 224 140"/>
              <path d="M 246 130 C 251 120 265 118 274 128"/>
              <path d="M 274 128 C 277 130 279 133 280 136"/>
              <ellipse cx="222" cy="182" rx="17" ry="11.5" transform="rotate(10 222 182)" style="fill: var(--c-skin-0)" stroke-width="4.6"/>
              <path d="M 207 181 C 214 190 232 191 240 181" stroke-width="3.8"/>
            </g>
          </g>
        </g>

        <!-- Chest forms: big circles (Dame), none (Pixie) or small (Val). -->
        <g class="body body--c-chest-l" data-puppet="custom" data-body="chestL">
          <g class="fit">
            <g data-v="chest-dame"><circle cx="183" cy="294" r="50" fill="url(#cTopChest)"/></g>
            <g data-v="chest-pixie"></g>
            <g data-v="chest-val"><circle cx="192" cy="312" r="36" fill="url(#cTopChest)"/></g>
          </g>
        </g>
        <g class="body body--c-chest-r" data-puppet="custom" data-body="chestR">
          <g class="fit">
            <g data-v="chest-dame"><circle cx="267" cy="299" r="59" fill="url(#cTopChest)"/></g>
            <g data-v="chest-pixie"></g>
            <g data-v="chest-val"><circle cx="262" cy="311" r="38" fill="url(#cTopChest)"/></g>
          </g>
        </g>

        <g class="body body--c-hand-l" data-puppet="custom" data-body="handL">
          <g class="fit"><circle cx="19" cy="389" r="29" fill="url(#cSkin)"/></g>
        </g>
        <g class="body body--c-hand-r" data-puppet="custom" data-body="handR">
          <g class="fit"><circle cx="441" cy="389" r="29" fill="url(#cSkin)"/></g>
        </g>
`;

// Gradient ids inside the artwork (cSkin, cHair, ...) are prefixed per
// instance so several avatars can live on one page without clashes.
function prefixArt(markup, prefix) {
  return markup.replace(/\bc(Skin|Hair|Bow|TopChest|Top|Collar|Sleeve|HipL|HipR|Leg)\b/g, (match) => prefix + match);
}

function buildArtwork(doc, win, prefix, className, puppet) {
  const markup = `<svg xmlns="${SVG_NS}"><defs>${ART_DEFS}</defs>${ART_PARTS}</svg>`;
  const parsed = new win.DOMParser().parseFromString(prefixArt(markup, prefix), "image/svg+xml");
  if (parsed.querySelector("parsererror")) throw new Error("Avatar artwork failed to parse.");
  const art = doc.createElementNS(SVG_NS, "g");
  if (className) art.setAttribute("class", className);
  if (puppet) art.setAttribute("data-puppet", puppet);
  for (const node of Array.from(parsed.documentElement.childNodes)) {
    art.appendChild(doc.importNode(node, true));
  }
  return art;
}

function panelHtml() {
  return PANEL_ORDER.map((key) => {
    const select = SELECT_FIELDS[key];
    if (select) {
      const values = key === "preset" ? Object.keys(AVATAR_PRESETS) : AVATAR_STYLES[key];
      const options = values.map((v) => `<option value="${v}">${select.names[v]}</option>`).join("");
      return `<label class="dame-row"><span>${select.label}</span><select data-opt="${key}">${options}</select></label>`;
    }
    const group = AVATAR_GROUPS[key];
    if (group) {
      const options = group.names.map((name, i) => `<option value="${i}">${name}</option>`).join("");
      return `<label class="dame-row"><span>${group.label}</span><select data-opt="${key}">${options}</select></label>`;
    }
    const [min, max, step] = AVATAR_SLIDERS[key];
    return `<label class="dame-row"><span>${RANGE_LABELS[key]}</span><input data-opt="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
  }).join("");
}

/* ------------------------------------------------------------------ *
 * Styles. Injected once per document, scoped under .dame-avatar.
 * ------------------------------------------------------------------ */
const STYLE_TEXT = `
.dame-avatar {
  position: relative;
}
.dame-avatar--ui {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
.dame-avatar--ui > * {
  pointer-events: auto;
}
.dame-avatar .dame-art {
  display: block;
  width: 100%;
  height: auto;
  max-height: 100%;
  overflow: visible;
}
.dame-avatar .body {
  fill: none;
  stroke: #0b0f11;
  stroke-width: 5.5;
  stroke-linejoin: round;
  stroke-linecap: round;
  pointer-events: visiblePainted;
}
/* Same light as Dame: dark shadow to the lower right, pale rim from the
   upper left. The pale colour is neutral so it suits any chosen top colour. */
.dame-avatar .body--c-hip-l,
.dame-avatar .body--c-hip-r {
  filter:
    drop-shadow(4px 6px 4px rgba(3, 8, 11, 0.46))
    drop-shadow(-2px -3px 3px rgba(220, 226, 230, 0.16));
}
.dame-avatar .body--c-sleeve-l,
.dame-avatar .body--c-sleeve-r {
  filter:
    drop-shadow(4px 6px 4px rgba(3, 8, 11, 0.42))
    drop-shadow(-2px -3px 3px rgba(235, 238, 240, 0.2));
}
.dame-avatar .body--c-torso {
  filter:
    drop-shadow(6px 9px 5px rgba(3, 8, 11, 0.56))
    drop-shadow(-3px -4px 4px rgba(235, 238, 240, 0.24));
}
.dame-avatar .body--c-head {
  filter:
    drop-shadow(5px 8px 5px rgba(3, 8, 11, 0.52))
    drop-shadow(-3px -4px 4px rgba(248, 236, 210, 0.22));
}
.dame-avatar .body--c-chest-l {
  filter:
    drop-shadow(4px 6px 4px rgba(3, 8, 11, 0.5))
    drop-shadow(-2px -3px 3px rgba(235, 238, 240, 0.26));
}
.dame-avatar .body--c-chest-r {
  filter:
    drop-shadow(5px 7px 5px rgba(3, 8, 11, 0.52))
    drop-shadow(-3px -4px 4px rgba(235, 238, 240, 0.3));
}
.dame-avatar .body--c-hand-l,
.dame-avatar .body--c-hand-r {
  filter:
    drop-shadow(3px 5px 3px rgba(3, 8, 11, 0.44))
    drop-shadow(-2px -3px 3px rgba(255, 244, 208, 0.28));
}
.dame-avatar .dame-toggle {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 5;
  padding: 9px 16px;
  border: 2px solid rgba(131, 163, 147, 0.4);
  border-radius: 12px;
  background: rgba(19, 26, 29, 0.86);
  color: #e3ece6;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 5px 14px rgba(0, 0, 0, 0.4);
}
.dame-avatar .dame-toggle:hover,
.dame-avatar .dame-toggle:focus-visible {
  border-color: rgba(159, 211, 176, 0.8);
  outline: none;
}
.dame-avatar .dame-panel {
  position: absolute;
  top: 50%;
  right: 16px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  width: 258px;
  max-height: calc(100% - 130px);
  overflow-y: auto;
  padding: 8px 14px;
  border: 1px solid rgba(131, 163, 147, 0.34);
  border-radius: 14px;
  background: rgba(17, 24, 27, 0.95);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  color: #dfe8e2;
  font-size: 13px;
  transform: translateY(-50%);
}
.dame-avatar .dame-panel[hidden],
.dame-avatar .dame-toggle[hidden] {
  display: none;
}
.dame-avatar .dame-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 0;
}
.dame-avatar .dame-row span {
  color: #b7c8bf;
}
.dame-avatar .dame-row select {
  min-width: 124px;
  padding: 4px 6px;
  border: 1px solid rgba(131, 163, 147, 0.36);
  border-radius: 8px;
  background: #1a2427;
  color: #e6efe9;
  font: inherit;
  cursor: pointer;
}
.dame-avatar .dame-row select:focus-visible {
  outline: 2px solid rgba(159, 211, 176, 0.7);
  outline-offset: 1px;
}
.dame-avatar .dame-row input[type="range"] {
  width: 124px;
  accent-color: #9fd3b0;
  cursor: pointer;
}
/* On narrow screens the panel becomes a sheet above the button. */
@media (max-width: 899px) {
  .dame-avatar .dame-panel {
    top: auto;
    left: 10px;
    right: 10px;
    bottom: 62px;
    width: auto;
    max-height: 50vh;
    transform: none;
  }
}
`;

function injectStyles(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLE_TEXT;
  (doc.head || doc.documentElement).appendChild(style);
}

let instanceCount = 0;

/* ------------------------------------------------------------------ *
 * createAvatarCreator(container, options)
 * ------------------------------------------------------------------ */

// Options. Every one is required: there are no hidden defaults. Pass null for
// an option you do not use.
//   preset      preset name (custom, dame, pixie, val) or null
//   state       partial look that starts on top of preset, or a full look when
//               preset is null; or null
//   storageKey  localStorage key that saves and loads the look, or null for no
//               saving
//   panel       true builds the Customize button and panel, false builds none
//   panelOpen   true opens the panel at once (panel must be true)
//   uiVisible   false starts with the Customize button hidden (only for a
//               host with its own button; must be false when panel is false)
//   svgRoot     an existing <svg> to append the artwork <g> to; the avatar then
//               fills that coordinate space and no <svg> is created. Use it
//               when a host (like the game) moves the parts itself. Or null.
//   varsTarget  element that receives the palette CSS variables, or null to
//               keep them on the avatar's own root (pass
//               document.documentElement to share the colours with the page)
//   label       aria-label for the standalone <svg> (non-empty string), or
//               null when svgRoot is given
//   onChange(state, controller)       function called after every change, or null
//   onPanelToggle(open, controller)   function called when the panel opens or
//                                     closes, or null
//
// Build one avatar inside container and return its controller.
const OPTION_KEYS = ["preset", "state", "storageKey", "panel", "panelOpen", "uiVisible", "svgRoot", "varsTarget", "label", "onChange", "onPanelToggle"];

export function createAvatarCreator(container, options) {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError("createAvatarCreator needs a container element.");
  }
  if (typeof document === "undefined") {
    throw new Error("createAvatarCreator needs a browser DOM. Use normalizeAvatar and avatarColours in Node.");
  }
  if (!options || typeof options !== "object") {
    throw new TypeError("createAvatarCreator needs an options object with every option set.");
  }
  for (const key of Object.keys(options)) {
    if (!OPTION_KEYS.includes(key)) throw new TypeError(`Unknown option: ${key}`);
  }
  for (const key of OPTION_KEYS) {
    if (!(key in options)) throw new TypeError(`Missing option: ${key}. Pass null for an option you do not use.`);
  }
  const { preset, state: startState, storageKey, panel, panelOpen: openAtStart, uiVisible, svgRoot, varsTarget: sharedTarget, label, onChange, onPanelToggle } = options;
  if (preset !== null && (typeof preset !== "string" || !Object.hasOwn(AVATAR_PRESETS, preset))) {
    throw new TypeError(`preset must be one of ${Object.keys(AVATAR_PRESETS).join(", ")} or null.`);
  }
  if (startState !== null && (typeof startState !== "object" || Array.isArray(startState))) {
    throw new TypeError("state must be a look object or null.");
  }
  if (preset === null && startState === null) {
    throw new TypeError("Pass a preset name or a full look in state. There is no default look.");
  }
  if (preset === null && !isFullLook(startState)) {
    throw new TypeError("state must be a full, valid look when preset is null.");
  }
  if (storageKey !== null && (typeof storageKey !== "string" || storageKey === "")) {
    throw new TypeError("storageKey must be a non-empty string or null.");
  }
  for (const [name, value] of [["panel", panel], ["panelOpen", openAtStart], ["uiVisible", uiVisible]]) {
    if (typeof value !== "boolean") throw new TypeError(`${name} must be true or false.`);
  }
  if (!panel && openAtStart) throw new TypeError("panelOpen must be false when panel is false.");
  if (!panel && uiVisible) throw new TypeError("uiVisible must be false when panel is false.");
  if (svgRoot !== null && (typeof svgRoot !== "object" || svgRoot.namespaceURI !== SVG_NS || typeof svgRoot.appendChild !== "function")) {
    throw new TypeError("svgRoot must be an <svg> element or null.");
  }
  if (sharedTarget !== null && (!sharedTarget || !sharedTarget.style || typeof sharedTarget.style.setProperty !== "function")) {
    throw new TypeError("varsTarget must be an element or null.");
  }
  if (svgRoot === null && (typeof label !== "string" || label.trim() === "")) {
    throw new TypeError("label must be a non-empty string for a standalone avatar, or pass an svgRoot and label null.");
  }
  if (svgRoot !== null && label !== null) {
    throw new TypeError("label must be null when svgRoot is given.");
  }
  if (onChange !== null && typeof onChange !== "function") {
    throw new TypeError("onChange must be a function or null.");
  }
  if (onPanelToggle !== null && typeof onPanelToggle !== "function") {
    throw new TypeError("onPanelToggle must be a function or null.");
  }
  const doc = container.ownerDocument || document;
  const win = doc.defaultView || window;
  injectStyles(doc);

  const prefix = `da${++instanceCount}-`;
  const hasPanel = panel;
  const art = buildArtwork(doc, win, prefix, svgRoot ? "puppet puppet--custom dame-avatar" : "", svgRoot ? "custom" : "");

  // Artwork host: either inside the given svg, or in an svg of our own.
  let wrapper = null;
  if (svgRoot) {
    svgRoot.appendChild(art);
  } else {
    wrapper = doc.createElement("div");
    wrapper.className = "dame-avatar";
    container.appendChild(wrapper);
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "dame-art");
    svg.setAttribute("viewBox", "-20 0 540 800");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label);
    svg.appendChild(art);
    wrapper.appendChild(svg);
  }

  // Palette target: null keeps the palette on the avatar's own root, so the
  // colours stay inside the avatar unless the host asks to share them.
  const ownVarsTarget = wrapper || art;
  const varsTarget = sharedTarget !== null ? sharedTarget : ownVarsTarget;
  const sharedVars = varsTarget !== ownVarsTarget;

  // Starting look from the preset and the optional state patch, then a saved
  // look when the host gave a storage key.
  let state = { ...(preset !== null ? AVATAR_PRESETS[preset] : startState) };
  if (preset !== null && startState !== null) state = normalizeAvatar(startState, state);
  if (storageKey !== null) {
    try {
      const saved = JSON.parse(win.localStorage.getItem(storageKey) || "null");
      if (saved && typeof saved === "object") state = normalizeAvatar(saved, state);
    } catch {
      // Bad saved data or blocked storage: keep the starting look.
    }
  }

  // Parts, variant groups and size wrappers inside the artwork.
  const variants = Array.from(art.querySelectorAll("[data-v]"));
  const fits = {};
  art.querySelectorAll(".body[data-body] .fit").forEach((fit) => {
    fits[fit.parentElement.dataset.body] = fit;
  });

  function applyFit() {
    const w = state.width / 100;
    const h = state.head / 100;
    const l = state.legLen / 100;
    const set = (part, ax, ay, sx, sy) => {
      const fit = fits[part];
      if (fit) fit.setAttribute("transform", `translate(${ax} ${ay}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-ax} ${-ay})`);
    };
    // Width scales the torso, chest forms, hips and legs around their centers.
    set("torso", 230, 405, w, 1);
    set("chestL", 183, 294, w, 1);
    set("chestR", 267, 299, w, 1);
    set("hipL", 149, 489, w, 1);
    set("hipR", 309, 495, w, 1);
    // Legs also stretch down from the hip joint as they get longer.
    set("legL", 138, 603, w, l);
    set("legR", 295, 612, w, l);
    // Head size scales the whole head around the neck joint.
    set("head", 244, 224, h, h);
  }

  // Customize panel.
  let toggle = null;
  let panelEl = null;
  let uiEl = null;
  const controls = {};
  let panelOpen = false;

  if (hasPanel) {
    const host = wrapper || (uiEl = doc.createElement("div"));
    if (uiEl) {
      uiEl.className = "dame-avatar dame-avatar--ui";
      container.appendChild(uiEl);
    }
    toggle = doc.createElement("button");
    toggle.type = "button";
    toggle.className = "dame-toggle";
    toggle.textContent = "Customize";
    toggle.setAttribute("aria-expanded", "false");
    panelEl = doc.createElement("section");
    panelEl.className = "dame-panel";
    panelEl.id = `${prefix}panel`;
    panelEl.hidden = true;
    panelEl.setAttribute("aria-label", "Customize the avatar");
    toggle.setAttribute("aria-controls", panelEl.id);
    panelEl.innerHTML = panelHtml();
    host.appendChild(toggle);
    host.appendChild(panelEl);
    panelEl.querySelectorAll("[data-opt]").forEach((el) => {
      controls[el.dataset.opt] = el;
    });
    toggle.addEventListener("click", () => setPanelOpen(!panelOpen));

    // Read one raw control value into a look, keeping only valid values.
    const assign = (target, key, raw) => {
      if (key === "preset") {
        if (Object.hasOwn(AVATAR_PRESETS, raw)) target.preset = raw;
        return;
      }
      if (Object.hasOwn(AVATAR_SLIDERS, key)) {
        const v = Number(raw);
        if (Number.isFinite(v)) {
          const range = AVATAR_SLIDERS[key];
          target[key] = clamp(Math.round(v), range[0], range[1]);
        }
        return;
      }
      const group = AVATAR_GROUPS[key];
      if (group) {
        const i = Number(raw);
        if (Number.isInteger(i) && i >= 0 && i < group.palettes.length) target[key] = i;
        return;
      }
      if (AVATAR_STYLES[key] && AVATAR_STYLES[key].includes(raw)) target[key] = raw;
    };

    for (const [key, input] of Object.entries(controls)) {
      input.addEventListener("input", () => {
        // "Start from" fills every control at once.
        if (key === "preset") {
          if (!Object.hasOwn(AVATAR_PRESETS, input.value)) return;
          state = { ...AVATAR_PRESETS[input.value], preset: input.value };
          render(true);
          return;
        }
        assign(state, key, input.value);
        // Any change after a preset makes the look a custom one.
        if (state.preset !== "custom") state.preset = "custom";
        render(true);
      });
    }
  }

  function syncControls() {
    for (const [key, el] of Object.entries(controls)) el.value = String(state[key]);
  }

  const setVarNames = new Set();

  function render(save) {
    for (const [name, value] of Object.entries(avatarColours(state))) {
      setVarNames.add(name);
      varsTarget.style.setProperty(name, value);
    }
    const on = new Set([
      `hair-${state.hairStyle}`,
      `back-${state.hairStyle}`,
      `face-${state.faceStyle}`,
      `torso-${state.torso}`,
      `chest-${state.chest}`,
      `hips-${state.hips}`,
      `arm-${state.arms}`,
      `legs-${state.legs}`,
    ]);
    for (const el of variants) el.style.display = on.has(el.dataset.v) ? "" : "none";
    applyFit();
    syncControls();
    if (save && storageKey !== null) {
      try {
        win.localStorage.setItem(storageKey, JSON.stringify(state));
      } catch {
        // Storage is blocked or full: the look still changes for this visit.
      }
    }
    if (save && onChange !== null) onChange(getState(), api);
  }

  function getState() {
    return { ...state };
  }

  // Change only the fields you pass. Changing any field other than "preset"
  // turns a preset look into a custom one.
  function setState(patch) {
    const next = { ...state };
    if (patch && typeof patch === "object") {
      if (typeof patch.preset === "string" && patch.preset !== state.preset && Object.hasOwn(AVATAR_PRESETS, patch.preset)) {
        Object.assign(next, AVATAR_PRESETS[patch.preset], { preset: patch.preset });
      }
      const keys = Object.keys(patch).filter((k) => k !== "preset");
      for (const key of keys) assignField(key, patch[key]);
      if (keys.length && !("preset" in patch) && next.preset !== "custom") next.preset = "custom";
    }
    state = normalizeAvatar(next, state);
    render(true);
    return getState();

    function assignField(key, raw) {
      if (key === "preset") {
        if (Object.hasOwn(AVATAR_PRESETS, raw)) next.preset = raw;
        return;
      }
      if (Object.hasOwn(AVATAR_SLIDERS, key)) {
        const v = Number(raw);
        if (Number.isFinite(v)) {
          const range = AVATAR_SLIDERS[key];
          next[key] = clamp(Math.round(v), range[0], range[1]);
        }
        return;
      }
      const group = AVATAR_GROUPS[key];
      if (group) {
        const i = Number(raw);
        if (Number.isInteger(i) && i >= 0 && i < group.palettes.length) next[key] = i;
        return;
      }
      if (AVATAR_STYLES[key] && AVATAR_STYLES[key].includes(raw)) next[key] = raw;
    }
  }

  function applyPreset(name) {
    if (!Object.hasOwn(AVATAR_PRESETS, name)) return getState();
    state = { ...AVATAR_PRESETS[name], preset: name };
    render(true);
    return getState();
  }

  function reset() {
    return applyPreset("custom");
  }

  function setPanelOpen(open) {
    if (!panelEl) return;
    open = !!open;
    const changed = panelOpen !== open;
    panelOpen = open;
    panelEl.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Done" : "Customize";
    if (changed && onPanelToggle !== null) onPanelToggle(open, api);
  }

  // Show or hide the Customize button. Hiding also closes the panel.
  function setUiVisible(visible) {
    if (!toggle) return;
    visible = !!visible;
    if (!visible && panelOpen) setPanelOpen(false);
    toggle.hidden = !visible;
  }

  function getArtwork() {
    return art;
  }

  function destroy() {
    if (wrapper) wrapper.remove();
    else if (art.parentNode) art.parentNode.removeChild(art);
    if (uiEl) uiEl.remove();
    if (sharedVars) {
      for (const name of setVarNames) varsTarget.style.removeProperty(name);
    }
  }

  const api = {
    getState,
    setState,
    applyPreset,
    reset,
    setPanelOpen,
    isPanelOpen: () => panelOpen,
    setUiVisible,
    getArtwork,
    destroy,
  };

  render(false);
  if (!uiVisible) setUiVisible(false);
  if (openAtStart) setPanelOpen(true);

  return api;
}
