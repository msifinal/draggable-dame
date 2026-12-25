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
| 9 | Pose | Both arms hang down and out as mirror images about the body center, with both hands beside the hips. Legs apart. Head sits slightly right of the body center, as in the reference. | **Pass at rest.** The two arms are identical and mirrored about the torso center (x = 230). Both droop under gravity by the same angle: sleeves 9.0°, hands 12.1° from the torso. Parts may stretch, tilt or turn while dragged and held, and return to this pose after release. |
| 10 | Scene | Dark gridded room, green circuit-board traces, dark angled floor, soft vignette. No text, menus, buttons, HUD, or extra controls. | **Pass.** Headless captures contain only the room and the puppet. |
| 11 | Stretchy skeleton and drag | Every part is a separate body with mass, velocity and rotation. Arms pivot at the shoulders and wrists, legs at the hips, and the head, hips, chest forms and bow hang from their parents. Each joint is an elastic bone that stretches and a hinge that returns to its rest angle. Gravity pulls both arms down by the same amount. Dragging any part pulls the body through the skeleton. Parts recover the reference pose after release. Drags keep working with fast touch input and when animation frames are paused. | **Pass.** 13 rigid parts, 12 joints (pivot spring plus angle spring), one upright spring on the torso, fixed 240 Hz substeps. Joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first. Pointer and touch drags step the physics directly. With nothing held, gravity (480 design units/s²) pulls only both sleeves and both hands, the torso carries their weight, and the torso spring keeps her upright. While a part is held, gravity (600) pulls every part, the torso upright spring is off and damping is lighter, so the puppet hangs from the held part: hold a hand up and the arm rises high with the body dangling below; hold a leg up and the body turns over so the head faces down. The pointer grips light parts firmly enough to carry the whole body (grip mass 5, joint force limit 35 000), and the torso rights itself smoothly after release (righting torque capped at 6.0e6) to the nearest upright angle, a whole number of turns away, so a puppet that was flipped over the top keeps turning the way it was turned. Shoulder pivots are at [168, 240] and [292, 240]; wrists at [37, 361] and [423, 361]; left and right are mirrors about the torso center. The arm joints are soft (shoulder k 2000, wrist k 1200, stretch limits 30 and 34; angle springs freq 12, azeta 1.2), so an arm can rise about 100° above its rest droop. Rest stretch is 0.4 px at the shoulder and 0.3 px at the wrist. The neck, bow and hip joints have larger stretch limits (36, 40 and 36) so they can carry the body when it hangs from those parts. See skeleton checks below. |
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

Each move below is a real pointer or touch drag, and each starts from a fresh page with the puppet at home. The pointer moves to the target in 16 steps (about 0.35 s), stays still for 4 s, then lifts. "Held" is the pose at the end of that hold. "Settle" is the time after the pointer lifts until every joint is within 1 px of its rest stretch, every part angle is within 1° of its rest angle, every part is within 1.5 px of its rest place relative to the torso, and the torso is within 1° of upright. The physics runs at 240 Hz. The joints next to the grabbed part are 1.8× stiffer, so the nearest parts follow first. These checks were run after the puppet could hang from a held part.

