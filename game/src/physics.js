// Tumbleworks physics: a small rigid-body engine written for this game.
// Rectangles and circles, gravity, SAT collisions, sequential-impulse solving
// with friction, and joints: pin, weld, rope, spring and motor.
// Bodies carry no rendering state; the renderer reads them read-only.

import { GRAVITY, SOLVER_ITERATIONS, SLEEP_SPEED, SLEEP_ANGULAR } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

/** Create a rectangular body centred at (x, y). Static bodies never move. */
export function createBox(x, y, w, h, options = {}) {
  const density = options.density ?? 0.0016;
  const mass = options.static ? 0 : density * w * h;
  const body = {
    id: nextBodyId++,
    shape: 'box',
    x, y,
    angle: options.angle ?? 0,
    vx: 0, vy: 0,
    angVel: 0,
    w, h,
    invMass: mass > 0 ? 1 / mass : 0,
    invInertia: mass > 0 ? 12 / (mass * (w * w + h * h)) : 0,
    restitution: options.restitution ?? 0.1,
    friction: options.friction ?? 0.5,
    material: options.material ?? 'wood',
    label: options.label ?? '',
    isStatic: !!options.static,
    isPlayer: !!options.isPlayer,
    sleepTimer: 0,
    verts: [],
    minX: 0, maxX: 0, minY: 0, maxY: 0,
  };
  updateBoxGeometry(body);
  return body;
}

/** Create a circular body centred at (x, y). */
export function createCircle(x, y, r, options = {}) {
  const density = options.density ?? 0.0011;
  const mass = options.static ? 0 : density * Math.PI * r * r;
  return {
    id: nextBodyId++,
    shape: 'circle',
    x, y,
    angle: options.angle ?? 0,
    vx: 0, vy: 0,
    angVel: 0,
    r,
    invMass: mass > 0 ? 1 / mass : 0,
    invInertia: mass > 0 ? 2 / mass : 0,
    restitution: options.restitution ?? 0.5,
    friction: options.friction ?? 0.5,
    material: options.material ?? 'rubber',
    label: options.label ?? '',
    isStatic: !!options.static,
    isPlayer: !!options.isPlayer,
    sleepTimer: 0,
    minX: x - r, maxX: x + r, minY: y - r, maxY: y + r,
  };
}

/** Recompute a box's world vertices and AABB from its position and angle. */
export function updateBoxGeometry(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  body.verts = local.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const v of body.verts) {
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
  }
  body.minX = minX; body.maxX = maxX;
  body.minY = minY; body.maxY = maxY;
}

function updateCircleGeometry(body) {
  body.minX = body.x - body.r; body.maxX = body.x + body.r;
  body.minY = body.y - body.r; body.maxY = body.y + body.r;
}

export function updateGeometry(body) {
  if (body.shape === 'box') updateBoxGeometry(body);
  else updateCircleGeometry(body);
}

/** Local point (lx, ly) of a body, in world space. */
export function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

/** World point (wx, wy) in a body's local space. */
export function worldToLocal(body, wx, wy) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

// ---- joints ---------------------------------------------------------------

/** Pin two body points together (a revolute joint). `motorSpeed` turns it. */
export function createPinJoint(a, b, ax, ay, bx, by, options = {}) {
  return {
    id: nextJointId++,
    type: 'pin',
    a, b,
    localA: { x: ax, y: ay },
    localB: { x: bx, y: by },
    motorSpeed: options.motorSpeed ?? 0,
    maxMotorTorque: options.maxMotorTorque ?? 0,
    breakForce: options.breakForce ?? Infinity,
    broken: false,
  };
}

