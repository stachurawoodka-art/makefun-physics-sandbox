// Tumbleworks input: mouse position in logical canvas coordinates and a
// queue of named actions the main loop drains each frame. Keyboard shortcuts
// are the single letters and digits the toolbar shows.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GRAVITY = 4;
export const ACTION_CLEAR = 8;
export const ACTION_UNDO = 16;
export const ACTION_HELP = 32;
export const ACTION_MUTE = 64;

const KEY_ACTIONS = {
  ' ': ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  g: ACTION_GRAVITY,
  G: ACTION_GRAVITY,
  c: ACTION_CLEAR,
  C: ACTION_CLEAR,
  h: ACTION_HELP,
  H: ACTION_HELP,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

export function createInput(canvas) {
  const input = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    actions: 0,
    toolKey: null,
    challengeKey: null,
    // Event callbacks the game assigns: press / move / release. Drags are
    // driven by the events themselves, never by sampling a level once a
    // frame, so a fast drag still places its part.
    onPress: null,
    onMove: null,
    onRelease: null,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (input.onMove) input.onMove(p.x, p.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    if (input.onPress) input.onPress(p.x, p.y);
  });

  window.addEventListener('mouseup', (event) => {
    input.mouseDown = false;
    if (input.onRelease) input.onRelease();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) {
      input.actions |= action;
      event.preventDefault();
      return;
    }
    if (/^[0-9]$/.test(event.key)) {
      input.toolKey = event.key;
      return;
    }
    if (event.key === 'z' && (event.ctrlKey || event.metaKey)) {
      input.actions |= ACTION_UNDO;
      event.preventDefault();
    }
  });

  // The browser menu never appears over the canvas.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  input.takeActions = () => {
    const taken = input.actions;
    input.actions = 0;
    return taken;
  };
  input.takeToolKey = () => {
    const key = input.toolKey;
    input.toolKey = null;
    return key;
  };
  return input;
}
