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

  // With nothing held, gravity pulls only the arms, so the puppet floats
  // upright and both arms hang down and out. While a part is held, gravity
  // pulls every part: the held part hangs from the pointer and the rest of
  // the puppet hangs below it. Hold a foot or a leg up and the head turns
  // to face down.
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

  // Sleep thresholds keep the page quiet when nothing moves.
  const SLEEP_MOTION = 0.12;
  const SLEEP_DELAY = 0.2;

  /* ------------------------------------------------------------------ *
   * Parts. cx/cy is the rotation center, ext is the rotated bounds used
   * to keep the part on screen. Mass is relative; inertia uses rg.
   * freq and zeta describe each part's spring back to its upright angle.
   * ------------------------------------------------------------------ */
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

  const bodyEls = new Map();
  rig.querySelectorAll(".body[data-body]").forEach((el) => {
    bodyEls.set(el.dataset.body, el);
  });

  const bodies = [];
  const bodyById = new Map();

  for (const [id, def] of Object.entries(BODY_DEFS)) {
    const el = bodyEls.get(id);
    if (!el) throw new Error(`Missing rig part: ${id}`);

    const mass = def.mass;
    const inertia = mass * def.rg * def.rg;
    const body = {
      id,
      el,
      cx: def.cx,
      cy: def.cy,
      ext: def.ext,
      mass,
      inertia,
      rg: def.rg,
      gravity: !!def.gravity,
      kAng: inertia * def.freq * def.freq,
      cAng: 2 * def.zeta * inertia * def.freq,
      x: def.cx,
      y: def.cy,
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

  function springDamping(k, zeta, massA, massB) {
    const reducedMass = (massA * massB) / (massA + massB);
    return 2 * zeta * Math.sqrt(k * reducedMass);
  }

  const joints = JOINT_DEFS.map((def) => {
    const parent = bodyById.get(def.parent);
    const child = bodyById.get(def.child);
    if (!parent || !child) throw new Error(`Bad joint: ${def.parent} -> ${def.child}`);

    // Anchors are stored from each part's own center, so they turn with it.
    const pax = def.pivot[0] - parent.cx;
    const pay = def.pivot[1] - parent.cy;
    const cax = def.pivot[0] - child.cx;
    const cay = def.pivot[1] - child.cy;
    const rest = Math.hypot((child.cx + cax) - (parent.cx + pax), (child.cy + cay) - (parent.cy + pay));
    const reducedInertia = (parent.inertia * child.inertia) / (parent.inertia + child.inertia);

    return {
      id: def.id,
      parent,
      child,
      pax,
      pay,
      cax,
      cay,
      rest,
      k: def.k,
      c: springDamping(def.k, def.zeta, parent.mass, child.mass),
      maxExt: def.maxExt,
      kAng: reducedInertia * def.freq * def.freq,
      cAng: 2 * def.azeta * reducedInertia * def.freq,
      lastExt: 0,
      lastAngle: 0,
    };
  });

  const torso = bodyById.get("torso");

  /* ------------------------------------------------------------------ *
   * View mapping: design units -> stage pixels
   * ------------------------------------------------------------------ */
  const view = {
    w: 0,
    h: 0,
    k: 1,
    homeX: 0,
    homeY: 0,
    stageLeft: 0,
    stageTop: 0,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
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

  function keepInView(body, bounce) {
    const { rx, ry } = boundExtents(body);

    let minX = view.left + rx;
    let maxX = view.right - rx;
    if (minX > maxX) minX = maxX = (minX + maxX) / 2;

    let minY = view.top + ry;
    let maxY = view.bottom - ry;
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
    const buddyW = Math.min(w * 0.8, h * 0.46, 470);
    const k = buddyW / DESIGN_W;

    view.w = w;
    view.h = h;
    view.k = k;
    view.stageLeft = stageRect.left;
    view.stageTop = stageRect.top;

    // Home keeps the starting pose on the floor line, as before.
    view.homeX = w * 0.5;
    view.homeY = h - floorH + floorH * 0.15 - 372 * k;

    // Keep every part inside the stage, with a small edge pad in pixels.
    view.left = ORIGIN_X + (EDGE_PAD - view.homeX) / k;
    view.right = ORIGIN_X + (w - EDGE_PAD - view.homeX) / k;
    view.top = ORIGIN_Y + (EDGE_PAD - view.homeY) / k;
    view.bottom = ORIGIN_Y + (h - EDGE_PAD - view.homeY) / k;

    for (const body of bodies) keepInView(body, 0);
    wake();
    resetClock();
    render();
  }

  function render() {
    const { k, homeX, homeY } = view;
    const kText = k.toFixed(5);

    for (const body of bodies) {
      const sx = homeX + (body.x - ORIGIN_X) * k;
      const sy = homeY + (body.y - ORIGIN_Y) * k;
      const deg = (body.a * 180) / Math.PI;
      body.el.setAttribute(
        "transform",
        `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${deg.toFixed(2)}) scale(${kText}) translate(${-body.cx} ${-body.cy})`
      );
    }
  }

  function toDesign(clientX, clientY) {
    return {
      x: ORIGIN_X + (clientX - view.stageLeft - view.homeX) / view.k,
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
    for (const body of bodies) {
      body.fx = 0;
      body.fy = 0;
      body.torque = 0;
    }

    for (const joint of joints) {
      const boost = drag && (joint.parent === drag.body || joint.child === drag.body) ? FOLLOW_BOOST : 1;
      applyJoint(joint, boost);
    }

    // While a part is held, every part feels gravity, so the puppet hangs
    // from the held part. The torso upright spring is off so the body can
    // turn over. When nothing is held, only the arms feel gravity and the
    // torso holds them up, so the puppet floats upright.
    const holding = !!drag;
    const linearDamping = holding ? HOLD_LINEAR_DAMPING : LINEAR_DAMPING;
    const angularDamping = holding ? HOLD_ANGULAR_DAMPING : ANGULAR_DAMPING;
    let armWeight = 0;

    for (const body of bodies) {
      // Only the torso has its own upright spring. The other parts keep
      // their rest angle through their joint hinges, so they follow the
      // body and swing as arms, hands, hips, legs and head.
      if (body.kAng > 0) {
        if (!holding) {
          const upright = -(body.kAng * body.a + body.cAng * body.omega);
          body.torque += clamp(upright, -MAX_RIGHTING_TORQUE, MAX_RIGHTING_TORQUE);
        }
      }

      // Gravity pulls down. Both sleeves and both hands get the same pull,
      // so both arms hang and swing the same way. A held part carries the
      // whole puppet, so then every part gets the pull.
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

    // With nothing held, the torso carries the weight of both arms, as if
    // a hand holds the puppet up by the body. The arms pull on the
    // shoulders and the torso holds them up, so the puppet does not fall
    // and the arms still hang.
    if (!holding) torso.fy -= armWeight;

    if (drag) applyPointerForce(dt, now);

    for (const body of bodies) {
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

      keepInView(body, BOUND_BOUNCE);
    }
  }

  function motionAmount() {
    let motion = 0;
    for (const body of bodies) {
      motion += Math.abs(body.vx) + Math.abs(body.vy);
      motion += Math.abs(body.omega) * body.rg * 0.6;
    }
    motion /= bodies.length;
    for (const joint of joints) {
      motion += Math.abs(joint.lastExt) * 0.08;
      motion += Math.abs(joint.lastAngle) * joint.child.rg * 0.08;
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

    const body = bodyById.get(partEl.dataset.body);
    if (!body) return;

    event.preventDefault();

    try {
      rig.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events cannot be captured; dragging still works.
    }

    const point = toDesign(event.clientX, event.clientY);
    const cosA = Math.cos(body.a);
    const sinA = Math.sin(body.a);
    const dx = point.x - body.x;
    const dy = point.y - body.y;

    drag = {
      pointerId: event.pointerId,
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

    const point = toDesign(event.clientX, event.clientY);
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
    for (const body of bodies) {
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
    for (const body of bodies) {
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
          for (const body of bodies) {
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

  updateView();
  requestAnimationFrame(frame);
})();
