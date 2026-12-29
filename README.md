# Would You Rather

Multiplayer "Would You Rather" party game. One host creates a room, up to 50 players join with unique names. Custom questions play first, then random ones. Votes stay hidden until the round closes; majority advances, ties and unanimous votes eliminate no one, three stalled rounds in a row trigger a server-side cull, and with 2 left a coin flip picks the winner.

Built with Bun (`Bun.serve` WebSockets), plain HTML/CSS/JS, in-memory state. No framework, no database.

## Local run

```sh
bun install
bun server.ts
```

Open http://localhost:3000.

## Deploy (Render)

- Runtime: Node
- Build command: `bun install`
- Start command: `bun server.ts`
- Region: Singapore
- Free instance
- Env: `BUN_VERSION` set to the local Bun version
