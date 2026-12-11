// Glass silhouettes the fluid is shown through. Each is an SVG path in a
// 100 x 100 box: y runs down, the foot sits on y = 100 and the glass is
// centred on x = 50, so every shape stands on the same line.

export const GLASS_SHAPES = {
  // Tall straight tumbler, slightly narrower at the foot.
  highball:
    'M32 4 L68 4 L66 96 Q66 100 62 100 L38 100 Q34 100 34 96 Z',

  // Short wide tumbler.
  rocks:
    'M25 42 L75 42 L72 95 Q71.5 100 66.5 100 L33.5 100 Q28.5 100 28 95 Z',

  // V-shaped bowl on a thin stem.
  martini:
    'M16 18 L84 18 L53.5 56 L53.5 92 L68 97 L68 100 L32 100 L32 97 L46.5 92 L46.5 56 Z',

  // Shallow rounded bowl on a stem.
  coupe:
    'M18 32 L82 32 Q82 64 53.5 68 L53.5 92 L67 97 L67 100 L33 100 L33 97 L46.5 92 '
    + 'L46.5 68 Q18 64 18 32 Z',

  // Wide brim, stepped-in bowl, stem.
  margarita:
    'M12 24 L88 24 Q86 40 67 43 Q58 45 57 53 Q56 61 53.5 64 L53.5 92 L67 97 L67 100 '
    + 'L33 100 L33 97 L46.5 92 L46.5 64 Q44 61 43 53 Q42 45 33 43 Q14 40 12 24 Z',

  // Tall curvy glass on a short stem.
  hurricane:
    'M36 4 L64 4 Q66 20 60 34 Q54 46 62 62 Q68 76 58 84 L53.5 86 L53.5 93 L66 97 '
    + 'L66 100 L34 100 L34 97 L46.5 93 L46.5 86 L42 84 Q32 76 38 62 Q46 46 40 34 '
    + 'Q34 20 36 4 Z',

  // Straight mug with a handle on the right (copper mule mug).
  mug:
    'M22 32 L66 32 L64.5 96 Q64.5 100 60.5 100 L27.5 100 Q23.5 100 23.5 96 Z '
    + 'M66 44 Q86 44 86 63 Q86 82 65.5 82 L65.5 74 Q78 74 78 63 Q78 52 66 52 Z',
};
