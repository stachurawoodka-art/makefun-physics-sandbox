// Tumbleworks tools: what the mouse does in build mode. Every tool drags a
// ghost preview first and only commits a part on mouse-up, so a mis-drag
// costs nothing. Parts are player-owned (isPlayer) so Clear and Undo know
// what belongs to the player and what belongs to the level.

import { GROUND_Y, MATERIALS, PLAY_AREA_BOTTOM, PLAY_AREA_TOP, WORLD_WIDTH } from './config.js';
import {
  addBody, addJoint, createBox, createCircle, createPinJoint, createRopeJoint,
  createSpringJoint, createWeldJoint, pushUndo, removeBody, setToast,
  bodyAtPoint,
} from './world.js';

export function createToolState() {
  return {
    selected: 'beam',
    dragging: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    weldFirst: null,
    grabBody: null,
    grabPoint: null,
    ghost: null,
  };
}

function materialProps(material) {
  const m = MATERIALS[material];
  return { density: m.density, restitution: m.restitution, friction: m.friction, material };
}

function clampToPlayArea(world, x, y) {
  return {
    x: Math.max(24, Math.min(WORLD_WIDTH - 24, x)),
    y: Math.max(PLAY_AREA_TOP + 8, Math.min(PLAY_AREA_BOTTOM - 8, y)),
  };
}

function commitBody(world, body) {
  if (!body) return;
  addBody(world, body);
  pushUndo(world, body);
  world.floaters.push({
    x: body.x, y: body.y - 30, text: '+1 part', life: 0.9, color: '#ffd94d',
  });
}

/** The ghost preview for the current drag, or null. */
export function ghostFor(tool, state) {
  const { startX, startY, curX, curY } = state;
  const dx = curX - startX;
  const dy = curY - startY;
  if (tool.selected === 'beam') {
    const len = Math.hypot(dx, dy);
    if (len < 12) return null;
    return {
      kind: 'beam',
      x: (startX + curX) / 2, y: (startY + curY) / 2,
      w: Math.max(24, Math.min(340, len)), h: 16,
      angle: Math.atan2(dy, dx),
    };
  }
  if (tool.selected === 'block') {
    const w = Math.abs(dx);
    const h = Math.abs(dy);
    if (w < 14 || h < 14) return null;
    return {
      kind: 'block',
      x: (startX + curX) / 2, y: (startY + curY) / 2,
      w: Math.min(220, w), h: Math.min(220, h), angle: 0,
    };
  }
  if (tool.selected === 'wheel' || tool.selected === 'ball' || tool.selected === 'motor') {
    const r = Math.hypot(dx, dy);
    if (r < 10) return null;
    return {
      kind: tool.selected,
      x: startX, y: startY,
      r: Math.max(12, Math.min(70, r)),
    };
  }
  if (tool.selected === 'rope' || tool.selected === 'spring') {
    if (Math.hypot(dx, dy) < 16) return null;
    return {
      kind: tool.selected,
      x1: startX, y1: startY, x2: curX, y2: curY,
    };
  }
  return null;
}

function placeGhostAsBody(world, tool, state) {
  const ghost = ghostFor(tool, state);
  if (!ghost) return null;
  if (ghost.kind === 'beam') {
    return createBox(ghost.x, ghost.y, ghost.w, ghost.h, {
      ...materialProps('wood'), angle: ghost.angle, isPlayer: true,
    });
  }
  if (ghost.kind === 'block') {
    return createBox(ghost.x, ghost.y, ghost.w, ghost.h, {
      ...materialProps('steel'), isPlayer: true,
    });
  }
  if (ghost.kind === 'wheel') {
    const body = createCircle(ghost.x, ghost.y, ghost.r, {
      ...materialProps('rubber'), friction: 0.95, isPlayer: true,
    });
    body.label = 'wheel';
    return body;
  }
  if (ghost.kind === 'ball') {
    return createCircle(ghost.x, ghost.y, ghost.r, {
      ...materialProps('rubber'), isPlayer: true,
    });
  }
  if (ghost.kind === 'motor') {
    const body = createCircle(ghost.x, ghost.y, ghost.r, {
      ...materialProps('rubber'), friction: 0.95, isPlayer: true,
    });
    body.label = 'motorwheel';
    return body;
  }
  return null;
}

/** A motor wheel spins on its own axle: pin it to whatever it rests on. */
function attachMotorWheel(world, wheel) {
  // Find a body overlapping the wheel's centre line: pin the wheel to it.
  const below = bodyAtPoint(world.bodies, wheel.x, wheel.y);
  if (below && below !== wheel) {
    const pin = createPinJoint(below, wheel, wheel.x - below.x, wheel.y - below.y, 0, 0, {
      motorSpeed: 6, maxMotorTorque: 300000,
    });
    addJoint(world, pin);
    setToast(world, 'Motor wheel mounted — it spins when you press Space.');
  } else {
    setToast(world, 'Motor wheel placed — drop it on a beam to mount it.');
  }
}

