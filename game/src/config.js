// Tumbleworks: every tunable number for the world, the materials and the tools.
// One place to tune the feel: gravity, solver iterations, sizes and costs.
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 800;
export const GROUND_Y = 724;
export const STEP = 1 / 60;
export const GRAVITY = 1500;
export const MAX_BODIES = 160;
export const SOLVER_ITERATIONS = 10;
export const SLEEP_SPEED = 6;
export const SLEEP_ANGULAR = 0.08;

// Toolbar layout (logical pixels, the canvas is always 1280 x 800).
export const TOP_BAR_HEIGHT = 104;
export const BOTTOM_BAR_HEIGHT = 44;
export const PLAY_AREA_TOP = TOP_BAR_HEIGHT;
export const PLAY_AREA_BOTTOM = WORLD_HEIGHT - BOTTOM_BAR_HEIGHT;

// Materials: density drives mass, restitution the bounce, friction the grip.
// Each material also carries the colours its renderer paints with.
export const MATERIALS = {
  wood: {
    label: 'Wood beam',
    density: 0.0016,
    restitution: 0.08,
    friction: 0.55,
    fill: '#c98f4e',
    dark: '#9a6a33',
    light: '#e8b878',
    edge: '#6e4a1f',
  },
  steel: {
    label: 'Steel block',
    density: 0.0042,
    restitution: 0.05,
    friction: 0.35,
    fill: '#8d99a8',
    dark: '#5d6878',
    light: '#b9c4d2',
    edge: '#3e4753',
  },
  rubber: {
    label: 'Rubber ball',
    density: 0.0011,
    restitution: 0.82,
    friction: 0.9,
    fill: '#e05252',
    dark: '#a52f2f',
    light: '#ff8a7a',
    edge: '#7c2323',
  },
  stone: {
    label: 'Stone block',
    density: 0.003,
    restitution: 0.02,
    friction: 0.7,
    fill: '#9b9186',
    dark: '#6f675e',
    light: '#c3b9ac',
    edge: '#4c463f',
  },
  star: {
    label: 'Star ball',
    density: 0.001,
    restitution: 0.55,
    friction: 0.5,
    fill: '#ffd94d',
    dark: '#d9a400',
    light: '#fff3a6',
    edge: '#9c7400',
  },
  glass: {
    label: 'Glass pane',
    density: 0.0012,
    restitution: 0.15,
    friction: 0.2,
    fill: '#a8d8e8',
    dark: '#6fa8bd',
    light: '#dcf4fb',
    edge: '#4d8296',
  },
};

// The build tools, in toolbar order. `key` is the keyboard shortcut.
export const TOOLS = [
  { id: 'beam', key: '1', label: 'Beam', hint: 'Drag to set length + angle' },
  { id: 'block', key: '2', label: 'Block', hint: 'Drag to set size' },
  { id: 'wheel', key: '3', label: 'Wheel', hint: 'Drag to set radius' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'Drag to set radius' },
  { id: 'motor', key: '5', label: 'Motor wheel', hint: 'Spins when playing' },
  { id: 'rope', key: '6', label: 'Rope', hint: 'Drag body to body (or sky)' },
  { id: 'spring', key: '7', label: 'Spring', hint: 'Drag body to body' },
  { id: 'weld', key: '8', label: 'Weld', hint: 'Click two bodies to join' },
  { id: 'grab', key: '9', label: 'Grab', hint: 'Drag bodies while playing' },
  { id: 'erase', key: '0', label: 'Erase', hint: 'Click a part to remove it' },
];

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

// The four play modes: free sandbox plus three goal challenges.
export const CHALLENGES = [
  {
    id: 'sandbox',
    label: 'Sandbox',
    goal: 'Free play — build anything, break everything.',
  },
  {
    id: 'tower',
    label: 'Topple the Tower',
    goal: 'Knock 80% of the tower off its platform.',
  },
  {
    id: 'bridge',
    label: 'Bridge the Gap',
    goal: 'Build a bridge, then drive the cart across.',
  },
  {
    id: 'basket',
    label: 'Star Basket',
    goal: 'Get the star ball into the basket.',
  },
];

export const BEST_KEY = 'tumbleworks-best-stars';
export const STARS_KEY = 'tumbleworks-challenge-stars';
