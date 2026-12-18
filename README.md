# Friends Box

A Jackbox-style party game web app built with **React + Vite + TypeScript + Tailwind CSS** and **Node.js + Express + Socket.IO**.

## Features Bootstrapped

- **Host TV / Big-Screen Lobby (`/host`)**: Generates a unique 4-letter room code + scannable QR code and displays up to **16 connected players** in a responsive 4×4 avatar grid.
- **Mobile Phone Controller (`/join` and `/join/:code`)**: Fast 4-box room code entry (auto-filled when scanning the QR code), 16 custom instant-render SVG avatars, and automatic reconnect if a phone locks or refreshes.
- **Live Minigame Voting**: All connected players vote from their phones in real time with live vote tallies, progress bars, voter avatars, and automatic tie-breaking.
- **Pluggable Minigame Shells**: Launching any minigame transitions both Host and Phone screens into that minigame's module (currently empty shells with a live **Test Buzz** signal so you can verify real-time phone-to-host sync).

## Running Locally

```bash
npm install
npm run dev
```

- **Host screen:** open `http://localhost:5173/host`
- **Test phones in browser tabs:** click **Test in New Tab ↗** on the Host screen (or open `http://localhost:5173/join`)
- **Test on real phones on the same Wi-Fi:** click **"Switch QR to Wi-Fi IP"** on the Host screen and scan the QR code with your phone camera!

## Scripts

- `npm run dev` — starts the Socket.IO server (`:3001`) and Vite dev server (`:5173`, proxying `/socket.io` and `/api`)
- `npm run test` — runs unit tests for room management, 16-player capacity, voting, tie-breaking, and VIP promotion
- `npm run typecheck` — runs TypeScript type checking across `shared`, `server`, and `client`
- `npm run build` — builds `shared`, `server`, and `client` for production (`npm start` serves everything on `:3001`)

## Adding a New Minigame

1. Register its metadata in `shared/src/minigames.ts`.
2. Add its icon in `client/src/components/MinigameIcon.tsx`.
3. Replace its `HostView` and `PlayerView` in `client/src/minigames/registry.tsx` (and add game-specific Socket.IO events in `shared/src/types.ts` + `server/src/index.ts`).
