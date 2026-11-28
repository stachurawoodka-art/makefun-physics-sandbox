// Tumbleworks world: the bodies, joints and particles of one scene, the
// challenge goal checks, the score and the undo stack. Physics lives in
// physics.js; this file decides what the scene means.

import {
  createBox, createCircle, createPinJoint, createRopeJoint,
  createSpringJoint, createWeldJoint, stepPhysics, bodyAtPoint,
} from './physics.js';
import {
  GROUND_Y, MATERIALS, MAX_BODIES, PLAY_AREA_BOTTOM, PLAY_AREA_TOP,
  STEP, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';

export const MODE_BUILD = 'build';
export const MODE_PLAY = 'play';

export function createWorld(random) {
  const world = {
    random,
    bodies: [],
    joints: [],
    anchors: [],
    particles: [],
    floaters: [],
    challengeId: 'sandbox',
    mode: MODE_BUILD,
    gravityOn: true,
    playing: false,
    time: 0,
    playTime: 0,
    partsUsed: 0,
    undoStack: [],
    goal: null,
    goalState: { progress: 0, done: false, stars: 0 },
    banner: null,
    bannerTimer: 0,
    toast: '',
    toastTimer: 0,
    stats: { impacts: 0, loudest: 0 },
    starBall: null,
    towerBlocks: [],
    towerPlatform: null,
    cart: null,
    basket: null,
    gapStart: 0,
    gapEnd: 0,
    mouseJoint: null,
  };
  return world;
}

// ---- scene furniture ------------------------------------------------------

export function addGroundAndWalls(world) {
  const ground = createBox(WORLD_WIDTH / 2, GROUND_Y + 40, WORLD_WIDTH + 200, 80, {
    static: true, material: 'stone', friction: 0.8, restitution: 0,
  });
  ground.label = 'ground';
  world.bodies.push(ground);
  const left = createBox(-30, WORLD_HEIGHT / 2, 60, WORLD_HEIGHT * 2, { static: true, material: 'stone' });
  const right = createBox(WORLD_WIDTH + 30, WORLD_HEIGHT / 2, 60, WORLD_HEIGHT * 2, { static: true, material: 'stone' });
  world.bodies.push(left, right);
  return ground;
}

export function addBody(world, body) {
  if (world.bodies.length >= MAX_BODIES) return null;
  world.bodies.push(body);
  return body;
}

export function addJoint(world, joint) {
  if (Array.isArray(joint)) {
    world.joints.push(...joint);
    return joint;
  }
  world.joints.push(joint);
  return joint;
}

/** A fixed point in the sky a rope can hang from. */
export function addAnchor(world, x, y) {
  const anchor = createCircle(x, y, 6, { static: true, material: 'steel' });
  anchor.label = 'anchor';
  world.anchors.push(anchor);
  world.bodies.push(anchor);
  return anchor;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.anchors = world.anchors.filter((a) => a !== body);
  if (world.starBall === body) world.starBall = null;
  if (world.cart && world.cart.chassis === body) world.cart = null;
}

export function clearPlayerParts(world) {
  for (const body of [...world.bodies]) {
    if (body.isPlayer) removeBody(world, body);
  }
  world.undoStack = [];
  world.partsUsed = 0;
  setToast(world, 'Cleared your parts.');
}

export function pushUndo(world, body) {
  world.undoStack.push(body);
  world.partsUsed += 1;
}

export function undoLast(world) {
  const body = world.undoStack.pop();
  if (!body) {
    setToast(world, 'Nothing to undo.');
    return;
  }
  removeBody(world, body);
  world.partsUsed = Math.max(0, world.partsUsed - 1);
  setToast(world, 'Undid last part.');
}

export function setToast(world, text) {
  world.toast = text;
  world.toastTimer = 2.5;
}

export function showBanner(world, title, sub) {
  world.banner = { title, sub: sub ?? '' };
  world.bannerTimer = 3.5;
}

// ---- particles ------------------------------------------------------------

export function spawnDust(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'dust',
      x, y,
      vx: world.random.range(-90, 90),
      vy: world.random.range(-160, -20),
      life: world.random.range(0.3, 0.7),
      maxLife: 0.7,
      size: world.random.range(2, 5),
      color: color ?? '#cbb89a',
    });
  }
}

export function spawnConfetti(world, x, y, count) {
  const colors = ['#ffd94d', '#e05252', '#5aa9e6', '#7bc96f', '#ff8a7a', '#b388ff'];
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'confetti',
      x: x + world.random.range(-40, 40),
      y: y + world.random.range(-20, 20),
      vx: world.random.range(-160, 160),
      vy: world.random.range(-260, -40),
      life: world.random.range(1.2, 2.2),
      maxLife: 2.2,
      size: world.random.range(4, 8),
      color: world.random.pick(colors),
      spin: world.random.range(-6, 6),
      angle: world.random.range(0, Math.PI * 2),
    });
  }
}