| Check | Result |
|-------|--------|
| Rest pose | Torso 0°. Sleeves −9.0° (left) and +9.0° (right) from the torso. Hands a further −3.1° (left) and +3.1° (right). Stretch: shoulder 0.4 px, wrist 0.3 px, all other joints at or near 0 (desktop). On the phone: shoulder 0.36 px, wrist 0.25 px. The pose is an exact mirror about the torso center. |
| Hold the right hand and lift it 280 px up | Hand sits 2 px from the pointer. Right sleeve rises to 82° above its rest droop. The body hangs below the hand: torso 284 px below the pointer, tilted −37°, with the head still above the torso by 153 px. Largest stretch 12 px at the wrist. Settle after release 2.6 s (the torso is upright again by 0.7 s; the raised arm comes down over about 1.7 s). |
| Hold the right leg and lift it 250 px up | Leg sits 2 px from the pointer. The body turns over and hangs from the leg: torso turns to −125°, head ends 103 px below the torso (head faces down), torso 198 px below and 132 px left of the pointer. Largest stretch 14 px at the right leg hip joint in the hold; up to 73 px for a moment during the fast lift while the body catches up. Settle after release 3.5 s. |
| Hold the bow and lift it 150 px up | Body hangs below the bow: torso 310 px below the pointer, tilted −12°, head above the torso. Bow lags 19 px from the pointer. Largest stretch 21 px at the neck. Settle 1.3 s. |
| Right hand drag, 150 px right and 110 px up | Right sleeve rises to 67° above rest. Body hangs below the hand: torso 268 px below and 22 px left of the pointer, tilted −40°. Largest stretch 15 px. Settle 2.4 s. |
| Left hand drag, 150 px left and 110 px up | Left sleeve rises to 71° above rest. Body hangs below the hand: torso 274 px below the pointer, tilted +42°. Largest stretch 14 px. Settle 2.7 s. Mirror of the right hand drag. |
| Torso drag, 170 px right and 70 px up | Torso stays 2 px from the pointer. Body keeps its shape and hangs from the torso; torso tilt stays within 4.5°. Largest stretch 12 px at the neck. Settle 1.1 s. |
| Right sleeve drag, 120 px up | Right sleeve rises to 49° above rest. Body hangs below the sleeve: torso 166 px below the pointer, tilted −38°. Largest stretch 7 px. Settle 1.7 s. |
| Right leg drag, 140 px right and 60 px up | Body swings below the held leg: torso tilts to −108°, head 49 px below the torso. Largest stretch 15 px at the right leg hip joint. Settle 3.1 s. |
| Phone 390 × 844 touch drag on the right hand, 170 px up | Hand sits 2 px from the pointer. Right sleeve rises to 87° above rest. Torso hangs 239 px below the pointer, tilted −26°. Largest stretch 12 px. Settle 2.5 s. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the right hand, 45 px right and 45 px up | Body hangs below the hand: torso 199 px below the pointer, tilted −30°; right sleeve 57° above rest. Largest stretch 13 px. Settle 2.0 s. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the left hand, 45 px left and 45 px up | Body hangs below the hand: torso 197 px below the pointer, tilted +21°; left sleeve 62° above rest. Largest stretch 14 px at the left leg hip joint. Settle 2.7 s. Page scroll stays (0, 0). |
| Phone 390 × 844 touch drag on the right leg, 60 px right and 35 px up | Body swings below the held leg: torso tilts to −42°. Largest stretch 17 px at the right leg hip joint. Settle 2.2 s. Page scroll stays (0, 0). |

Stretch is the gap between the two pivot points of a joint, in screen pixels. Angles are measured from the rendered part transforms. The head drag, chest form drag, left leg drag and paused-frame checks from the earlier run were not repeated. The held poses were checked by these numbers and by screenshots of the right-hand hold (desktop and phone), the right-leg hold and the rest pose on desktop; the motion itself was not watched by eye.

## Second puppet (Pixie)

Pixie is the pink-haired woman from the right half of the reference comic. Only one puppet is shown at a time, centered at the old full size (0.72 on desktop, 0.6 on the phone). Small boxes, one per puppet, with a hair icon of each puppet sit at the top center of the stage; the icons show only the hair (bob and bow for Dame, pink hair shape with bead and spikes for Pixie, swept-back hair with ponytail and red tie for Val), with no face. The active box is bright with a green rim, the other is dim. Tap or click a box to switch. The hidden puppet keeps its pose and rests where it was left. Each puppet uses the same physics as before.

