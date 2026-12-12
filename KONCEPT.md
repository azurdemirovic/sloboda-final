# Sloboda — page concept

## Cocktail menu: fluid background

- Each cocktail gets its own background: a fluid, liquid animation in the colours of that cocktail.
- Example: Cuba Libre swirls white (rum) and brown (cola).
- Glass shape (2026-12-11, trial): the fluid shows only inside the silhouette of the glass the drink is usually served in, with a solid colour (`GLASS.color`, near-black) around it. The glass is centred and as tall as the screen (doubled from half on request). Glasses: highball (Tequila Sunrise, Mojito, Cuba Libre, Sex On The Beach, Long Island), rocks (Negroni), martini (Cosmopolitan), margarita (Margarita), hurricane (Pina Colada, Blue Lagoon, Groove Colada), copper mug (the three Mules), coupe (Soul Spring, Sloboda: guesses, house drinks). The shape crossfades with the swipe. Shapes in `kokteli/glasses.js`, choice per cocktail in `kokteli-data.js`.
- Glass look: still wanted, a glass finish on the same motion; to be worked out together. Tried and removed on 2026-12-10, both disliked: a grainy frosted finish (stipple plus white grain), and a pane of glass over the liquid (bending, rainbow fringes, highlights; looked at the vgpu.sh home page prism, github.com/vercel-labs/vgpu, for that).
- The cocktail's text sits on top and must contrast with its fluid.
- Motion reference: [Fluid in Motion (Brik)](https://brik.space/tools/fluid-in-motion-for-eli-mr50uclf)
- Layout: only the cocktail's name shows (since 2026-12-10). See "Name only" below; the earlier poster layout is kept under "Removed from the screen".
- The list: 16 cocktails, KM 11.00 each except Long Island Ice Tea at KM 15.00. Names, prices, ingredients and colours live in `kokteli/kokteli-data.js`.

## Font and pill style

Reference: the "SOFT CURRENT" poster from the same link.

- **Font:** a clean grotesk set in uppercase, regular weight, tight letter spacing. The headline and date are large and the subline is small. Neue Haas Grotesk Display, bought for the project (files in `assets/fonts/`).
- **Pills:** small uppercase labels in a row, close together. Each has a semi-transparent white fill, a thin white outline and fully rounded ends.

## Name only (2026-12-10)

The screen shows nothing but the cocktail's name over its fluid.

- Reference: two screenshots the user sent of the word "HYPE". Huge bold capitals fill the whole frame edge to edge, stretched tall, and touch each other. They are a flat cream fill, with a blurred, moving photo showing in the gaps between and inside the letters.
- Our version: the name is set in uppercase, one word per row, in a centred box 60% of the screen's width and 60% of its height (40% of the height for one-word names). Each row is stretched to the full width of the box and to its share of the height, so the letters fill the box. The fluid shows in the gaps.
- Name colour: no inverting. The name takes the colour of the drink's garnish (lime green for Cuba Libre). The garnish colour must be complementary to the fluid and clearly different from it. The pairs are in `kokteli-data.js` (`garnish`, `text`); they are suggestions to confirm with the bar.
- Ingredients: along the bottom of the screen, in Neue Haas Grotesk (Roman), stretched the same way as the name. Uppercase, comma-separated, on one row for up to 3 ingredients, two rows for 4-5, three rows for more. Each row is the full width of the screen. The band's height depends on the row count (1 row 5%, 2 rows 7.5%, 3 rows 9% of the screen), so three rows get thinner and stay low, clear of the name. Their colour is a second complementary colour per cocktail (`ingredientsText`), different from the name's colour.
- Transition between cocktails: a crossfade that follows the finger, not a timed animation. The current name and ingredients fade out while the next cocktail's fade in, in the same place and at their own size (nothing stretches during the change). The outgoing text is gone by halfway through the swipe; the incoming fades in over the whole swipe on a soft S-curve, slightly behind the finger. Let go halfway and it fades back. Tried and dropped on 2026-12-10: a squeeze (rows squashing and growing like an accordion); the user didn't like the stretching. Other options offered, not built: pour, melt/drip, a rising liquid level, a cocktail-shaker rattle.

## Removed from the screen (kept for later)

Taken off on 2026-12-10, when the user asked for the name only (the ingredients came back later the same day, in the stretched style above). All the data is still in `kokteli/kokteli-data.js` (`ingredients`, `price`, `MENU`), so any of it can come back.

The earlier layout was a poster-style grid on one screen per cocktail:
- **Top left:** ingredients as a row of pills (style above).
- **Top right:** a single pill, "Koktel karta" (`MENU.tagRight`).
- **Centre:** the name as a big headline (uppercase, about 11vw, line-height 0.92, letter-spacing -0.02em), then a small subline "Cafe bar Sloboda" (`MENU.subline`), then the price "KM 11.00" as a second big line.
- **Bottom:** three columns, each a small label with a slash and a value under it.
  - Left: "Prethodni/" and the previous cocktail. It was a button.
  - Middle: "Koktel/" and the count, "04 / 16".
  - Right: "Sljedeći/" and the next cocktail. Also a button.
- **Motion:** when the cocktail changed, the text rose in (0.35em up, fading in over 460 ms) and the pills followed 60 ms later.

## About text (removed 2026-12-11)

Tried on the couch page and removed on request: two lines in plain bold
lowercase, "sloboda, solni trg 10" and "osamnaest sati dnevno, od 2000."
(from the opening hours, 07:00 to 01:00), later with the word "sloboda"
replaced by the logo in 3D, turning (extruded, glossy, in the logo's colours
with white lettering). The flat SVG logo stays in `assets/logo/`.

## Couch scene: cut-out (2026-12-11)

- The whole group (rug, couch, the three guys, the mixer) sits on one flat cut-out shape, like a figure cut from a printed page with scissors. Reference: the user's picture of a halftone city skyline cut out with a thick yellow band, on pink.
- The shape follows the group's outline, re-cut a few times a second as the guys move, so it moves in steps like paper re-cut frame by frame (trying 8 times a second). The guys themselves move smoothly; stepped stop-motion for them was tried and dropped. Before that it stayed still, cut round the original pose; that is still possible.
- Edge: blocky straight cuts that never cut into the models, with a band of the same width all round. Irregular breaks were tried and are off for now.
- Colours so far: shape indigo, background sienna (a warm ochre). The guy on the left is now violet and soft pink instead of orange and yellow.

## Colour palettes (2026-12-12)

- The user doesn't like the sienna (orange) background. Nine full colour sets to browse in a dropdown, each colouring everything: background, cut-out and every model's two dither colours. Names: salvia, riso, olive, lavender, mint, coral, concrete, night, and sienna (the old one, kept for comparison).
- All colours of the new sets come from Sanzo Wada's "A Dictionary of Color Combinations", picked so that as many of them as possible appear together in the book's combinations. The left guy keeps violet and soft pink in salvia (the user's pick).
- Chosen for now (2026-12-12): the olive palette. Cut-out: blocky, faint (13% opacity), thin band, re-cut 3 times a second. All sliders removed.
