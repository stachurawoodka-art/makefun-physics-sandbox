// Tumbleworks screenshot staging: each named shot builds a real scene with
// the same level builders and tools the player uses, runs the same physics
// for a fixed number of steps, and leaves the world mid-action so the shot
// is a genuine render of the game's own code — never a mock-up.
//
// ?shot=cover|build|vehicle|goal (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.

import { GROUND_Y, STEP } from './config.js';
import { createBox, createCircle } from './physics.js';
import { MATERIALS } from './config.js';
import { addBody, addJoint, createRopeJoint, createWeldJoint, stepWorld } from './world.js';
import { buildBasketChallenge, buildBridgeChallenge, buildSandbox, buildTowerChallenge } from './levels.js';
import { ghostFor } from './tools.js';

function stepN(world, n) {
  for (let i = 0; i < n; i++) stepWorld(world, STEP);
}

function materialProps(material) {
  const m = MATERIALS[material];
  return { density: m.density, restitution: m.restitution, friction: m.friction, material };
}

/** Cover: the wrecking ball smashes the tower mid-collapse, beams in play. */
function stageCover(world, tool) {
  buildTowerChallenge(world);
  world.playing = true;
  world.mode = 'play';
  // A couple of player beams leaning on the platform: built parts in motion.
  const beam1 = createBox(640, GROUND_Y - 180, 200, 16, {
    ...materialProps('wood'), angle: 0.7, isPlayer: true,
  });
  addBody(world, beam1);
  const beam2 = createBox(700, GROUND_Y - 120, 170, 16, {
    ...materialProps('wood'), angle: -0.5, isPlayer: true,
  });
  addBody(world, beam2);
  world.partsUsed = 2;
  // Free the wrecking ball from its rope and hurl it at the tower.
  const ball = world.bodies.find((b) => b.label === 'wrecker');
  world.joints = world.joints.filter((j) => j.a !== ball && j.b !== ball);
  ball.x = 600;
  ball.y = 480;
  ball.vx = 780;
  ball.vy = -60;
  stepN(world, 52);
}

/** Build: sandbox in build mode, a ghost beam mid-drag over a half-built frame. */
function stageBuild(world, tool) {
  buildSandbox(world);
  world.playing = false;
  world.mode = 'build';
  // A half-built timber frame: two posts, a joist, a wheel waiting to roll.
  const post1 = createBox(430, GROUND_Y - 90, 18, 180, { ...materialProps('wood'), isPlayer: true });
  addBody(world, post1);
  const post2 = createBox(790, GROUND_Y - 90, 18, 180, { ...materialProps('wood'), isPlayer: true });
  addBody(world, post2);
  const joist = createBox(610, GROUND_Y - 185, 380, 16, { ...materialProps('wood'), isPlayer: true });
  addBody(world, joist);
  const block = createBox(610, GROUND_Y - 210, 60, 34, { ...materialProps('steel'), isPlayer: true });
  addBody(world, block);
  const wheel = createCircle(610, GROUND_Y - 250, 26, { ...materialProps('rubber'), isPlayer: true });
  wheel.label = 'wheel';
  addBody(world, wheel);
  world.partsUsed = 5;
  // The player is dragging the next beam into place right now.
  tool.selected = 'beam';
  tool.dragging = true;
  tool.startX = 470;
  tool.startY = 470;
  tool.curX = 730;
  tool.curY = 380;
  tool.ghost = ghostFor(tool, tool);
  stepN(world, 2);
}

/** Vehicle: the motor cart rolling across a beam bridge over the gap. */
function stageVehicle(world, tool) {
  buildBridgeChallenge(world);
  world.playing = true;
  world.mode = 'play';
  // The player's bridge: one long beam resting on both slabs (50 px of
  // bearing each side), held down by its own weight and the cart's.
  const deck = createBox(670, GROUND_Y - 8, 320, 16, { ...materialProps('wood'), isPlayer: true });
  addBody(world, deck);
  world.partsUsed = 1;
  // Put the cart on the deck, already rolling toward the far side. Deck top
  // is GROUND_Y - 16, so wheel centres sit at GROUND_Y - 46 and the chassis
  // rides 15 px above them on its axle pins.
  const cart = world.cart;
  cart.chassis.x = 610;
  cart.chassis.y = GROUND_Y - 61;
  cart.chassis.vx = 240;
  cart.wheelL.x = 560;
  cart.wheelL.y = GROUND_Y - 46;
  cart.wheelL.vx = 240;
  cart.wheelR.x = 660;
  cart.wheelR.y = GROUND_Y - 46;
  cart.wheelR.vx = 240;
  stepN(world, 26);
}

/** Goal: the star ball in the basket, confetti falling, banner up. */
function stageGoal(world, tool) {
  buildBasketChallenge(world);
  world.playing = true;
  world.mode = 'play';
  // The player's ramp that got the ball here.
  const ramp = createBox(760, GROUND_Y - 110, 300, 16, {
    ...materialProps('wood'), angle: -0.28, isPlayer: true,
  });
  addBody(world, ramp);
  const support = createBox(640, GROUND_Y - 60, 18, 120, { ...materialProps('wood'), isPlayer: true });
  addBody(world, support);
  world.partsUsed = 2;
  // Drop the star ball gently into the basket and let the goal fire.
  const ball = world.starBall;
  ball.x = world.basket.x;
  ball.y = world.basket.y - 10;
  ball.vx = 20;
  ball.vy = 10;
  stepN(world, 110);
}

export function stageShot(name, world, tool) {
  if (name === 'cover') stageCover(world, tool);
  else if (name === 'build') stageBuild(world, tool);
  else if (name === 'vehicle') stageVehicle(world, tool);
  else if (name === 'goal') stageGoal(world, tool);
  else stageBuild(world, tool);
}
