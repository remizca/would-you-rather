import type { ServerWebSocket } from "bun";
import { createRoom, joinRoom, leaveRoom, type Room } from "./rooms";

interface ServerData {
  roomId: string | null;
  playerId: string | null;
}

type WS = ServerWebSocket<ServerData>;

const rooms = new Map<string, Room>();
const sockets = new Map<string, WS>();

function broadcastLobby(room: Room): void {
  const names = [...room.players.values()].map((p) => ({ id: p.id, name: p.name }));
  const msg = JSON.stringify({ type: "lobby", roomId: room.id, players: names, count: names.length });
  for (const [pid, ws] of sockets) {
    if (ws.data?.roomId === room.id) {
      try {
        ws.send(msg);
      } catch {
        /* socket gone */
      }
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
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const file = Bun.file("public/index.html");
      if (!file.size) return new Response("Not found", { status: 404 });
      return new Response(file);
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
      try {
        parsed = JSON.parse(text);
      } catch {}

      if (!parsed) return;

      if (parsed.type === "join") {
        if (ws.data.roomId) return;
        const { name } = parsed;
        let room = rooms.get("lobby");
        if (!room) {
          room = createRoom();
          rooms.set("lobby", room);
        }
        const result = joinRoom(room, name, crypto.randomUUID());
        if (!result.ok) {
          ws.send(JSON.stringify({ type: "error", text: result.reason }));
          return;
        }
        ws.data.roomId = room.id;
        ws.data.playerId = result.player.id;
        sockets.set(result.player.id, ws);
        ws.send(JSON.stringify({ type: "joined", roomId: room.id, player: result.player }));
        broadcastLobby(room);
        return;
      }
    },
    close(ws: WS) {
      if (ws.data?.roomId && ws.data?.playerId) {
        const room = rooms.get(ws.data.roomId);
        sockets.delete(ws.data.playerId);
        if (room) {
          leaveRoom(room, ws.data.playerId);
          broadcastLobby(room);
        }
      }
    },
  },
});
