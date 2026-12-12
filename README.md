# Rainy Window Radio

A procedurally drawn pixel-art city at night, seen from a quiet apartment window. Mix rain, thunder, vinyl crackle, and slow ambient chords while a desk lamp warms the windowsill.

[Open Rainy Window Radio on GitHub Pages](https://theabz.github.io/rainy-window-radio/)

## Run it

Open `index.html` in a modern browser, or serve the repository root with `python3 -m http.server 3000` and open `http://localhost:3000/`. Select **Click to Start Audio** to enable sound. The application has no dependencies, external assets, or build step.

For GitHub Pages, use **Settings → Pages**, choose **Deploy from a branch**, and select `main` and `/ (root)`.

## Controls

| Control | Shortcut | Effect |
| --- | --- | --- |
| Play / pause | Space | Starts or pauses the soundscape. The window scene continues to animate. |
| Hide / show UI | H | Fills the viewport with the scene. Touch devices expose a Show UI button. |
| Trigger Lightning | L | Starts or resumes audio if needed, then flashes over the skyline. Thunder follows within about a second. |
| Master Volume | | Sets the overall output. |
| Rain Intensity | | Changes the rain's volume and tone, and the number of visible streaks and droplets. |
| Thunder | | Sets the level of the delayed rumble. The mixer flags when Thunder or Master Volume is muted. |
| Vinyl Crackle | | Sets the level of sparse, randomized clicks. |
| Ambient Chords | | Sets the level of the generative pad. |
| Color Theme | | Switches between Midnight Blue, Warm Amber, and Cyberpunk Neon. |

The browser saves levels and the selected theme locally when storage is available. Play and hide state reset on reload. Automatic lightning and continuous rain motion respect the browser's reduced-motion preference.

## How the soundscape works

Web Audio generates every signal locally. Filtered pink and brown noise loops provide rain. Each lightning flash schedules a bright crack and a deep stereo rumble. The mixer briefly lowers the other sound layers as the thunder arrives, then fades them back in. Short filtered noise bursts create vinyl clicks at irregular intervals. Pairs of detuned sine and triangle oscillators fade in and out across randomized D-major voicings and pentatonic upper notes. Cross-fed stereo delays and a generated convolution impulse give the pad space. Each layer has its own gain before the master output compressor.

Canvas draws the skyline from a seeded generator and animates the rain, droplets, tower beacons, and mug steam over the scene. The same skyline stays in place as you switch palettes.
