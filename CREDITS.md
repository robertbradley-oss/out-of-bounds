# Credits

[Out of Bounds](README.md) is a game by Robert Bradley, developed with OpenAI Codex.

## Picture

Canvas 2D draws the traveler, signals, moving machinery, water and reflections. The game calculates the poses in both windows. The title lettering and icons use SVG.

The painted landscapes, station, cabin and final illustration were made for this game with OpenAI ImageGen. The views use `dusk.webp`, `relay.webp`, `reservoir.webp`, `line.webp` and the ice field in `ice.png`. The renderer places and extends the cutouts in `pier.webp` and `cab.webp` to meet the measured window edges. A layer of animated light sits over `home.png`.

## Sound

OpenAI Sound generated the original music, ambience and effects. The station mixes them locally with Web Audio.

| Files | Use |
| --- | --- |
| `floe.mp3`, `cavern.mp3` | Wind outside and the sound of the cave |
| `reply.wav`, `peep.wav` | Radio signals |
| `boot-a.wav`, `boot-b.wav` | Footsteps |
| `trolley.wav`, `brake.wav`, `strain.wav` | Rail carriage, metal stops and cable tension |
| `latch.wav`, `shutter.wav`, `tooth.wav` | Magnetic contact, gate and ratchet |
| `contact.wav`, `engine.wav`, `away.wav` | Electrical contacts, engine and flight |
| `ballast.wav`, `drain.wav` | Water moving in the well |
| `return.mp3` | Original closing music |

## Type and tools

[Manrope](https://fontsource.org/fonts/manrope) comes from Fontsource. The four Latin weights are distributed under the [SIL Open Font License](public/manrope-license.txt).

The source uses TypeScript and Vite. Browser tests use Playwright. The first crossing was recorded in two real Chrome windows on Windows. A script dragged the title bar with the OS pointer. FFmpeg captured and encoded the desktop. The silent loop and still are crops of that take. The MP4 includes sound from the same playthrough, level-adjusted with a short fade at the end. The annotated close-ups use one measured simulation frame and the game's two renderers.
