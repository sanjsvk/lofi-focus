# lofi focus

A lofi focus timer for your phone. There's no account and no backend, and it works offline once it's installed.

## Install on iPhone

1. Open **https://sanjsvk.github.io/lofi-focus/** in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open it from the new icon on your home screen. It runs full screen with no browser bars.

## Using it

- **Tap the play button** to start or pause. Tapping anywhere else plays with the scene and never pauses the timer.
- **Swipe up or down** to add or take away a minute.
- **Swipe left or right** to switch between focus and breaks.
- **Hold the reset button** to reset.
- **Turn the phone sideways** for desk-clock mode: big digits only, and the screen dims after 10 seconds. The first tap only wakes the screen; a second tap shows the controls.
- **Scenes** that move as you focus:
  - Night window: city windows light up.
  - Sprout: a plant grows and blooms.
  - Dusk: the sun sets while a boat crosses the bay.
  - Orbit: a planet traces one full orbit.
  - Night train: the train only moves while you focus and stops at a station on breaks.
  - Campfire: fireflies gather and a marshmallow toasts.
  - Koi pond: lotus flowers open one by one.
  - Moonshot: the rocket launches when you start and lands on the moon when you finish.
- **New scene every session** (in Scenes): the scene changes when a break ends, never when you press start.
- **Clock font**: Soft, Classic, Thin or Pixel, in Settings.
- **Sounds** are all generated on the phone:
  - Lofi beat
  - Rain, thunder and wind
  - Wind chimes
  - Vinyl crackle
  - Brown noise
- **Stats**: today's sessions show as coffee beans. The stats sheet shows your streak and the last 7 days.
- There are a few easter eggs. Try tapping things in the scenes.

## On a laptop

Open the same link in Chrome or Edge and click the **Install** icon in the address bar. On a Mac in Safari, use **File → Add to Dock**. Either way it opens in its own window. Shrink that window and park it in a corner, and it switches to the desk-clock layout.

Keyboard shortcuts:

- **Space**: start or pause
- **Up and down arrows**: change minutes
- **Left and right arrows**: switch modes
- **R twice**: reset
- **F**: full screen
- **S**: scenes
- **M**: sounds
- **Esc**: close a panel

## iPhone notes

- The bell is scheduled ahead of time, so it rings if the app is open or a sound is playing. iOS can pause web apps in the background, though. If the phone locks or you switch apps, the bell may not ring until you come back. The timer itself always stays accurate.
- "Keep the screen on" plays a tiny silent, invisible video while the timer runs, because iOS doesn't always honour the standard keep-awake request in home-screen apps. Low Power Mode can still dim the screen.
- iOS pauses web audio when you switch apps. Sounds restart when you come back. If iOS blocks that, one tap anywhere brings them back.
- Haptic taps need iOS 18 or later.

## Files

There's no build step. It's plain HTML, CSS and JavaScript:

- `index.html`
- `app.css`
- `app.js` (timer, gestures, sheets)
- `scenes.js` and `scenes2.js` (canvas scenes)
- `sound.js` (Web Audio)
- `sw.js` (offline cache)

If you change files, bump `VERSION` in `sw.js` so installed copies pick up the update.
