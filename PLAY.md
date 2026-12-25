# Out of Bounds

**Move the window. Bring them home.** A game by Robert Bradley.

**[Play Out of Bounds here!](https://robertbradley-oss.github.io/out-of-bounds/)**

No installation or account needed.

## Bring the ship alongside

**Two windows.** Maximize Chrome or Edge on one display. Choose **Open rescue window**. Drag the smaller window by its title bar. Hold it still near the end of the pier and give the astronaut time to move.

**One window.** On a phone, a small display or a window manager that fixes windows in place, choose **Play in one window**. Drag the ship or tap **Controls** to move it with buttons. The same five scenes work here.

- If the popup is blocked, the ship appears inside the station automatically.
- If the ship opens in a tab or fills the screen, select **One window** in the ship.
- If the station covers the ship, use the window icon on the station. For a minimized ship choose **Restore ship**. If you closed it, reopen it from the station or continue in one window.
- If the edges won't line up, put both windows on the same display at 100% browser zoom. You can also switch modes from Pause at the station.

## Controls

| Action | Control |
| --- | --- |
| Move | Drag the ship or its top bar. Use the arrow keys with the ship focused. |
| Change width | Drag the right border or the striped handle when it appears. Use **−** and **+**. |
| Fine adjustment | Hold **Shift** with a movement or width key. Tap or hold a button in **Controls**. |
| Hint | Press **H** or choose the bulb. The hint lasts for one action. |
| Sound | Press **M** or choose the speaker. Radio messages appear on screen. |
| Pause or resume | Press **Esc** in either window. The station has the objective, motion setting and scene choices. |

## Come back later

Use the same browser profile and address. Your checkpoint, unlocked scenes and preferences stay on that device. Local addresses on different ports have separate saves. A hosted game starts separately from the desktop launcher. Replaying a scene changes the checkpoint and keeps your unlocked scenes. If storage is blocked, keep the station page open.

## Optional local play

Use [Node.js 24](https://nodejs.org/). Run the game over the local server so both windows can communicate.

**From source** · Run these commands in the project folder.

```sh
npm ci
npm run build
npm run play
```

**From a Play archive** · Extract the entire folder. On Windows, double-click **Play Out of Bounds.cmd**. From a terminal on any supported system, run `node scripts/play.mjs` in the extracted folder. The built game, art, fonts and sound are included.

Open the address in the terminal if the game didn't open automatically. Keep the terminal running. Press **Ctrl+C** there to stop the server. Once built, the local game can be played offline.

[Art, sound and credits](CREDITS.md)
