// Tumbleworks boot and loop: one fixed-step loop (input every frame, the
// world advancing in 1/60 s steps), two screens (title, game), and the
// screenshot staging mode (?shot=cover|build|vehicle|goal&seed=N) that the
// maker uses to capture the game's own renders.

import { STEP, TOOLS, TOOL_BY_ID, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { createWorld, loadSavedStars, stepWorld, clearPlayerParts, undoLast, setToast, showBanner } from './world.js';
import { buildSandbox, LEVEL_BUILDERS } from './levels.js';
import {
  ACTION_CLEAR, ACTION_CONFIRM, ACTION_GRAVITY, ACTION_HELP, ACTION_MUTE,
  ACTION_PAUSE, ACTION_UNDO, createInput,
} from './input.js';
import { createRenderer, hitTestUI } from './render.js';
import { createToolState, ghostFor, selectTool, toolMouseDown, toolMouseMove, toolMouseUp } from './tools.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const tool = createToolState();
const audio = createAudio();
const ui = {
  tool,
  helpOpen: false,
  muted: false,
  savedStars: loadSavedStars(),
};

let screen = 'title';
let goalAnnounced = false;

// Keep the 1280 x 800 canvas letterboxed in any desktop window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / WORLD_WIDTH, window.innerHeight / WORLD_HEIGHT);
  canvas.style.width = `${Math.floor(WORLD_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(WORLD_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function announce(message) {
  status.textContent = message;
}

function togglePlay() {
  if (world.playing) {
    world.playing = false;
    world.mode = 'build';
    announce('Paused. Build mode.');
  } else {
    world.playing = true;
    world.mode = 'play';
    announce('Playing.');
  }
}

function switchChallenge(id) {
  const builder = LEVEL_BUILDERS[id];
  if (!builder) return;
  builder(world);
  world.playing = false;
  world.mode = 'build';
  tool.selected = 'beam';
  tool.weldFirst = null;
  goalAnnounced = false;
  announce(`Challenge: ${id}.`);
}

function runShot(name) {
  stageShot(name, world, tool);
  window.__world = world; // Lets the maker inspect the staged scene.
  ui.savedStars = loadSavedStars(); // A staged goal may have banked stars.
  screen = 'game';
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  buildSandbox(world);
  world.playing = true; // The title screen lives over a gently moving yard.
  window.__world = world; // Lets the maker inspect the live scene.
  announce('Tumbleworks. Click or press Space to start.');

  // Mouse input is event-driven: a press starts a drag at once, moves track
  // it, and the release commits it, whatever the frame timing.
  input.onPress = (x, y) => {
    audio.unlock();
    if (screen === 'title') {
      screen = 'game';
      world.playing = false;
      world.mode = 'build';
      announce('Build mode. Pick a tool and drag to place parts.');
      return;
    }
    if (ui.helpOpen) {
      ui.helpOpen = false;
      return;
    }
    const hit = hitTestUI(x, y);
    if (hit) {
      audio.click();
      if (hit.type === 'tool') selectTool(world, tool, hit.id);
      else if (hit.type === 'challenge') switchChallenge(hit.id);
      else if (hit.type === 'button') {
        if (hit.id === 'play') togglePlay();
        else if (hit.id === 'gravity') {
          world.gravityOn = !world.gravityOn;
          setToast(world, world.gravityOn ? 'Gravity on.' : 'Gravity off — float mode!');
        } else if (hit.id === 'clear') clearPlayerParts(world);
        else if (hit.id === 'undo') undoLast(world);
        else if (hit.id === 'help') ui.helpOpen = true;
        else if (hit.id === 'mute') ui.muted = !ui.muted;
      }
      return;
    }
    if (y < 104 || y > WORLD_HEIGHT - 44) return; // Clicks on the bars do nothing else.
    toolMouseDown(world, tool, x, y);
  };
  input.onMove = (x, y) => {
    if (screen === 'game' && !ui.helpOpen && tool.dragging) {
      toolMouseMove(world, tool, x, y);
    }
  };
  input.onRelease = () => {
    if (!tool.dragging) return;
    const before = world.bodies.length;
    toolMouseUp(world, tool);
    if (world.bodies.length > before) audio.place();
  };

  function handleActions() {
    const actions = input.takeActions();
    if ((actions & (ACTION_CONFIRM | ACTION_PAUSE)) && screen === 'title') {
      screen = 'game';
      world.playing = false;
      world.mode = 'build';
      announce('Build mode. Pick a tool and drag to place parts.');
    } else if (actions & ACTION_PAUSE && screen === 'game') {
      togglePlay();
    }
    if (actions & ACTION_GRAVITY) {
      world.gravityOn = !world.gravityOn;
      setToast(world, world.gravityOn ? 'Gravity on.' : 'Gravity off — float mode!');
    }
    if (actions & ACTION_CLEAR) clearPlayerParts(world);
    if (actions & ACTION_UNDO) undoLast(world);
    if (actions & ACTION_HELP) ui.helpOpen = !ui.helpOpen;
    if (actions & ACTION_MUTE) ui.muted = !ui.muted;
    const toolKey = input.takeToolKey();
    if (toolKey) {
      const found = TOOLS.find((t) => t.key === toolKey);
      if (found) selectTool(world, tool, found.id);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    tool.ghost = tool.dragging ? ghostFor(tool, tool) : null;
    while (accumulator >= STEP) {
      const loudestBefore = world.stats.loudest;
      stepWorld(world, STEP);
      if (world.stats.loudest > loudestBefore && world.stats.loudest > 90000) {
        audio.thud(world.stats.loudest);
      }
      accumulator -= STEP;
    }
    if (world.goalState.done && !goalAnnounced) {
      goalAnnounced = true;
      audio.fanfare();
      ui.savedStars = loadSavedStars();
      announce('Challenge complete! Three stars.');
    }
    renderer.draw(world, screen, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.playing && screen === 'game') {
      world.playing = false;
      world.mode = 'build';
      announce('Paused.');
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
