"use strict";

(() => {
  const defaults = { master: 75, rain: 65, thunder: 50, vinyl: 20, ambient: 45, theme: "midnight" };
  const storageKey = "rainy-window-radio:preset:v1";
  const preset = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === "object") {
      for (const name of Object.keys(defaults)) {
        if (typeof defaults[name] === "number" && Number.isFinite(saved[name])) {
          preset[name] = Math.max(0, Math.min(100, Math.round(saved[name])));
        }
      }
      if (Object.hasOwn(RainyWindowScene.palettes, saved.theme)) preset.theme = saved.theme;
    }
  } catch {
    // The mixer remains usable when a browser disables storage.
  }

  function savePreset() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(preset));
    } catch {
      // Some browsers disable storage for local file URLs or private sessions.
    }
  }

  const byId = id => document.getElementById(id);
  const audioOverlay = byId("audio-overlay");
  const startButton = byId("start-audio");
  const transport = byId("transport");
  const hideButton = byId("hide-controls");
  const restoreButton = byId("restore-controls");
  const audioError = byId("audio-error");
  const thunderStatus = byId("thunder-status");
  const theme = byId("theme");
  const levelNames = ["master", "rain", "thunder", "vinyl", "ambient"];
  const levels = Object.fromEntries(levelNames.map(name => [name, preset[name] / 100]));
  const audio = new RainyWindowAudio(levels, syncAudio);
  const scene = new RainyWindowScene(byId("scene"), preset.theme, onLightning);
  let everPlayed = false;
  let busy = false;
  let strikeTimer;
  let strikeMessage = "";

  function updateThunderStatus() {
    let message = strikeMessage;
    if (preset.master === 0) message = "Master volume is muted.";
    else if (preset.thunder === 0) message = "Thunder is muted.";
    if (thunderStatus.textContent !== message) thunderStatus.textContent = message;
  }

  function onLightning(delay, direction, manual) {
    const scheduled = audio.thunder(delay, direction);
    if (!manual || !scheduled) return;
    clearTimeout(strikeTimer);
    strikeMessage = "Thunder follows the flash…";
    updateThunderStatus();
    strikeTimer = setTimeout(() => {
      strikeMessage = "";
      updateThunderStatus();
    }, 2400);
  }

  function syncAudio() {
    const playing = audio.playing;
    if (playing) everPlayed = true;
    audioOverlay.hidden = everPlayed;
    byId("transport-label").textContent = playing ? "Pause Audio" : "Play Audio";
    byId("transport-icon").setAttribute("href", playing ? "#icon-pause" : "#icon-play");
    byId("audio-indicator").classList.toggle("on", playing);
    byId("audio-status").textContent = playing ? "Audio playing" : everPlayed ? "Audio paused" : "Audio on standby";
    if (!playing) {
      clearTimeout(strikeTimer);
      strikeMessage = "";
      updateThunderStatus();
    }
  }

  async function setPlayback(playing) {
    if (busy) return;
    busy = true;
    audioError.hidden = true;
    try {
      if (playing) await audio.play();
      else await audio.pause();
    } catch {
      audioError.textContent = "Audio could not start. Try Play Audio again in a Web Audio–enabled browser.";
      audioError.hidden = false;
    } finally {
      syncAudio();
      busy = false;
    }
  }

  function toggleControls() {
    const immersive = document.body.classList.toggle("immersive");
    const active = document.activeElement;
    if (immersive && active instanceof HTMLElement) active.blur();
    restoreButton.hidden = !immersive;
    if (!immersive && active === restoreButton) hideButton.focus();
  }

  function updateTheme() {
    document.body.dataset.theme = theme.value;
    byId("scene-theme").textContent = theme.selectedOptions[0].textContent.toUpperCase();
    if (scene.colors !== RainyWindowScene.palettes[theme.value]) scene.setTheme(theme.value);
  }

  levelNames.forEach(name => {
    const input = byId(name);
    const output = document.querySelector('output[for="' + name + '"]');
    const displayValue = () => {
      output.value = input.value + "%";
      input.style.setProperty("--level", output.value);
    };
    input.value = preset[name];
    displayValue();
    input.addEventListener("input", () => {
      preset[name] = Number(input.value);
      audio.setLevel(name, preset[name] / 100);
      if (name === "rain") scene.rain = preset[name] / 100;
      displayValue();
      updateThunderStatus();
      savePreset();
    });
  });

  scene.rain = levels.rain;
  updateThunderStatus();
  theme.value = preset.theme;
  updateTheme();
  theme.addEventListener("change", () => {
    preset.theme = theme.value;
    updateTheme();
    savePreset();
  });

  const toggleAudio = () => setPlayback(!audio.playing);
  const lightning = async () => {
    if (busy) return;
    if (!audio.playing) await setPlayback(true);
    scene.triggerLightning({ manual: true });
  };
  startButton.addEventListener("click", toggleAudio);
  transport.addEventListener("click", toggleAudio);
  hideButton.addEventListener("click", toggleControls);
  restoreButton.addEventListener("click", toggleControls);
  byId("lightning").addEventListener("click", lightning);

  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("select, textarea, [contenteditable]")) return;
    if (event.code === "Space") {
      if (target instanceof HTMLElement && target.closest("button, input, a")) return;
      event.preventDefault();
      toggleAudio();
    } else if (event.key.toLowerCase() === "h") {
      toggleControls();
    } else if (event.key.toLowerCase() === "l") {
      lightning();
    }
  });
})();
