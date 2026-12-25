# Out of Bounds

*Move the window. Bring them home.*

**[Play Out of Bounds here!](https://robertbradley-oss.github.io/out-of-bounds/)**

<a href="https://robertbradley-oss.github.io/out-of-bounds/"><picture><source media="(prefers-reduced-motion: reduce)" srcset="media/still.jpg"><img src="media/crossing.gif" alt="Play Out of Bounds here! A pointer drags a second Chrome window up to a frozen pier. An astronaut takes a step with one boot in each window."></picture></a>

An astronaut waits at the end of a frozen pier. Hold still. They'll take the next step.

**Desktop** · Maximize Chrome or Edge. Choose **Open rescue window**. Drag it by its title bar.

**Phone** · Choose **Play in one window** and drag the ship.

[Still](media/still.jpg "View the still frame") · [MP4 with sound ↓](https://raw.githubusercontent.com/robertbradley-oss/out-of-bounds/main/media/crossing.mp4 "Download the recording (8.1 MB)") · [Controls](PLAY.md)

## Anatomy of a single step

One boot is in the cabin. The center of the suit is still **2.3 pixels outside**.

<details>
<summary>See what each window drew</summary>

The station draws the whole astronaut, right down to the boot hanging over open air. The cabin draws the same pose. Its left edge cuts off most of the suit.

![Two views of one instant. The station draws the whole figure. The cabin shows a slice of the visor, the glove and the front boot. The two views fit together at the gold line.](media/prints.webp)

These close-ups use the game's drawing code and one frame from the opening run. The gold lines mark the cabin edge.

At that instant the astronaut is at **1061.7** on the station. The cabin starts at **1064**. Subtract and you get **−2.3** in the cabin. The front boot reaches the canvas before the center does.

</details>

[Pull the two drawings apart](https://robertbradley-oss.github.io/out-of-bounds/?step) · [What changes one tick later?](BUILD-NOTES.md)

## Play locally

The browser game needs no install. To run the source on your own computer, use [Node.js 24](https://nodejs.org/) in this directory.

```sh
npm ci
npm run build
npm run play
```

Open the address printed in the terminal. Keep it open while you play. The hosted game and the local copy have separate saves.

[Setup and controls](PLAY.md) · [Reproduce the checks](BUILD-NOTES.md#reproduce-the-checks) · [Credits](CREDITS.md)

A game by Robert Bradley