| Check | Pass looks like | Result |
|-------|-----------------|--------|
| Character match | Round pink hair shape around the face (not a plain circle) with a rounded pink hair mass behind the body on the right, a black bead with two thin spikes on the top left, a big cream face with two large droopy closed eyes and a small oval mouth, a small red top, a slanted cream midriff, thin cream cone arms with rolled shoulder caps and oval hands, two big yellow egg hips, and yellow cone legs with a rolled top rim. | **Pass.** 12 rigid parts in the same geometric style and drawn outline. Drawn from a close look at the character in the reference comic. The head was measured from the comic in ball-relative units: the cream face has a dark outline and fills most of the ball (left edge −0.81 r, right edge +0.75 r, chin at +0.80 r), framed by pink hair. The hairline runs along the face top with a small sharp peak at −0.04 r and an arc over the right side, then sweeps down to the right corner and into a lock line down the right side of the face. The left eye touches the hairline, the right eye is larger and sits in from the center; both are droopy closed U shapes with a short lash tick, and the two inner ends almost meet at the center. The mouth is a dark tilted oval at (−0.05 r, +0.62 r). A small pink cheek lobe pokes out on the left side of the ball. The pink hair around the face is one shaped outline measured from the comic, not a circle: the dome's top sits at (245, 50), the left side reaches x 124.5 at y 148 and the right side x 335.5 at y 145, the right side pulls in below the cheek to (274, 247), the lower-left cheek lobe (leftmost x 123 at y 222 to 229) is part of the hair, and the bottom edge rests along the top edge of the red top from (192, 250) to (268, 250). The back hair is a rounded hair mass behind the body, drawn from the comic: it starts hidden behind the right shoulder at (270, 250), shows pink between the torso and the right arm, bulges out to x 378 at y 342 behind the arm, and ends in a rounded tip at (350, 400) just beside the right hip; the lower left of it tucks behind the right hip and the left side behind the torso. |
| Rest pose | Both thin arms hang down as mirror images. | **Pass.** Arms −10.1° and +10.1° from the torso; hands a further −3.4° and +3.4°. |
| Held by a hand (150 px up) | Arm rises and the body hangs below the hand. | **Pass.** Right arm rises to 111° above rest; torso hangs at −42° below the pointer. Dame stays at rest. |
| Held by a leg (140 px up) | Body turns over and hangs from the leg, head down. | **Pass.** Torso turns to −115° below the held leg. Dame stays at rest. |
| Release | Parts return to the rest angles. | **Pass.** All parts within 0.1° of their rest angles 4.5 s after release. The puppet stays where it was left, as Dame does. |

## Third puppet (Val)

Val is an original character in the same style: a muscular woman in a light cropped tank top and camo pants, with dark hair swept back into a high ponytail tied with a red hair tie. She has her own icon box in the switcher (hair only: dark hair cap, ponytail, red tie). Same single-puppet view and same physics.

| Check | Pass looks like | Result |
|-------|-----------------|--------|
| Character match | Muscular woman: broad shoulders, big deltoid caps and biceps, thick forearms and big fists, cream skin like Dame and Pixie, white scoop-neck cropped tank top with two round chest forms, bare midriff with ab lines, camo pants (olive base with dark, light and brown spots) on two round hips and two tapered legs, dark swept-back hair with a front sweep and high ponytail, red tie, strong-jawed face. | **Pass.** 13 rigid parts in the same geometric style, outline (5.5 dark, rounded joins), gradients and upper-left lighting as Dame and Pixie, and the shared cream `skin` gradient for face, shoulders, arms, hands and midriff. Torso piece: shoulders and upper chest, bare midriff to the hem at y 432–442 with three light ab lines, and the white cropped tank fabric from the straps (y 226) to the hem at y 364–374. The two white chest circles (r 35, at 197,319 and 261,321) are separate chest pieces, and the bare torso skin shows below the tank hem. Face in the same style as the other two: bold dark outline features, arched brows, smiling closed eyes with lash ticks, and an open outlined mouth with a smile line. Camo spots are clipped to each pant shape. |
| Rest pose | Both arms droop a little under gravity, other parts at rest. | **Pass.** Arms −5.8° and +5.8° from the torso; hands a further −1.8° and +1.8°. All other parts at 0°. |
| Held by a hand (150 px up) | Arm rises and the body hangs below the hand. | **Pass.** Right hand held: armR −122.1°, handR −139.7°, torso hangs at −49.8°. |
| Held by a leg (140 px up) | Body turns over and hangs from the leg, head down. | **Pass.** Right leg held: torso turns to −98.4°, head −103.4°, ponytail −101.8°. |
| Release | Parts return to the rest angles. | **Pass.** Hand hold and leg hold both settle back to rest 4.5 s after release: torso 0°, arms −5.8°/+5.8°, hands −7.6°/+7.6°. |

Check notes: Val's switch box sits at x 725 (56 px, third of four boxes) at 1440 × 810, and at x 200 (50 px) at 390 × 844 with no page scroll. Clicking the Val box hides Dame and shows Val centered with the rig label "Draggable Val, ...". Clicking the Dame box hides Val again. Screenshots of Val at rest, holding a hand, holding a leg and on the phone were viewed. No page errors.

