# Guns N' Sofas

<img src="icons/icon-192.png" alt="" width="72" align="right">

**Couch guitar practice that plays like a game.**

Guitar practice for people who know their open chords and want to keep growing without weekly lessons.
Songs are grouped into chapters and labeled by difficulty, every song has a play-along with real acoustic
guitar sound, and TV mode turns any screen into a scrolling chord highway you can play along with from the couch.

![TV mode: chords scroll toward a line while the strum pattern scrolls underneath](docs/screenshots/tv-mode.gif)

**Try it:** [melo21.github.io/guns-n-sofas](https://melo21.github.io/guns-n-sofas/). On a phone, add it to your home screen to use it like an app.

## Features

| | |
|---|---|
| ![Song list with level filters](docs/screenshots/home-phone.png) | ![Song page with strum patterns](docs/screenshots/song-phone.png) |
| ![Big play-along view on a phone](docs/screenshots/big-view-phone.png) | ![Tuner](docs/screenshots/tuner-phone.png) |

- **50 songs in 9 chapters**, from open chord classics through a barre chord on-ramp, blues, strumming
  techniques, BLACKPINK, holiday songs, Goo Goo Dolls, and modern pop.
- **Easy, Medium, and Stretch labels**, plus a **No capo** filter.
- **Play-along with real guitar sound.** Strum patterns change by section (quiet verse, loud chorus), with
  light and full strums, chucks, bass notes, palm muting, swing, and section endings.
- **Play it like a game:** with Listen on, every strum scores points with a combo multiplier, and each full
  round ends with a grade (S to D) and 1 to 5 stars. Each song tracks your mastery, best score, and best tempo.
- **Vintage amp look:** black tolex and gold piping in the dark theme, blonde tolex with an oxblood grille in
  the light theme. Your level is a knob on the amp, and the pilot light glows once you've practiced today.
- **Round recap:** after each full round with Listen on, a "Work on" list names your toughest section,
  your hardest chord change, whether you rush or drag, and chords that didn't ring clean. The song page keeps it
  as "From your last round". Listen stays on once you turn it on and starts with every Play.
- **Missions and levels:** three daily missions, XP for every round, a practice-day streak, and player levels
  that unlock new venues for the play-along backdrop, from the Living Room to the Arena.
- **Speed-up mode:** adds 5 bpm after every 3 rounds, up to the record tempo.
- **Listen mode:** uses your microphone to score every strum in the pattern, down and up, for the whole song.
  It hears the pick attack, so strums over a ringing chord still count. A red on-air light with a level meter
  shows when the mic is on and flashes on every strum it hears. It marks each strum on the TV highway, tracks
  your streak, and only speeds up when you play cleanly.
- **Easier shapes for barre chords.** Barre songs can switch between a simpler shape and the full barre.
- **Big view for phones** and **TV mode** for big screens, with the current and next chord shapes, a beat
  countdown to the next change, and keyboard or TV remote controls. The screen stays awake while you play.
- **Practice tools:** a hands-free chord change drill, Chord Roulette, Strum It Back (hear a pattern, then
  play it), Name That Chord ear training, and a tuner that plays reference notes.
- **Feels like an app:** search, a Jump back in row for recent songs, progress tracking, light and dark themes,
  and a Settings screen. Install it to your home screen and it opens full screen and works offline.
- Progress, best scores, and settings are saved on your device.

## Run it

It is a static website with no build step and no server code.

**On GitHub Pages (recommended):**

1. Push this repository to GitHub.
2. In the repository, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
3. The included workflow checks the song data and publishes the site on every push to `main`.

**On your computer:**

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from your file system also works, but browsers block loading the guitar
samples that way, so you will hear a simpler synthesized guitar sound instead.

## Use it on your TV

Open the **TV mode** tab and pick a song. To get it on the TV:

- **Laptop with Chrome:** use **Cast** from the Chrome menu, or connect with an HDMI cable.
- **iPhone or iPad:** use **Screen Mirroring** to an Apple TV or AirPlay TV, with the phone turned sideways.
- **Android:** use **Cast** or **Smart View** from quick settings.
- **TV web browser:** open the website address directly.

| Key | Action |
|---|---|
| Space or OK | Play and pause |
| R | Restart from the beginning |
| L | Listen on or off |
| Left and Right | Tempo down and up by 5 bpm |
| Up and Down | Loop the previous or next section |
| F | Full screen |
| Esc | Exit TV mode |

## Add or change a song

Songs live in [`data/songs.js`](data/songs.js) and chord shapes in [`data/chords.js`](data/chords.js).
The comment at the top of `songs.js` explains every field. A minimal song looks like this:

```js
{
  "id": "my-song",
  "title": "My Song",
  "artist": "Someone",
  "chapter": 1,
  "level": "easy",
  "key": "G",
  "capo": 0,
  "bpm": [80, null],
  "strum": "D-dU-udU",
  "skill": "What this song teaches",
  "tip": "One or two sentences on how to play it.",
  "sections": [
    {"name": "Verse", "repeat": 2, "vol": 0.8, "bars": [["G"], ["C"], ["D"], ["G"]]},
    {"name": "Chorus", "repeat": 2, "vol": 1.1, "bars": [["C", "D"], ["G"], ["C", "D"], ["G"]]}
  ]
}
```

Then check your changes:

```bash
node scripts/validate-songs.js
```

It reports problems such as a chord with no shape, a strum pattern of the wrong length, or an unknown
level. The same check runs automatically on GitHub for every push and pull request.

## How it works

- Plain HTML, CSS, and JavaScript with no framework or dependencies.
- Sound comes from the browser's Web Audio API: recorded acoustic guitar notes are pitch-shifted to build
  each chord, and each string is started a few milliseconds apart to sound like a real strum. Light
  strums, chucks, palm muting, and swing are all shaped in code.
- Timing uses a look-ahead scheduler on the audio clock, so playback stays steady even when the screen
  is busy redrawing TV mode.
- Chord diagrams are drawn as SVG from a six-character shape such as `x32010`.
- The Screen Wake Lock API keeps the screen on while music is playing.
- A service worker caches the app and guitar samples, so it works offline once installed.

```
index.html          page structure and app shell
manifest.webmanifest, sw.js, icons/   install to home screen and offline support
css/styles.css      all styles, with light and dark themes
data/chords.js      chord shapes
data/songs.js       chapters and songs
js/                 app code, loaded in order (core, audio, player, views, TV mode, practice, tuner, shell)
samples/            acoustic guitar notes (CC BY 3.0)
scripts/            song data check
```

## Credits and license

The code is released under the [MIT License](LICENSE). The guitar samples come from
[nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) and are licensed
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Chord charts are simplified practice
arrangements, not official transcriptions, and no lyrics or recordings are included. See
[CREDITS.md](CREDITS.md) for full attribution and chart sources.