/** Weld two bodies rigidly: two pins offset across the weld point. */
export function createWeldJoint(a, b, wx, wy) {
  const la = worldToLocal(a, wx, wy);
  const lb = worldToLocal(b, wx, wy);
  const joints = [];
  // Two pins 14 px apart across the weld point lock rotation as well as position.
  for (const off of [-14, 14]) {
    const pa = localToWorld(a, la.x + off, la.y);
    const pb = localToWorld(b, lb.x + off, lb.y);
    const la2 = worldToLocal(a, pa.x, pa.y);
    const lb2 = worldToLocal(b, pb.x, pb.y);
    joints.push(createPinJoint(a, b, la2.x, la2.y, lb2.x, lb2.y));
  }
  joints.forEach((j) => { j.type = 'weld'; });
  return joints;
}

/** A rope: holds two points no further apart than its rest length, never pushes. */
export function createRopeJoint(a, b, ax, ay, bx, by, restLength) {
  const joint = createPinJoint(a, b, ax, ay, bx, by);
  joint.type = 'rope';
  const pa = localToWorld(a, ax, ay);
  const pb = localToWorld(b, bx, by);
  joint.restLength = restLength ?? Math.hypot(pb.x - pa.x, pb.y - pa.y);
  return joint;
}

/** A spring: a soft force, never a hard constraint. */
export function createSpringJoint(a, b, ax, ay, bx, by, options = {}) {
  const joint = createPinJoint(a, b, ax, ay, bx, by);
  joint.type = 'spring';
  const pa = localToWorld(a, ax, ay);
  const pb = localToWorld(b, bx, by);
  joint.restLength = options.restLength ?? Math.hypot(pb.x - pa.x, pb.y - pa.y);
  joint.stiffness = options.stiffness ?? 0.02;
  joint.damping = options.damping ?? 0.02;
  return joint;
}

// ---- collision ------------------------------------------------------------

function aabbOverlap(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

function projectBox(body, nx, ny) {
  let min = Infinity, max = -Infinity;
  for (const v of body.verts) {
    const d = v.x * nx + v.y * ny;
    min = Math.min(min, d); max = Math.max(max, d);
  }
  return { min, max };
}

function deepestVerts(body, nx, ny) {
  // Vertices of `body` furthest along (-nx, -ny): the penetrating face.
  let best = -Infinity;
  for (const v of body.verts) best = Math.max(best, -(v.x * nx + v.y * ny));
  const out = [];
  for (const v of body.verts) {
    if (-(v.x * nx + v.y * ny) > best - 1.5) out.push(v);
  }
  return out.slice(0, 2);
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let minPen = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis.x, axis.y);
    const pb = projectBox(b, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return [];
    if (overlap < minPen) {
      minPen = overlap;
      bestAxis = axis;
    }
  }
  // Normal must point from A to B.
  const cx = b.x - a.x;
  const cy = b.y - a.y;
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if (cx * nx + cy * ny < 0) { nx = -nx; ny = -ny; }
  // Contact points: the deepest vertices of B into A, and of A into B.
  const points = [];
  for (const v of deepestVerts(b, nx, ny)) points.push(v);
  for (const v of deepestVerts(a, -nx, -ny)) points.push(v);
  // Deduplicate near-identical points.
  const unique = [];
  for (const p of points) {
    if (!unique.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 2)) unique.push(p);
  }
  return unique.slice(0, 2).map((p) => ({
    a, b,
    px: p.x, py: p.y,
    nx, ny,
    penetration: minPen,
  }));
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const rSum = a.r + b.r;
  if (distSq >= rSum * rSum) return [];
  const dist = Math.sqrt(distSq) || 0.001;
  const nx = dx / dist;
  const ny = dy / dist;
  return [{
    a, b,
    px: a.x + nx * a.r,
    py: a.y + ny * a.r,
    nx, ny,
    penetration: rSum - dist,
  }];
}

