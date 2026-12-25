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
| 8 | Hair and bow | Rounded bob with swept face opening, broad right side and pointed lower locks. Fan-shaped two-lobe bow sits at the upper right, behind the hair. | **Pass.** Bow is two overlapping petals on one pivot, behind the hair. It now follows head angles with a small elastic lag. |
| 9 | Pose | Viewer-left hand up by the cheek, viewer-right arm angled down and out, legs apart. Head sits slightly right of the body center, as in the reference. | **Pass at rest.** Parts may stretch, tilt or turn while dragged and return to this pose. |
| 10 | Scene | Dark gridded room, green circuit-board traces, dark angled floor, soft vignette. No text, menus, buttons, HUD, or extra controls. | **Pass.** Headless captures contain only the room and the puppet. |
| 11 | Elastic physics and drag | Every part is a separate body with mass, velocity and rotation. Neighbor springs stretch, wobble and pull the puppet along. Dragging any part moves the puppet and the parts recover their pose after release. Drags keep working with fast touch input and when animation frames are paused. | **Pass.** 13 rigid parts, 12 center-to-center links, 12 soft pose tethers, angular springs, fixed 120 Hz substeps. Pointer moves step the physics directly. See physics checks below. |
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

## Physics checks (desktop 1440 × 810 and phone 390 × 844)

| Check | Result |
|-------|--------|
| Desktop mouse drag on the torso, 220 px right and 60 px up | Drag starts, and the torso moves 225 px during the pull. After release, pose error is 0.01 px and all part angles are 0°. Page scroll stays (0, 0). |
| Desktop touch drag, 70 touch moves | Torso moves 207 px during the pull. Pose error is 0.01 px after release. |
| Fast touch input, 150 touch pointer moves over 1.35 s (about 111 Hz) | Torso moves 171 px for a 170 px pull. After release, pose error is 0.01 px. |
| Phone touch drag on the torso, 50 px left and 30 px up | Torso moves 57.5 px during the pull. Pose error is 0 px after release. All parts stay inside 390 × 844. |
| Phone touch drag on the right hand | Hand moves 81 px during the pull, and the torso follows. Page scroll stays (0, 0). |
| Covered preview pane with animation frames paused | Real mouse drag moves the torso from x 698.5 to x 1005.5 while held. After release, the puppet settles upright with 0.02 px pose error. |

Pose error is the largest part offset from the rest pose relative to the torso, in screen pixels. The fast-touch check uses controlled touch pointer moves inside the page, because external input in the test browser cannot reach 240 Hz.

## Result

All 12 checks pass. The character is still a simplified geometric interpretation, not a duplicate of the reference drawing.

Verified at 1440 × 810 and 390 × 844 with real mouse input in the live preview pane and emulated touch in headless Chrome. A physical touch device, Safari and Firefox were not tested.
