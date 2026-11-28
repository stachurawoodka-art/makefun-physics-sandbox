// Tumbleworks levels: the four scenes — free sandbox and three goal challenges.
// Each builder wipes the world and lays out its fixtures, then the player
// builds on top. All measurements are in the 1280 x 800 logical space.

import { GROUND_Y, MATERIALS, WORLD_WIDTH } from './config.js';
import {
  addAnchor, addBody, addGroundAndWalls, addJoint, createBox, createCircle,
  createPinJoint, createRopeJoint, resetChallengeState,
} from './world.js';

function materialProps(material) {
  const m = MATERIALS[material];
  return { density: m.density, restitution: m.restitution, friction: m.friction, material };
}

function woodBox(world, x, y, w, h, opts = {}) {
  const body = createBox(x, y, w, h, { ...materialProps('wood'), ...opts });
  return addBody(world, body);
}

function steelBox(world, x, y, w, h, opts = {}) {
  const body = createBox(x, y, w, h, { ...materialProps('steel'), ...opts });
  return addBody(world, body);
}

function stoneBox(world, x, y, w, h, opts = {}) {
  const body = createBox(x, y, w, h, { ...materialProps('stone'), ...opts });
  return addBody(world, body);
}

function rubberBall(world, x, y, r, opts = {}) {
  const body = createCircle(x, y, r, { ...materialProps('rubber'), ...opts });
  return addBody(world, body);
}

/** Wipe every body and joint so a new scene starts clean. */
export function wipeWorld(world) {
  world.bodies = [];
  world.joints = [];
  world.anchors = [];
  world.mouseJoint = null;
  resetChallengeState(world);
}

// ---- Sandbox: a starter yard with a pyramid, a ball and a wheel -----------

export function buildSandbox(world) {
  wipeWorld(world);
  world.challengeId = 'sandbox';
  addGroundAndWalls(world);
  // A small pyramid to knock over, a ball to throw around, a spare wheel.
  const baseY = GROUND_Y - 22;
  for (let i = 0; i < 4; i++) woodBox(world, 880 + i * 46, baseY, 44, 44);
  for (let i = 0; i < 3; i++) woodBox(world, 903 + i * 46, baseY - 44, 44, 44);
  for (let i = 0; i < 2; i++) woodBox(world, 926 + i * 46, baseY - 88, 44, 44);
  woodBox(world, 949, baseY - 132, 44, 44);
  rubberBall(world, 300, GROUND_Y - 120, 30);
  rubberBall(world, 380, GROUND_Y - 60, 22);
  const wheel = createCircle(560, GROUND_Y - 34, 34, { ...materialProps('rubber'), friction: 0.9 });
  wheel.label = 'wheel';
  addBody(world, wheel);
  // A rope swing from the sky, for instant fun.
  const anchor = addAnchor(world, 150, 150);
  const seat = woodBox(world, 150, 330, 90, 16);
  const rope = createRopeJoint(anchor, seat, 0, 0, -45, 0, 180);
  addJoint(world, rope);
  const rope2 = createRopeJoint(anchor, seat, 0, 0, 45, 0, 180);
  addJoint(world, rope2);
  seat.vx = 120;
}

// ---- Tower: knock the block tower off its platform ------------------------

export function buildTowerChallenge(world) {
  wipeWorld(world);
  world.challengeId = 'tower';
  addGroundAndWalls(world);
  // A raised stone platform; the tower stands on it, the floor is far below.
  const platform = stoneBox(world, 830, GROUND_Y - 90, 340, 24, { static: true });
  platform.label = 'platform';
  world.towerPlatform = platform;
  const topY = GROUND_Y - 102;
  const blocks = [];
  // Five storeys: 4, 4, 3, 2, 1 blocks, alternating wood and glass.
  const rows = [
    { count: 4, material: 'wood' },
    { count: 4, material: 'glass' },
    { count: 3, material: 'wood' },
    { count: 2, material: 'glass' },
    { count: 1, material: 'wood' },
  ];
  rows.forEach((row, r) => {
    const y = topY - 22 - r * 45;
    const startX = 830 - ((row.count - 1) * 46) / 2;
    for (let i = 0; i < row.count; i++) {
      const body = createBox(startX + i * 46, y, 44, 44, {
        ...materialProps(row.material),
      });
      body.label = 'tower';
      addBody(world, body);
      blocks.push(body);
    }
  });
  // A star cap on top, worth knocking off too.
  const cap = createCircle(830, topY - 22 - rows.length * 45 - 6, 18, { ...materialProps('star') });
  cap.label = 'tower';
  addBody(world, cap);
  blocks.push(cap);
  world.towerBlocks = blocks;
  // The wrecking ball: a steel ball on a rope from a crane arm.
  const crane = steelBox(world, 420, 170, 220, 18, { static: true });
  crane.label = 'crane';
  const anchor = addAnchor(world, 300, 180);
  const ball = createCircle(300, 420, 42, { ...materialProps('steel'), friction: 0.4 });
  ball.label = 'wrecker';
  addBody(world, ball);
  addJoint(world, createRopeJoint(anchor, ball, 0, 0, 0, 0, 240));
  // A few spare blocks on the floor for the player to build a launcher with.
  woodBox(world, 180, GROUND_Y - 22, 44, 44, { isPlayer: false });
  woodBox(world, 230, GROUND_Y - 22, 44, 44, { isPlayer: false });
  steelBox(world, 205, GROUND_Y - 66, 44, 44, { isPlayer: false });
  world.goal = { text: 'Knock 80% of the tower off the platform' };
}

