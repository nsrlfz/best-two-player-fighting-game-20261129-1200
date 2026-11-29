// All drawing: the sunset dock arena, the two vector fighters, the HUD
// (health bars, timer, round pips, meters), banners, and the title,
// pause and winner screens. Nothing is loaded from anywhere: every pixel
// is painted from the world state each frame.
import { ARENA, GROUND_Y, MOVES, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

const TITLE_FONT = 'Arial Black, Arial, sans-serif';
const BODY_FONT = 'Arial, Helvetica, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  function draw(state, screen) {
    ctx.save();
    if (state.shake > 0.05) {
      const s = state.shake * 7;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawArena(state.time);
    for (const f of state.fighters) drawShadow(f);
    for (const f of state.fighters) drawFighter(f, state.time);
    drawProjectiles(state.projectiles);
    drawParticles(state.particles);
    drawHud(state);
    if (state.phase === 'intro') drawIntroBanner(state);
    if (state.phase === 'roundEnd') drawKoBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_WIN || state.phase === 'matchEnd') drawWinner(state);
    ctx.restore();
  }

  // ---- arena: a wooden dock at sunset, muted so the fighters pop ----
  function drawArena(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#2b1a4e');
    sky.addColorStop(0.45, '#7a2d5e');
    sky.addColorStop(0.75, '#e2603a');
    sky.addColorStop(1, '#ffb03a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 4);

    // Low sun and its reflection on the sea.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(640, 470, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 138, 0.35)';
    ctx.beginPath();
    ctx.arc(640, 470, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#274b63';
    ctx.fillRect(0, 500, VIEW.width, 100);
    ctx.fillStyle = 'rgba(255, 217, 138, 0.5)';
    for (let i = 0; i < 9; i += 1) {
      const w = 60 + ((i * 37) % 90);
      const y = 512 + i * 9;
      const x = 640 - w / 2 + Math.sin(t * 0.7 + i * 1.7) * 14;
      ctx.fillRect(x, y, w, 3);
    }

    // Distant rooftops and a lighthouse on the far shore.
    ctx.fillStyle = '#3a2350';
    ctx.fillRect(0, 468, 180, 32);
    ctx.fillRect(1120, 462, 160, 38);
    ctx.beginPath();
    ctx.moveTo(60, 468); ctx.lineTo(110, 440); ctx.lineTo(160, 468);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2c5e';
    ctx.fillRect(1160, 400, 26, 100);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(1173, 392, 12, 0, Math.PI * 2); ctx.fill();

    // Clouds drifting.
    ctx.fillStyle = 'rgba(255, 190, 150, 0.5)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 12) % 1400) - 60;
      const cy = 90 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 6, 50, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // The dock: planks with gaps, a front face, posts and rope.
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = '#8a5a30';
    for (let x = 0; x < VIEW.width; x += 64) ctx.fillRect(x, GROUND_Y, 60, 26);
    ctx.fillStyle = '#5a3a1e';
    for (let x = 0; x < VIEW.width; x += 64) ctx.fillRect(x + 60, GROUND_Y, 4, 26);
    ctx.fillStyle = '#7c4f28';
    ctx.fillRect(0, GROUND_Y + 26, VIEW.width, 94);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 20; x < VIEW.width; x += 128) ctx.fillRect(x, GROUND_Y + 26, 3, 94);
    // Rope rail behind the fighters.
    ctx.strokeStyle = '#3d2712';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 548);
    for (let x = 0; x <= VIEW.width; x += 160) ctx.quadraticCurveTo(x + 80, 566, x + 160, 548);
    ctx.stroke();
    for (const px of [40, 360, 680, 1000, 1240]) {
      ctx.fillStyle = '#4a2f16';
      ctx.fillRect(px - 7, 500, 14, 100);
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath(); ctx.arc(px, 496, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath(); ctx.arc(px, 496, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawShadow(f) {
    const h = Math.max(0, -f.y);
    const squash = Math.max(0.45, 1 - h / 500);
    ctx.fillStyle = `rgba(20, 8, 20, ${0.35 * squash})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 8, 62 * squash, 10 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- fighters: thick-lined vector figures, posed by state ----
  function drawFighter(f, t) {
    const def = f.def;
    const H = def.build.height;
    const footY = GROUND_Y + f.y;
    const dir = f.facing;
    ctx.save();
    ctx.translate(f.x, footY);
    ctx.scale(dir, 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (f.state === 'ko') {
      drawKoBody(def, H, t);
      ctx.restore();
      return;
    }

    const bob = f.state === 'idle' ? Math.sin(t * 3 + f.index * 2) * 2 : 0;
    const lean = f.state === 'hit' ? -0.22 : f.state === 'block' ? 0.06 : f.state === 'walk' ? 0.08 : 0;
    const hipY = -H * 0.52 + bob * 0.4;
    const shoulderY = -H * 0.8 + bob;
    const headY = -H * 0.92 + bob;
    const headR = def.build.head / 2;
    const bulk = def.build.bulk;

    // Legs.
    const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 32 : 0;
    const legSpread = f.state === 'block' ? 26 : 18;
    ctx.strokeStyle = def.clothDark;
    ctx.lineWidth = 18 * bulk;
    if (f.state === 'kick') {
      // Back leg plants, front leg snaps out to the move's reach.
      line(-8, hipY, -24, 0);
      ctx.strokeStyle = def.skin;
      ctx.lineWidth = 15 * bulk;
      line(4, hipY, 112, -H * 0.42);
      ctx.strokeStyle = def.cloth;
      ctx.lineWidth = 18 * bulk;
      line(4, hipY, 76, -H * 0.47);
    } else if (f.state === 'jump') {
      line(-8, hipY, -30, -30);
      line(8, hipY, 26, -20);
    } else {
      line(-8, hipY, -legSpread + legSwing, 0);
      line(8, hipY, legSpread - legSwing, 0);
    }
    // Feet.
    ctx.fillStyle = def.clothDark;
    ctx.beginPath(); ctx.ellipse(-legSpread + legSwing, -4, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (f.state !== 'kick') {
      ctx.beginPath(); ctx.ellipse(legSpread - legSwing, -4, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Torso, leaning with the pose.
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(lean);
    ctx.strokeStyle = def.cloth;
    ctx.lineWidth = 30 * bulk;
    line(0, 0, 0, shoulderY - hipY);
    // Belt and chest emblem.
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 6;
    line(-13 * bulk, 4, 13 * bulk, 4);
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.arc(2, (shoulderY - hipY) * 0.55, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Arms.
    const shY = shoulderY;
    ctx.strokeStyle = def.skin;
    ctx.lineWidth = 14 * bulk;
    if (f.state === 'jab') {
      line(0, shY, 30, shY + 30); // rear arm guards the chin
      line(0, shY, 95, shY - 2); // front arm snaps straight out
      ctx.fillStyle = def.skin;
      ctx.beginPath(); ctx.arc(99, shY - 2, 11, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'special') {
      line(0, shY, 62, shY + 6);
      line(0, shY, 68, shY - 14);
      const glowR = 19 + Math.sin(t * 14) * 3;
      ctx.fillStyle = def.glow;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(86, shY - 6, glowR + 10, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(86, shY - 6, glowR * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (f.state === 'block') {
      line(0, shY, 28, shY + 8);
      line(0, shY, 24, shY + 34);
      ctx.strokeStyle = def.clothDark;
      ctx.lineWidth = 15 * bulk;
      line(0, shY, 30, shY + 20);
    } else if (f.state === 'hit') {
      line(0, shY, -26, shY + 34);
      line(0, shY, -16, shY - 6);
    } else {
      const armSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : Math.sin(t * 3 + f.index) * 3;
      line(0, shY, 24, shY + 40 + armSwing);
      line(0, shY, -18, shY + 34 - armSwing);
    }

    // Head, hair, headband.
    ctx.fillStyle = def.skin;
    ctx.beginPath(); ctx.arc(4, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.hair;
    if (f.index === 0) {
      // KORA: a spiky flame crest.
      ctx.beginPath();
      ctx.moveTo(-headR + 2, headY - 4);
      ctx.lineTo(-6, headY - headR - 16);
      ctx.lineTo(2, headY - headR - 4);
      ctx.lineTo(10, headY - headR - 18);
      ctx.lineTo(16, headY - headR - 4);
      ctx.lineTo(headR + 2, headY - 8);
      ctx.closePath(); ctx.fill();
    } else {
      // NIM: a swept crest and a long scarf tail streaming behind.
      ctx.beginPath();
      ctx.moveTo(-headR, headY - 2);
      ctx.quadraticCurveTo(-headR - 6, headY - headR - 12, 6, headY - headR - 8);
      ctx.quadraticCurveTo(headR + 4, headY - headR, headR, headY - 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 7;
      const wave = Math.sin(t * 5 + 1) * 8;
      ctx.beginPath();
      ctx.moveTo(-headR + 2, headY + 8);
      ctx.quadraticCurveTo(-headR - 34, headY + 14 + wave, -headR - 52, headY + 2 + wave);
      ctx.stroke();
    }
    // Headband with fluttering tails.
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-headR + 2, headY - 4); ctx.lineTo(headR, headY - 4); ctx.stroke();
    const flutter = Math.sin(t * 6 + f.index * 3) * 6;
    ctx.beginPath();
    ctx.moveTo(-headR + 2, headY - 4);
    ctx.quadraticCurveTo(-headR - 18, headY - 2 + flutter, -headR - 30, headY + 10 + flutter);
    ctx.stroke();
    // Eye: a single determined slit facing the foe.
    ctx.fillStyle = '#1a0f14';
    ctx.beginPath(); ctx.arc(10, headY - 1, 3.2, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    function line(x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  function drawKoBody(def, H, t) {
    // Lying flat on the dock, stars circling the head.
    ctx.strokeStyle = def.cloth;
    ctx.lineWidth = 28 * def.build.bulk;
    ctx.beginPath(); ctx.moveTo(-76, -14); ctx.lineTo(36, -12); ctx.stroke();
    ctx.strokeStyle = def.skin;
    ctx.lineWidth = 14 * def.build.bulk;
    ctx.beginPath(); ctx.moveTo(36, -12); ctx.lineTo(68, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-76, -14); ctx.lineTo(-104, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-76, -14); ctx.lineTo(-108, -4); ctx.stroke();
    ctx.fillStyle = def.skin;
    ctx.beginPath(); ctx.arc(52, -18, def.build.head / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.hair;
    ctx.beginPath(); ctx.arc(52, -18 - def.build.head / 2 + 4, def.build.head / 2 - 2, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd23a';
    for (let i = 0; i < 3; i += 1) {
      const a = t * 3 + (i * Math.PI * 2) / 3;
      const sx = 52 + Math.cos(a) * 30;
      const sy = -40 + Math.sin(a) * 9;
      ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawProjectiles(list) {
    for (const p of list) {
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 14);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      // Motion trail.
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.sign(p.vx) * 46, p.y);
      ctx.lineTo(p.x - Math.sign(p.vx) * 12, p.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles(list) {
    for (const p of list) {
      const left = 1 - p.life / p.maxLife;
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = left;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'dust') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = left * 0.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, 6 * left + 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = left;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, (1 - left) * 70 + 8, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---- HUD: health bars, timer, round pips, meters, controls ----
  function drawHud(state) {
    const [f0, f1] = state.fighters;
    drawHealthBar(40, 26, 500, f0, false);
    drawHealthBar(740, 26, 500, f1, true);
    // Names over the bars.
    ctx.textAlign = 'left';
    ctx.font = `900 24px ${TITLE_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f0.def.name, 44, 20);
    ctx.textAlign = 'right';
    ctx.fillText(f1.def.name, 1236, 20);
    // Round pips under the names.
    drawPips(44, 62, f0.roundsWon, '#ffb03a', false);
    drawPips(1236, 62, f1.roundsWon, '#4fe0c8', true);
    // Timer in the middle.
    ctx.fillStyle = '#1a0f14';
    ctx.beginPath(); ctx.arc(640, 44, 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb03a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(640, 44, 32, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = state.timer <= 10 && state.phase === 'fight' ? '#ff5a3c' : '#ffffff';
    ctx.font = `900 30px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(state.timer)), 640, 55);
    ctx.font = `700 11px ${BODY_FONT}`;
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`ROUND ${state.round}`, 640, 92);
    // Meters at the bottom corners.
    drawMeter(40, 668, f0, false);
    drawMeter(940, 668, f1, true);
    // Controls strip.
    ctx.font = `700 13px ${BODY_FONT}`;
    ctx.fillStyle = 'rgba(255, 235, 200, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText('P1  A/D move · W jump · S block · F jab · G kick · H special      P2  ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special      C: CPU P2 · P: pause', 640, 706);
  }

  function drawHealthBar(x, y, w, f, flip) {
    ctx.fillStyle = 'rgba(10, 6, 12, 0.75)';
    ctx.fillRect(x - 3, y - 3, w + 6, 30);
    const frac = Math.max(0, f.hp / 100);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    if (!flip) { grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#ffb03a'); }
    else { grad.addColorStop(0, '#4fe0c8'); grad.addColorStop(1, '#35b6ff'); }
    ctx.fillStyle = '#3a0d12';
    ctx.fillRect(x, y, w, 24);
    ctx.fillStyle = grad;
    const bw = w * frac;
    ctx.fillRect(flip ? x + w - bw : x, y, bw, 24);
    // Segment ticks every 25 HP.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 1; i < 4; i += 1) ctx.fillRect(x + (w * i) / 4 - 1, y, 2, 24);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, 30);
    if (f.hp <= 25 && f.hp > 0) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = `900 15px ${TITLE_FONT}`;
      ctx.textAlign = flip ? 'left' : 'right';
      ctx.fillText('LOW!', flip ? x + w + 10 : x - 10, y + 19);
    }
  }

  function drawPips(x, y, won, color, flip) {
    for (let i = 0; i < 2; i += 1) {
      const px = flip ? x - i * 26 : x + i * 26;
      ctx.beginPath();
      ctx.arc(px, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawMeter(x, y, f, flip) {
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = `800 12px ${BODY_FONT}`;
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(`${f.def.name} METER`, flip ? x + 300 : x, y - 6);
    ctx.fillStyle = 'rgba(10, 6, 12, 0.75)';
    ctx.fillRect(x - 2, y - 2, 304, 12);
    ctx.fillStyle = '#2a1420';
    ctx.fillRect(x, y, 300, 8);
    const mw = 300 * (f.meter / 100);
    ctx.fillStyle = f.meter >= 50 ? f.def.glow : '#8a7a6a';
    ctx.fillRect(x, y, mw, 8);
    if (f.meter >= 50) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 12px ${TITLE_FONT}`;
      ctx.fillText(`${f.def.specialName} READY`, flip ? x - 8 : x + 308, y + 8);
    }
  }

  // ---- banners and screens ----
  function banner(text, sub, color) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.font = `900 84px ${TITLE_FONT}`;
    ctx.fillText(text, 640, 300);
    ctx.restore();
    if (sub) {
      ctx.textAlign = 'center';
      ctx.font = `800 26px ${BODY_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(sub, 640, 348);
    }
  }

  function drawIntroBanner(state) {
    if (state.phaseTime < 1.2) banner(`ROUND ${state.round}`, `${state.fighters[0].def.name}  vs  ${state.fighters[1].def.name}`, '#ffd98a');
    else banner('FIGHT!', '', '#ffffff');
  }

  function drawKoBanner(state) {
    if (state.phaseTime < 0.35) return;
    if (state.timer <= 0 && !state.roundWinner) { banner('DRAW', 'No one takes the round', '#ffffff'); return; }
    if (state.timer <= 0) { banner('TIME UP', `${state.roundWinner.def.name} takes the round`, '#ffd98a'); return; }
    banner('K.O.!', `${state.roundWinner.def.name} takes round ${state.round}`, '#ff5a3c');
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(16, 8, 26, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = '#ff7a1a';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#ffb03a';
    ctx.font = `900 76px ${TITLE_FONT}`;
    ctx.fillText('EMBER & TIDE', 640, 168);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${BODY_FONT}`;
    ctx.fillText('SUNSET DOCK BRAWL  ·  A TWO-PLAYER FIGHTING GAME', 640, 210);
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('KORA the Ember Brawler   vs   NIM the Tide Striker', 640, 252);
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 24px ${TITLE_FONT}`;
      ctx.fillText('PRESS ENTER TO FIGHT', 640, 420);
    }
    ctx.font = `700 16px ${BODY_FONT}`;
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', 640, 470);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', 640, 496);
    ctx.fillStyle = 'rgba(255, 233, 201, 0.75)';
    ctx.font = `700 14px ${BODY_FONT}`;
    ctx.fillText('Best of 3 rounds · 60 second timer · C toggles a CPU opponent for P2', 640, 540);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16, 8, 26, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    banner('PAUSED', 'Press P to keep fighting', '#ffffff');
  }

  function drawWinner(state) {
    if (!state.winner) return;
    ctx.fillStyle = 'rgba(16, 8, 26, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = state.winner.def.glow;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffd98a';
    ctx.font = `900 72px ${TITLE_FONT}`;
    ctx.fillText(`${state.winner.def.name} WINS!`, 640, 290);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${BODY_FONT}`;
    ctx.fillText(`${state.winner.def.name} ${state.winner.def.title} takes the match ${state.winner.roundsWon} – ${state.fighters[1 - state.winner.index].roundsWon}`, 640, 340);
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) {
      ctx.font = `900 22px ${TITLE_FONT}`;
      ctx.fillText('PRESS ENTER FOR A REMATCH', 640, 420);
    }
  }

  return { draw };
}
