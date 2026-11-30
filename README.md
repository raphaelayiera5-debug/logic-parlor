# LogicParlor — Mind Games, Puzzles & Vehicle Simulations

A collection of **12 classic mind games, logic puzzles, and vehicle simulations** built with React, TypeScript, Tailwind CSS, and Three.js. Designed for focus, quick sessions, and local multiplayer, LogicParlor features daily challenges, a 30-day streak calendar, customizable daily goals, a 3D trophy room, and synthesized audio.

---

## Included Games & Simulations

1. **Parlor Chess** — Full FIDE rules (castling, en passant, pawn promotion, threefold repetition, insufficient material) against a 3-tier AI bot or local 2-player Pass & Play, complete with algebraic move history and engine hints.
2. **Interlocking Jigsaw** — Four illustrated worlds cut into interlocking pieces across 3×3 to 5×5 grids with drag-and-drop or tap-to-snap controls.
3. **Classic Sudoku** — Unique-solution 9×9 grids across Easy, Medium, and Hard difficulties with pencil notes, undo history, and conflict highlighting.
4. **Traffic Jam & Intersection Sim** — Slide gridlocked cars and trucks out of crowded lanes in *Jam Escape*, or orchestrate live 4-way traffic signals in *Intersection Sim*.
5. **Car Racing & Bus Simulation** — Race solo against AI rivals or 2-player split-keyboard (`WASD` vs. `Arrows`) on *Apex Circuit*, or operate a transit route in *Metro Bus Simulation*.
6. **Sliding 15 Puzzle** — Solvable 3×3 to 5×5 sliding tile boards with multi-tile row shifts, undo support, and keyboard navigation.
7. **Numpus 2048** — Slide and merge powers of two on a 4×4 grid with Easy (512), Medium (1024), and Hard (2048) tile targets and undo support.
8. **Tetri Block Stack** — Classic falling tetrominoes on a 10×20 matrix with ghost landing previews, a Hold slot, and progressive speed tiers.
9. **Token Sorting Problem** — Group color-and-letter tokens into uniform stacks across 4 to 8 tubes using buffer slots and constructive hints.
10. **Color Link** — Draw non-crossing pipes connecting matching lettered nodes across 5×5 to 7×7 boards until every cell is filled.
11. **Memory Pattern Cards** — Match illustrated emblems across 8 to 12 pairs solo or in a head-to-head 2-player hotseat duel.
12. **Lights Out** — Toggle orthogonal light clusters on 4×4 to 6×6 boards until every cell goes dark, featuring guaranteed-solvable deals and optimal move hints.

---

## Key Features

- **30-Day Streak Calendar & Daily Challenge**: Track daily play consistency on a 30-day heatmap, unlock streak milestone tiers, and earn 2× streak points by completing the featured Daily Challenge.
- **Customizable Daily Goals & History**: Set a daily **Game Count** or **Play Duration** target and monitor long-term consistency in the interactive 30-day bar chart view.
- **Achievements & 3D Trophy Room**: Unlock 15 cross-game milestone badges and inspect them inside an interactive **Three.js 3D Trophy Hall**.
- **Global Leaderboards**: Compare personal best times, fewest moves, high scores, and streak points across Daily and All-Time standings.
- **Game Night Mode**: Toggle a high-contrast dark theme that automatically launches a random local 2-player game (*Parlor Chess*, *Memory Pattern Cards*, or *Apex Circuit Racing*).
- **Onboarding & Guides**: Every game includes an interactive **Quick Start Tour** on first launch and an on-demand **How to Play** modal (`?`).
- **Synthesized Audio Mixer**: Web Audio API sound effects with independent volume sliders and toggles for *Game Interaction* and *Victory* sounds.

---

## Tech Stack

- **Frontend**: React, TypeScript, Tailwind CSS
- **3D Graphics**: Three.js (3D Trophy Room)
- **Audio**: Web Audio API (procedural sound synthesis)
- **Persistence**: LocalStorage (streaks, daily goals, personal bests, achievements, and audio preferences)

---

## Getting Started

1. **Clone the repository**
   ```bash
   git clone [https://github.com/raphaelayiera5-debug/logic-parlor.git](https://github.com/raphaelayiera5-debug/logic-parlor.git)
   cd logic-parlor
