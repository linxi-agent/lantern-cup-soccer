// Synthesised sound: whistle, kicks, post clang, tackles and a living crowd bed. No audio files.
export function createAudioEngine() {
  let context = null;
  let masterGain = null;
  let crowdGain = null;
  let muted = false;
  let crowdLevel = 0.25;

  function ensureAudioStarted() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      masterGain = context.createGain();
      masterGain.gain.value = muted ? 0 : 0.85;
      masterGain.connect(context.destination);
      startCrowdBed();
      return true;
    } catch (error) {
      return false;
    }
  }

  function startCrowdBed() {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 2.4;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    crowdGain = context.createGain();
    crowdGain.gain.value = crowdLevel * 0.12;
    source.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(masterGain);
    source.start();
  }

  function setCrowdExcitement(level) {
    crowdLevel = level;
    if (crowdGain && context) {
      crowdGain.gain.setTargetAtTime(0.05 + level * 0.22, context.currentTime, 0.25);
    }
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }

  function noiseBurst(duration, volume, filterFrequency) {
    if (!context) return;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start();
  }

  function playWhistle(long) {
    if (!context) return;
    const blasts = long ? [0, 0.22, 0.44] : [0];
    for (const offset of blasts) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'square';
      oscillator.frequency.value = 2350;
      const start = context.currentTime + offset;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (long ? 0.18 : 0.22));
      oscillator.connect(gain);
      gain.connect(masterGain);
      oscillator.start(start);
      oscillator.stop(start + 0.24);
    }
  }

  function playKickSound(power) {
    tone(120 + power * 60, 0.09, 'sine', 0.22 + power * 0.2, 55);
    noiseBurst(0.05, 0.1 + power * 0.12, 900);
  }

  function playPostClang() {
    tone(1180, 0.35, 'triangle', 0.16, 900);
    tone(1760, 0.22, 'sine', 0.08, 1400);
  }

  function playTackleThud() {
    noiseBurst(0.09, 0.16, 420);
    tone(85, 0.1, 'sine', 0.14, 50);
  }

  function playGoalCheer() {
    setCrowdExcitement(1);
    noiseBurst(1.4, 0.3, 1100);
    tone(392, 0.5, 'triangle', 0.07);
    tone(523, 0.6, 'triangle', 0.07);
    tone(659, 0.8, 'triangle', 0.08);
  }

  function playCrowdGasp() {
    noiseBurst(0.35, 0.14, 1500);
  }

  function playClickSound() {
    tone(660, 0.05, 'square', 0.05, 520);
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.85;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    ensureAudioStarted,
    setCrowdExcitement,
    playWhistle,
    playKickSound,
    playPostClang,
    playTackleThud,
    playGoalCheer,
    playCrowdGasp,
    playClickSound,
    toggleMute,
    isMuted,
  };
}