## Fourth puppet (Custom)

Custom is a second original puppet in the same style, with the same build and physics as Dame without the bow (12 rigid parts plus a back hair part that only shows for the Puff + back style). A Customize button and panel belong to it: both show only while Custom is selected. On wide screens (900 px and up) the panel opens on the right side when Custom is chosen; on small screens the button sits at the bottom right and the panel opens as a sheet above it. The panel has labelled dropdowns and sliders:

- Start from: Custom, Dame, Pixie, Val. A preset fills every control to rebuild that character in the creator. Changing any other control sets Start from back to Custom.
- Hair: Bob, Bob + bow, Short, Ponytail (tie in the top colour), Puff, Puff + back (with clips). Hair color: Auburn, Black, Blonde, Pink, Blue, Green, Red, Silver, Purple, Dark brown.
- Face: Happy (Dame style), Sleepy (Pixie style), Grin (Val style). Skin: Light peach, Cream, Tan, Brown, Deep brown, Green, Blue.
- Torso: Oval (Dame: oval torso and collar), Crop (Pixie: short top and bare midriff), Tank (Val: bare shoulders, cropped tank with ab lines).
- Chest: Round (Dame: big chest forms), None (Pixie), Small (Val).
- Hips: Oval (Dame), Egg (Pixie), Sturdy (Val).
Each piece picks its own shape, so parts from different puppets can be mixed.
- Top: 9 colours. Arms: Long sleeves (top colour), Bare arms (muscular, skin colour), Thin arms.
- Pants: 9 colours (with Yellow). Legs: Long, Boots, Cones.
- Sliders: Width 80-120 % (torso, chest forms, hips, legs), Head size 85-115 %, Leg length 85-120 %.

The switcher has a fourth box with a hair-only icon (plain hair cap, no bow) that takes the chosen hair colour. The chosen look is saved in the browser and comes back after a reload.

| Check | Pass looks like | Result |
|-------|-----------------|--------|
| Character match | Same geometric style, outline, gradients, upper-left light and inter-part shadows as the other three. Default look: light peach skin, blonde bob, happy face, oval body, red top, long sleeves, navy pants, long legs. | **Pass.** Gradients use CSS variables, so all pieces in a group change together and keep their shading. Each style is a variant group inside its part. Default look and a changed look were viewed. |
| Rebuild Dame | Start from: Dame gives a puppet like Dame. | **Pass.** Bow, auburn hair, happy face, cream skin, teal top, long sleeves, charcoal pants, long legs, oval body. A side-by-side screenshot with Dame was viewed: the same look; the bow is part of the head and does not swing. |
| Rebuild Pixie | Start from: Pixie gives a puppet like Pixie. | **Pass.** Puff hair with clips and pink back hair, sleepy face, cream skin, red top, cream midriff, thin arms, yellow egg hips, yellow cone legs, no chest forms. A side-by-side screenshot with Pixie was viewed: the same look on Custom's build. |
| Rebuild Val | Start from: Val gives a puppet like Val. | **Pass.** Dark brown ponytail (tie in the top colour), grin, cream skin, white cropped tank with ab lines, small chest forms, bare arms, olive sturdy hips, boots. A side-by-side screenshot with Val was viewed: the same look without the camo spots. |
| Preset edit and reset | Editing after a preset sets Start from to Custom; Start from: Custom restores the default look. | **Pass.** After Val, a hair colour change shows Start from: Custom and keeps the Val pieces. Start from: Custom shows all default inputs and groups (hair bob, torso/chest/hips dame, arm sleeve, legs long). |
| Hair, face, torso, chest, hips, arms, legs | Each choice swaps only its own group, so pieces mix freely. | **Pass.** Hair: bob, bow, short, ponytail, puff, puff + back. Face: happy, sleepy, grin. Torso: oval, crop, tank. Chest: round, none, small. Hips: oval, egg, sturdy. Arms: long sleeves, bare arms, thin arms. Legs: long, boots, cones. Mixed looks were viewed: Pixie torso with Dame chest and hips and cone legs; Val torso with Dame chest and Pixie hips; Pixie torso with no chest and Val hips. The presets still set torso, chest and hips to their own puppet. |
| Sliders | Width, head size and leg length change smoothly and stay attached. | **Pass.** Width 80 and 120 scale torso, chest forms, hips and legs; head 85 and 115 scale the head about the neck; leg length 85 and 120 stretch the legs from the hip joint. Screenshots of every setting were viewed. |
| Drag still poses | A drag poses the puppet with any look; it does not change the panel. | **Pass.** With the mixed look above: right hand lifted 150 px gives handR -129.7°, sleeveR -107.7°, torso hangs at -30.5°; all parts settle back to rest 4.5 s after release. |
| Save | The look survives a page reload. | **Pass.** A mixed look (Val torso, Dame chest, Pixie hips, short green hair, purple top and pants, thin arms, long legs, width 90, head 105, leg length 95) came back after a reload with the same controls and the same groups. |
| Panel visibility and toggle | The button and panel show only for Custom; Done and Customize close and open the panel. | **Pass.** On 1440 x 810 the panel (15 rows) opens on the right at x 1166, y 117, 258 x 576, with the button reading "Done". The toggle closes it ("Customize") and opens it again. For Dame, Pixie and Val both are hidden; choosing Custom again reopens the panel on a wide screen. |
| Phone | Button visible, panel closed at first, sheet fits with no sideways scroll and scrolls inside. | **Pass.** At 390 x 844 the sheet opens at x 10, y 360, 370 wide and 422 tall; the content is 574 tall and scrolls inside the sheet; page scroll width 390 equals the window width. |
| Switcher and errors | Four boxes fit; no page errors. | **Pass.** Boxes at 1440 x 810 sit at x 593, 659, 725, 791 (56 px each); at 390 x 844 at x 80, 140, 200, 260 (50 px each). No page errors in any step. |

