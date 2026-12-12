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
  const installButton = byId("install-app");
  const audioError = byId("audio-error");
  const thunderStatus = byId("thunder-status");
  const theme = byId("theme");
  const sleepTimer = byId("sleep-timer");
  const sleepCountdown = byId("sleep-countdown");
  const lamp = byId("desk-lamp");
  const levelNames = ["master", "rain", "thunder", "vinyl", "ambient"];
  const levels = Object.fromEntries(levelNames.map(name => [name, preset[name] / 100]));
  const audio = new RainyWindowAudio(levels, syncAudio);
  const scene = new RainyWindowScene(byId("scene"), preset.theme, onLightning);
  let everPlayed = false;
  let busy = false;
  let strikeTimer;
  let strikeMessage = "";
  let sleepEnd = null;
  let sleepTick;
  const mediaSession = navigator.mediaSession;
  let installPrompt = null;

  function setupMediaSession() {
    if (!mediaSession) return;
    if (typeof MediaMetadata === "function") {
      mediaSession.metadata = new MediaMetadata({
        title: "Rainy Window Radio",
        artwork: [192, 512].map(size => ({
          src: new URL("icons/radio-" + size + ".png", document.baseURI).href,
          sizes: size + "x" + size,
          type: "image/png"
        }))
      });
    }
    for (const [action, playing] of [["play", true], ["pause", false]]) {
      try {
        mediaSession.setActionHandler(action, () => setPlayback(playing));
      } catch {
        // Some browsers expose Media Session without these actions.
      }
    }
  }

  function updateSleepTimer() {
    clearTimeout(sleepTick);
    const duration = Number(sleepTimer.value) * 60;
    sleepCountdown.hidden = duration === 0;
    if (!duration) return;
    if (audio.playing && sleepEnd === null) {
      sleepEnd = audio.playbackTime + duration;
      audio.setSleepFade(sleepEnd);
    }
    const remaining = sleepEnd === null ? duration : Math.max(0, Math.ceil(sleepEnd - audio.playbackTime));
    if (remaining === 0 && audio.playing && !busy) {
      sleepTimer.value = "0";
      sleepCountdown.hidden = true;
      sleepEnd = null;
      setPlayback(false).then(() => {
        if (sleepEnd === null) audio.setSleepFade(null);
      });
      return;
    }
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, "0");
    const time = minutes + ":" + seconds;
    const display = audio.playing ? time : time + (sleepEnd === null ? " · Ready" : " · Paused");
    if (sleepCountdown.textContent !== display) sleepCountdown.textContent = display;
    if (audio.playing) sleepTick = setTimeout(updateSleepTimer, 250);
  }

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
    if (playing && !everPlayed) {
      everPlayed = true;
      setupMediaSession();
    }
    if (mediaSession && everPlayed) mediaSession.playbackState = playing ? "playing" : "paused";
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
    updateSleepTimer();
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
      busy = false;
      syncAudio();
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
  sleepTimer.addEventListener("change", () => {
    sleepEnd = null;
    audio.setSleepFade(null);
    updateSleepTimer();
  });
  document.addEventListener("visibilitychange", updateSleepTimer);
  lamp.addEventListener("click", () => {
    lamp.setAttribute("aria-pressed", scene.toggleLamp());
  });
  byId("coffee-mug").addEventListener("click", () => scene.burstSteam());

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

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installButton.hidden = true;
  });
  installButton.addEventListener("click", async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    installButton.hidden = true;
    try {
      await prompt.prompt();
    } catch {
      // The browser can revoke the prompt. Its install menu remains available.
    }
  });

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

  if (window.isSecureContext && "serviceWorker" in navigator && /^(http|https):$/.test(location.protocol)) {
    navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline setup unavailable", error));
  }
})();
