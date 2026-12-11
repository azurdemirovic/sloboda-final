// Cocktail menu data. This is the one file to edit for names, prices,
// ingredients and colours.
//
// colors: four hex colours the fluid is mixed from.
//   [0] base      - the main body of the liquid
//   [1] second    - the colour it swirls with
//   [2] accent    - smaller patches (garnish, a second liquid)
//   [3] deep      - the thin dark streaks
// glass:   the glass it is usually served in; the fluid shows in that
//          shape. One of: highball, rocks, martini, coupe, margarita,
//          hurricane, mug (copper mule mug). Soul Spring and Sloboda are
//          house drinks, so theirs are guesses.
// garnish: what the drink is served with. SUGGESTIONS, to confirm with
//          the bar.
// text:    colour of the name: the colour of the garnish. Pick a garnish
//          whose colour sits opposite the fluid on the colour wheel, so
//          the name stands apart from the background.
// ingredientsText: colour of the ingredient rows at the bottom. Also
//          opposite the fluid, and different from the name's colour.
//
// The fluid colours below are TEMPORARY placeholders, rough guesses at
// each drink, so the page can be seen working. Replace them with the
// real palettes.

// Order: no two neighbours share a similar fluid colour OR the same glass
// (warm orange/brown drinks alternate with cream, green, pink, red, blue,
// and highballs and mugs never sit next to their own kind).
export const cocktails = [
  {
    name: 'Tequila Sunrise',
    price: 11,
    glass: 'highball',
    ingredients: ['Tequila', 'sok od narandže', 'grenadin'],
    colors: ['#ffb02e', '#f26b1d', '#d3202e', '#5e0b14'],
    garnish: 'menta',
    text: '#2fa35a',
    ingredientsText: '#1f5fd1',
  },
  {
    name: 'Pina Colada',
    price: 11,
    glass: 'hurricane',
    ingredients: ['Rum', 'sok od ananasa', 'kokosovo mlijeko'],
    colors: ['#f4e7c5', '#f2cf5b', '#fffaf0', '#c79a2e'],
    garnish: 'koktel trešnja',
    text: '#c8102e',
    ingredientsText: '#23408e',
  },
  {
    name: 'Jameson Irish Mule',
    price: 11,
    glass: 'mug',
    ingredients: ['Jameson', 'pire od limete', 'limeta', 'ginger beer'],
    colors: ['#d18a2c', '#f2d7a0', '#1f6b3a', '#3a1d08'],
    garnish: 'limeta',
    text: '#7cc242',
    ingredientsText: '#2a4fb8',
  },
  {
    name: 'Mojito',
    price: 11,
    glass: 'highball',
    ingredients: ['Rum', 'menta', 'smeđi šećer', 'limeta', 'club soda'],
    colors: ['#d9f2d0', '#5fae4e', '#f6fbef', '#1f5a2a'],
    garnish: 'malina',
    text: '#d6246e',
    ingredientsText: '#6a2c91',
  },
  {
    name: 'Moscow Mule',
    price: 11,
    glass: 'mug',
    ingredients: ['Absolut vodka', 'sok od limete', 'ginger beer'],
    colors: ['#c26a35', '#e9d8a6', '#8ab83a', '#3d1d0c'],
    garnish: 'limeta',
    text: '#7cc242',
    ingredientsText: '#2f6fd6',
  },
  {
    name: 'Cosmopolitan',
    price: 11,
    glass: 'martini',
    ingredients: ['Vodka', 'cointreau', 'sok od limuna', 'sok od brusnice'],
    colors: ['#e0457b', '#f6a3b9', '#b0123f', '#4f0820'],
    garnish: 'limeta',
    text: '#a4d65e',
    ingredientsText: '#0f8b8d',
  },
  {
    name: 'Cuba Libre',
    price: 11,
    glass: 'highball',
    ingredients: ['Rum', 'limeta', 'coca cola'],
    colors: ['#3b1d10', '#f3eee6', '#7a3e1d', '#160a06'],
    garnish: 'limeta',
    text: '#7cc242',
    ingredientsText: '#4fb3ff',
  },
  {
    name: 'Margarita',
    price: 11,
    glass: 'margarita',
    ingredients: ['Tequila', 'sok od limuna', 'triple sec'],
    colors: ['#eef2c2', '#c8d94a', '#ffffff', '#6f7d1c'],
    garnish: 'crvena papričica',
    text: '#d7262b',
    ingredientsText: '#7a2a8c',
  },
  {
    name: 'Sex On The Beach',
    price: 11,
    glass: 'highball',
    ingredients: ['Schnaaps vodka', 'sok od narandže', 'grenadin'],
    colors: ['#f58a2a', '#e8432f', '#ffc36b', '#8e1530'],
    garnish: 'menta',
    text: '#2fa35a',
    ingredientsText: '#00a6a6',
  },
  {
    name: 'Blue Lagoon',
    price: 11,
    glass: 'hurricane',
    ingredients: ['Vodka', 'malibu', 'blue curacao', 'sok od limuna', 'club soda'],
    colors: ['#0a7bd6', '#38c6f4', '#e8f8ff', '#062a63'],
    garnish: 'kriška narandže',
    text: '#ff8c1a',
    ingredientsText: '#ffe14d',
  },
  {
    name: 'Long Island Ice Tea',
    price: 15,
    glass: 'highball',
    ingredients: ['Triple sec', 'gin', 'tequila', 'havana rum', 'vodka', 'sok od limuna', 'coca cola'],
    colors: ['#a85d1e', '#e3a454', '#f4e2c2', '#3b1a08'],
    garnish: 'limeta',
    text: '#7cc242',
    ingredientsText: '#6cc4ff',
  },
  {
    name: 'Soul Spring',
    price: 11,
    glass: 'coupe',
    ingredients: ['Vodka absolut passionfruit', 'sirup od zove', 'sok od limuna', 'passionfruit pire'],
    colors: ['#f7f1d8', '#f2c94c', '#9cc58a', '#7a4a12'],
    garnish: 'marakuja',
    text: '#5b2a5e',
    ingredientsText: '#3a56c8',
  },
  {
    name: 'Negroni',
    price: 11,
    glass: 'rocks',
    ingredients: ['Beefeater martini rosso', 'luxardo bitter rosso'],
    colors: ['#b3261e', '#e0522a', '#f08a3c', '#4a0a0c'],
    garnish: 'ruzmarin',
    text: '#6fae3f',
    ingredientsText: '#10a5a0',
  },
  {
    name: 'London Mule',
    price: 11,
    glass: 'mug',
    ingredients: ['Beefeater gin', 'limeta', 'ginger beer'],
    colors: ['#efe0b0', '#c9a24a', '#b87333', '#4b2e14'],
    garnish: 'bobice kleke',
    text: '#3a4a9a',
    ingredientsText: '#8e2b6f',
  },
  {
    name: 'Sloboda',
    price: 11,
    glass: 'coupe',
    ingredients: ['Melon liquer', 'creme de bananes', 'sok od limuna', 'sok od ananasa'],
    colors: ['#9fd13b', '#f1d64a', '#e9f5c9', '#2f5d16'],
    garnish: 'koktel trešnja',
    text: '#c8102e',
    ingredientsText: '#7b2fa0',
  },
  {
    name: 'Groove Colada',
    price: 11,
    glass: 'hurricane',
    ingredients: ['Vodka absolut passionfruit', 'sok od ananasa', 'kokosovo mlijeko', 'sok od limuna'],
    colors: ['#f3e3c3', '#f2b631', '#8c3fa0', '#3a1546'],
    garnish: 'list ananasa',
    text: '#3f7d2b',
    ingredientsText: '#1d7fb8',
  },
];

// The glass the fluid is shown in, with a solid colour around it.
export const GLASS = {
  color: '#0d0b10',  // the solid colour around the glass
  size: 1.0,         // glass height as a share of the screen's height
  maxWidth: 1.6,     // ...but never wider than this share of the screen's width
};

// Words that are the same on every cocktail's screen.
export const MENU = {
  tagRight: 'Koktel karta',      // the single pill, top right
  subline: 'Cafe bar Sloboda',   // small line under the name
  currency: 'KM',
  labels: { prev: 'Prethodni', count: 'Koktel', next: 'Sljedeći' },
};

// How the liquid moves. Same for every cocktail.
export const FLUID = {
  speed: 0.6,        // how fast it flows
  scale: 1.5,        // bigger = smaller, busier swirls
  warp: 4.0,         // how much it folds into itself
  streaks: 0.85,     // strength of the dark streaks, 0 to 1
  grain: 0.04,       // film grain, 0 to turn off
  resolution: 0.5,   // render size vs the screen; the liquid is soft, so half is enough and saves battery
};
