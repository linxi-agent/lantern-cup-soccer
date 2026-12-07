// Synthesized match audio: whistle, kicks, post clang and a crowd that swells on goals.

let audioContext = null;
let masterGain = null;
let crowdGain = null;
let muted = false;

export function startAudioOnGesture() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  audioContext = new AudioCtor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = muted ? 0 : 0.5;
  masterGain.connect(audioContext.destination);
  startCrowdBed();
}

export function toggleMute() {
  muted = !muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function startCrowdBed() {
  const length = audioContext.sampleRate * 2;
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 2.4;
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  crowdGain = audioContext.createGain();
  crowdGain.gain.value = 0.05;
  source.connect(filter);
  filter.connect(crowdGain);
  crowdGain.connect(masterGain);
  source.start();
}

export function swellCrowd(amount, seconds) {
  if (!audioContext || !crowdGain) return;
  const now = audioContext.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(0.05 + amount, now + 0.18);
  crowdGain.gain.exponentialRampToValueAtTime(0.05, now + seconds);
}

function playTone(frequency, seconds, type, volume, slideTo) {
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(now);
  oscillator.stop(now + seconds + 0.02);
}

function playNoiseBurst(seconds, volume, filterFrequency) {
  if (!audioContext) return;
  const length = Math.floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

export function playKickSound(power) {
  playTone(120 + power * 60, 0.12, 'sine', 0.35, 55);
  playNoiseBurst(0.05, 0.12, 900);
}

export function playPostSound() {
  playTone(1180, 0.35, 'triangle', 0.22, 940);
  playTone(1760, 0.22, 'sine', 0.1, 1400);
}

export function playWhistleSound(longBlast) {
  const seconds = longBlast ? 0.55 : 0.22;
  playTone(2350, seconds, 'square', 0.06);
  playTone(2480, seconds, 'square', 0.045);
}

export function playTackleSound() {
  playNoiseBurst(0.09, 0.2, 500);
  playTone(90, 0.1, 'sine', 0.2, 60);
}

export function playSaveSound() {
  playNoiseBurst(0.08, 0.18, 700);
  playTone(180, 0.1, 'sine', 0.16, 90);
}

export function playClickSound() {
  playTone(660, 0.06, 'triangle', 0.12);
}

export function playGoalSound() {
  playWhistleSound(false);
  swellCrowd(0.3, 3.2);
  playTone(523, 0.16, 'triangle', 0.14);
  setTimeout(() => playTone(659, 0.16, 'triangle', 0.14), 110);
  setTimeout(() => playTone(784, 0.3, 'triangle', 0.16), 220);
}