/** A rope or spring needs two endpoints: a body, or the sky (a static anchor). */
function placeLink(world, tool, state) {
  const { startX, startY, curX, curY } = state;
  const aBody = bodyAtPoint(world.bodies, startX, startY);
  const bBody = bodyAtPoint(world.bodies, curX, curY);
  if (!aBody && !bBody) {
    setToast(world, 'A rope needs at least one body to hold.');
    return;
  }
  // Endpoints attach in the body's local space, computed from the click
  // point so the joint grips where the player grabbed.
  const localA = aBody
    ? worldToLocalOf(aBody, startX, startY)
    : null;
  const localB = bBody
    ? worldToLocalOf(bBody, curX, curY)
    : null;
  if (aBody && !bBody) {
    // Hang from the sky: create a static anchor at the drag end.
    const anchor = createCircle(curX, curY, 6, { static: true, material: 'steel' });
    anchor.label = 'anchor';
    world.anchors.push(anchor);
    addBody(world, anchor);
    const joint = tool.selected === 'rope'
      ? createRopeJoint(aBody, anchor, localA.x, localA.y, 0, 0)
      : createSpringJoint(aBody, anchor, localA.x, localA.y, 0, 0);
    addJoint(world, joint);
    setToast(world, tool.selected === 'rope' ? 'Rope tied to the sky.' : 'Spring tied to the sky.');
    return;
  }
  if (!aBody && bBody) {
    const anchor = createCircle(startX, startY, 6, { static: true, material: 'steel' });
    anchor.label = 'anchor';
    world.anchors.push(anchor);
    addBody(world, anchor);
    const joint = tool.selected === 'rope'
      ? createRopeJoint(anchor, bBody, 0, 0, localB.x, localB.y)
      : createSpringJoint(anchor, bBody, 0, 0, localB.x, localB.y);
    addJoint(world, joint);
    setToast(world, tool.selected === 'rope' ? 'Rope tied to the sky.' : 'Spring tied to the sky.');
    return;
  }
  const joint = tool.selected === 'rope'
    ? createRopeJoint(aBody, bBody, localA.x, localA.y, localB.x, localB.y)
    : createSpringJoint(aBody, bBody, localA.x, localA.y, localB.x, localB.y);
  addJoint(world, joint);
  setToast(world, tool.selected === 'rope' ? 'Rope tied.' : 'Spring attached.');
}

function worldToLocalOf(body, x, y) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

function handleWeldClick(world, tool, x, y) {
  const body = bodyAtPoint(world.bodies, x, y);
  if (!body) {
    tool.weldFirst = null;
    return;
  }
  if (!tool.weldFirst) {
    tool.weldFirst = { body, x, y };
    setToast(world, 'Weld: now click the second body.');
    return;
  }
  const first = tool.weldFirst;
  tool.weldFirst = null;
  if (first.body === body) {
    setToast(world, 'Weld needs two different bodies.');
    return;
  }
  const midX = (first.x + x) / 2;
  const midY = (first.y + y) / 2;
  const joints = createWeldJoint(first.body, body, midX, midY);
  addJoint(world, joints);
  setToast(world, 'Welded! Those two parts now move as one.');
}

export function toolMouseDown(world, tool, x, y) {
  const p = clampToPlayArea(world, x, y);
  tool.startX = p.x; tool.startY = p.y;
  tool.curX = p.x; tool.curY = p.y;
  tool.dragging = true;
  if (tool.selected === 'erase') {
    const body = bodyAtPoint(world.bodies, p.x, p.y);
    if (body && !body.label.includes('ground') && body.label !== 'platform') {
      removeBody(world, body);
      setToast(world, 'Part removed.');
    } else if (body) {
      setToast(world, 'That part belongs to the level.');
    }
    tool.dragging = false;
    return;
  }
  if (tool.selected === 'weld') {
    handleWeldClick(world, tool, p.x, p.y);
    tool.dragging = false;
    return;
  }
  if (tool.selected === 'grab') {
    const body = bodyAtPoint(world.bodies, p.x, p.y);
    if (body) {
      tool.grabBody = body;
      tool.grabPoint = { x: p.x, y: p.y };
    }
    return;
  }
}

export function toolMouseMove(world, tool, x, y) {
  const p = clampToPlayArea(world, x, y);
  tool.curX = p.x; tool.curY = p.y;
  if (tool.selected === 'grab' && tool.grabBody && tool.dragging) {
    // Pull the grabbed body toward the mouse with a spring force.
    const body = tool.grabBody;
    body.vx += ((p.x - body.x) * 8 - body.vx * 2) * 0.016;
    body.vy += ((p.y - body.y) * 8 - body.vy * 2) * 0.016;
    body.angVel *= 0.9;
  }
}

export function toolMouseUp(world, tool) {
  if (!tool.dragging) return;
  tool.dragging = false;
  if (tool.selected === 'grab') {
    tool.grabBody = null;
    return;
  }
  if (tool.selected === 'rope' || tool.selected === 'spring') {
    placeLink(world, tool, tool);
    return;
  }
  const body = placeGhostAsBody(world, tool, tool);
  if (body) {
    commitBody(world, body);
    if (tool.selected === 'motor') attachMotorWheel(world, body);
  }
}

export function selectTool(world, tool, id) {
  tool.selected = id;
  tool.weldFirst = null;
  tool.grabBody = null;
  if (id !== 'grab' && world.mode === 'play') {
    world.mode = 'build';
    world.playing = false;
    setToast(world, 'Paused to build — Space to play.');
  }
}
