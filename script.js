const masterToggle = document.getElementById("master-toggle");
const tanpuraToggle = document.getElementById("tanpura-toggle");
const tablaToggle = document.getElementById("tabla-toggle");
const scaleSelect = document.getElementById("scale-select");
const tanpuraVolume = document.getElementById("tanpura-volume");
const tablaVolume = document.getElementById("tabla-volume");
const tablaTempo = document.getElementById("tabla-tempo");
const tempoValue = document.getElementById("tempo-value");

const NOTE_FREQUENCIES = {
  C: 261.63,
  D: 293.66,
  E: 329.63,
  F: 349.23,
  G: 392.0,
  A: 440.0,
  B: 493.88,
};

let audioContext = null;
let tanpura = null;
let tabla = null;
let audioEnabled = false;

const tablaPattern = [
  "dha",
  "dhin",
  "dha",
  "tin",
  "ta",
  "dhin",
  "dha",
  "tin",
  "dha",
  "dhin",
  "dha",
  "tin",
  "ta",
  "dhin",
  "dha",
  "tin",
];

function updateTempoLabel() {
  tempoValue.textContent = `${tablaTempo.value} BPM`;
}

function ensureAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

class TanpuraDrone {
  constructor(context) {
    this.context = context;
    this.gainNode = context.createGain();
    this.oscillators = [];
    this.gainNode.connect(context.destination);
    this.setVolume(0.55);
  }

  start(baseFrequency) {
    this.stop();
    const frequencies = [
      baseFrequency,
      baseFrequency * 1.5,
      baseFrequency * 2,
    ];
    frequencies.forEach((frequency, index) => {
      const osc = this.context.createOscillator();
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 800;
      osc.type = "sawtooth";
      osc.frequency.value = frequency;
      osc.detune.value = index * 3;
      osc.connect(filter);
      filter.connect(this.gainNode);
      osc.start();
      this.oscillators.push(osc);
    });
  }

  stop() {
    this.oscillators.forEach((osc) => osc.stop());
    this.oscillators = [];
  }

  setVolume(value) {
    this.gainNode.gain.value = value;
  }
}

class TablaRhythm {
  constructor(context) {
    this.context = context;
    this.gainNode = context.createGain();
    this.gainNode.connect(context.destination);
    this.intervalId = null;
    this.step = 0;
    this.setVolume(0.6);
  }

  start(bpm) {
    this.stop();
    const intervalMs = (60 / bpm) * 1000;
    this.intervalId = window.setInterval(() => {
      this.playStroke(tablaPattern[this.step % tablaPattern.length]);
      this.step += 1;
    }, intervalMs);
  }

  stop() {
    if (this.intervalId) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.step = 0;
  }

  setVolume(value) {
    this.gainNode.gain.value = value;
  }

  playStroke(type) {
    const now = this.context.currentTime;
    if (type === "tin" || type === "ta") {
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = "triangle";
      osc.frequency.value = type === "tin" ? 520 : 420;
      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.gainNode);
      osc.start(now);
      osc.stop(now + 0.2);
    } else {
      const bufferSize = this.context.sampleRate * 0.2;
      const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = this.context.createBufferSource();
      noise.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 300;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.gainNode);
      noise.start(now);
      noise.stop(now + 0.2);
    }
  }
}

function updateTanpura() {
  if (!tanpura) return;
  const base = NOTE_FREQUENCIES[scaleSelect.value];
  tanpura.start(base);
}

function toggleAudio() {
  audioEnabled = !audioEnabled;
  if (audioEnabled) {
    ensureAudioContext();
    masterToggle.textContent = "Audio: On";
    masterToggle.classList.remove("button--ghost");
  } else {
    masterToggle.textContent = "Audio: Off";
    masterToggle.classList.add("button--ghost");
    if (tanpura) tanpura.stop();
    if (tabla) tabla.stop();
  }
}

masterToggle.addEventListener("click", () => {
  toggleAudio();
});

tanpuraToggle.addEventListener("click", () => {
  ensureAudioContext();
  if (!tanpura) {
    tanpura = new TanpuraDrone(audioContext);
    tanpura.setVolume(tanpuraVolume.value / 100);
  }
  if (tanpuraToggle.dataset.active === "true") {
    tanpura.stop();
    tanpuraToggle.dataset.active = "false";
    tanpuraToggle.textContent = "Enable Tanpura";
  } else {
    tanpura.start(NOTE_FREQUENCIES[scaleSelect.value]);
    tanpuraToggle.dataset.active = "true";
    tanpuraToggle.textContent = "Disable Tanpura";
  }
});

tablaToggle.addEventListener("click", () => {
  ensureAudioContext();
  if (!tabla) {
    tabla = new TablaRhythm(audioContext);
    tabla.setVolume(tablaVolume.value / 100);
  }
  if (tablaToggle.dataset.active === "true") {
    tabla.stop();
    tablaToggle.dataset.active = "false";
    tablaToggle.textContent = "Enable Tabla";
  } else {
    tabla.start(Number(tablaTempo.value));
    tablaToggle.dataset.active = "true";
    tablaToggle.textContent = "Disable Tabla";
  }
});

scaleSelect.addEventListener("change", () => {
  updateTanpura();
});

tanpuraVolume.addEventListener("input", () => {
  if (tanpura) {
    tanpura.setVolume(tanpuraVolume.value / 100);
  }
});

tablaVolume.addEventListener("input", () => {
  if (tabla) {
    tabla.setVolume(tablaVolume.value / 100);
  }
});

tablaTempo.addEventListener("input", () => {
  updateTempoLabel();
  if (tabla && tablaToggle.dataset.active === "true") {
    tabla.start(Number(tablaTempo.value));
  }
});

updateTempoLabel();
