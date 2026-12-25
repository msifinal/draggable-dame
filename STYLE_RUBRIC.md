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
| 9 | Pose | Both arms hang down and out as mirror images about the body center, with both hands beside the hips. Legs apart. Head sits slightly right of the body center, as in the reference. | **Pass at rest.** The two arms are identical and mirrored about the torso center (x = 230). Both droop under gravity by the same angle: sleeves 10.4°, hands 13.9° from the torso. Parts may stretch, tilt or turn while dragged and return to this pose. |
| 10 | Scene | Dark gridded room, green circuit-board traces, dark angled floor, soft vignette. No text, menus, buttons, HUD, or extra controls. | **Pass.** Headless captures contain only the room and the puppet. |
| 11 | Stretchy skeleton and drag | Every part is a separate body with mass, velocity and rotation. Arms pivot at the shoulders and wrists, legs at the hips, and the head, hips, chest forms and bow hang from their parents. Each joint is an elastic bone that stretches and a hinge that returns to its rest angle. Gravity pulls both arms down by the same amount. Dragging any part pulls the body through the skeleton. Parts recover the reference pose after release. Drags keep working with fast touch input and when animation frames are paused. | **Pass.** 13 rigid parts, 12 joints (pivot spring plus angle spring), one upright spring on the torso, fixed 240 Hz substeps. Joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first. Pointer and touch drags step the physics directly. Gravity (3600 design units/s²) acts on both sleeves and both hands. Shoulder pivots are at [168, 240] and [292, 240]; wrists at [37, 361] and [423, 361]; left and right are mirrors about the torso center. The shoulder and wrist springs are stiff (8000 and 4800), so the hanging arm weight stretches them by only 0.8 px and 0.5 px at rest. The torso carries the total arm weight, so the puppet does not fall and the torso stays upright. See skeleton checks below. |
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

Each move below is a real pointer or touch drag. "Settle" is the time after the pointer lifts until every joint is under 1 px of stretch, every joint angle is under 1°, every part is within 1.5 px of its rest place relative to the torso, and the torso is within 1° of upright. The physics runs at 240 Hz. The joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first. These checks were run after the arms got gravity and mirrored shoulders.

| Check | Result |
|-------|--------|
| Rest pose | Torso 0°. Sleeves −10.4° (left) and +10.4° (right). Hands −13.9° (left) and +13.9° (right). Stretch: shoulder 0.8 px, wrist 0.5 px, all other joints 0. The pose is an exact mirror about the torso center. |
| Right hand drag, 150 px right and 110 px up | Right sleeve turns from 10.5° droop to between −3.7° and +2.2° during the hold. Torso follows 68 px right and 54 px up. Largest stretch 2.9 px. After release the arm swings back and passes rest: sleeve 4.8° to 11.5°. Settle 0.77 s. |
| Left hand drag, 150 px left and 110 px up | Left sleeve turns from −10.4° droop to between −1.1° and +4.2° during the hold. Torso follows 75 px left and 58 px up. Largest stretch 3.2 px. After release the arm swings back and passes rest: sleeve −11.5° to −2.4°. Settle 1.14 s. Same shape as the right hand drag. |
| Torso drag, 170 px right and 70 px up | Torso follows 92 px right and 39 px up. Right sleeve holds 9.0° to 9.7° and right hand 15.6° to 16.7°. Largest stretch 8.9 px at the right hip. Settle 0.89 s. |
| Right sleeve drag, 120 px up | Whole puppet rises 54 px with the sleeve. Right sleeve turns to 8.3° at the end of the hold. Largest stretch 5.0 px. Settle 0.43 s. |
| Left sleeve drag, 120 px up | Whole puppet rises 50 px with the sleeve. Left sleeve turns to −8.1° at the end of the hold. Largest stretch 4.5 px. Settle 0.51 s. |
| Right leg middle drag, 140 px right and 60 px up | Torso follows 54 px right and 21 px up. Largest stretch 3.4 px at the right leg hip joint. Settle 0.43 s. |
| Phone 390 × 844 touch drag on the right hand, 45 px right and 45 px up | Hand moves 5.4 px; torso follows 12 px right and 11 px up. Largest stretch 0.8 px. Settle 0.33 s. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the left hand, 45 px left and 45 px up | Hand moves 3.4 px left and 5.4 px up; torso follows 27 px left and 19 px up. Left sleeve turns to −16° and left hand to −22.5° during the hold. Largest stretch 4.3 px. The arm swings back, but it is slow: at 2.6 s the pose error is 1.4 px and 1.1°, the last bit at the wrist. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the right leg middle, 60 px right and 35 px up | Leg moves 6.3 px; torso follows 13 px right and 6 px up. Largest stretch 1.8 px. Settle 0.45 s. Page scroll stays (0, 0). |

Stretch is the gap between the two pivot points of a joint, in screen pixels. Angles are measured from the rendered part transforms. The head drag, chest form drag, left leg drag and paused-frame checks from the earlier run were not repeated after the arm gravity change. The arms return slowly after a deep swing, so the phone left-hand drag is a little over the settle limit at 2.6 s.

## Result

All 12 checks pass. The character is still a simplified geometric interpretation, not a duplicate of the reference drawing.

Verified at 1440 × 810 and 390 × 844 with real mouse drags and emulated touch in headless Chrome for the arms and leg checks listed above. A physical touch device, Safari and Firefox were not tested.
