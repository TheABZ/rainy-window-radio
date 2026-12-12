"use strict";

class RainyWindowAudio {
  constructor(levels, onStateChange) {
    this.levels = { ...levels };
    this.onStateChange = onStateChange;
    this.context = null;
    this.clock = null;
    this.nextChord = 0;
    this.nextClick = 0;
    this.chordIndex = -1;
  }

  get playing() {
    return this.context?.state === "running";
  }

  get playbackTime() {
    return this.context?.currentTime ?? 0;
  }

  setSleepFade(end) {
    if (!this.sleepVolume) return;
    const now = this.playbackTime;
    const gain = this.sleepVolume.gain;
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current, now);
    if (end === null) {
      gain.setTargetAtTime(1, now, 0.08);
      return;
    }
    const fadeStart = Math.max(now, end - 15);
    gain.setTargetAtTime(1, now, 0.08);
    gain.setValueAtTime(1, fadeStart);
    gain.linearRampToValueAtTime(0, end);
  }

  async play() {
    if (!this.context) this.initialize();
    await this.context.resume();
    if (this.playing) this.schedule();
  }

  async pause() {
    if (this.playing) await this.context.suspend();
  }

  gain(value = 1) {
    const node = this.context.createGain();
    node.gain.value = value;
    return node;
  }

  filter(type, frequency, q = 0.7) {
    const node = this.context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  noise(seconds, channels, color) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(channels, Math.ceil(seconds * rate), rate);
    const overlap = color === "rain" ? Math.floor(rate * 0.04) : 0;
    for (let channel = 0; channel < channels; channel++) {
      const samples = buffer.getChannelData(channel);
      let brown = 0;
      let slow = 0;
      let mid = 0;
      let fast = 0;
      for (let i = 0; i < samples.length + overlap; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + white * 0.025) / 1.025;
        slow = slow * 0.997 + white * 0.007;
        mid = mid * 0.94 + white * 0.046;
        fast = fast * 0.67 + white * 0.16;
        const pink = slow + mid + fast + white * 0.11;
        const sample = color === "brown" ? brown * 2.9 : pink * 0.78 + brown * 0.23;
        if (i < samples.length) {
          samples[i] = sample;
        } else {
          // Continue the tail under the opening samples to make a seamless loop.
          const head = i - samples.length;
          const blend = head / (overlap - 1);
          samples[head] = sample * (1 - blend) + samples[head] * blend;
        }
      }
    }
    return buffer;
  }

  impulse(seconds, decay) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(2, Math.ceil(seconds * rate), rate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, decay);
      }
    }
    return buffer;
  }

  initialize() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("Web Audio is unavailable in this browser.");
    this.context = new AudioContext();
    const context = this.context;
    this.master = this.gain(0);
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 7;
    this.sleepVolume = this.gain();
    this.master.connect(compressor).connect(this.sleepVolume).connect(context.destination);

    this.rainBus = this.gain(0);
    this.thunderBus = this.gain(0);
    this.vinylBus = this.gain(0);
    this.ambientBus = this.gain(0);
    this.background = this.gain();
    for (const bus of [this.rainBus, this.vinylBus, this.ambientBus]) {
      bus.connect(this.background);
    }
    this.background.connect(this.master);
    this.thunderBus.connect(this.master);

    const rain = context.createBufferSource();
    rain.buffer = this.noise(5.4, 2, "rain");
    rain.loop = true;
    this.rainBand = this.filter("bandpass", 1300, 0.55);
    this.rainLow = this.filter("lowpass", 3800);
    rain.connect(this.rainBand).connect(this.rainLow).connect(this.rainBus);
    rain.start();

    this.thunderNoise = this.noise(10, 1, "brown");
    this.thunderCrack = this.noise(1.4, 1, "pink");
    this.clickNoise = this.impulse(0.038, 6);
    this.createPadEffects();
    this.syncLevels();

    context.addEventListener("statechange", () => {
      if (this.playing) this.schedule();
      else {
        clearTimeout(this.clock);
        this.clock = null;
      }
      this.onStateChange();
    });
  }

  createPadEffects() {
    const context = this.context;
    this.pad = this.gain();
    this.pad.connect(this.ambientBus);

    const left = context.createDelay(1);
    const right = context.createDelay(1);
    left.delayTime.value = 0.29;
    right.delayTime.value = 0.43;
    const leftPan = context.createStereoPanner();
    const rightPan = context.createStereoPanner();
    leftPan.pan.value = -0.68;
    rightPan.pan.value = 0.68;
    this.pad.connect(left).connect(leftPan).connect(this.gain(0.24)).connect(this.ambientBus);
    this.pad.connect(right).connect(rightPan).connect(this.gain(0.2)).connect(this.ambientBus);
    left.connect(this.filter("lowpass", 1500)).connect(this.gain(0.19)).connect(right);
    right.connect(this.filter("lowpass", 1350)).connect(this.gain(0.17)).connect(left);

    const reverb = context.createConvolver();
    reverb.buffer = this.impulse(2.8, 2.6);
    this.pad.connect(reverb).connect(this.gain(0.31)).connect(this.ambientBus);
  }

  setLevel(name, value) {
    this.levels[name] = value;
    if (!this.context) return;
    this.syncLevels();
    if (value === 0 && (name === "thunder" || name === "master")) {
      const time = this.context.currentTime;
      this.background.gain.cancelScheduledValues(time);
      this.background.gain.setTargetAtTime(1, time, 0.08);
    }
  }

  syncLevels() {
    const { master, rain, thunder, vinyl, ambient } = this.levels;
    const time = this.context.currentTime;
    this.master.gain.setTargetAtTime(master ** 1.55 * 0.86, time, 0.035);
    this.rainBus.gain.setTargetAtTime(rain ** 0.9 * 0.92, time, 0.05);
    this.rainBand.frequency.setTargetAtTime(470 + 1920 * rain, time, 0.12);
    this.rainLow.frequency.setTargetAtTime(1600 + 4300 * rain, time, 0.12);
    this.thunderBus.gain.setTargetAtTime(thunder * (2.8 - 1.35 * thunder), time, 0.07);
    this.vinylBus.gain.setTargetAtTime(vinyl ** 1.25 * 0.36, time, 0.07);
    this.ambientBus.gain.setTargetAtTime(ambient ** 1.25 * 0.67, time, 0.09);
  }

  thunder(delay, direction) {
    if (!this.playing || this.levels.thunder === 0 || this.levels.master === 0) return false;
    const context = this.context;
    const at = context.currentTime + delay;
    // Lower the competing layers around the crack, then bring them back under the tail.
    const duckAt = Math.max(context.currentTime, at - 0.1);
    const background = this.background.gain;
    const floor = 1 - 0.82 * Math.min(1, this.levels.thunder / 0.35);
    background.cancelScheduledValues(duckAt);
    background.setTargetAtTime(floor, duckAt, 0.035);
    background.setTargetAtTime(1, at + 0.55, 0.62);
    const length = 5.1 + Math.random() * 3.3;
    const source = context.createBufferSource();
    source.buffer = this.thunderNoise;
    source.playbackRate.value = 0.77 + Math.random() * 0.18;
    const high = this.filter("highpass", 27);
    const low = this.filter("lowpass", 440, 0.6);
    low.frequency.setValueAtTime(440, at);
    low.frequency.exponentialRampToValueAtTime(95, at + length * 0.78);
    const envelope = this.gain(0);
    envelope.gain.setValueAtTime(0.001, at);
    envelope.gain.linearRampToValueAtTime(1.12, at + 0.11);
    envelope.gain.exponentialRampToValueAtTime(0.48, at + 0.65);
    envelope.gain.linearRampToValueAtTime(0.78, at + 1.07);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + length);
    const pan = context.createStereoPanner();
    pan.pan.setValueAtTime(direction, at);
    pan.pan.linearRampToValueAtTime(-direction * 0.19, at + length);
    source.connect(high).connect(low).connect(envelope).connect(pan).connect(this.thunderBus);
    source.start(at, Math.random());
    source.stop(at + length);

    // Give the strike a short, brighter attack that small speakers can reproduce.
    const crack = context.createBufferSource();
    crack.buffer = this.thunderCrack;
    crack.playbackRate.value = 0.86 + Math.random() * 0.26;
    const crackHigh = this.filter("highpass", 150);
    const crackLow = this.filter("lowpass", 1800);
    crackLow.frequency.setValueAtTime(1800, at);
    crackLow.frequency.exponentialRampToValueAtTime(370, at + 0.55);
    const crackEnvelope = this.gain(0);
    crackEnvelope.gain.setValueAtTime(0, at);
    crackEnvelope.gain.linearRampToValueAtTime(1.6, at + 0.026);
    crackEnvelope.gain.exponentialRampToValueAtTime(0.38, at + 0.18);
    crackEnvelope.gain.exponentialRampToValueAtTime(0.001, at + 0.85);
    crack.connect(crackHigh).connect(crackLow).connect(crackEnvelope).connect(pan);
    crack.start(at);
    crack.stop(at + 0.9);
    return true;
  }

  crackle(at) {
    if (this.levels.vinyl === 0) return;
    const context = this.context;
    const source = context.createBufferSource();
    source.buffer = this.clickNoise;
    source.playbackRate.value = 0.7 + Math.random() * 1.5;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.random() * 1.5 - 0.75;
    const band = this.filter("bandpass", 800 + Math.random() * 3500);
    source.connect(band).connect(this.gain(0.14 + Math.random() * 0.26)).connect(pan).connect(this.vinylBus);
    source.start(at);
  }

  chord(at) {
    // D, B minor, G and A colors share tones in D major. Upper voices
    // occasionally add notes from the D major pentatonic collection.
    const voicings = [
      [50, 57, 61, 64, 66], [47, 54, 57, 61, 62],
      [43, 55, 59, 66, 69], [45, 57, 59, 64, 66]
    ];
    const next = [[1, 2], [2, 3], [0, 3], [0, 1, 2]];
    const choices = this.chordIndex < 0 ? [0, 1, 2] : next[this.chordIndex];
    this.chordIndex = choices[Math.floor(Math.random() * choices.length)];
    const notes = [...voicings[this.chordIndex]];
    const accents = [69, 71, 74, 76, 78];
    if (Math.random() < 0.5) notes.push(accents[Math.floor(Math.random() * accents.length)]);

    const length = 13 + Math.random() * 3;
    notes.forEach((note, index) => {
      const center = note === notes[0] ? 0 : (index % 2 ? -1 : 1) * (0.2 + Math.random() * 0.48);
      [-1, 1].forEach(voice => {
        const context = this.context;
        const start = at + index * 0.23;
        const osc = context.createOscillator();
        osc.type = voice > 0 && index > 0 ? "triangle" : "sine";
        osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
        osc.detune.value = voice * (2.7 + Math.random() * 2);
        const pan = context.createStereoPanner();
        pan.pan.value = center + voice * 0.16;
        const envelope = this.gain(0);
        envelope.gain.setValueAtTime(0.00001, start);
        envelope.gain.exponentialRampToValueAtTime(0.026 / (1 + index * 0.25), start + 3.2);
        envelope.gain.exponentialRampToValueAtTime(0.012 / (1 + index * 0.23), start + length * 0.62);
        envelope.gain.exponentialRampToValueAtTime(0.00001, start + length);
        osc.connect(envelope).connect(pan).connect(this.pad);
        osc.start(start);
        osc.stop(start + length);
      });
    });
  }

  schedule() {
    if (!this.playing || this.clock !== null) return;
    const now = this.context.currentTime;
    if (this.nextChord <= now + 0.3) {
      const at = Math.max(this.nextChord, now + 0.04);
      this.chord(at);
      this.nextChord = at + 10 + Math.random() * 3.5;
    }
    if (this.nextClick <= now + 0.16) {
      const at = Math.max(this.nextClick, now + 0.04);
      this.crackle(at);
      this.nextClick = at + 0.22 + Math.random() ** 1.8 * 1.38;
    }
    this.clock = setTimeout(() => {
      this.clock = null;
      this.schedule();
    }, 100);
  }
}
