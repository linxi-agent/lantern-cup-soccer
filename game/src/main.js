// Lantern Cup boot: canvas setup, fixed-step loop, pause and mute wiring, shot/test modes.
//
// SYSTEMS MAP — system -> file -> screenshot evidence (see SYSTEM_SCREENSHOT_EVIDENCE in game/src/shots.js):
//   Charged shot that rises + goalkeeper full-stretch dive ................. game/src/match.js + game/src/ball.js -> Screenshot 1
//   Set piece delivery with defensive wall + header contest ................ game/src/match.js -> Screenshot 2
//   Stamina model with shirt-number nameplates and stamina bars ............ game/src/players.js + game/src/render.js -> Screenshot 2
//   Pressing AI (nearest presser + cover defender on the passing lane) ..... game/src/ai.js -> Screenshot 2
//   Through-ball choice, support runs and passing-lane preview ............. game/src/ai.js + game/src/match.js -> Screenshot 1
//   Goal celebration with net bulge, confetti and crowd wave ............... game/src/match.js + game/src/render.js -> Screenshot 3
//   Two halves with swapped ends and a 90-minute clock ..................... game/src/match.js -> Screenshot 4
//   Full-time sheet: shots, on target, possession, passes, tackles, corners, saves, star player .. game/src/render.js -> Screenshot 4
//   Ball flight trail and shot trajectory preview .......................... game/src/ball.js + game/src/render.js -> Screenshot 1
//   Live commentary ticker and possession bar .............................. game/src/match.js + game/src/render.js -> Screenshot 1
//   Difficulty presets Amateur / Pro / Legend .............................. game/src/config.js -> Screenshot 1
//   Deterministic screenshot staging and the AI-vs-AI self-test ............ game/src/shots.js -> Screenshots 1-4

import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';
import { createInputState } from './input.js';
import { createMatch, updateMatch, updateTitle, formatMatchClock } from './match.js';
import { drawMatch } from './render.js';
import { parseShotParams, applyShotScene, runSelfTest } from './shots.js';
import { startAudioOnGesture, toggleMute, playClickSound } from './audio.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

window.addEventListener('error', (event) => {
  statusLine.textContent = `ERROR ${event.message}`;
});

function fitCanvasToWindow() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
  canvas.style.left = '50%';
  canvas.style.top = '50%';
  canvas.style.transform = 'translate(-50%, -50%)';
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

const params = parseShotParams(window.location.search);
const input = createInputState(canvas);
const match = createMatch({ difficultyIndex: 1, lengthIndex: 1, seed: params.seed, demoMode: params.test === 'sim' });

if (params.test === 'sim') {
  const result = runSelfTest(match);
  drawMatch(ctx, match);
  statusLine.textContent = result.passed
    ? `TEST PASS seed=${params.seed} score=LAN ${result.score[0]}-${result.score[1]} HAR shots=${result.shots[0]}-${result.shots[1]} passes=${result.passes[0]}-${result.passes[1]} tackles=${result.tackles[0]}-${result.tackles[1]} steps=${result.steps}`
    : `TEST FAIL seed=${params.seed} state=${match.state} steps=${result.steps}`;
} else if (params.shot) {
  applyShotScene(match, params.shot);
  drawMatch(ctx, match);
  statusLine.textContent = `SHOT READY ${params.shot}`;
} else {
  statusLine.textContent = 'Lantern Cup title screen';
  let lastTime = performance.now();
  let accumulator = 0;
  let audioStarted = false;
  const STEP = 1 / 60;

  function frame(now) {
    requestAnimationFrame(frame);
    let frameSeconds = (now - lastTime) / 1000;
    lastTime = now;
    if (frameSeconds > 0.25) frameSeconds = 0.25;
    accumulator += frameSeconds;

    if (input.state.gestureSeen && !audioStarted) {
      startAudioOnGesture();
      audioStarted = true;
    }

    let steps = 0;
    while (accumulator >= STEP && steps < 4) {
      input.refreshInput(STEP);
      if (input.wasPressed('mute')) toggleMute();
      if (match.state === 'title') {
        updateTitle(match, input);
      } else if (match.paused) {
        if (input.wasPressed('pause')) {
          match.paused = false;
          playClickSound();
        } else if (input.wasPressed('restart')) {
          match.paused = false;
          match.state = 'fulltime';
          updateMatch(match, input, STEP);
        }
      } else {
        if (input.wasPressed('pause') && match.state !== 'fulltime') {
          match.paused = true;
          playClickSound();
        } else {
          updateMatch(match, input, STEP);
        }
      }
      input.clearPressedEdges();
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 4) accumulator = 0;

    drawMatch(ctx, match);
    statusLine.textContent = match.state === 'title'
      ? 'Lantern Cup title screen'
      : `Lantern Cup LAN ${match.score[0]}-${match.score[1]} HAR ${formatMatchClock(match.clock)} ${match.state}`;
  }
  requestAnimationFrame(frame);
}
