# Rainy Window Radio

**[Open the live demo](https://theabz.github.io/rainy-window-radio/)**

A rainy pixel-art city seen from a quiet apartment window. Mix rain, thunder, vinyl crackle, and slow ambient chords. The app runs directly in the browser with Canvas, CSS, and vanilla JavaScript.

## Features

- **A live window scene** with slanted rain, sliding droplets, blinking towers, and occasional lightning. Click the desk lamp to change the room lighting or the coffee mug to release a burst of steam.
- **An ambient mixer** with independent levels for rain, thunder, vinyl, and chords. Three color themes and mixer levels are saved on your device.
- **A sleep timer** with 15-, 30-, and 60-minute options. The countdown runs during playback. The mix fades over the final 15 seconds, then audio pauses and the timer switches off.
- **An installable offline app** that caches the scene and audio engine after an online visit.

## Run or install

Open `index.html` in a modern browser, or serve the repository root with `python3 -m http.server 3000` and open `http://localhost:3000/`. Select **Click to Start Audio** to enable sound.

For offline use, open the live demo while online and let it load. Select **Install app** in the footer when offered, or use your browser’s **Install app** or **Add to Home Screen** option. The service worker requires HTTPS or localhost. The browser still asks for a playback gesture on a fresh launch.

For GitHub Pages, use **Settings → Pages**, choose **Deploy from a branch**, and publish `main` from `/ (root)`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Start or pause audio. The window scene keeps animating. |
| H | Hide or show the controls. |
| L | Trigger lightning. Audio starts or resumes if needed, and thunder follows within about a second. |
| Tab, then Enter or Space | Focus and use controls, including the lamp and the coffee mug. |

Automatic lightning and continuous rain motion respect the browser’s reduced-motion preference.

After starting audio, you can also play or pause from your device’s media controls on supported browsers.

## Web Audio architecture

| Layer | Synthesis and routing |
| --- | --- |
| Rain | A loop of generated stereo noise passes through band-pass and low-pass filters. The Rain Intensity control adjusts the tone, volume, and visible rain density. |
| Thunder | A delayed burst of filtered noise adds a bright crack to a low, panning rumble. The mixer briefly lowers the other layers to make the strike easier to hear. |
| Vinyl | Short filtered noise bursts with variable spacing, pitch, and stereo position create sparse clicks. |
| Ambient chords | Detuned sine and triangle voices play randomized D-major voicings and pentatonic upper notes. Stereo delays and a generated convolution impulse create space. |
| Output | Layer gains feed a master gain and compressor. A separate gain applies the sleep fade without changing the saved Master Volume setting. |

The app generates its audio and scene locally. It needs no downloads beyond the app files and uses no external assets, dependencies, or build step.

## License

[MIT](LICENSE)