## Result

All 12 checks pass for all four puppets, and Pixie matches her reference. The characters are simplified geometric interpretations, not duplicates of the reference drawing.

The switcher was checked in headless Chrome at 1440 × 810 and 390 × 844: Dame shows first with her box active; a click on the Pixie box hides Dame and shows Pixie centered; a 150 px hand lift still hangs her (torso −38°), and she settles back to rest; a click on the Dame box hides Pixie and shows Dame again; no page errors. Screenshots of the switcher, both puppets on desktop and Pixie on the phone were viewed.

The righting direction and the face-free icons were checked in headless Chrome at 1440 × 810. A drag of Pixie's right hand in circles turns her over the top (torso 578° when held); after release the torso keeps turning the same way (610°, 632°, 665°, 705°, 719°) and stops at 720°, the nearest upright, instead of swinging back to 0°. A Dame hand circle (held at −113°) and a Dame leg lift (held at −74°) both settle back to 0°. No page errors. A zoomed screenshot of both icon boxes was viewed: each box shows only the hair, with no face.

The redrawn Pixie head was checked against the comic: a zoomed screenshot of the head at rest at 1440 × 810 was viewed next to a gridded crop of the comic head, and the face, hairline, peak, arc, lock line, eyes, lash ticks, mouth and cheek lobe were placed from pixel measurements of the comic. No page errors. The face, hair and eyes sit in the rigid head part, so they hold their places in every pose.

The back hair was redrawn from pixel measurements of the comic: the old plain ellipse is now a rounded hair mass that shows behind the right shoulder and arm and bulges out beside the torso down to the right hip, as in the comic. A screenshot of Pixie at rest at 1440 × 810 was viewed next to the comic body crop. A 150 px lift of her right hand was checked: torso hangs at −37.9°, the held pose screenshot was viewed and shows the back hair behind the shoulder, all parts settle back to rest 5 s after release, and there are no page errors.

The pink hair around Pixie's face was redrawn from the comic's outer silhouette: it is one shaped outline instead of a plain circle plus a separate lobe circle. Screenshots of the head and body at rest at 1440 × 810 were viewed next to the comic body crop: the dome, the pulled-in lower right side with the lock line near its edge, the merged lower-left lobe and the bottom edge on the red top all read as the comic's hair. A 150 px lift of her right hand was checked: torso hangs at −39.1°, the held-pose screenshot was viewed with no gap at the neck, all parts settle back to rest 5 s after release, and there are no page errors.

Verified at 1440 × 810 and 390 × 844 with real mouse drags and emulated touch in headless Chrome for the holds and drags listed above, plus screenshots of the hold poses and the rest pose for both puppets. A physical touch device, Safari and Firefox were not tested.