function collideCircleBox(circle, box) {
  // Work in the box's local space, where it is axis-aligned.
  const local = worldToLocal(box, circle.x, circle.y);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, local.x));
  const cy = Math.max(-hh, Math.min(hh, local.y));
  const dx = local.x - cx;
  const dy = local.y - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq > circle.r * circle.r) return [];
  let nx, ny, penetration;
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist; ny = dy / dist;
    penetration = circle.r - dist;
  } else {
    // Centre inside the box: push out along the smallest exit axis.
    const exitX = hw - Math.abs(local.x);
    const exitY = hh - Math.abs(local.y);
    if (exitX < exitY) { nx = local.x >= 0 ? 1 : -1; ny = 0; penetration = circle.r + exitX; }
    else { nx = 0; ny = local.y >= 0 ? 1 : -1; penetration = circle.r + exitY; }
  }
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const wnx = nx * c - ny * s;
  const wny = nx * s + ny * c;
  const contactLocal = { x: cx, y: cy };
  const wp = localToWorld(box, contactLocal.x, contactLocal.y);
  // Normal must point from circle to box.
  const flip = (box.x - circle.x) * wnx + (box.y - circle.y) * wny < 0;
  return [{
    a: circle, b: box,
    px: wp.x, py: wp.y,
    nx: flip ? -wnx : wnx,
    ny: flip ? -wny : wny,
    penetration,
  }];
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return collideCircleBox(a, b);
  if (a.shape === 'box' && b.shape === 'circle') {
    return collideCircleBox(b, a).map((ct) => ({
      a: ct.b, b: ct.a,
      px: ct.px, py: ct.py,
      nx: -ct.nx, ny: -ct.ny,
      penetration: ct.penetration,
    }));
  }
  return collideBoxBox(a, b);
}

// ---- solver ---------------------------------------------------------------

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angVel * ry,
    y: body.vy + body.angVel * rx,
  };
}

function solveContact(contact, dt) {
  const { a, b } = contact;
  const rxA = contact.px - a.x;
  const ryA = contact.py - a.y;
  const rxB = contact.px - b.x;
  const ryB = contact.py - b.y;
  const va = velocityAt(a, contact.px, contact.py);
  const vb = velocityAt(b, contact.px, contact.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * contact.nx + rvy * contact.ny;

  // Restitution only when the bodies came together fast: bounce back at
  // e times the approach speed, measured when the contact was found.
  const restitution = contact.vn0 < -120 ? Math.max(a.restitution, b.restitution) : 0;
  const bias = -restitution * contact.vn0;
  const rnA = rxA * contact.ny - ryA * contact.nx;
  const rnB = rxB * contact.ny - ryB * contact.nx;
  const massN = a.invMass + b.invMass
    + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (massN === 0) return 0;
  let lambda = (bias - vn) / massN;
  const oldAccum = contact.jnAccum;
  contact.jnAccum = Math.max(0, oldAccum + lambda);
  lambda = contact.jnAccum - oldAccum;
  applyImpulse(a, -lambda * contact.nx, -lambda * contact.ny, contact.px, contact.py);
  applyImpulse(b, lambda * contact.nx, lambda * contact.ny, contact.px, contact.py);

  // Friction, clamped by the normal impulse so far.
  const tx = -contact.ny;
  const ty = contact.nx;
  const va2 = velocityAt(a, contact.px, contact.py);
  const vb2 = velocityAt(b, contact.px, contact.py);
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const rtA = rxA * ty - ryA * tx;
  const rtB = rxB * ty - ryB * tx;
  const massT = a.invMass + b.invMass
    + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  if (massT > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / massT;
    const maxFriction = mu * contact.jnAccum;
    const oldT = contact.jtAccum;
    contact.jtAccum = Math.max(-maxFriction, Math.min(maxFriction, oldT + jt));
    jt = contact.jtAccum - oldT;
    applyImpulse(a, -jt * tx, -jt * ty, contact.px, contact.py);
    applyImpulse(b, jt * tx, jt * ty, contact.px, contact.py);
  }
  return contact.jnAccum;
}

function solvePinJoint(joint, dt) {
  const { a, b } = joint;
  const pa = localToWorld(a, joint.localA.x, joint.localA.y);
  const pb = localToWorld(b, joint.localB.x, joint.localB.y);
  const rxA = pa.x - a.x;
  const ryA = pa.y - a.y;
  const rxB = pb.x - b.x;
  const ryB = pb.y - b.y;
  const va = velocityAt(a, pa.x, pa.y);
  const vb = velocityAt(b, pb.x, pb.y);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  // 2x2 effective mass matrix.
  const k00 = a.invMass + b.invMass + a.invInertia * ryA * ryA + b.invInertia * ryB * ryB;
  const k01 = -a.invInertia * rxA * ryA - b.invInertia * rxB * ryB;
  const k11 = a.invMass + b.invMass + a.invInertia * rxA * rxA + b.invInertia * rxB * rxB;
  const det = k00 * k11 - k01 * k01;
  if (Math.abs(det) < 1e-9) return;
  // Baumgarte bias pulls the anchors together over a few frames.
  const biasX = (pb.x - pa.x) * 0.2 / dt;
  const biasY = (pb.y - pa.y) * 0.2 / dt;
  const bx = biasX - rvx;
  const by = biasY - rvy;
  const lx = (k11 * bx - k01 * by) / det;
  const ly = (-k01 * bx + k00 * by) / det;
  applyImpulse(a, -lx, -ly, pa.x, pa.y);
  applyImpulse(b, lx, ly, pb.x, pb.y);
}

function solveRopeJoint(joint, dt) {
  const { a, b } = joint;
  const pa = localToWorld(a, joint.localA.x, joint.localA.y);
  const pb = localToWorld(b, joint.localB.x, joint.localB.y);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= joint.restLength || dist < 0.001) return; // Slack rope does nothing.
  const nx = dx / dist;
  const ny = dy / dist;
  const va = velocityAt(a, pa.x, pa.y);
  const vb = velocityAt(b, pb.x, pb.y);
  const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
  const rxA = pa.x - a.x;
  const ryA = pa.y - a.y;
  const rxB = pb.x - b.x;
  const ryB = pb.y - b.y;
  const rnA = rxA * ny - ryA * nx;
  const rnB = rxB * ny - ryB * nx;
  const mass = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (mass === 0) return;
  // Drive the separation velocity toward -bias (closing the slack) and
  // never the other way: a rope pulls its ends together, it never pushes.
  const bias = (dist - joint.restLength) * 0.2 / dt;
  const lambda = Math.min(0, (-bias - vn) / mass);
  applyImpulse(a, -lambda * nx, -lambda * ny, pa.x, pa.y);
  applyImpulse(b, lambda * nx, lambda * ny, pb.x, pb.y);
}

