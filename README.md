# Friends Box

A Jackbox-style couch & remote party game web app for **1–16 players**, built with **React + Vite + TypeScript + Tailwind CSS** and **Node.js + Express + Socket.IO**. Put the Host view on a TV, laptop, or Discord stream, and let everyone join from their phones with a QR code or 4-letter room code.

## Highlights

- **Host TV Lobby (`/host`)**: Unique 4-letter room code, scannable QR code (localhost, LAN Wi-Fi IP, or public Cloudflare Tunnel URL), 16-player avatar grid, customizable room rules (timer speed, Blitz length, disabled games), and live Sound/BGM controls.
- **Mobile Phone Controller (`/join` & `/join/:code`)**: Auto-filled room code via QR scan, 16 custom SVG avatars, live floating sticker reactions, and automatic session reconnect if a phone locks or refreshes.
- **3 Session Modes & Persistent Hall of Fame**:
  - **Blitz**: Vote through a 5-game (customizable) tournament with session standings & finale podium.
  - **Full Tour**: Play through every enabled minigame in sequence.
  - **Unlimited**: Keep voting and playing endlessly with live leaderboards and all-time Hall of Fame records.
- **25 Playable Minigames**:
  - **Party & Social**: Bluff Box, Vibe Check, Gartic Phone, Pictionary, Trivia Showdown, Knockout Arena
  - **Culture & Guessing**: Song Blitz, Higher or Lower, PokéPrice, YEG Map Tap (Edmonton + Global/Canada packs), Color Match
  - **Arcade & Reflex**: Word Chain, Perceptle, Dino Run, Captcha Duel
  - **Human Benchmark Suite**: Reaction Time, Visual Memory, Typing Sprint, Chimp Test, Number Memory, Sequence Memory
  - **Casino Showdowns**: Blackjack, Texas Hold'em, Mines, Rocket Crash

---

## Prerequisites

- **Node.js 20+** (includes `npm`)
- **Cloudflare `cloudflared`** *(only needed if hosting for players outside your Wi-Fi network)*

---

## Running the Program

### 1. Install Dependencies

```bash
npm install
```

### 2. Run in Development Mode (Hot Reload)

Best for coding or testing locally on your own machine or same Wi-Fi:

```bash
npm run dev
```

This starts both servers together:
- **Socket.IO / API server:** `http://localhost:3001`
- **Vite client dev server:** `http://localhost:5173` (proxies `/socket.io` and `/api` to `:3001`)

Open the app:
- **Host TV / Laptop screen:** `http://localhost:5173/host`
- **Test phones in browser tabs:** Click **Test in New Tab ↗** on the Host screen (or open `http://localhost:5173/join`)
- **Real phones on the same Wi-Fi:** Click **"Switch QR to Wi-Fi IP"** under the QR code on the Host screen and scan with your phone camera.

### 3. Run in Production Mode (Recommended for Game Nights)

Builds `shared`, `server`, and `client` and serves everything from a single fast Node.js server on port `3001` (no Vite HMR overhead):

```bash
npm run start:prod
```

- **Host screen:** `http://localhost:3001/host`
- **Phone join page:** `http://localhost:3001/join`

*(To use a different port, set `PORT=8080 npm run start:prod`.)*

---

## Hosting to Non-Wi-Fi / Remote Players (Cloudflare Tunnel)

If friends are joining over **cellular data (4G/5G)** or from **another location / Discord stream**, you can expose your local server over HTTPS in seconds using a free **Cloudflare Quick Tunnel** — no router port forwarding or Cloudflare account required.

### Step 1: Install `cloudflared`

- **macOS (Homebrew):**
  ```bash
  brew install cloudflared
  ```
- **Windows (winget):**
  ```powershell
  winget install --id Cloudflare.cloudflared
  ```
- **Linux (Debian/Ubuntu):**
  Download the latest `.deb` package from [Cloudflare Downloads](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) and install with `sudo dpkg -i cloudflared-linux-amd64.deb`.

### Step 2: Start the Production Server (Terminal 1)

```bash
npm run start:prod
```

Wait until you see:
```text
[friends-box] Server listening on http://localhost:3001
```

### Step 3: Start the Cloudflare Tunnel (Terminal 2)

```bash
npm run tunnel
```

*(This runs `cloudflared tunnel --url http://localhost:3001`.)*

Cloudflare will print a public HTTPS URL like:
```text
https://example-random-words.trycloudflare.com
```

### Step 4: Connect the Host Screen & Share with Players

Pick either option:

1. **Keep the Host on localhost + update the QR code (Recommended — lowest latency for the TV):**
   - Open `http://localhost:3001/host` on your TV/laptop.
   - Below the QR code, click **"🌐 Playing outside Wi-Fi? Paste tunnel URL"**.
   - Paste your `https://....trycloudflare.com` URL.
   - The QR code and **Copy Join Link** button immediately switch to your public link (`🌐 Public link active — works off Wi-Fi!`).
2. **Open the Host directly via the public URL:**
   - Open `https://example-random-words.trycloudflare.com/host` in your browser.
   - The QR code automatically encodes the public tunnel URL.

Friends can now scan the QR code or open the copied join link from **any cellular or remote Wi-Fi connection**.

> **Tips for Cloudflare Tunnel:**
> - **Tunneling dev mode instead:** If you want hot reload while testing remotely, run `npm run dev` and `cloudflared tunnel --url http://localhost:5173` (note that `npm run tunnel` targets production port `:3001`).
> - **Keep both terminals open:** Closing Terminal 1 stops the game server; closing Terminal 2 closes the public URL. Quick Tunnel URLs change each time you restart `npm run tunnel`.
> - **WebSockets work out of the box:** Cloudflare Quick Tunnels automatically proxy Socket.IO WebSockets (`wss://`) over HTTPS.
> - **Optional permanent domain:** If you own a domain on Cloudflare, you can create a [Named Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/get-started/create-local-tunnel/) pointing to `http://localhost:3001` to keep a fixed URL (e.g., `https://party.yourdomain.com`).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts both the Socket.IO server (`:3001`) and Vite dev client (`:5173`) with hot reload |
| `npm run dev:server` | Starts only the backend server in watch mode (`:3001`) |
| `npm run dev:client` | Starts only the Vite frontend dev server (`:5173`) |
| `npm run build` | Compiles `shared`, `server`, and production `client` bundles |
| `npm start` | Runs the compiled server from `server/dist` (serves built `client/dist` on `:3001`) |
| `npm run start:prod` | Runs `npm run build` and starts the production server on `:3001` |
| `npm run tunnel` | Exposes `http://localhost:3001` via a Cloudflare Quick Tunnel for non-Wi-Fi players |
| `npm test` | Runs the server unit test suite |
| `npm run typecheck` | Runs TypeScript type checking across `shared`, `server`, and `client` |

---

## Adding a New Minigame

1. Register its metadata in `shared/src/minigames.ts`.
2. Add its state/event types in `shared/src/types.ts` and engine logic in `server/src/` (wired into `server/src/roomManager.ts` and `server/src/index.ts`).
3. Add its icon in `client/src/components/MinigameIcon.tsx`.
4. Add its `HostView` and `PlayerView` in `client/src/minigames/` and register them in `client/src/minigames/registry.tsx`.
