// Boot and main loop: fixed-step updates, screen flow (title, match, pause, full time) and audio wiring.
import { VIEW_WIDTH, VIEW_HEIGHT, CENTER_X, FIXED_STEP, DIFFICULTIES, MATCH_LENGTHS } from './config.js';
import { createInputState } from './input.js';
import { createMatch, updateMatch, simulateFullMatch } from './match.js';
import { drawScene, drawTitleScreen, drawPausePanel, drawEndScreen } from './render.js';
import { createAudioEngine } from './audio.js';
import { parseShotParams, stageShotScene } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

window.addEventListener('error', (event) => {
  statusLine.textContent = `ERROR: ${event.message}`;
});

const params = parseShotParams(window.location.search);
const input = createInputState(canvas);
const audio = createAudioEngine();

function playMatchEvents(match) {
  for (const event of match.events) {
    if (event.name === 'kick') audio.playKickSound(event.data || 0.4);
    else if (event.name === 'post') audio.playPostClang();
    else if (event.name === 'tackle') audio.playTackleThud();
    else if (event.name === 'goal') audio.playGoalCheer();
    else if (event.name === 'save') audio.playCrowdGasp();
    else if (event.name === 'gasp') audio.playCrowdGasp();
    else if (event.name === 'whistle') audio.playWhistle(Boolean(event.data));
  }
  audio.setCrowdExcitement(match.crowdExcitement);
}

function reportStatus(match) {
  statusLine.textContent = `LAN ${match.score[0]}-${match.score[1]} HAR state=${match.state} clock=${Math.floor(match.clockSeconds)}`;
}

if (params.test === 'sim') {
  const result = simulateFullMatch(params.seed, 1, 2);
  statusLine.textContent = `SIM ${result.ok ? 'OK' : 'FAIL'} seed=${result.seed} LAN ${result.score[0]}-${result.score[1]} HAR shots ${result.shots[0]}-${result.shots[1]} steps ${result.steps} pom ${result.playerOfMatch}`;
  const displayMatch = createMatch({ seed: params.seed, difficultyIndex: 1, durationMinutes: 2 });
  stageShotScene(displayMatch, 'end');
  displayMatch.score = result.score.slice();
  drawScene(ctx, displayMatch, { now: 12.5, muted: false });
  drawEndScreen(ctx, displayMatch);
} else if (params.shot) {
  const match = createMatch({ seed: params.seed, difficultyIndex: 1, durationMinutes: 4 });
  stageShotScene(match, params.shot);
  statusLine.textContent = `SHOT READY ${params.shot}`;
  function drawStagedFrame() {
    drawScene(ctx, match, { now: 12.5, muted: false });
    if (params.shot === 'end') drawEndScreen(ctx, match);
    requestAnimationFrame(drawStagedFrame);
  }
  drawStagedFrame();
} else {
  const titleState = { difficultyIndex: 1, durationIndex: 1 };
  let screen = 'title';
  let paused = false;
  let match = createMatch({ seed: 7, difficultyIndex: 1, durationMinutes: 4 });
  match.banner.timer = 0;
  match.commentary.timer = 0;
  let accumulator = 0;
  let lastTimestamp = performance.now();

  function startMatchFromTitle() {
    audio.ensureAudioStarted();
    audio.playClickSound();
    match = createMatch({
      seed: Math.floor(Math.random() * 100000) + 1,
      difficultyIndex: titleState.difficultyIndex,
      durationMinutes: MATCH_LENGTHS[titleState.durationIndex],
    });
    screen = 'game';
    paused = false;
    reportStatus(match);
  }

  function handleTitleInput() {
    if (input.wasActionPressed('left')) titleState.difficultyIndex = (titleState.difficultyIndex + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
    if (input.wasActionPressed('right')) titleState.difficultyIndex = (titleState.difficultyIndex + 1) % DIFFICULTIES.length;
    if (input.wasActionPressed('up')) titleState.durationIndex = (titleState.durationIndex + MATCH_LENGTHS.length - 1) % MATCH_LENGTHS.length;
    if (input.wasActionPressed('down')) titleState.durationIndex = (titleState.durationIndex + 1) % MATCH_LENGTHS.length;
    if (input.state.mouseLeftPressed) {
      const mx = input.state.mouseX;
      const my = input.state.mouseY;
      DIFFICULTIES.forEach((difficulty, index) => {
        const x = CENTER_X - 300 + index * 170;
        if (mx >= x && mx <= x + 150 && my >= 254 && my <= 288) titleState.difficultyIndex = index;
      });
      MATCH_LENGTHS.forEach((minutes, index) => {
        const x = CENTER_X - 300 + index * 170;
        if (mx >= x && mx <= x + 150 && my >= 338 && my <= 372) titleState.durationIndex = index;
      });
    }
    if (input.wasActionPressed('confirm')) startMatchFromTitle();
  }

  function handleGameInput() {
    if (input.wasActionPressed('mute')) audio.toggleMute();
    if (input.wasActionPressed('pause') && match.state !== 'fulltime') {
      paused = !paused;
      audio.playClickSound();
    }
    if (match.state === 'fulltime') {
      if (input.wasActionPressed('restart')) startMatchFromTitle();
      else if (input.wasActionPressed('confirm')) {
        screen = 'title';
        match = createMatch({ seed: 7, difficultyIndex: titleState.difficultyIndex, durationMinutes: MATCH_LENGTHS[titleState.durationIndex] });
      }
    }
  }

  function frame(timestamp) {
    const elapsed = Math.min((timestamp - lastTimestamp) / 1000, 0.25);
    lastTimestamp = timestamp;
    input.advanceInputClock(elapsed);
    const now = timestamp / 1000;

    if (screen === 'title') {
      handleTitleInput();
      drawScene(ctx, match, { now, muted: audio.isMuted() });
      drawTitleScreen(ctx, match, titleState, now);
    } else {
      handleGameInput();
      if (!paused) {
        accumulator += elapsed;
        let steps = 0;
        while (accumulator >= FIXED_STEP && steps < 5) {
          updateMatch(match, input, FIXED_STEP);
          playMatchEvents(match);
          accumulator -= FIXED_STEP;
          steps += 1;
        }
        if (steps === 5) accumulator = 0;
        reportStatus(match);
      }
      drawScene(ctx, match, { now, muted: audio.isMuted() });
      if (match.state === 'fulltime') drawEndScreen(ctx, match);
      else if (paused) drawPausePanel(ctx);
    }
    input.clearPressedEdges();
    requestAnimationFrame(frame);
  }
  statusLine.textContent = 'TITLE READY';
  requestAnimationFrame(frame);
}
