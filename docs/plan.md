# Would You Rather: Build Plan

Draft, December 29, 2026. Spec and build instructions.

## Game rules

- Up to 50 players. A unique name is required to join.
- The host creates a room and controls the start. The host does not play.
- At least 3 players are needed to start.
- Votes stay hidden until the round closes. Results then show the names under each option.
- The majority advances and everyone else watches.
- No vote means elimination, unless nobody voted.
- A tie or a unanimous vote eliminates no one.
- Proposed: after 3 such rounds in a row, the server randomly eliminates half (rounded down).
- With 2 players left, a server-side coin flip picks the winner.
- Custom questions play first, in order. Random ones follow, with no repeats in a game.
- The landing page offers two choices: Host a game or Join a lobby.
- A player enters a name each time; the browser does not remember identity or restore a previous host session.
- A Quit button returns to the main menu from any screen: lobby, round or results.
- Each player can change their name from the lobby.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Server | Bun with `Bun.serve` | Built-in WebSockets |
| Frontend | Plain HTML, CSS, JS | No build step, small download |
| State | In server memory | One server, so no database or Redis |
| Questions | `questions.json` | Easy to edit |
| Hosting | GitHub to Render (one web service) | A push deploys |

## Render constraints

- The free web service [sleeps after 15 idle minutes and takes about a minute to wake](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026). Open the page a few minutes before a party.
- A restart or redeploy wipes running games, so do not push during a party.
- Run one instance only, because game state is not shared.
- The server must listen on the port Render provides in `PORT`.

## Design

- **Room data:** settings and phase, players, names, votes per round, used questions. Idle rooms are deleted after 6 hours.
- **Joining:** the server checks the 50 cap and the unique name in one step.
- **Timer:** the server runs one countdown per room.
- **Rejoin:** each player keeps a secret token in the browser. The host has a separate one.
- **Reconnect:** the client retries on its own and receives the current room state.
- **Safety:** the server validates every vote, and names are displayed as plain text to block script injection.
- **Landing:** two buttons, Host and Join. The host button creates a room and shows its code. Join asks for a name and an optional room code.
- **Identity:** no persisted name or token. Each visit starts fresh, so a player is never auto-hosted by browser data.
- **Rename:** a player can change their name from the lobby; the server re-checks uniqueness and the 50 cap.
- **Quit:** leaves the room, frees the name and returns to the landing page. Quitting as host ends the game for the room.

## Files

- `server.ts`: connections and routing
- `game.ts`: rules, with no network code so it can be tested alone
- `rooms.ts`: in-memory room storage
- `public/`: player and host screens
- `questions.json`: random bank
- `package.json`: start command for Render

## Tasks

| # | Task | Done when |
| --- | --- | --- |
| 1 | Deploy a test WebSocket to Render | Two devices receive each other’s messages, including after a reconnect |
| 2 | Game rules and tests | Ties, no votes, 3 stalled rounds and the coin flip pass |
| 3 | Rooms, joining, lobby | 51st player and duplicate names are rejected |
| 4 | One full round | Votes are hidden until close, then names appear |
| 5 | Elimination to winner | A game finishes with one winner |
| 6 | Custom and random questions | Random takes over when custom runs out |
| 7 | Reconnect and mobile layout | Refresh keeps your place |
| 8 | 50-player simulation on Render | No lost or double-counted votes |

Task 1 goes first because it carries the most risk. It also shows how the free instance behaves after sleeping.

## If Render gets in the way

Railway or Fly.io can run the same server with small setup changes. Both generally cost money.

## Instructions for opencode

This document is the spec. The question bank is in `docs/questions.md`.

### Repo setup

1. Check that `gh auth status` succeeds. If it fails, stop and ask me to log in.
2. Run `git init` in this folder and add a README and a `.gitignore` that excludes `node_modules` and `.env` files.
3. Show me the file list and wait for my OK.
4. Commit, then create a **private** GitHub repo named `would-you-rather` with `gh` and push.
5. Do not touch any other repo.

### Build order

1. Do Task 1 only: a WebSocket test page and server that listens on `PORT`. Test it locally, commit and push.
2. Stop and give me the Render settings: runtime Node, build `bun install`, start `bun server.ts`, region Singapore, free instance, and `BUN_VERSION` set to the local Bun version.
3. Wait until I confirm that the deployed test works on two devices.
4. Do Tasks 2 to 8 in order, testing and committing after each. Ask before pushing.

### Rules

- Follow the game rules above, including the 3-round stall rule.
- Use no framework, database or Redis.
- Convert all 100 lines of `docs/questions.md` into `questions.json` without rewording them. Each **o** separates option A from option B.
- If something in this spec is unclear or conflicts, ask instead of guessing.