// ---- Bridge: drive the motor cart across the gap ---------------------------

export function buildBridgeChallenge(world) {
  wipeWorld(world);
  world.challengeId = 'bridge';
  const gapStart = 560;
  const gapEnd = 780;
  world.gapStart = gapStart;
  world.gapEnd = gapEnd;
  // Ground with a hole in it: two static slabs and a pit below.
  const leftSlab = createBox(gapStart / 2, GROUND_Y + 40, gapStart, 80, {
    static: true, material: 'stone', friction: 0.8, restitution: 0,
  });
  leftSlab.label = 'ground';
  const rightSlab = createBox((gapEnd + WORLD_WIDTH) / 2, GROUND_Y + 40, WORLD_WIDTH - gapEnd, 80, {
    static: true, material: 'stone', friction: 0.8, restitution: 0,
  });
  rightSlab.label = 'ground';
  addBody(world, leftSlab);
  addBody(world, rightSlab);
  world.gapSlabs = [leftSlab, rightSlab];
  const leftWall = createBox(-30, 400, 60, 1600, { static: true, material: 'stone' });
  const rightWall = createBox(WORLD_WIDTH + 30, 400, 60, 1600, { static: true, material: 'stone' });
  addBody(world, leftWall);
  addBody(world, rightWall);
  // A pit floor far below, so a failed cart falls out of sight.
  const pit = createBox((gapStart + gapEnd) / 2, GROUND_Y + 300, gapEnd - gapStart + 80, 40, {
    static: true, material: 'stone',
  });
  pit.label = 'pit';
  addBody(world, pit);
  // The cart: a wooden chassis riding on two motor wheels. The axle pins sit
  // at the chassis's bottom edge, so the body reads as a cart above its
  // wheels, and the wheel centres sit exactly where the pins hold them, so
  // the cart never snaps on the first step.
  const chassis = woodBox(world, 380, GROUND_Y - 45, 170, 30);
  chassis.label = 'cart';
  const wheelMat = { ...materialProps('rubber'), friction: 0.95 };
  const wheelL = createCircle(330, GROUND_Y - 30, 30, wheelMat);
  wheelL.label = 'motorwheel';
  const wheelR = createCircle(430, GROUND_Y - 30, 30, wheelMat);
  wheelR.label = 'motorwheel';
  addBody(world, wheelL);
  addBody(world, wheelR);
  const pinL = createPinJoint(chassis, wheelL, -50, 15, 0, 0, {
    motorSpeed: 5.5, maxMotorTorque: 260000,
  });
  const pinR = createPinJoint(chassis, wheelR, 50, 15, 0, 0, {
    motorSpeed: 5.5, maxMotorTorque: 260000,
  });
  addJoint(world, [pinL, pinR]);
  world.cart = { chassis, wheelL, wheelR };
  // A flag on the far side marks the finish.
  const flagPole = steelBox(world, gapEnd + 130, GROUND_Y - 70, 8, 140, { static: true });
  flagPole.label = 'flagpole';
  const flag = createBox(gapEnd + 160, GROUND_Y - 118, 52, 34, {
    ...materialProps('glass'), static: true,
  });
  flag.label = 'flag';
  addBody(world, flag);
  world.goal = { text: 'Build a bridge, press Space, drive across!' };
}

// ---- Basket: lob the star ball into the basket -----------------------------

export function buildBasketChallenge(world) {
  wipeWorld(world);
  world.challengeId = 'basket';
  addGroundAndWalls(world);
  // A launch ledge on the left, high up.
  const ledge = stoneBox(world, 170, 330, 200, 22, { static: true });
  ledge.label = 'ledge';
  const ledgePost = stoneBox(world, 90, 520, 24, 400, { static: true });
  ledgePost.label = 'post';
  // The star ball waits on the ledge.
  const ball = createCircle(170, 296, 22, { ...materialProps('star') });
  ball.label = 'starball';
  addBody(world, ball);
  world.starBall = ball;
  // The basket: a U of static steel on the right.
  const basketX = 1010;
  const basketY = GROUND_Y - 40;
  const base = steelBox(world, basketX, basketY, 110, 16, { static: true });
  base.label = 'basket';
  const wallL = steelBox(world, basketX - 52, basketY - 32, 12, 64, { static: true });
  wallL.label = 'basket';
  const wallR = steelBox(world, basketX + 52, basketY - 32, 12, 64, { static: true });
  wallR.label = 'basket';
  world.basket = { x: basketX, y: basketY - 20 };
  // A springboard hint: two angled planks already in place.
  woodBox(world, 420, 560, 170, 16, { angle: 0.35 });
  woodBox(world, 620, 640, 170, 16, { angle: -0.3 });
  // Spare balls and blocks to build a ramp or catapult with.
  rubberBall(world, 300, GROUND_Y - 30, 26);
  woodBox(world, 520, GROUND_Y - 22, 60, 44);
  world.goal = { text: 'Build a ramp — roll the star ball into the basket' };
}

export const LEVEL_BUILDERS = {
  sandbox: buildSandbox,
  tower: buildTowerChallenge,
  bridge: buildBridgeChallenge,
  basket: buildBasketChallenge,
};
