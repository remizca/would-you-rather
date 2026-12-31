import type { ServerWebSocket } from "bun";
import { createRoom, joinRoom, leaveRoom, beginRound, closeRound, vote, allAliveVoted, setConnected, findPlayerByToken, resetGame, renamePlayer, quitRoom, startGame, type Choice } from "./rooms";
import { type Room } from "./rooms";
import { createGame, alivePlayers, type GameState } from "./game";

interface ServerData {
  roomId: string | null;
  playerId: string | null;
}

type WS = ServerWebSocket<ServerData>;

const rooms = new Map<string, Room>();
const sockets = new Map<string, WS>();

function getRoom(roomId: string | null): Room | null {
  if (!roomId) return null;
  return rooms.get(roomId) ?? rooms.get("lobby") ?? null;
}

function broadcastLobby(room: Room): void {
  const names = [...room.players.values()].map((p) => ({ id: p.id, name: p.name }));
  const msg = JSON.stringify({ type: "lobby", roomId: room.id, players: names, count: names.length });
  for (const [pid, ws] of sockets) {
    if (ws.data?.roomId === room.id) {
      try { ws.send(msg); } catch { /* socket gone */ }
    }
  }
}

function broadcastResults(room: Room): void {
  const r = room.lastResults;
  if (!r) return;
  const msg = JSON.stringify({ type: "results", groups: r.groups, eliminated: r.eliminated, culled: r.culled, stalled: r.stalled, winner: r.winner, alive: r.alive });
  for (const [pid, ws] of sockets) {
    if (ws.data?.roomId === room.id) {
      try { ws.send(msg); } catch { /* socket gone */ }
    }
  }
}

