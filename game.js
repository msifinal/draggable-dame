(() => {
  "use strict";

  const stage = document.getElementById("stage");
  const floor = stage.querySelector(".floor");
  const rig = document.getElementById("rig");

  /* ------------------------------------------------------------------ *
   * Rig and simulation constants.
   * Positions are kept in the SVG's original 520 x 840 design units.
   * ------------------------------------------------------------------ */
  const ORIGIN_X = 260;
  const ORIGIN_Y = 420;
  const DESIGN_W = 520;
  const EDGE_PAD = 8;
  const STEP = 1 / 240;

  const LINEAR_DAMPING = 4.0;
  const ANGULAR_DAMPING = 1.6;
  // While a part is held, the puppet swings more freely. This lets the body
  // turn over and hang below the held part quickly.
  const HOLD_LINEAR_DAMPING = 2.0;
  const HOLD_ANGULAR_DAMPING = 0.6;
  const MAX_SPEED = 2600;
  const MAX_OMEGA = 14;
  // Joints can pull hard enough to hold the whole puppet up by one small
  // part, so a held limb carries the body without tearing away from it.
  const MAX_JOINT_FORCE = 35000;
  const BOUND_BOUNCE = 0.15;
  const RELEASE_KEEP = 0.55;

  // The pointer pulls the grabbed part with a soft spring. The grabbed
  // part leads and the rest of the puppet follows through the joints.
  const POINTER_SPRING = 1400;
  const POINTER_DAMPING = 2 * 0.85 * Math.sqrt(POINTER_SPRING);
  const MAX_POINTER_ACCEL = 7000;
  // Light parts get a firmer grip. The pointer pulls a light part as if it
  // had at least this mass, so a hand, foot or bow can hold the whole
  // puppet up.
  const GRIP_MASS = 5.0;
  // Extra stiffness on the joints next to the grabbed part, so the closest
  // parts of the skeleton follow the drag first and fastest.
  const FOLLOW_BOOST = 1.8;

  // With no part held, gravity pulls only the arms, so the puppet floats
  // upright and both arms hang down and out. While a part is held, gravity
  // pulls every part of that puppet: the held part hangs from the pointer
  // and the rest of the body hangs below it. Hold a foot or a leg up and
  // the head turns to face down.
  const GRAVITY = 480;
  // Gravity while a part is held. It is set so the pointer can lift the
  // whole puppet quickly by any one part, and so the body swings round to
  // hang below the held part within about two seconds. Every joint can
  // carry the body's weight at this value without tearing apart.
  const HOLD_GRAVITY = 600;
  // Largest righting torque the torso can use when it springs back upright.
  // It is capped so a puppet released head-down rights itself smoothly
  // instead of snapping back.
  const MAX_RIGHTING_TORQUE = 6.0e6;
  // One full turn in radians. The torso rights itself to the nearest upright
  // angle (a whole number of turns), so a puppet that was flipped over the
  // top keeps turning the way it was turned instead of swinging back the
  // long way.
  const FULL_TURN = Math.PI * 2;

  // Sleep thresholds keep the page quiet when nothing moves.
  const SLEEP_MOTION = 0.12;
  const SLEEP_DELAY = 0.2;

  /* ------------------------------------------------------------------ *
   * Parts. cx/cy is the rotation center, ext is the rotated bounds used
   * to keep the part on screen. Mass is relative; inertia uses rg.
   * freq and zeta describe each part's spring back to its upright angle.
   * ------------------------------------------------------------------ */
  // Dame: blue top, dark auburn bob, brown fan bow, charcoal hips and legs.
  const BODY_DEFS = {
    torso:    { cx: 230,   cy: 405,   ext: [118, 78],  mass: 6.0, rg: 62, freq: 55,   zeta: 0.8 },
    head:     { cx: 242,   cy: 140,   ext: [96, 93],   mass: 3.4, rg: 54, freq: 0,    zeta: 0 },
    bow:      { cx: 350.5, cy: 58.8,  ext: [42, 32],   mass: 0.55, rg: 24, freq: 0,   zeta: 0 },
    chestL:   { cx: 183,   cy: 294,   ext: [52, 52],   mass: 2.2, rg: 42, freq: 0,    zeta: 0 },
    chestR:   { cx: 267,   cy: 299,   ext: [61, 61],   mass: 2.7, rg: 50, freq: 0,    zeta: 0 },
    sleeveL:  { cx: 110.5, cy: 290.5, ext: [88, 80],   mass: 1.5, rg: 58, freq: 0,    zeta: 0, gravity: true },
    sleeveR:  { cx: 349.5, cy: 290.5, ext: [88, 80],   mass: 1.5, rg: 58, freq: 0,    zeta: 0, gravity: true },
    handL:    { cx: 19,    cy: 389,   ext: [32, 32],   mass: 1.0, rg: 29, freq: 0,    zeta: 0, gravity: true },
    handR:    { cx: 441,   cy: 389,   ext: [32, 32],   mass: 1.0, rg: 29, freq: 0,    zeta: 0, gravity: true },
    hipL:     { cx: 149,   cy: 489,   ext: [75, 104],  mass: 4.0, rg: 66, freq: 0,    zeta: 0 },
    hipR:     { cx: 309,   cy: 495,   ext: [97, 110],  mass: 4.8, rg: 76, freq: 0,    zeta: 0 },
    legL:     { cx: 128.6, cy: 670.6, ext: [58, 94],   mass: 2.4, rg: 52, freq: 0,    zeta: 0 },
    legR:     { cx: 283.5, cy: 680.4, ext: [62, 95],   mass: 2.6, rg: 54, freq: 0,    zeta: 0 },
  };

  /* ------------------------------------------------------------------ *
   * Stretchy skeleton. Each joint joins a parent part and a child part at
   * a pivot point in design units (measured in the upright rest pose).
   *
   * - The pivot spring lets the two pivot points pull apart and stretch,
   *   then pulls them back together. maxExt is the soft stretch limit.
   * - The angle spring makes the child turn with the parent and return
   *   to its rest angle. freq and azeta tune that joint's springiness.
   *
   * The chain is: torso -> head -> bow, torso -> chests, torso -> sleeves
   * -> hands, and torso -> hips -> legs. Drag a limb and the force goes
   * up the chain, so the body follows the same way an arm or leg pulls.
   *
   * Both arms use the same joints with the same settings, at shoulders
   * mirrored about the torso center (x = 230). The left sleeve mirrors the
   * right sleeve, so both arms hang and swing the same way under gravity.
   * ------------------------------------------------------------------ */
  const JOINT_DEFS = [
    // The neck, bow and hip joints carry the whole body when the puppet
    // hangs from the head, the bow or a leg, so their stretch limit is high
    // enough to hold that weight. Normal drags stay well below the limit.
    { id: "neck", parent: "torso", child: "head", pivot: [244, 224], k: 1100, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "bow", parent: "head", child: "bow", pivot: [326, 78], k: 850, zeta: 0.52, maxExt: 40, freq: 22, azeta: 0.5 },
    { id: "chestL", parent: "torso", child: "chestL", pivot: [183, 294], k: 1000, zeta: 0.55, maxExt: 15, freq: 20, azeta: 0.55 },
    { id: "chestR", parent: "torso", child: "chestR", pivot: [267, 299], k: 1020, zeta: 0.55, maxExt: 15, freq: 20, azeta: 0.55 },
    // The arm joints use soft pivot springs like the leg joints, and weak
    // angle springs, so the arms stretch and turn through a very wide
    // range: a held hand can rise high above the head and the whole body
    // can hang from it. The angle springs are damped so the arms do not
    // swing like pendulums.
    { id: "shoulderL", parent: "torso", child: "sleeveL", pivot: [168, 240], k: 2000, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristL", parent: "sleeveL", child: "handL", pivot: [37, 361], k: 1200, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "shoulderR", parent: "torso", child: "sleeveR", pivot: [292, 240], k: 2000, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristR", parent: "sleeveR", child: "handR", pivot: [423, 361], k: 1200, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "hipL", parent: "torso", child: "hipL", pivot: [149, 489], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "hipR", parent: "torso", child: "hipR", pivot: [309, 495], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "legHipL", parent: "hipL", child: "legL", pivot: [138, 603], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
    { id: "legHipR", parent: "hipR", child: "legR", pivot: [295, 612], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
  ];

  /* ------------------------------------------------------------------ *
   * Pixie: round pink hair ball with a long back section, black bead with
   * two spikes, red top, cream midriff, cone arms with oval hands, two
   * yellow egg hips and yellow cone legs.
   * ------------------------------------------------------------------ */
  const PINK_BODY_DEFS = {
    torso:    { cx: 230, cy: 300, ext: [52, 62],   mass: 5.0, rg: 50, freq: 55, zeta: 0.8 },
    head:     { cx: 230, cy: 155, ext: [108, 108], mass: 3.8, rg: 64, freq: 0,  zeta: 0 },
    hairBack: { cx: 320, cy: 330, ext: [62, 78],   mass: 1.5, rg: 58, freq: 0,  zeta: 0 },
    clips:    { cx: 144, cy: 64,  ext: [46, 54],   mass: 0.5, rg: 24, freq: 0,  zeta: 0 },
    armL:     { cx: 111, cy: 314, ext: [74, 72],   mass: 0.8, rg: 56, freq: 0,  zeta: 0, gravity: true },
    armR:     { cx: 349, cy: 314, ext: [74, 72],   mass: 0.8, rg: 56, freq: 0,  zeta: 0, gravity: true },
    handL:    { cx: 34,  cy: 388, ext: [28, 27],   mass: 0.6, rg: 25, freq: 0,  zeta: 0, gravity: true },
    handR:    { cx: 426, cy: 388, ext: [28, 27],   mass: 0.6, rg: 25, freq: 0,  zeta: 0, gravity: true },
    hipL:     { cx: 176, cy: 438, ext: [60, 92],   mass: 3.4, rg: 74, freq: 0,  zeta: 0 },
    hipR:     { cx: 284, cy: 440, ext: [64, 98],   mass: 3.8, rg: 78, freq: 0,  zeta: 0 },
    legL:     { cx: 156, cy: 642, ext: [66, 126],  mass: 1.6, rg: 56, freq: 0,  zeta: 0 },
    legR:     { cx: 304, cy: 642, ext: [66, 126],  mass: 1.8, rg: 58, freq: 0,  zeta: 0 },
  };

  // Same skeleton shape as Dame, with softer, lighter arm joints to match
  // her thin arms. Left and right are mirrors about the torso center.
  const PINK_JOINT_DEFS = [
    { id: "neck", parent: "torso", child: "head", pivot: [230, 238], k: 1100, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "hairBack", parent: "head", child: "hairBack", pivot: [306, 246], k: 800, zeta: 0.5, maxExt: 36, freq: 14, azeta: 0.8 },
    { id: "clips", parent: "head", child: "clips", pivot: [172, 92], k: 850, zeta: 0.52, maxExt: 40, freq: 22, azeta: 0.5 },
    { id: "shoulderL", parent: "torso", child: "armL", pivot: [174, 258], k: 1600, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristL", parent: "armL", child: "handL", pivot: [46, 380], k: 1000, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "shoulderR", parent: "torso", child: "armR", pivot: [286, 258], k: 1600, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristR", parent: "armR", child: "handR", pivot: [414, 380], k: 1000, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "hipL", parent: "torso", child: "hipL", pivot: [176, 438], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "hipR", parent: "torso", child: "hipR", pivot: [284, 440], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "legHipL", parent: "hipL", child: "legL", pivot: [168, 540], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
    { id: "legHipR", parent: "hipR", child: "legR", pivot: [292, 540], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
  ];

  /* ------------------------------------------------------------------ *
   * Val: muscular woman in a light tank top and camo pants, dark hair in
   * a high ponytail with a red tie. Broad shoulders, thick biceps, big
   * fists, V-taper torso, sturdy hips and legs.
   * ------------------------------------------------------------------ */
  const VAL_BODY_DEFS = {
    torso:    { cx: 230, cy: 320, ext: [102, 122], mass: 6.0, rg: 62, freq: 55, zeta: 0.8 },
    head:     { cx: 230, cy: 138, ext: [92, 92],   mass: 3.4, rg: 54, freq: 0,  zeta: 0 },
    ponytail: { cx: 330, cy: 114, ext: [48, 80],   mass: 0.55, rg: 26, freq: 0, zeta: 0 },
    chestL:   { cx: 197, cy: 319, ext: [38, 38],   mass: 2.0, rg: 36, freq: 0,  zeta: 0 },
    chestR:   { cx: 261, cy: 321, ext: [38, 38],   mass: 2.3, rg: 36, freq: 0,  zeta: 0 },
    armL:     { cx: 117, cy: 333, ext: [82, 116],  mass: 1.9, rg: 60, freq: 0,  zeta: 0, gravity: true },
    armR:     { cx: 343, cy: 333, ext: [82, 116],  mass: 1.9, rg: 60, freq: 0,  zeta: 0, gravity: true },
    handL:    { cx: 40,  cy: 464, ext: [35, 35],   mass: 1.1, rg: 31, freq: 0,  zeta: 0, gravity: true },
    handR:    { cx: 420, cy: 464, ext: [35, 35],   mass: 1.1, rg: 31, freq: 0,  zeta: 0, gravity: true },
    hipL:     { cx: 170, cy: 494, ext: [80, 86],   mass: 4.0, rg: 68, freq: 0,  zeta: 0 },
    hipR:     { cx: 292, cy: 498, ext: [84, 90],   mass: 4.4, rg: 72, freq: 0,  zeta: 0 },
    legL:     { cx: 160, cy: 670, ext: [60, 106],  mass: 2.4, rg: 54, freq: 0,  zeta: 0 },
    legR:     { cx: 300, cy: 670, ext: [60, 106],  mass: 2.6, rg: 56, freq: 0,  zeta: 0 },
  };

  // Same chain as the other two. The ponytail hangs from the head, the arms
  // are soft and long-ranged, and the hips and legs are heavy to match.
  const VAL_JOINT_DEFS = [
    { id: "neck", parent: "torso", child: "head", pivot: [230, 222], k: 1100, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "ponytail", parent: "head", child: "ponytail", pivot: [292, 68], k: 850, zeta: 0.52, maxExt: 40, freq: 22, azeta: 0.5 },
    { id: "chestL", parent: "torso", child: "chestL", pivot: [197, 319], k: 1000, zeta: 0.55, maxExt: 15, freq: 20, azeta: 0.55 },
    { id: "chestR", parent: "torso", child: "chestR", pivot: [261, 321], k: 1020, zeta: 0.55, maxExt: 15, freq: 20, azeta: 0.55 },
    { id: "shoulderL", parent: "torso", child: "armL", pivot: [156, 256], k: 2000, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristL", parent: "armL", child: "handL", pivot: [52, 433], k: 1200, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "shoulderR", parent: "torso", child: "armR", pivot: [304, 256], k: 2000, zeta: 0.5, maxExt: 30, freq: 12, azeta: 1.2 },
    { id: "wristR", parent: "armR", child: "handR", pivot: [408, 433], k: 1200, zeta: 0.5, maxExt: 34, freq: 12, azeta: 1.2 },
    { id: "hipL", parent: "torso", child: "hipL", pivot: [170, 494], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "hipR", parent: "torso", child: "hipR", pivot: [292, 498], k: 1000, zeta: 0.55, maxExt: 36, freq: 20, azeta: 0.55 },
    { id: "legHipL", parent: "hipL", child: "legL", pivot: [160, 574], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
    { id: "legHipR", parent: "hipR", child: "legR", pivot: [300, 574], k: 520, zeta: 0.5, maxExt: 30, freq: 18, azeta: 0.55 },
  ];

  /* ------------------------------------------------------------------ *
   * Custom: same build and physics as Dame, without the bow. Its colours
   * come from the palette table below.
   * ------------------------------------------------------------------ */
  const CUSTOM_BODY_DEFS = {
    torso:    { cx: 230,   cy: 405,   ext: [118, 78],  mass: 6.0, rg: 62, freq: 55,   zeta: 0.8 },
    // The head bounds cover every hair style, including the ponytail, and the
    // head size slider range.
    head:     { cx: 242,   cy: 140,   ext: [136, 104], mass: 3.4, rg: 54, freq: 0,    zeta: 0 },
    hairBack: { cx: 320,   cy: 330,   ext: [62, 78],   mass: 1.5, rg: 58, freq: 0,    zeta: 0 },
    chestL:   { cx: 183,   cy: 294,   ext: [52, 52],   mass: 2.2, rg: 42, freq: 0,    zeta: 0 },
    chestR:   { cx: 267,   cy: 299,   ext: [61, 61],   mass: 2.7, rg: 50, freq: 0,    zeta: 0 },
    sleeveL:  { cx: 110.5, cy: 290.5, ext: [88, 80],   mass: 1.5, rg: 58, freq: 0,    zeta: 0, gravity: true },
    sleeveR:  { cx: 349.5, cy: 290.5, ext: [88, 80],   mass: 1.5, rg: 58, freq: 0,    zeta: 0, gravity: true },
    handL:    { cx: 19,    cy: 389,   ext: [32, 32],   mass: 1.0, rg: 29, freq: 0,    zeta: 0, gravity: true },
    handR:    { cx: 441,   cy: 389,   ext: [32, 32],   mass: 1.0, rg: 29, freq: 0,    zeta: 0, gravity: true },
    hipL:     { cx: 149,   cy: 489,   ext: [75, 104],  mass: 4.0, rg: 66, freq: 0,    zeta: 0 },
    hipR:     { cx: 309,   cy: 495,   ext: [97, 110],  mass: 4.8, rg: 76, freq: 0,    zeta: 0 },
    legL:     { cx: 128.6, cy: 670.6, ext: [58, 94],   mass: 2.4, rg: 52, freq: 0,    zeta: 0 },
    legR:     { cx: 283.5, cy: 680.4, ext: [62, 95],   mass: 2.6, rg: 54, freq: 0,    zeta: 0 },
  };

  // Same chain as Dame without the bow, plus the back hair that hangs from
  // the head for the Puff + back style (same joint as Pixie's back hair).
  const CUSTOM_JOINT_DEFS = JOINT_DEFS.filter((joint) => joint.id !== "bow").concat([
    { id: "hairBack", parent: "head", child: "hairBack", pivot: [306, 246], k: 800, zeta: 0.5, maxExt: 36, freq: 14, azeta: 0.8 },
  ]);

  const PUPPET_DEFS = [
    { id: "dame", parts: BODY_DEFS, joints: JOINT_DEFS },
    { id: "pixie", parts: PINK_BODY_DEFS, joints: PINK_JOINT_DEFS },
    { id: "val", parts: VAL_BODY_DEFS, joints: VAL_JOINT_DEFS },
    { id: "custom", parts: CUSTOM_BODY_DEFS, joints: CUSTOM_JOINT_DEFS },
  ];

  /* ------------------------------------------------------------------ *
   * Custom puppet colours. Each group is a list of palettes; a palette
   * sets the CSS variables that the custom gradients read. The Customize
   * panel picks from them.
   * ------------------------------------------------------------------ */
  const CUSTOM_GROUPS = {
    hairColor: {
      vars: ["--c-hair-0", "--c-hair-1", "--c-hair-2", "--c-hair-shine"],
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
      vars: ["--c-top-0", "--c-top-1", "--c-top-2", "--c-top-3"],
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
      vars: ["--c-pants-0", "--c-pants-1", "--c-pants-2", "--c-pants-3"],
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
      vars: ["--c-skin-0", "--c-skin-1", "--c-skin-2"],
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
   * Custom puppet look: colours, piece styles and size fit. The Customize
   * panel writes to customChoice; applyCustom() repaints the puppet.
   * ------------------------------------------------------------------ */
  const CUSTOM_KEY = "draggableDame.custom";
  // Default look: light peach skin, blonde bob hair, happy face, Dame torso,
  // chest and hips, red top, long sleeves, navy pants, long legs, sizes at 100.
  const CUSTOM_DEFAULTS = {
    preset: "custom",
    hairStyle: "bob",
    hairColor: 2,
    faceStyle: "happy",
    skin: 0,
    torso: "dame",
    chest: "dame",
    hips: "dame",
    top: 0,
    arms: "sleeve",
    pants: 0,
    legs: "long",
    width: 100,
    head: 100,
    legLen: 100,
  };
  // Torso, chest and hips each pick their own shape by its source puppet:
  // dame, pixie or val.
  const CUSTOM_STYLES = {
    hairStyle: ["bob", "bow", "short", "pony", "puff", "puffback"],
    faceStyle: ["happy", "sleepy", "grin"],
    torso: ["dame", "pixie", "val"],
    chest: ["dame", "pixie", "val"],
    hips: ["dame", "pixie", "val"],
    arms: ["sleeve", "muscle", "thin"],
    legs: ["long", "boots", "cones"],
  };
  // Start-from presets that rebuild the three existing puppets in the creator.
  // Index names: skin 1 = cream; hair 0 = auburn, 3 = pink, 9 = dark brown;
  // top 0 = red, 1 = teal, 6 = white; pants 1 = charcoal, 2 = olive, 9 = yellow.
  const CUSTOM_PRESETS = {
    custom: CUSTOM_DEFAULTS,
    dame: { preset: "dame", hairStyle: "bow", hairColor: 0, faceStyle: "happy", skin: 1, torso: "dame", chest: "dame", hips: "dame", top: 1, arms: "sleeve", pants: 1, legs: "long", width: 100, head: 100, legLen: 100 },
    pixie: { preset: "pixie", hairStyle: "puffback", hairColor: 3, faceStyle: "sleepy", skin: 1, torso: "pixie", chest: "pixie", hips: "pixie", top: 0, arms: "thin", pants: 9, legs: "cones", width: 100, head: 100, legLen: 100 },
    val: { preset: "val", hairStyle: "pony", hairColor: 9, faceStyle: "grin", skin: 1, torso: "val", chest: "val", hips: "val", top: 6, arms: "muscle", pants: 2, legs: "boots", width: 100, head: 100, legLen: 100 },
  };
  const CUSTOM_SLIDERS = { width: [80, 120], head: [85, 115], legLen: [85, 120] };
  const customChoice = { ...CUSTOM_DEFAULTS };
  const inRange = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // Variant groups ([data-v]) in the custom puppet, and the .fit wrapper in
  // each part that carries the size sliders.
  const customVariants = Array.from(rig.querySelectorAll(".puppet--custom [data-v]"));
  const customFits = {};
  rig.querySelectorAll(".puppet--custom .body[data-body] .fit").forEach((fit) => {
    customFits[fit.parentElement.dataset.body] = fit;
  });

  function applyFit() {
    const w = customChoice.width / 100;
    const h = customChoice.head / 100;
    const l = customChoice.legLen / 100;
    const set = (part, ax, ay, sx, sy) => {
      const fit = customFits[part];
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

  function applyCustom(save) {
    const root = document.documentElement.style;
    for (const [group, def] of Object.entries(CUSTOM_GROUPS)) {
      const palette = def.palettes[customChoice[group]] || def.palettes[0];
      def.vars.forEach((name, i) => root.setProperty(name, palette[i]));
    }
    const on = new Set([
      `hair-${customChoice.hairStyle}`,
      `back-${customChoice.hairStyle}`,
      `face-${customChoice.faceStyle}`,
      `torso-${customChoice.torso}`,
      `chest-${customChoice.chest}`,
      `hips-${customChoice.hips}`,
      `arm-${customChoice.arms}`,
      `legs-${customChoice.legs}`,
    ]);
    for (const el of customVariants) el.style.display = on.has(el.dataset.v) ? "" : "none";
    applyFit();
    if (save) {
      try {
        localStorage.setItem(CUSTOM_KEY, JSON.stringify(customChoice));
      } catch {
        // Storage is blocked or full: the look still changes for this visit.
      }
    }
  }

  // Load a saved look field by field and ignore bad values.
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "null");
    if (saved) {
      for (const [key, def] of Object.entries(CUSTOM_GROUPS)) {
        const i = Number(saved[key]);
        if (Number.isInteger(i) && i >= 0 && i < def.palettes.length) customChoice[key] = i;
      }
      for (const [key, list] of Object.entries(CUSTOM_STYLES)) {
        if (list.includes(saved[key])) customChoice[key] = saved[key];
      }
      if (typeof saved.preset === "string" && saved.preset in CUSTOM_PRESETS) customChoice.preset = saved.preset;
      for (const [key, range] of Object.entries(CUSTOM_SLIDERS)) {
        const v = Number(saved[key]);
        if (Number.isFinite(v)) customChoice[key] = inRange(Math.round(v), range[0], range[1]);
      }
    }
  } catch {
    // Bad saved data or blocked storage: keep the default look.
  }

  /* ------------------------------------------------------------------ *
   * Customize panel: shown only while the Custom puppet is active.
   * ------------------------------------------------------------------ */
  const customPanel = document.getElementById("customPanel");
  const customToggle = document.getElementById("customToggle");
  const customInputs = {
    preset: "optPreset",
    hairStyle: "optHairStyle",
    hairColor: "optHairColor",
    faceStyle: "optFace",
    skin: "optSkin",
    torso: "optTorso",
    chest: "optChest",
    hips: "optHips",
    top: "optTop",
    arms: "optArms",
    pants: "optPants",
    legs: "optLegs",
    width: "optWidth",
    head: "optHead",
    legLen: "optLegLen",
  };

  function syncPanel() {
    for (const [key, id] of Object.entries(customInputs)) {
      const input = document.getElementById(id);
      if (input) input.value = String(customChoice[key]);
    }
  }

  for (const [key, id] of Object.entries(customInputs)) {
    const input = document.getElementById(id);
    if (!input) continue;
    input.addEventListener("input", () => {
      // "Start from" fills every control at once.
      if (key === "preset") {
        const preset = CUSTOM_PRESETS[input.value];
        if (!preset) return;
        Object.assign(customChoice, preset);
        customChoice.preset = input.value;
        syncPanel();
        applyCustom(true);
        return;
      }
      if (key in CUSTOM_SLIDERS) {
        const range = CUSTOM_SLIDERS[key];
        customChoice[key] = inRange(Math.round(Number(input.value)), range[0], range[1]);
      } else if (CUSTOM_GROUPS[key]) {
        const i = Number(input.value);
        if (Number.isInteger(i) && i >= 0 && i < CUSTOM_GROUPS[key].palettes.length) customChoice[key] = i;
      } else if (CUSTOM_STYLES[key] && CUSTOM_STYLES[key].includes(input.value)) {
        customChoice[key] = input.value;
      }
      // Any change after a preset makes the look a custom one.
      if (customChoice.preset !== "custom") {
        customChoice.preset = "custom";
        const presetInput = document.getElementById(customInputs.preset);
        if (presetInput) presetInput.value = "custom";
      }
      applyCustom(true);
    });
  }

  function setPanelOpen(open) {
    customPanel.hidden = !open;
    customToggle.setAttribute("aria-expanded", String(open));
    customToggle.textContent = open ? "Done" : "Customize";
  }

  customToggle.addEventListener("click", () => setPanelOpen(customPanel.hidden));
  syncPanel();
  applyCustom(false);

  const bodyEls = new Map();
  rig.querySelectorAll(".body[data-body]").forEach((el) => {
    bodyEls.set(`${el.dataset.puppet}:${el.dataset.body}`, el);
  });

  function springDamping(k, zeta, massA, massB) {
    const reducedMass = (massA * massB) / (massA + massB);
    return 2 * zeta * Math.sqrt(k * reducedMass);
  }

  const puppets = PUPPET_DEFS.map((def, index) => {
    const el = rig.querySelector(`.puppet--${def.id}`);
    if (!el) throw new Error(`Missing puppet group: ${def.id}`);
    const bodies = [];
    const bodyById = new Map();

    for (const [id, part] of Object.entries(def.parts)) {
      const el = bodyEls.get(`${def.id}:${id}`);
      if (!el) throw new Error(`Missing rig part: ${def.id}:${id}`);

      const mass = part.mass;
      const inertia = mass * part.rg * part.rg;
      const body = {
        id,
        el,
        cx: part.cx,
        cy: part.cy,
        ext: part.ext,
        mass,
        inertia,
        rg: part.rg,
        gravity: !!part.gravity,
        kAng: inertia * part.freq * part.freq,
        cAng: 2 * part.zeta * inertia * part.freq,
        x: part.cx,
        y: part.cy,
        vx: 0,
        vy: 0,
        a: 0,
        omega: 0,
        fx: 0,
        fy: 0,
        torque: 0,
      };
      bodies.push(body);
      bodyById.set(id, body);
    }

    const joints = def.joints.map((j) => {
      const parent = bodyById.get(j.parent);
      const child = bodyById.get(j.child);
      if (!parent || !child) throw new Error(`Bad joint: ${j.parent} -> ${j.child}`);

      // Anchors are stored from each part's own center, so they turn with it.
      const pax = j.pivot[0] - parent.cx;
      const pay = j.pivot[1] - parent.cy;
      const cax = j.pivot[0] - child.cx;
      const cay = j.pivot[1] - child.cy;
      const rest = Math.hypot((child.cx + cax) - (parent.cx + pax), (child.cy + cay) - (parent.cy + pay));
      const reducedInertia = (parent.inertia * child.inertia) / (parent.inertia + child.inertia);

      return {
        id: j.id,
        parent,
        child,
        pax,
        pay,
        cax,
        cay,
        rest,
        k: j.k,
        c: springDamping(j.k, j.zeta, parent.mass, child.mass),
        maxExt: j.maxExt,
        kAng: reducedInertia * j.freq * j.freq,
        cAng: 2 * j.azeta * reducedInertia * j.freq,
        lastExt: 0,
        lastAngle: 0,
      };
    });

    return {
      id: def.id,
      el,
      // -1 puts the puppet left of the stage center, +1 to the right.
      slot: index === 0 ? -1 : 1,
      bodies,
      bodyById,
      joints,
      torso: bodyById.get("torso"),
      homeX: 0,
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    };
  });

  const puppetById = new Map(puppets.map((p) => [p.id, p]));
  const allBodies = puppets.flatMap((p) => p.bodies);

  // One puppet is shown at a time. The switcher boxes choose which one.
  const switchButtons = Array.from(document.querySelectorAll(".switch[data-puppet]"));
  let activeId = "dame";
  const isShown = (puppet) => puppet.id === activeId;

  /* ------------------------------------------------------------------ *
   * View mapping: design units -> stage pixels
   * ------------------------------------------------------------------ */
  const view = {
    w: 0,
    h: 0,
    k: 1,
    homeY: 0,
    stageLeft: 0,
    stageTop: 0,
  };

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  let drag = null;
  let sleeping = false;
  let quietTime = 0;
  let accumulator = 0;
  let lastFrame = 0;
  let lastTickAt = 0;
  let lastRafAt = -Infinity;
  let fallbackTimer = 0;

  function boundExtents(body) {
    const c = Math.cos(body.a);
    const s = Math.sin(body.a);
    return {
      rx: Math.sqrt((body.ext[0] * c) ** 2 + (body.ext[1] * s) ** 2),
      ry: Math.sqrt((body.ext[0] * s) ** 2 + (body.ext[1] * c) ** 2),
    };
  }

  function keepInView(body, puppet, bounce) {
    const { rx, ry } = boundExtents(body);

    let minX = puppet.left + rx;
    let maxX = puppet.right - rx;
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;

    let minY = puppet.top + ry;
    let maxY = puppet.bottom - ry;
    if (minY > maxY) minY = maxY = (minY + maxY) / 2;

    if (body.x < minX) {
      body.x = minX;
      if (body.vx < 0) body.vx *= -bounce;
    } else if (body.x > maxX) {
      body.x = maxX;
      if (body.vx > 0) body.vx *= -bounce;
    }

    if (body.y < minY) {
      body.y = minY;
      if (body.vy < 0) body.vy *= -bounce;
    } else if (body.y > maxY) {
      body.y = maxY;
      if (body.vy > 0) body.vy *= -bounce;
    }
  }

  function updateView() {
    const stageRect = stage.getBoundingClientRect();
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const floorH = floor.offsetHeight;
    // The shown puppet stands centered at full size. If more than one
    // puppet is ever shown together, they share the width side by side.
    const shown = puppets.filter(isShown);
    const gap = shown.length > 1 ? Math.max(8, w * 0.02) : 0;
    const buddyW = Math.min((w * (shown.length > 1 ? 0.94 : 0.8) - gap * (shown.length - 1)) / shown.length, h * 0.46, 470);
    const k = buddyW / DESIGN_W;
    const spacing = buddyW + gap;

    view.w = w;
    view.h = h;
    view.k = k;
    view.stageLeft = stageRect.left;
    view.stageTop = stageRect.top;

    // Home keeps the starting pose on the floor line, as before.
    view.homeY = h - floorH + floorH * 0.15 - 372 * k;

    for (const puppet of puppets) {
      const idx = shown.indexOf(puppet);
      puppet.homeX = w * 0.5 + (idx < 0 ? 0 : (idx - (shown.length - 1) / 2) * spacing);

      // Keep every part inside the stage, with a small edge pad in pixels.
      puppet.left = ORIGIN_X + (EDGE_PAD - puppet.homeX) / k;
      puppet.right = ORIGIN_X + (w - EDGE_PAD - puppet.homeX) / k;
      puppet.top = ORIGIN_Y + (EDGE_PAD - view.homeY) / k;
      puppet.bottom = ORIGIN_Y + (h - EDGE_PAD - view.homeY) / k;

      for (const body of puppet.bodies) keepInView(body, puppet, 0);
    }

    wake();
    resetClock();
    render();
  }

  function render() {
    const { k, homeY } = view;
    const kText = k.toFixed(5);

    for (const puppet of puppets) {
      if (!isShown(puppet)) continue;
      for (const body of puppet.bodies) {
        const sx = puppet.homeX + (body.x - ORIGIN_X) * k;
        const sy = homeY + (body.y - ORIGIN_Y) * k;
        const deg = (body.a * 180) / Math.PI;
        body.el.setAttribute(
          "transform",
          `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${deg.toFixed(2)}) scale(${kText}) translate(${-body.cx} ${-body.cy})`
        );
      }
    }
  }

  function toDesign(clientX, clientY, puppet) {
    return {
      x: ORIGIN_X + (clientX - view.stageLeft - puppet.homeX) / view.k,
      y: ORIGIN_Y + (clientY - view.stageTop - view.homeY) / view.k,
    };
  }

  /* ------------------------------------------------------------------ *
   * Forces
   * ------------------------------------------------------------------ */
  function applyJoint(joint, boost) {
    const { parent, child } = joint;

    // World pivot points, each carried by its own part.
    const pc = Math.cos(parent.a);
    const ps = Math.sin(parent.a);
    const px = parent.x + joint.pax * pc - joint.pay * ps;
    const py = parent.y + joint.pax * ps + joint.pay * pc;

    const cc = Math.cos(child.a);
    const cs = Math.sin(child.a);
    const cx = child.x + joint.cax * cc - joint.cay * cs;
    const cy = child.y + joint.cax * cs + joint.cay * cc;

    const rpx = px - parent.x;
    const rpy = py - parent.y;
    const rcx = cx - child.x;
    const rcy = cy - child.y;

    // Elastic bone: pull the two pivot points back together when stretched.
    const dx = cx - px;
    const dy = cy - py;
    const dist = Math.hypot(dx, dy) || 1e-6;
    const nx = dx / dist;
    const ny = dy / dist;
    const extension = dist - joint.rest;
    joint.lastExt = extension;

    const pivx = parent.vx - parent.omega * rpy;
    const pivy = parent.vy + parent.omega * rpx;
    const civx = child.vx - child.omega * rcy;
    const civy = child.vy + child.omega * rcx;
    const relativeSpeed = (civx - pivx) * nx + (civy - pivy) * ny;

    let pull = joint.k * boost * clamp(extension, -joint.maxExt, joint.maxExt) + joint.c * boost * relativeSpeed;
    pull = clamp(pull, -MAX_JOINT_FORCE, MAX_JOINT_FORCE);

    // Positive pull means stretched: move the child toward the parent.
    const fx = -pull * nx;
    const fy = -pull * ny;
    child.fx += fx;
    child.fy += fy;
    parent.fx -= fx;
    parent.fy -= fy;
    child.torque += rcx * fy - rcy * fx;
    parent.torque -= rpx * fy - rpy * fx;

    // Hinge: keep the child at its rest angle relative to the parent.
    const deltaAngle = child.a - parent.a;
    joint.lastAngle = deltaAngle;
    const relativeOmega = child.omega - parent.omega;
    const hinge = (joint.kAng * deltaAngle + joint.cAng * relativeOmega) * boost;
    child.torque -= hinge;
    parent.torque += hinge;
  }

  function applyPointerForce(dt, now) {
    const grabbed = drag.body;

    // Decay the estimated pointer velocity when the pointer stops moving.
    if (now - drag.lastMoveAt > 25) {
      const decay = Math.exp(-dt / 0.045);
      drag.vx *= decay;
      drag.vy *= decay;
    }

    const cosA = Math.cos(grabbed.a);
    const sinA = Math.sin(grabbed.a);
    const rx = drag.lx * cosA - drag.ly * sinA;
    const ry = drag.lx * sinA + drag.ly * cosA;

    const anchorX = grabbed.x + rx;
    const anchorY = grabbed.y + ry;
    const anchorVx = grabbed.vx - grabbed.omega * ry;
    const anchorVy = grabbed.vy + grabbed.omega * rx;

    let ax = POINTER_SPRING * (drag.tx - anchorX) + POINTER_DAMPING * (drag.vx - anchorVx);
    let ay = POINTER_SPRING * (drag.ty - anchorY) + POINTER_DAMPING * (drag.vy - anchorVy);

    const magnitude = Math.hypot(ax, ay);
    if (magnitude > MAX_POINTER_ACCEL) {
      const scale = MAX_POINTER_ACCEL / magnitude;
      ax *= scale;
      ay *= scale;
    }

    // The grabbed part gets the full pull, at the grabbed point so an
    // off-center grab can turn it. The rest of the body follows through
    // the joints and hangs from the held part.
    const grip = Math.max(grabbed.mass, GRIP_MASS);
    const fx = ax * grip;
    const fy = ay * grip;
    grabbed.fx += fx;
    grabbed.fy += fy;
    grabbed.torque += rx * fy - ry * fx;
  }

  function stepPhysics(dt, now) {
    for (const puppet of puppets) {
      if (!isShown(puppet)) continue;
      const holding = !!drag && drag.puppet === puppet;

      for (const body of puppet.bodies) {
        body.fx = 0;
        body.fy = 0;
        body.torque = 0;
      }

      for (const joint of puppet.joints) {
        const boost = drag && (joint.parent === drag.body || joint.child === drag.body) ? FOLLOW_BOOST : 1;
        applyJoint(joint, boost);
      }

      // While a part of this puppet is held, every part of it feels
      // gravity, so the puppet hangs from the held part. The torso upright
      // spring is off so the body can turn over. When nothing is held, only
      // the arms feel gravity and the torso holds them up, so the puppet
      // floats upright. The other puppet is not affected by the drag.
      const linearDamping = holding ? HOLD_LINEAR_DAMPING : LINEAR_DAMPING;
      const angularDamping = holding ? HOLD_ANGULAR_DAMPING : ANGULAR_DAMPING;
      let armWeight = 0;

      for (const body of puppet.bodies) {
        // Only the torso has its own upright spring. The other parts keep
        // their rest angle through their joint hinges, so they follow the
        // body and swing as arms, hands, hips, legs and head.
        if (body.kAng > 0 && !holding) {
          const nearestUpright = Math.round(body.a / FULL_TURN) * FULL_TURN;
          const upright = -(body.kAng * (body.a - nearestUpright) + body.cAng * body.omega);
          body.torque += clamp(upright, -MAX_RIGHTING_TORQUE, MAX_RIGHTING_TORQUE);
        }

        // Gravity pulls down. Both arms get the same pull, so both arms
        // hang and swing the same way. A held part carries the whole
        // puppet, so then every part gets the pull.
        if (holding || body.gravity) {
          const weight = body.mass * (holding ? HOLD_GRAVITY : GRAVITY);
          body.fy += weight;
          if (!holding) armWeight += weight;
        }

        // Light global damping lets the whole puppet drift to a stop.
        body.fx -= body.mass * linearDamping * body.vx;
        body.fy -= body.mass * linearDamping * body.vy;
        body.torque -= body.inertia * angularDamping * body.omega;
      }

      // With nothing held, the torso carries the weight of both arms, as
      // if a hand holds the puppet up by the body. The arms pull on the
      // shoulders and the torso holds them up, so the puppet does not fall
      // and the arms still hang.
      if (!holding) puppet.torso.fy -= armWeight;
    }

    if (drag) applyPointerForce(dt, now);

    for (const puppet of puppets) {
      if (!isShown(puppet)) continue;
      for (const body of puppet.bodies) {
        body.vx += (body.fx / body.mass) * dt;
        body.vy += (body.fy / body.mass) * dt;
        body.omega += (body.torque / body.inertia) * dt;

        const speed = Math.hypot(body.vx, body.vy);
        if (speed > MAX_SPEED) {
          const scale = MAX_SPEED / speed;
          body.vx *= scale;
          body.vy *= scale;
        }
        body.omega = clamp(body.omega, -MAX_OMEGA, MAX_OMEGA);

        body.x += body.vx * dt;
        body.y += body.vy * dt;
        body.a += body.omega * dt;

        keepInView(body, puppet, BOUND_BOUNCE);
      }
    }
  }

  function motionAmount() {
    let motion = 0;
    let count = 0;
    for (const puppet of puppets) {
      if (!isShown(puppet)) continue;
      for (const body of puppet.bodies) {
        motion += Math.abs(body.vx) + Math.abs(body.vy);
        motion += Math.abs(body.omega) * body.rg * 0.6;
        count++;
      }
    }
    motion /= count || 1;
    for (const puppet of puppets) {
      if (!isShown(puppet)) continue;
      for (const joint of puppet.joints) {
        motion += Math.abs(joint.lastExt) * 0.08;
        motion += Math.abs(joint.lastAngle) * joint.child.rg * 0.08;
      }
    }
    return motion;
  }

  function wake() {
    sleeping = false;
    quietTime = 0;
  }

  // Start a fresh time window. Only call this when the page or the layout
  // changes, never on pointer moves: real browsers deliver pointer moves
  // right before a frame, and high-rate touch screens send many moves per
  // frame. Resetting the timer on each move would starve the physics step.
  function resetClock() {
    const now = performance.now();
    lastFrame = now;
    lastTickAt = now;
    accumulator = 0;
  }

  // A 60 Hz timer backs up requestAnimationFrame. It does nothing while
  // frames are running, and keeps the simulation alive in panes that pause
  // frames (for example a hidden or covered preview).
  function kickFallback() {
    if (fallbackTimer) return;
    fallbackTimer = window.setInterval(() => {
      if (sleeping && !drag) {
        window.clearInterval(fallbackTimer);
        fallbackTimer = 0;
        return;
      }
      const now = performance.now();
      if (now - lastTickAt > 24) tick(now);
    }, 16);
  }

  /* ------------------------------------------------------------------ *
   * Pointer drag: press any part, pull it, and let the links react.
   * ------------------------------------------------------------------ */
  function onPointerDown(event) {
    if (drag) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const partEl = event.target.closest ? event.target.closest("[data-body]") : null;
    if (!partEl) return;

    const puppet = puppetById.get(partEl.dataset.puppet);
    const body = puppet && puppet.bodyById.get(partEl.dataset.body);
    if (!body) return;

    event.preventDefault();

    try {
      rig.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events cannot be captured; dragging still works.
    }

    const point = toDesign(event.clientX, event.clientY, puppet);
    const cosA = Math.cos(body.a);
    const sinA = Math.sin(body.a);
    const dx = point.x - body.x;
    const dy = point.y - body.y;

    drag = {
      pointerId: event.pointerId,
      puppet,
      body,
      // Offset from the body center to the grabbed point, in body space.
      lx: dx * cosA + dy * sinA,
      ly: -dx * sinA + dy * cosA,
      tx: point.x,
      ty: point.y,
      vx: 0,
      vy: 0,
      lastX: point.x,
      lastY: point.y,
      lastTime: performance.now(),
      lastMoveAt: performance.now(),
    };

    rig.classList.add("is-dragging");
    stage.classList.add("is-dragging");
    wake();
    tick(performance.now());
    kickFallback();
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;

    const point = toDesign(event.clientX, event.clientY, drag.puppet);
    const now = performance.now();
    const dt = clamp((now - drag.lastTime) / 1000, 0.004, 0.08);

    const instantVx = clamp((point.x - drag.lastX) / dt, -3500, 3500);
    const instantVy = clamp((point.y - drag.lastY) / dt, -3500, 3500);

    // Smooth the pointer velocity estimate so link damping does not chatter.
    drag.vx += (instantVx - drag.vx) * 0.55;
    drag.vy += (instantVy - drag.vy) * 0.55;

    drag.tx = point.x;
    drag.ty = point.y;
    drag.lastX = point.x;
    drag.lastY = point.y;
    drag.lastTime = now;
    drag.lastMoveAt = now;

    // Step and draw here as well as in the frame loop. This keeps a drag
    // working when frames are paused or slowed down.
    tick(now);
    kickFallback();
  }

  function endDrag(event) {
    if (!drag) return;
    if (event && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return;

    const pointerId = drag.pointerId;
    drag = null;

    // A soft catch on release: keep some momentum for a small glide, but
    // do not let a fast flick throw the puppet across the room.
    for (const body of allBodies) {
      body.vx *= RELEASE_KEEP;
      body.vy *= RELEASE_KEEP;
      body.omega *= RELEASE_KEEP + 0.15;
    }

    try {
      if (rig.hasPointerCapture(pointerId)) rig.releasePointerCapture(pointerId);
    } catch {
      // No capture to release.
    }

    rig.classList.remove("is-dragging");
    stage.classList.remove("is-dragging");
    wake();

    const now = performance.now();
    if (now - lastRafAt > 250) {
      // Frames are paused (hidden tab or covered preview). Finish the
      // spring settle now so the puppet is not left frozen mid-stretch.
      settleWithoutFrames(now);
    } else {
      tick(now);
      kickFallback();
    }
  }

  function settleWithoutFrames(now) {
    const maxSteps = Math.ceil(5 / STEP);
    for (let i = 0; i < maxSteps; i++) {
      stepPhysics(STEP, now);
      if (motionAmount() < SLEEP_MOTION) break;
    }
    for (const body of allBodies) {
      body.vx = 0;
      body.vy = 0;
      body.omega = 0;
    }
    accumulator = 0;
    quietTime = 0;
    sleeping = true;
    render();
  }

  // Advance the simulation to "now" and draw the result. Called by the
  // frame loop, by pointer moves, and by the fallback timer.
  function tick(now) {
    if (!(now > lastFrame)) return;
    let dt = (now - lastFrame) / 1000;
    lastFrame = now;
    lastTickAt = now;
    if (dt > 0.05) dt = 0.05;

    if (drag) {
      sleeping = false;
      quietTime = 0;
    }
    if (sleeping) return;

    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 16) {
      stepPhysics(STEP, now);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 16) accumulator = 0;

    render();

    if (!drag) {
      if (motionAmount() < SLEEP_MOTION) {
        quietTime += dt;
        if (quietTime > SLEEP_DELAY) {
          for (const body of allBodies) {
            body.vx = 0;
            body.vy = 0;
            body.omega = 0;
          }
          sleeping = true;
        }
      } else {
        quietTime = 0;
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now();
    lastRafAt = now;
    tick(now);
  }

  rig.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  rig.addEventListener("lostpointercapture", endDrag);
  rig.addEventListener("dragstart", (event) => event.preventDefault());
  rig.addEventListener("contextmenu", (event) => event.preventDefault());

  if ("ResizeObserver" in window) {
    new ResizeObserver(updateView).observe(stage);
  } else {
    window.addEventListener("resize", updateView);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      resetClock();
      if (!sleeping) kickFallback();
    }
  });

  /* ------------------------------------------------------------------ *
   * Switcher: show one puppet at a time. The boxes at the top choose it.
   * ------------------------------------------------------------------ */
  const RIG_LABELS = {
    dame: "Draggable Dame, an elastic cartoon puppet made of geometric parts. Drag any part to pull her around. Use the boxes at the top to switch puppets.",
    pixie: "Draggable Pixie, an elastic cartoon puppet made of geometric parts. Drag any part to pull her around. Use the boxes at the top to switch puppets.",
    val: "Draggable Val, an elastic cartoon puppet made of geometric parts. Drag any part to pull her around. Use the boxes at the top to switch puppets.",
    custom: "Draggable Custom, an elastic cartoon puppet made of geometric parts. Drag any part to pull her around. Use the Customize button to change her hair, face, arms, legs, colours and size. Use the boxes at the top to switch puppets.",
  };

  function showPuppet(id) {
    const next = puppetById.get(id);
    if (!next || id === activeId) return;

    // A drag that is still down ends before the puppet goes away.
    if (drag) endDrag(null);

    const leaving = puppetById.get(activeId);
    activeId = id;

    for (const puppet of puppets) {
      puppet.el.style.display = isShown(puppet) ? "" : "none";
    }

    // The hidden puppet stays where it was left, with no leftover speed.
    for (const body of leaving.bodies) {
      body.vx = 0;
      body.vy = 0;
      body.omega = 0;
    }

    for (const button of switchButtons) {
      const on = button.dataset.puppet === activeId;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", String(on));
    }
    rig.setAttribute("aria-label", RIG_LABELS[activeId] || RIG_LABELS.dame);

    // The Customize button and panel belong to the Custom puppet only. The
    // panel opens on wide screens and starts closed on small ones.
    const onCustom = activeId === "custom";
    customToggle.hidden = !onCustom;
    setPanelOpen(onCustom && window.innerWidth >= 900);

    updateView();
  }

  for (const puppet of puppets) {
    puppet.el.style.display = isShown(puppet) ? "" : "none";
  }
  for (const button of switchButtons) {
    button.addEventListener("click", () => showPuppet(button.dataset.puppet));
  }

  updateView();
  requestAnimationFrame(frame);
})();
