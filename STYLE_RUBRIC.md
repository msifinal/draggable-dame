# Draggable Dame — style and physics rubric

Reference: the far-right character in the supplied image (blue top, dark bob, brown bow).
Checked against headless Chrome renders at 1440 × 810 and 390 × 844.

| # | Check | Pass looks like | Result |
|---|-------|-----------------|--------|
| 1 | Character match | Far-right figure: dark auburn bob, two-lobe brown bow, cream face and round hands, blue top with two round upper forms and one large oval body, charcoal round hips, two charcoal tapered legs. | **Pass.** Same 13 parts, stacking order and proportions as the first rig. |
| 2 | Geometric rig | Every part is a clean primitive or simple polygon (ellipse, circle, rounded trapezoid, tapered sleeve). No raster art and no traced bitmap. | **Pass.** Each part is an SVG circle, ellipse, rounded trapezoid or tapered polygon, and each is its own rigid group. |
| 3 | Line work | Near-black ink outline on every part. Same weight across the rig (about 1.4% of character width). Rounded joins and caps. No outline-less floating pieces. | **Pass.** `#0b0f11`, 5.5 SVG units (about 1.3% of the 420-unit body width), round joins and caps. |
| 4 | Palette | Cream, blue, charcoal and auburn close to the reference. Background is charcoal-green with muted green grid and circuit traces. No bright or off-palette accent colors. | **Pass.** See measured color check below. |
| 5 | Volume and light | Soft gradient shading on body, chest forms, sleeves, hands, hips and legs. Light comes from the upper left. Dark edges, lighter upper areas. | **Pass.** Radial and linear gradients with light stops at the upper left. |
| 6 | Shadows and highlights on each other | Upper parts cast a soft dark shadow and a soft light rim onto the parts below them. The effect moves with the parts. No ground or floor shadow. | **Pass.** Each upper part has a dark drop shadow and a negative-offset pale drop shadow in stacking order. Legs and bow are bottom layers and cast nothing. No floor shadow exists in the markup. |
| 7 | Face | Sleepy, unimpressed look: two closed half-lid eye arcs with lashes, no pupils, and a small tilted open oval mouth. No nose, no smile, no blush. | **Pass.** Both eyes and the tilted oval mouth are present; no extra features. |
| 8 | Hair and bow | Rounded bob with swept face opening, broad right side and pointed lower locks. Fan-shaped two-lobe bow sits at the upper right, behind the hair. | **Pass.** Bow is two overlapping petals behind the hair. It follows the head angle through its own elastic joint. |
| 9 | Pose | Viewer-left hand up by the cheek, viewer-right arm angled down and out, legs apart. Head sits slightly right of the body center, as in the reference. | **Pass at rest.** Parts may stretch, tilt or turn while dragged and return to this pose. |
| 10 | Scene | Dark gridded room, green circuit-board traces, dark angled floor, soft vignette. No text, menus, buttons, HUD, or extra controls. | **Pass.** Headless captures contain only the room and the puppet. |
| 11 | Stretchy skeleton and drag | Every part is a separate body with mass, velocity and rotation. Arms pivot at the shoulders and wrists, legs at the hips, and the head, hips, chest forms and bow hang from their parents. Each joint is an elastic bone that stretches and a hinge that returns to its rest angle. Dragging any part pulls the body through the skeleton. Parts recover the reference pose after release. Drags keep working with fast touch input and when animation frames are paused. | **Pass.** 13 rigid parts, 12 joints (pivot spring plus angle spring), one upright spring on the torso, fixed 240 Hz substeps. Joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first. Pointer and touch drags step the physics directly. See skeleton checks below. |
| 12 | Restraint | Only the scene and the draggable puppet. No new menus, panels, counters, sounds or game systems. | **Pass.** No menus, buttons, text, audio or extra systems. |

## Palette check (rendered pixel vs. reference sample)

