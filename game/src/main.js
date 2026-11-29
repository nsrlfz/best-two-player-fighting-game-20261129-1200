// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title (a CPU demo fight behind the card), play, paused and winner.
//
// ?seed=N fixes the match. ?shot=title|fight|special|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_ROUND, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_TOGGLE_CPU, cpuPad, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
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
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.play('bell');
    announce('Round 1. KORA versus NIM. Fight!');
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.play('hit');
    if (events & EVENT_BLOCKED) audio.play('block');
    if (events & EVENT_SPECIAL) audio.play('special');
    if (events & EVENT_KO) {
      audio.play('ko');
      const w = world.state.roundWinner;
      announce(`Knockout. ${w ? w.def.name : 'Nobody'} takes round ${world.state.round}.`);
    }
    if (events & EVENT_ROUND) audio.play('bell');
  }

  function stepFrame() {
    const read = input.read();
    let p1 = read.p1;
    let p1Pressed = read.p1Pressed;
    let p2 = read.p2;
    let p2Pressed = read.p2Pressed;
    // On the title screen both fighters are CPU, demoing the game.
    if (screen === SCREEN_TITLE) {
      const [a, b] = world.state.fighters;
      p1 = cpuPad(a, b, world.random, 0.8);
      p1Pressed = p1;
      p2 = cpuPad(b, a, world.random, 0.8);
      p2Pressed = p2;
    } else if (input.cpuP2 && screen === SCREEN_PLAY) {
      const [a, b] = world.state.fighters;
      p2 = cpuPad(b, a, world.random, 0.85);
      p2Pressed = p2;
    }
    const events = world.step(STEP, p1, p1Pressed, p2, p2Pressed);
    handleEvents(events);
    if (world.state.phase === 'matchEnd' && screen === SCREEN_PLAY) {
      screen = SCREEN_WIN;
      const w = world.state.winner;
      announce(`${w ? w.def.name : 'Nobody'} wins the match. Press Enter for a rematch.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_TOGGLE_CPU) {
      const on = input.toggleCpu();
      announce(on ? 'P2 is now CPU controlled.' : 'P2 is now human controlled.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen !== SCREEN_PAUSED) {
      while (accumulator >= STEP) {
        stepFrame();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  canvas.addEventListener('click', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_WIN) startMatch();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember and Tide, Sunset Dock Brawl. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
