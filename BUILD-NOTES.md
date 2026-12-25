# Inside the crossing

[Play Out of Bounds here!](https://robertbradley-oss.github.io/out-of-bounds/)

[Download the opening recording (MP4, 8.1 MB)](https://raw.githubusercontent.com/robertbradley-oss/out-of-bounds/main/media/crossing.mp4) and pause on the step. There's a boot on each side. Now pull the window away. Where should the astronaut land?

**One sixtieth of a second changes the answer.**

| Tick | Cabin x | Pull away now |
| --- | ---: | --- |
| 485 | −2.3 | Back to the pier |
| 486 | +3.8 | Finish aboard |

Think of a chalk mark on the ground under the center of the suit. In station coordinates it moves from 1061.7 to 1067.8 CSS pixels. The table gives the same mark's position from the cabin's left edge. A boot can reach the next deck before the mark does.

Those are two consecutive simulation updates from a real two-window run. You can change its outcome without opening a browser. From this folder with Node.js 24, run the [three small tests](tests/step.test.mjs).

```sh
node --experimental-strip-types --test tests/step.test.mjs
```

They start from [the measured frame](src/step.ts). The first test of the [turn-back rule](src/world.ts#L429) moves the ship two astronaut heights to the right immediately. The second waits one tick before making exactly the same move. Try cutting the distance to half a height. Which outcome changes?

## Where the other half went

The station fills the screen. Its pier stops about two fifths of the way across, leaving a great deal of empty sky. That sky is where the second window goes.

At tick 485 the cabin's inside left edge is 1064 pixels from the station's inside left edge. Both windows draw from the same station coordinates. The cabin simply subtracts its own corner.

```ts
const at = crossingPosition(f)
const px = at.x - f.b.x
const py = at.y - f.b.y + loadDepth(f)
```

**1061.7 − 1064 = −2.3.** Draw a suit at that negative x and the canvas cuts away everything to the left of its edge. Underneath, the [station](src/station.ts#L228) has drawn the whole traveler. Cover the right part of that drawing with the [cabin](src/cabin.ts#L267) and the two halves meet. The cabin adds a little amber light.

[See the two drawings](media/prints.webp) or [slide them apart](https://robertbradley-oss.github.io/out-of-bounds/?step). The gold rule is an annotation. In the game the operating system makes the cut.

There is another coordinate system hiding in this picture. Look for the handprint. The glove moves with the astronaut. The print stays where the glass was touched. [`touchPane`](src/world.ts#L479) records the contact relative to the pane so the ship can carry that mark away.

## Follow one update

1. **Find the glass.** The player chooses to open a window. [`stationBridge`](src/bridge.ts#L158) checks the sender, origin and run identifier before giving it a `MessagePort`. The ship reports its measured rectangle. This keeps working when the OS owns the drag and the page gets no pointer events.
2. **Put both rectangles on one scale.** [`bounds`](src/bridge.ts#L25) estimates the border and toolbar. Subtract the two content origins, then divide by estimated page zoom. The wider station gives a better zoom estimate than the small ship. Device pixel ratio alone includes display scaling too. In one window, [the handle](src/handle.ts) supplies a rectangle directly.
3. **Decide whether to walk.** The [station loop](src/main.ts#L594) advances [`step`](src/world.ts#L329) in 1/60 s increments. The first landing must stay close and steady for more than 0.35 s. In this run that took 22 ticks. Once a foot is moving, there is more room for a shaky hand. Reports older than 230 ms cannot hold the landing open.
4. **Cross the border.** [`crossingPosition`](src/world.ts#L504) gives the approach and the walk inside separate durations. Here they were about 0.81 s and 2.46 s. The two cubic curves meet at the same speed. Travel 0.5 means the border, roughly a quarter of the way through this walk in time.
5. **Draw one performance twice.** The station sends frame state through the port. Each side computes [the same pose](src/acting.ts#L66) from that state, including distance walked, weight shift and gaze. [The suit](src/traveler.ts#L183) uses that distance to swing the arms and plant the boots. The [sky](src/vista.ts) and [light](src/light.ts) also use station coordinates. No screen capture is involved.

Both drawings use the same clock. The browser can still present the two canvases at slightly different times. The simulation also advances a whole tick using the duration of the side it started on. That's why the chalk mark can move farther on the update that crosses the border than on the updates either side.

The [mixer](src/mixer.ts) lives on the station. [Footfalls](src/sound.ts) follow the simulation clock. Drawing a boot twice makes exactly one sound.

After a complete run, choose **How it works**. If the opening step happened in this session, [the viewer](src/study.ts) can redraw your own crossing. It keeps a single frame in memory. After a reload it uses the labeled example above. Neither version records your screen or writes a replay to your save.

## The corner that moved eight pixels

Drag only the **right** edge of a browser window. The left edge ought to stay put. In a Chrome recording the top left of the cabin slipped left and down, then snapped back. The pier seemed to move under the astronaut's boot.

The arithmetic looked fine. The assumption was that the two widths described the *same instant*.

![Magnified grid, one CSS pixel per square. The measured corner in blue is at 1063, 219. A mixed reading would put the corner eight pixels left and eight down at 1055, 227.](media/corner.png)

The [regression test](tests/handoff.test.mjs#L108) starts with the window at (1055, 153). At 100% zoom, half the difference between the outer and inner widths estimates one side border. Here the outer width comes first.

| Report | Widths | Border |
| --- | ---: | ---: |
| Before | 789 / 773 | 8 |
| Mixed | 766 / 769 | 0 |
| Settled | 766 / 750 | 8 |

Chrome had already reported the narrower frame. The page inside was still catching up. A negative border gets clamped to zero. That loses eight pixels on the left. It also assigns the missing bottom border to the toolbar above, which moves the drawing down eight pixels. The apparent corner jumps from (1063, 219) to (1055, 227).

[`cabinMeasurements`](src/bridge.ts#L56) now takes the new viewport size immediately and keeps the last stable border and toolbar measurements. A materially different pair of insets must hold steady for 110 ms. A display or zoom change starts a fresh measurement. The test feeds in four widths, checks the corner each time, then moves the window and changes the toolbar to make sure real movement still gets through.

```sh
node --experimental-strip-types --test --test-name-pattern="stationary corner" tests/handoff.test.mjs
```

<details>
<summary>Other desktop surprises</summary>

At 125% Windows display scale, 35 right-arrow presses widened the window by more than 30 pixels in both Chrome and Edge. A move could look like a resize. For keyboard and in-page moves on fractionally scaled Windows displays, [the ship](src/bridge.ts) reuses the starting frame size. It filters rounding of up to two display pixels for up to 120 ms near the requested position. Actual position still comes from the browser.

In another recording the 95th percentile between station draws was 16.8 ms, but a single resize still took 98 ms. A fresh profile and a GPU trace reproduced the pause. Hiding the water, moving arm or label individually didn't fix it. Removing one of the striped grip's two gradients did. The matching resize took 35 ms in a later run on that Windows PC. These are application timings on one machine, before the compositor and display.

</details>

<details>
<summary>Later mechanisms · puzzle spoilers</summary>

[The rescue](src/rescue.ts) and [machine state](src/world.ts) share the times of physical contact. The cell stays in one place as it moves from rack to gloves to socket. [The deck scale](src/equipment.ts) follows the load on both boots. The stop rises before the walkway retracts.

[Water level](src/ballast.ts) follows the reciprocal of the measured width between mechanical stops. A test stroke moves the piston and the picture. Only a measured resize can satisfy a landing. Clipping the glass to make room for the flame once cut the tank in half. The engine bells now draw in front of the glass.

[The winch](src/machinery.ts) measures outward travel from the ring. Reversing direction takes up slack. An Edge move of 514 pixels once changed a 570 × 474 viewport to 572 × 476. Small size changes like that now count only displacement shared by opposite edges, with a six-pixel minimum. Moving just one border supplies no pull. Larger size changes interrupt the stroke. Each catch survives a reload.

</details>

## Recovery and saves

Minimizing the ship can stop reports altogether. The station shows the last known view and offers **Restore ship**. Hiding the station suspends play and sound. If the window closes, reopen it or continue in one window. A blocked popup falls back to the in-page ship.

[Progress](src/progress.ts) reads `out-of-bounds-v1`. A checkpoint restores settled machinery. Sound, motion and furthest scene are stored separately. On GitHub Pages those three keys have a game-specific prefix because projects under the same host share browser storage. Ordinary saves respect a newer checkpoint in another tab. Choosing to restart or replay can rewind progress.

[The local server](scripts/server.mjs) holds one build in memory so both windows keep matching files during a rebuild. [The launcher](scripts/play.mjs) tries ports 4199 through 4202 and remembers a fallback in `.rescue-port.local` when writable. To choose an address use `npm run play -- --port 4205` from source or `node scripts/play.mjs --port 4205` in a Play archive. A different port, browser profile or hosted origin has its own saves.

## Reproduce the checks

Use Node.js 24. From a source checkout run these commands.

```sh
npm ci
npx playwright install chromium
npm run verify
```

This type-checks, builds, runs the Node tests and plays through the production build in Chromium. The browser suite mounts the built site at `/out-of-bounds/` with nothing at the domain root. It exercises emulated touch, blocked windows, recovery, pause, replay, motion preferences, sound and focus. For development after install, use `npm run dev`.

For more one-window coverage, use PowerShell after building.

```powershell
$env:KEYS = '1'
npm run test:browser
Remove-Item Env:KEYS
npx playwright install firefox webkit
$env:ENGINE = 'firefox'
npm run test:browser
$env:ENGINE = 'webkit'
npm run test:browser
Remove-Item Env:ENGINE
```

The following checks use installed Chrome and Edge on an interactive Windows desktop. Leave room for the second window.

```powershell
$env:NATIVE = 'chrome'
npm run test:browser
$env:KEYS = '1'
npm run test:browser
Remove-Item Env:KEYS
$env:NATIVE = 'msedge'
$env:SCALE = '1.25'
npm run test:browser
$env:KEYS = '1'
npm run test:browser
Remove-Item Env:NATIVE, Env:SCALE, Env:KEYS
npm run test:native
```

The browser suite uses geometry commands and a grip drag, or keyboard input with `KEYS`. With both `KEYS` and `SCALE` set it uses three short pulls and checks the ship stays the same size. The reliability suite repeats ten joins and ten misses in each browser. It also checks both Pause menus, an interrupted crossing, off-screen recall, an oversized window, replay, switching modes, delayed window reports, restored catches and disconnection during a transfer.

### Check the actual desktop

Use a fresh browser profile. Move the ship by its OS title bar and resize it by the right border all the way through a rescue. Try a miss. Pull away early, then watch a whole step. Move over the landing and uncover it. Check the fixed corner when resizing.

Minimize the ship mid-step for several seconds. Restore it and check that the same crossing finishes. Switch away from the station tab, refresh each side and pause from each window. Press **Esc** twice with the ship in front, then try an arrow key. Check again after clicking the hint and speaker buttons. Repeat without sound.

An automated browser can keep a minimized page logically visible. Two pages can also both report focus when just one receives the next key. Verify with normal OS input. Emulated touch cannot establish physical phone support. Forced display scale on one monitor does not verify a mixed-scale desktop.

## Local archives and Pages

After verification, use PowerShell to make the two archives in a new directory.

```powershell
.\scripts\package.ps1 -Destination .\output\candidate
```

The [packager](scripts/package.ps1) uses the [public file list](scripts/files.mjs). Extract Play, start it and check the game. Rebuild Source with the commands above. Compare the file hashes under `dist` in both copies. See [Play](PLAY.md) for launcher options.

The [workflow](.github/workflows/check.yml) verifies pull requests. A passing build on the main branch can publish only `dist` via GitHub Actions to the `github-pages` environment. To restore a known good revision, revert the change on main through a reviewed pull request. Let the same checks run and confirm the new deployment.

[Back to the game](README.md) · [Credits](CREDITS.md)
