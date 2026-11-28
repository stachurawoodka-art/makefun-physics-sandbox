// Tumbleworks renderer: everything the player sees. The world is drawn in
// logical 1280 x 800 space; materials get grain, rivets and shine so a
// structure reads as built, not dumped. The toolbar and HUD are drawn here
// too, so screenshots show the whole game in one frame.

import {
  CHALLENGES, GROUND_Y, MATERIALS, TOOLS, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { localToWorld } from './physics.js';

// Toolbar geometry, shared by the painter and the hit tester.
export const TOOL_BUTTONS = TOOLS.map((tool, i) => ({
  id: tool.id,
  key: tool.key,
  label: tool.label,
  x: 16 + i * 104,
  y: 52,
  w: 96,
  h: 48,
}));

export const CHALLENGE_TABS = CHALLENGES.map((c, i) => ({
  id: c.id,
  label: c.label,
  x: 216 + i * 138,
  y: 8,
  w: 132,
  h: 34,
}));

export const HEADER_BUTTONS = [
  { id: 'play', label: '▶ Play', wide: 82 },
  { id: 'gravity', label: 'Gravity', wide: 86 },
  { id: 'clear', label: 'Clear', wide: 66 },
  { id: 'undo', label: 'Undo', wide: 66 },
  { id: 'help', label: '? Help', wide: 72 },
  { id: 'mute', label: 'Sound', wide: 72 },
].map((b, i, all) => {
  const total = all.reduce((s, o) => s + o.wide + 8, 0);
  const startX = WORLD_WIDTH - 16 - total;
  let x = startX;
  for (let k = 0; k < i; k++) x += all[k].wide + 8;
  return { ...b, x, y: 8, w: b.wide, h: 34 };
});

/** Which UI control, if any, sits under logical point (x, y). */
export function hitTestUI(x, y) {
  for (const b of TOOL_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return { type: 'tool', id: b.id };
    }
  }
  for (const t of CHALLENGE_TABS) {
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
      return { type: 'challenge', id: t.id };
    }
  }
  for (const b of HEADER_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return { type: 'button', id: b.id };
    }
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStarPath(x, y, r, points = 5) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBackground(world) {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, '#7ec3ee');
    sky.addColorStop(0.55, '#a8d8f0');
    sky.addColorStop(1, '#e8f3d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    // Sun.
    ctx.fillStyle = '#fff3a6';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 166, 0.35)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const clouds = [
      { x: 180, y: 150, s: 1 },
      { x: 620, y: 110, s: 0.7 },
      { x: 980, y: 190, s: 0.85 },
    ];
    for (const c of clouds) {
      const drift = ((world.time * 6) % 1400) - 100;
      const cx = ((c.x + drift) % 1400) - 60;
      ctx.beginPath();
      ctx.arc(cx, c.y, 26 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 28 * c.s, c.y - 8 * c.s, 20 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 56 * c.s, c.y, 24 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rolling hills.
    ctx.fillStyle = '#8fbf7a';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(320, GROUND_Y - 90, 640, GROUND_Y - 20);
    ctx.quadraticCurveTo(960, GROUND_Y - 80, WORLD_WIDTH, GROUND_Y - 10);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7aab68';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(420, GROUND_Y - 50, 860, GROUND_Y - 8);
    ctx.quadraticCurveTo(1100, GROUND_Y - 40, WORLD_WIDTH, GROUND_Y);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Ground slab.
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
    ctx.fillStyle = '#6fbf5a';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 14);
    ctx.fillStyle = '#5da347';
    for (let x = 20; x < WORLD_WIDTH; x += 46) {
      ctx.fillRect(x, GROUND_Y + 2, 3, 9);
      ctx.fillRect(x + 18, GROUND_Y + 5, 3, 7);
    }
  }

  function drawWoodGrain(body) {
    const m = MATERIALS.wood;
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.55;
    const longSide = body.w >= body.h;
    const lines = longSide ? [-0.22, 0, 0.22] : [-0.22, 0, 0.22];
    for (const off of lines) {
      ctx.beginPath();
      if (longSide) {
        ctx.moveTo(-body.w / 2 + 8, off * body.h);
        ctx.lineTo(body.w / 2 - 8, off * body.h);
      } else {
        ctx.moveTo(off * body.w, -body.h / 2 + 8);
        ctx.lineTo(off * body.w, body.h / 2 - 8);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Nails at the ends.
    ctx.fillStyle = m.dark;
    const nx = longSide ? body.w / 2 - 10 : 0;
    const ny = longSide ? 0 : body.h / 2 - 10;
    ctx.beginPath(); ctx.arc(-nx, -ny, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(nx, ny, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawBoxBody(body) {
    const m = MATERIALS[body.material] ?? MATERIALS.wood;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    const hw = body.w / 2;
    const hh = body.h / 2;
    if (body.material === 'glass') {
      ctx.globalAlpha = 0.75;
    }
    ctx.fillStyle = m.fill;
    ctx.fillRect(-hw, -hh, body.w, body.h);
    ctx.fillStyle = m.light;
    ctx.fillRect(-hw, -hh, body.w, 4);
    ctx.fillStyle = m.dark;
    ctx.fillRect(-hw, hh - 4, body.w, 4);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw, -hh, body.w, body.h);
    if (body.material === 'wood') drawWoodGrain(body);
    if (body.material === 'steel') {
      ctx.fillStyle = m.dark;
      const rivets = [
        [-hw + 8, -hh + 8], [hw - 8, -hh + 8],
        [-hw + 8, hh - 8], [hw - 8, hh - 8],
      ];
      for (const [rx, ry] of rivets) {
        ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (body.material === 'stone') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      const seed = body.id * 7919;
      for (let i = 0; i < 5; i++) {
        const sx = ((seed + i * 131) % 100) / 100 * body.w - hw;
        const sy = ((seed + i * 57) % 100) / 100 * body.h - hh;
        ctx.fillRect(sx, sy, 4, 3);
      }
    }
    if (body.material === 'glass') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, hh - 6);
      ctx.lineTo(hw - 10, -hh + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCircleBody(body) {
    const m = MATERIALS[body.material] ?? MATERIALS.rubber;
    ctx.save();
    ctx.translate(body.x, body.y);
    if (body.material === 'star') {
      ctx.rotate(body.angle);
      drawStarPath(0, 0, body.r + 4);
      ctx.fillStyle = m.fill;
      ctx.fill();
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = m.light;
      drawStarPath(0, -body.r * 0.15, body.r * 0.45);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.rotate(body.angle);
    ctx.fillStyle = m.fill;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = m.light;
    ctx.beginPath();
    ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.stroke();
    // Spokes so spin is visible.
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * body.r * 0.25, Math.sin(a) * body.r * 0.25);
      ctx.lineTo(Math.cos(a) * body.r * 0.85, Math.sin(a) * body.r * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = m.edge;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBody(body) {
    if (body.label === 'ground' || body.label === 'pit') return; // Ground is painted in the backdrop.
    if (body.label === 'anchor') {
      ctx.fillStyle = '#3e4753';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9c4d2';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (body.shape === 'box') drawBoxBody(body);
    else drawCircleBody(body);
    // A motor wheel gets a lightning bolt so the player can spot it.
    if (body.label === 'motorwheel') {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = '#9c7400';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2, -12); ctx.lineTo(-5, 1); ctx.lineTo(0, 1);
      ctx.lineTo(-2, 11); ctx.lineTo(6, -2); ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawJoints(world) {
    for (const joint of world.joints) {
      if (joint.broken) continue;
      const pa = localToWorld(joint.a, joint.localA.x, joint.localA.y);
      const pb = localToWorld(joint.b, joint.localB.x, joint.localB.y);
      if (joint.type === 'rope') {
        const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        const slack = Math.max(0, joint.restLength - dist);
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2 + 6 + slack * 0.45;
        ctx.strokeStyle = '#8a6a45';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
      } else if (joint.type === 'spring') {
        const coils = 9;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        for (let i = 1; i < coils; i++) {
          const t = i / coils;
          const off = (i % 2 === 0 ? -1 : 1) * 7;
          ctx.lineTo(pa.x + dx * t + nx * off, pa.y + dy * t + ny * off);
        }
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else if (joint.type === 'pin' || joint.type === 'weld') {
        ctx.fillStyle = '#2c3440';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'dust') {
        ctx.globalAlpha = alpha * 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha)), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.fillStyle = p.color;
        drawStarPath(0, 0, p.size);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(tool) {
    const ghost = tool.ghost;
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 4]);
    if (ghost.kind === 'beam' || ghost.kind === 'block') {
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle);
      ctx.fillStyle = ghost.kind === 'beam' ? MATERIALS.wood.fill : MATERIALS.steel.fill;
      ctx.fillRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h);
    } else if (ghost.kind === 'wheel' || ghost.kind === 'ball' || ghost.kind === 'motor') {
      ctx.fillStyle = MATERIALS.rubber.fill;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = ghost.kind === 'rope' ? '#8a6a45' : '#c0392b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.setLineDash([]);
  }

  function drawGoalMarkers(world) {
    if (world.challengeId === 'basket' && world.basket && world.starBall) {
      const pulse = 0.5 + 0.5 * Math.sin(world.time * 4);
      ctx.save();
      ctx.globalAlpha = 0.35 + pulse * 0.3;
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(world.basket.x, world.basket.y, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#7a5b00';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET', world.basket.x, world.basket.y - 56);
    }
    if (world.challengeId === 'bridge' && world.cart) {
      ctx.fillStyle = '#2f7d32';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', world.gapEnd + 130, GROUND_Y - 150);
    }
    if (world.challengeId === 'tower') {
      ctx.fillStyle = '#7a5b00';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOWER', 830, GROUND_Y - 380);
    }
  }

  function drawToolbar(world, ui) {
    // Top bar background.
    ctx.fillStyle = 'rgba(28, 38, 52, 0.94)';
    ctx.fillRect(0, 0, WORLD_WIDTH, 104);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', 16, 32);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = '12px Arial, sans-serif';
    ctx.fillText('physics sandbox', 16, 48);
    // Challenge tabs.
    for (const tab of CHALLENGE_TABS) {
      const active = world.challengeId === tab.id;
      ctx.fillStyle = active ? '#ffd94d' : '#33445a';
      roundRect(tab.x, tab.y, tab.w, tab.h, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#1c2634' : '#dbe7f2';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tab.label, tab.x + tab.w / 2, tab.y + 22);
    }
    // Header buttons.
    for (const b of HEADER_BUTTONS) {
      let label = b.label;
      if (b.id === 'play') label = world.playing ? '❚❚ Pause' : '▶ Play';
      if (b.id === 'gravity') label = world.gravityOn ? 'Gravity ✓' : 'Gravity ✕';
      if (b.id === 'mute') label = ui.muted ? 'Muted' : 'Sound';
      ctx.fillStyle = b.id === 'play' && world.playing ? '#7bc96f' : '#33445a';
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.fillStyle = '#dbe7f2';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, b.x + b.w / 2, b.y + 22);
    }
    // Tool buttons.
    for (const b of TOOL_BUTTONS) {
      const selected = ui.tool.selected === b.id;
      ctx.fillStyle = selected ? '#ffd94d' : '#2c3b4f';
      roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#fff3a6';
        ctx.lineWidth = 2;
        roundRect(b.x, b.y, b.w, b.h, 10);
        ctx.stroke();
      }
      drawToolIcon(b.id, b.x + b.w / 2, b.y + 14, selected);
      ctx.fillStyle = selected ? '#1c2634' : '#dbe7f2';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 34);
      ctx.fillStyle = selected ? '#7a5b00' : '#7e93a8';
      ctx.font = '9px Arial, sans-serif';
      ctx.fillText(`[${b.key}]`, b.x + b.w / 2, b.y + 45);
    }
    // Selected tool hint, right of the tools.
    const tool = TOOLS.find((t) => t.id === ui.tool.selected);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = '12px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(tool ? tool.hint : '', WORLD_WIDTH - 16, 92);
  }

  function drawToolIcon(id, cx, cy, selected) {
    const fg = selected ? '#1c2634' : '#ffd94d';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = fg;
    ctx.fillStyle = fg;
    ctx.lineWidth = 2.5;
    if (id === 'beam') {
      ctx.rotate(-0.4);
      ctx.fillRect(-16, -4, 32, 8);
    } else if (id === 'block') {
      ctx.fillRect(-11, -9, 22, 18);
    } else if (id === 'wheel' || id === 'motor') {
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      if (id === 'motor') {
        ctx.beginPath();
        ctx.moveTo(2, -7); ctx.lineTo(-3, 1); ctx.lineTo(0, 1);
        ctx.lineTo(-1, 6); ctx.lineTo(4, -1); ctx.lineTo(1, -1);
        ctx.closePath(); ctx.fill();
      }
    } else if (id === 'ball') {
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'rope') {
      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.quadraticCurveTo(0, 10, 13, -8);
      ctx.stroke();
    } else if (id === 'spring') {
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      for (let i = 1; i < 6; i++) ctx.lineTo(-13 + i * 5.2, i % 2 ? -7 : 7);
      ctx.lineTo(13, 0);
      ctx.stroke();
    } else if (id === 'weld') {
      ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-6, -2, 13, 4);
    } else if (id === 'grab') {
      ctx.beginPath(); ctx.arc(0, -2, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 12); ctx.stroke();
    } else if (id === 'erase') {
      ctx.beginPath();
      ctx.moveTo(-8, -8); ctx.lineTo(8, 8);
      ctx.moveTo(8, -8); ctx.lineTo(-8, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBottomBar(world, ui) {
    ctx.fillStyle = 'rgba(28, 38, 52, 0.94)';
    ctx.fillRect(0, WORLD_HEIGHT - 44, WORLD_WIDTH, 44);
    const challenge = CHALLENGES.find((c) => c.id === world.challengeId);
    ctx.fillStyle = '#dbe7f2';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(challenge ? challenge.goal : '', 16, WORLD_HEIGHT - 17);
    // Progress bar for the tower challenge.
    if (world.challengeId === 'tower') {
      const pct = Math.round(world.goalState.progress * 100);
      ctx.fillStyle = '#33445a';
      roundRect(16, WORLD_HEIGHT - 12, 220, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      roundRect(16, WORLD_HEIGHT - 12, 220 * world.goalState.progress, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillText(`${pct}% down`, 244, WORLD_HEIGHT - 4);
    }
    // Parts and stars, right side.
    const stars = ui.savedStars ?? {};
    const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`★ ${totalStars}   Parts: ${world.partsUsed}   Bodies: ${world.bodies.length}`, WORLD_WIDTH - 16, WORLD_HEIGHT - 17);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = '12px Arial, sans-serif';
    ctx.fillText(world.playing ? 'PLAYING — Space to pause' : 'BUILD MODE — Space to play', WORLD_WIDTH - 16, WORLD_HEIGHT - 4);
    if (world.toastTimer > 0 && world.toast) {
      ctx.fillStyle = 'rgba(255, 217, 77, 0.95)';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.toast, WORLD_WIDTH / 2, WORLD_HEIGHT - 52);
    }
  }

  function drawBanner(world) {
    if (!world.banner || world.bannerTimer <= 0) return;
    const alpha = Math.min(1, world.bannerTimer);
    const pop = 1 + 0.06 * Math.sin(Math.min(1, (3.5 - world.bannerTimer) * 6));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(WORLD_WIDTH / 2, 300);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(28, 38, 52, 0.92)';
    roundRect(-280, -52, 560, 104, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    roundRect(-280, -52, 560, 104, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner.title, 0, -6);
    ctx.fillStyle = '#dbe7f2';
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText(world.banner.sub, 0, 26);
    ctx.restore();
  }

  function drawTitleOverlay(world) {
    ctx.fillStyle = 'rgba(20, 30, 44, 0.55)';
    ctx.fillRect(0, 104, WORLD_WIDTH, WORLD_HEIGHT - 148);
    ctx.fillStyle = 'rgba(28, 38, 52, 0.95)';
    roundRect(290, 220, 700, 300, 20);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    roundRect(290, 220, 700, 300, 20);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUMBLEWORKS', 640, 290);
    ctx.fillStyle = '#dbe7f2';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('A physics sandbox — build it, break it, drive it.', 640, 326);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = '#9fb4c8';
    ctx.fillText('Drag beams, blocks, wheels and ropes. Press Space to play.', 640, 366);
    ctx.fillText('Three challenges: Topple the Tower · Bridge the Gap · Star Basket.', 640, 392);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('Click or press Space to start', 640, 452);
    const pulse = 0.6 + 0.4 * Math.sin(world.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff3a6';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('1–0 pick a tool · G gravity · C clear · H help', 640, 490);
    ctx.globalAlpha = 1;
  }

  function drawHelpOverlay() {
    ctx.fillStyle = 'rgba(20, 30, 44, 0.6)';
    ctx.fillRect(0, 104, WORLD_WIDTH, WORLD_HEIGHT - 148);
    ctx.fillStyle = 'rgba(28, 38, 52, 0.97)';
    roundRect(340, 160, 600, 420, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    roundRect(340, 160, 600, 420, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('How to play', 640, 200);
    const lines = [
      ['1–0', 'Pick a tool: beam, block, wheel, ball, motor, rope, spring, weld, grab, erase'],
      ['Drag', 'Place a part — drag sets its length, size or angle'],
      ['Space', 'Play / pause the physics'],
      ['G', 'Turn gravity off for float mode'],
      ['C', 'Clear your parts'],
      ['Ctrl+Z', 'Undo the last part'],
      ['Grab', 'Drag bodies around while the game is playing'],
      ['Motor', 'Motor wheels spin — drop one on a beam to build a car'],
      ['Goal', 'Each challenge tab has a goal. Three stars each!'],
    ];
    ctx.textAlign = 'left';
    lines.forEach(([key, text], i) => {
      const y = 236 + i * 36;
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText(key, 380, y);
      ctx.fillStyle = '#dbe7f2';
      ctx.font = '15px Arial, sans-serif';
      ctx.fillText(text, 480, y);
    });
    ctx.fillStyle = '#9fb4c8';
    ctx.font = '14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press H or click ? Help to close', 640, 556);
  }

  function drawFloaters(world) {
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    draw(world, screen, ui) {
      drawBackground(world);
      drawGoalMarkers(world);
      for (const body of world.bodies) drawBody(body);
      drawJoints(world);
      drawParticles(world);
      drawFloaters(world);
      if (screen === 'game' && ui.tool.dragging) drawGhost(ui.tool);
      drawToolbar(world, ui);
      drawBottomBar(world, ui);
      drawBanner(world);
      if (screen === 'title') drawTitleOverlay(world);
      if (ui.helpOpen) drawHelpOverlay();
    },
  };
}
