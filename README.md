# Color War — Programming Fundamentals Coursework

A playable browser adaptation of the original C++ **Color War / Chain Reaction** coursework project.

Repository name:

```text
pf-2025-colorwar-coursework
```

## What the project preserves

- 5 × 5 game board
- Local Red versus Blue play
- Each player's first move creates three beads on an empty cell
- Later moves are restricted to the current player's cells
- Explosion threshold of four beads for every cell
- Orthogonal spreading and ownership capture
- Multi-step chain reactions
- Win detection when one player owns every occupied cell
- Save and load support using browser `localStorage`
- A `save.txt`-compatible text representation inside the saved payload

## Browser adaptation

The submitted source uses Windows-only console features:

- `windows.h`
- `conio.h`
- `ReadConsoleInput`
- `SetConsoleCursorPosition`
- `SetConsoleTextAttribute`
- `system("cls")`
- `Sleep`

The web version replaces console drawing and mouse-coordinate handling with HTML, CSS, and browser click events. The game rules and state transitions are implemented in `src/game-engine.js` from the original C++ logic.

The unchanged submitted source is preserved at:

```text
source/original/PF_Lab.cpp
```

It is also available as a download in the live application.

## Run locally

Requirements:

- Node.js 20 or newer

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, normally:

```text
http://localhost:5173
```

## Test and build

```powershell
npm test
npm run build
```

Run both together:

```powershell
npm run verify
```

## Deploy on Vercel

1. Create a GitHub repository named `pf-2025-colorwar-coursework`.
2. Push this folder to the repository.
3. Import the repository into Vercel.
4. Vercel should detect Vite automatically.
5. Build command: `npm run build`
6. Output directory: `dist`

No environment variables are required.

## Suggested portfolio information

- **Title:** Color War
- **Slug:** `color-war`
- **Course:** Programming Fundamentals
- **Year:** 2025
- **Technologies:** C++, HTML, CSS, JavaScript, LocalStorage, Vercel
- **Summary:** A local two-player strategy game where players build cells, trigger chain reactions, capture opposing territory, and compete to control every occupied cell.

## Notes

This is an educational coursework project. The browser edition is a faithful playable adaptation rather than a claim that the unchanged Windows console source executes directly in a web browser.

## Functional audit

The UI refactor retained the original game engine and added regression coverage for
corner, edge, center, capture, and multi-stage chain reactions. Two state-integrity
corrections were made during the audit:

- Winner detection now checks that both players have actually entered the board,
  using the persisted first-move flags instead of inferring this from the move count.
- Saved-state validation now rejects cells that contain beads but have no owner.

Save/load regression tests confirm that the current player, total move count, board
owners, bead counts, and both first-move flags survive a round trip.