function solveMotorJoint(joint, dt) {
  if (!joint.motorSpeed || !joint.maxMotorTorque) return;
  const { a, b } = joint;
  const relVel = b.angVel - a.angVel;
  const target = joint.motorSpeed;
  const invSum = a.invInertia + b.invInertia;
  if (invSum === 0) return;
  let lambda = (target - relVel) / invSum;
  const maxImpulse = joint.maxMotorTorque * dt;
  lambda = Math.max(-maxImpulse, Math.min(maxImpulse, lambda));
  a.angVel -= lambda * a.invInertia;
  b.angVel += lambda * b.invInertia;
}

function applySpringForce(joint, dt) {
  const { a, b } = joint;
  const pa = localToWorld(a, joint.localA.x, joint.localA.y);
  const pb = localToWorld(b, joint.localB.x, joint.localB.y);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const nx = dx / dist;
  const ny = dy / dist;
  const va = velocityAt(a, pa.x, pa.y);
  const vb = velocityAt(b, pb.x, pb.y);
  const relVel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
  const stretch = dist - joint.restLength;
  const force = joint.stiffness * stretch + joint.damping * relVel;
  const fx = force * nx;
  const fy = force * ny;
  if (a.invMass > 0) {
    a.vx += fx * a.invMass * dt * 60;
    a.vy += fy * a.invMass * dt * 60;
  }
  if (b.invMass > 0) {
    b.vx -= fx * b.invMass * dt * 60;
    b.vy -= fy * b.invMass * dt * 60;
  }
}