| Area | Rendered | Reference |
|------|----------|-----------|
| Torso middle | `#4d8eaa` | `#4688a4` |
| Torso highlight | `#75b1ca` | `#73a6bb` |
| Hair | `#682e26` | `#5f2c26` |
| Bow | `#7a392e` | about `#7a463c` |
| Face and hands | `#f9f4d4` to `#fcf8dc` | `#fdfddd` |
| Hips | `#3c3e41` to `#444547` | `#414141` to `#4c4c4c` |
| Legs | `#4a4b4d` to `#2c2d2e` | `#4c4c4c` to `#2c2c2c` |
| Torso under the right chest form | `#305767` in cast shadow vs. `#38738c` nearby | darker than the lit torso |
| Floor below the feet | plain floor, no shadow shape | — |

## Skeleton checks (desktop 1440 × 810 and phone 390 × 844)

Each move below is a real pointer or touch drag. "Settle" is the time after the pointer lifts until every joint is under 1 px of stretch, every joint angle is under 1°, every part is within 1.5 px of its rest place relative to the torso, and the torso is within 1° of upright. The physics runs at 240 Hz. The joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first.

| Check | Result |
|-------|--------|
| Torso drag, 170 px right and 70 px up | Torso follows 173 px. Limbs swing from their joints: right sleeve turns up to 15°; largest stretch 7.1 px. Settle 0.91 s. At 1.0 s: 0.1 px stretch, 0.1° max angle, 0.3 px pose error. |
| Right hand drag, 150 px right and 110 px up | Right sleeve turns up to 24° at the shoulder and holds 15.6° during the hold. Torso follows 124 px right and 69 px up. Stretch stays at or below 5.0 px. Settle 0.56 s. |
| Left hand drag, 130 px left and 30 px up | Left sleeve turns up to 15.4° at the shoulder. Torso follows 129 px left and 32 px up. Stretch stays at or below 5.9 px. Settle 0.48 s. |
| Right sleeve drag, 120 px up | Whole puppet rises 122 px with the sleeve. Largest stretch 6.2 px. Settle 0.65 s. |
| Right leg middle drag, 140 px right and 60 px up | Leg joint turns up to 15.2° at the hip. The hip follows 111 px, the torso 108 px and the other hip 108 px, while the leg itself moves 138 px. Largest stretch 5.1 px. Settle 1.08 s. At 1.0 s: 0.2 px stretch, 0.4° max angle. |
| Left leg middle drag, 150 px left and 50 px up | Leg joint turns up to 17.1° at the hip. The hip follows 114 px and the torso 112 px, while the leg moves 147 px. Largest stretch 4.5 px. Settle 0.47 s. |
| Head drag, 130 px right and 90 px up | Head and torso travel together: torso 128 px right and 92 px up. Largest stretch 5.2 px. Settle 0.91 s. |
| Right chest form drag, 130 px right and 80 px up | Torso follows 131 px right and 81 px up. Largest stretch 6.4 px. Settle 0.78 s. |
| Phone 390 × 844 touch drag on the right leg middle, 60 px right and 35 px up | Leg moves 59 px; torso follows 48 px and both hips 48 to 49 px. Settle 0.40 s. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the right hand, 45 px right and 45 px up | Hand moves 45 px; torso follows 37 px. Settle 0.53 s. Page scroll stays (0, 0). |
| Paused animation frames (hidden tab) | With the frame loop stopped, a leg-middle drag moves the leg 99 px and the torso 78 px; a hand drag turns the right sleeve 12.1° and moves the torso 68 px. After release the pose is at rest on the first sample: 0 px stretch, 0° angles. |

Stretch is the gap between the two pivot points of a joint, in screen pixels. Angles are measured from the rendered part transforms. The paused-frame check stops `requestAnimationFrame` in the page so the release path runs without frames.

## Result

All 12 checks pass. The character is still a simplified geometric interpretation, not a duplicate of the reference drawing.

Verified at 1440 × 810 and 390 × 844 with real mouse drags and emulated touch in headless Chrome, plus a hidden live-preview check. A physical touch device, Safari and Firefox were not tested.