export function spawnStars(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    world.particles.push({
      kind: 'star',
      x, y,
      vx: world.random.range(-40, 40),
      vy: world.random.range(-60, 10),
      life: world.random.range(0.5, 1),
      maxLife: 1,
      size: world.random.range(3, 6),
      color: '#ffd94d',
      spin: 0,
      angle: 0,
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') {
      p.vy += 420 * dt;
      p.vx *= 0.99;
      p.angle += p.spin * dt;
    } else if (p.kind === 'dust') {
      p.vy += 300 * dt;
      p.vx *= 0.96;
    } else {
      p.vy += 60 * dt;
    }
    if (p.y > GROUND_Y) { p.y = GROUND_Y; p.vy = 0; }
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// ---- goals ----------------------------------------------------------------

function towerProgress(world) {
  if (!world.towerBlocks.length) return 0;
  let down = 0;
  for (const block of world.towerBlocks) {
    const offPlatform = block.x < world.towerPlatform.minX - 4
      || block.x > world.towerPlatform.maxX + 4;
    const onFloor = block.y > GROUND_Y - 60;
    if (offPlatform || onFloor) down += 1;
  }
  return down / world.towerBlocks.length;
}

function checkGoals(world) {
  if (world.goalState.done) return;
  if (world.challengeId === 'tower') {
    const progress = towerProgress(world);
    world.goalState.progress = progress;
    if (progress >= 0.8) completeChallenge(world, 3);
  } else if (world.challengeId === 'bridge') {
    if (world.cart && world.cart.chassis.x > world.gapEnd + 60) {
      completeChallenge(world, 3);
    }
  } else if (world.challengeId === 'basket') {
    const ball = world.starBall;
    if (ball && world.basket) {
      const inside = ball.x > world.basket.x - 34 && ball.x < world.basket.x + 34
        && ball.y > world.basket.y - 30 && ball.y < world.basket.y + 30;
      const slow = Math.hypot(ball.vx, ball.vy) < 120;
      if (inside && slow) completeChallenge(world, 3);
      else if (inside) world.goalState.progress = 0.6;
    }
  }
}

function completeChallenge(world, stars) {
  world.goalState.done = true;
  world.goalState.stars = stars;
  world.goalState.progress = 1;
  const bx = world.challengeId === 'basket' && world.basket ? world.basket.x : WORLD_WIDTH / 2;
  const by = world.challengeId === 'basket' && world.basket ? world.basket.y : 300;
  spawnConfetti(world, bx, by, 90);
  spawnStars(world, bx, by - 40, 14);
  showBanner(world, 'CHALLENGE COMPLETE!', '★ ★ ★  Three stars — beautifully built.');
  try {
    const saved = JSON.parse(window.localStorage.getItem('tumbleworks-challenge-stars') ?? '{}');
    saved[world.challengeId] = Math.max(saved[world.challengeId] ?? 0, stars);
    window.localStorage.setItem('tumbleworks-challenge-stars', JSON.stringify(saved));
  } catch {
    // Storage off: stars last this visit only.
  }
}

export function loadSavedStars() {
  try {
    return JSON.parse(window.localStorage.getItem('tumbleworks-challenge-stars') ?? '{}');
  } catch {
    return {};
  }
}

// ---- stepping -------------------------------------------------------------

export function stepWorld(world, dt) {
  world.time += dt;
  if (world.playing) {
    world.playTime += dt;
    const result = stepPhysics(world.bodies, world.joints, dt, world.gravityOn ? 1 : 0);
    world.stats.impacts += result.contacts > 0 ? 1 : 0;
    if (result.maxImpact > world.stats.loudest) world.stats.loudest = result.maxImpact;
    // Dust where hard contacts happened is faked from the loudest impulse:
    // a cheap, honest-enough puff at the fastest body.
    if (result.maxImpact > 90000) {
      let fastest = null;
      let fastestSpeed = 0;
      for (const body of world.bodies) {
        if (body.invMass === 0) continue;
        const speed = Math.hypot(body.vx, body.vy);
        if (speed > fastestSpeed) { fastestSpeed = speed; fastest = body; }
      }
      if (fastest && fastestSpeed > 260) {
        spawnDust(world, fastest.x, Math.min(fastest.y + 10, GROUND_Y), 6);
      }
    }
    checkGoals(world);
  }
  stepParticles(world, dt);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.toastTimer > 0) world.toastTimer -= dt;
  // Floating "+1" texts drift up and fade.
  for (const f of world.floaters) { f.y -= 26 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
}

export function resetChallengeState(world) {
  world.goalState = { progress: 0, done: false, stars: 0 };
  world.partsUsed = 0;
  world.playTime = 0;
  world.undoStack = [];
  world.banner = null;
  world.bannerTimer = 0;
  world.particles = [];
  world.floaters = [];
  world.stats = { impacts: 0, loudest: 0 };
  world.starBall = null;
  world.towerBlocks = [];
  world.towerPlatform = null;
  world.cart = null;
  world.basket = null;
}

export { bodyAtPoint, createBox, createCircle, createPinJoint, createRopeJoint, createSpringJoint, createWeldJoint, MATERIALS };