/** Advance every body and joint by one fixed step. Returns impact events. */
export function stepPhysics(bodies, joints, dt, gravityScale) {
  const g = GRAVITY * gravityScale;
  for (const body of bodies) {
    if (body.invMass === 0) continue;
    body.vy += g * dt;
    body.vx *= 0.9995;
    body.vy *= 0.9995;
    body.angVel *= 0.9985;
  }
  for (const joint of joints) {
    if (joint.broken) continue;
    if (joint.type === 'spring') applySpringForce(joint, dt);
  }

  // Bodies joined by a pin or weld share an axle or a weld bead: they are
  // one mechanism, so they never collide with each other. Without this a
  // motor wheel pinned through its chassis would explode on the first step.
  const noCollide = new Set();
  for (const joint of joints) {
    if (joint.broken) continue;
    if (joint.type === 'pin' || joint.type === 'weld') {
      const lo = Math.min(joint.a.id, joint.b.id);
      const hi = Math.max(joint.a.id, joint.b.id);
      noCollide.add(`${lo}:${hi}`);
    }
  }

  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      if (noCollide.has(`${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`)) continue;
      if (!aabbOverlap(a, b)) continue;
      for (const contact of collide(a, b)) {
        contact.jnAccum = 0;
        contact.jtAccum = 0;
        // Approach speed along the normal, for the restitution bounce.
        const va0 = velocityAt(a, contact.px, contact.py);
        const vb0 = velocityAt(b, contact.px, contact.py);
        contact.vn0 = (vb0.x - va0.x) * contact.nx + (vb0.y - va0.y) * contact.ny;
        contacts.push(contact);
      }
    }
  }

  let maxImpact = 0;
  for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
    for (const contact of contacts) {
      const impulse = solveContact(contact, dt);
      if (impulse > maxImpact) maxImpact = impulse;
    }
    for (const joint of joints) {
      if (joint.broken) continue;
      if (joint.type === 'pin' || joint.type === 'weld') solvePinJoint(joint, dt);
      else if (joint.type === 'rope') solveRopeJoint(joint, dt);
      if (joint.type === 'pin') solveMotorJoint(joint, dt);
    }
  }

  // Positional correction: push overlapping bodies apart along the normal.
  for (const contact of contacts) {
    const { a, b } = contact;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) continue;
    const correction = Math.max(0, contact.penetration - 0.5) * 0.4;
    const push = correction / totalInv;
    a.x -= contact.nx * push * a.invMass;
    a.y -= contact.ny * push * a.invMass;
    b.x += contact.nx * push * b.invMass;
    b.y += contact.ny * push * b.invMass;
  }

  for (const body of bodies) {
    if (body.invMass === 0) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
    // Gentle sleep: still bodies stop jittering on a stack.
    const speedSq = body.vx * body.vx + body.vy * body.vy;
    if (speedSq < SLEEP_SPEED * SLEEP_SPEED && Math.abs(body.angVel) < SLEEP_ANGULAR) {
      body.sleepTimer += dt;
      if (body.sleepTimer > 0.4) {
        body.vx *= 0.9; body.vy *= 0.9; body.angVel *= 0.9;
      }
    } else {
      body.sleepTimer = 0;
    }
    updateGeometry(body);
  }
  return { contacts: contacts.length, maxImpact };
}

/** The body under a point, topmost first (last added wins). */
export function bodyAtPoint(bodies, x, y) {
  for (let i = bodies.length - 1; i >= 0; i--) {
    const body = bodies[i];
    if (body.isStatic) continue;
    if (x < body.minX || x > body.maxX || y < body.minY || y > body.maxY) continue;
    if (body.shape === 'circle') {
      if (Math.hypot(x - body.x, y - body.y) <= body.r) return body;
    } else {
      const local = worldToLocal(body, x, y);
      if (Math.abs(local.x) <= body.w / 2 && Math.abs(local.y) <= body.h / 2) return body;
    }
  }
  return null;
}