const server = Bun.serve<ServerData>({
  port: Number(process.env.PORT) || 3000,
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const data: ServerData = { roomId: null, playerId: null };
      if (server.upgrade(req, { data })) return;
      return new Response("Upgrade failed", { status: 400 });
    }
    if (url.pathname === "/questions.json") {
      const qf = Bun.file("public/questions.json");
      if (!qf.size) return new Response("Not found", { status: 404 });
      return new Response(qf, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const file = Bun.file("public/index.html");
      if (!file.size) return new Response("Not found", { status: 404 });
      return new Response(file, { headers: { "cache-control": "no-store" } });
    }
    return new Response("Not found", { status: 404 });
  },
  websocket: {
    open(ws: WS) {
      ws.data = { roomId: null, playerId: null };
    },
    message(ws: WS, raw) {
      const text = typeof raw === "string" ? raw : "";
      let parsed: any = null;
      try { parsed = JSON.parse(text); } catch {}

      if (!parsed) return;

      if (parsed.type === "join") {
        if (ws.data.roomId) return;
        const name = typeof parsed.name === "string" ? parsed.name : "";
        // Rejoin path: token proves identity. Allow re-joining even if name taken.
        const token = typeof parsed.token === "string" ? parsed.token : "";
        if (token) {
          const found = findPlayerByToken(rooms, token);
          if (found) {
            const { room: r, player: p } = found;
            setConnected(r, p.id, true);
            ws.data.roomId = r.id;
            ws.data.playerId = p.id;
            sockets.set(p.id, ws);
            ws.send(JSON.stringify({ type: "joined", roomId: r.id, player: p, isHost: p.id === r.hostPlayerId, phase: r.phase, question: r.question, results: r.lastResults }));
            broadcastLobby(r);
            return;
          }
        }
        const create = parsed.create === true;
        const wanted = typeof parsed.roomId === "string" ? parsed.roomId.trim().toUpperCase() : "";
        let room: Room | undefined = create ? undefined : wanted ? rooms.get(wanted) : [...rooms.values()].find((r) => r.phase === "waiting" && r.players.size < 50);
        if (wanted && !create && !room) { ws.send(JSON.stringify({ type: "error", text: "Room code not found. Check the code and try again." })); return; }
        if (!room) {
          room = createRoom();
          rooms.set(room.id, room);
        }
        const result = joinRoom(room, name, crypto.randomUUID());
        if (!result.ok) {
          ws.send(JSON.stringify({ type: "error", text: result.reason }));
          return;
        }
        ws.data.roomId = room.id;
        ws.data.playerId = result.player.id;
        sockets.set(result.player.id, ws);
        ws.send(JSON.stringify({ type: "joined", roomId: room.id, player: result.player, isHost: result.player.id === room.hostPlayerId, phase: room.phase, question: room.question, results: room.lastResults }));
        broadcastLobby(room);
        return;
      }

      if (parsed.type === "start") {
        let room = getRoom(ws.data.roomId);
        if (!room) return;
        if (ws.data.playerId !== room.hostPlayerId) {
          ws.send(JSON.stringify({ type: "error", text: "Only the host can start the game." }));
          return;
        }
        const ok = startGame(room);
        if (!ok.ok) {
          ws.send(JSON.stringify({ type: "error", text: ok.reason }));
          return;
        }
        ws.send(JSON.stringify({ type: "started", gameStarted: true }));
        broadcastLobby(room);
        return;
      }

      if (parsed.type === "beginRound") {
        let room = getRoom(ws.data.roomId);
        if (!room) return;
        if (ws.data.playerId !== room.hostPlayerId) {
          ws.send(JSON.stringify({ type: "error", text: "Only the host can start a round." }));
          return;
        }
        const ok = beginRound(room, parsed.question);
        if (!ok.ok) {
          ws.send(JSON.stringify({ type: "error", text: ok.reason }));
          return;
        }
        const q = room.question!;
        const msg = JSON.stringify({ type: "roundStarted", question: q.text, optionA: q.optionA, optionB: q.optionB });
        for (const [, sock] of sockets) {
          if (sock.data?.roomId === room.id) { try { sock.send(msg); } catch {} }
        }
        return;
      }

      if (parsed.type === "tally") {
        let room = getRoom(ws.data.roomId);
        if (!room || room.phase !== "voting" || !room.game) return;
        const votes: Record<Choice, string[]> = { A: [], B: [] };
        for (const [pid, choice] of room.game.votes) {
          const p = room.game.players.find((x) => x.id === pid);
          if (p) votes[choice].push(p.name);
        }
        ws.send(JSON.stringify({ type: "tally", votes }));
        return;
      }

      if (parsed.type === "restart") {
        let room = getRoom(ws.data.roomId);
        if (!room) return;
        if (ws.data.playerId !== room.hostPlayerId) {
          ws.send(JSON.stringify({ type: "error", text: "Only the host can restart." }));
          return;
        }
        const ok = resetGame(room);
        if (!ok.ok) {
          ws.send(JSON.stringify({ type: "error", text: ok.reason }));
          return;
        }
        const msg = JSON.stringify({ type: "restarted", roomId: room.id });
        for (const [, sock] of sockets) {
          if (sock.data?.roomId === room.id) {
            try { sock.send(msg); } catch {}
          }
        }
        broadcastLobby(room);
        return;
      }

      if (parsed.type === "rename") {
        let room = getRoom(ws.data.roomId);
        if (!room || !ws.data.playerId) return;
        const r = renamePlayer(room, ws.data.playerId, typeof parsed.name === "string" ? parsed.name : "");
        if (!r.ok) {
          ws.send(JSON.stringify({ type: "error", text: r.reason }));
          return;
        }
        ws.send(JSON.stringify({ type: "renamed", name: r.name }));
        broadcastLobby(room);
        return;
      }

      if (parsed.type === "leave") {
        let room = getRoom(ws.data.roomId);
        if (!room || !ws.data.playerId) return;
        const pid = ws.data.playerId;
        const res = quitRoom(room, pid);
        sockets.delete(pid);
        ws.data.roomId = null;
        ws.data.playerId = null;
        ws.send(JSON.stringify({ type: "left" }));
        if (res.roomEnded) {
          for (const [, sock] of sockets) {
            if (sock.data?.roomId === room.id) {
              sock.data.roomId = null;
              sock.data.playerId = null;
              try { sock.send(JSON.stringify({ type: "roomEnded" })); } catch {}
            }
          }
          rooms.delete(room.id);
        } else {
          broadcastLobby(room);
        }
        return;
      }

      if (parsed.type === "vote") {
        let room = getRoom(ws.data.roomId);
        if (!room) return;
        if (ws.data.playerId === null) return;
        const ok = vote(room, ws.data.playerId, parsed.choice as Choice);
        if (!ok) {
          ws.send(JSON.stringify({ type: "error", text: "You cannot vote in this round." }));
          return;
        }
        ws.send(JSON.stringify({ type: "voteAck", choice: parsed.choice }));
        if (allAliveVoted(room)) {
          const results = closeRound(room);
          broadcastResults(room);
        }
        return;
      }
    },
    close(ws: WS) {
      if (ws.data?.roomId && ws.data?.playerId) {
        let room = getRoom(ws.data.roomId);
        sockets.delete(ws.data.playerId);
        if (room) {
          setConnected(room, ws.data.playerId, false);
          broadcastLobby(room);
        }
      }
    },
  },
});



