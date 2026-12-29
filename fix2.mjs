import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");

// 1. Add setConnected + findPlayerByToken imports
const imp = `import { createRoom, joinRoom, leaveRoom, beginRound, closeRound, vote, allAliveVoted, type Choice } from "./rooms";`;
const impNew = `import { createRoom, joinRoom, leaveRoom, beginRound, closeRound, vote, allAliveVoted, setConnected, findPlayerByToken, type Choice } from "./rooms";`;
if (s.includes(imp)) {
  s = s.replace(imp, impNew);
  console.log("imports updated");
}

// 2. Update join to check token first
const joinOld = `      if (parsed.type === "join") {
        if (ws.data.roomId) return;
        const name = parsed.name; const wanted = typeof parsed.roomId === "string" ? parsed.roomId.trim().toUpperCase() : ""; let room: Room | undefined = wanted ? rooms.get(wanted) : (rooms.values().next().value as Room | undefined); if (wanted && !room) { ws.send(JSON.stringify({ type: "error", text: "Room code not found. Check the code and try again." })); return; }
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
        ws.send(JSON.stringify({ type: "joined", roomId: room.id, player: result.player, isHost: result.player.id === room.hostPlayerId }));
        broadcastLobby(room);
        return;
      }`;

const joinNew = `      if (parsed.type === "join") {
        if (ws.data.roomId) return;
        const name = parsed.name;
        // Rejoin path: token proves identity. Allow re-joining even if name taken.
        const token = typeof parsed.token === "string" ? parsed.token : "";
        if (token) {
          const found = findPlayerByToken(rooms, token);
          if (found) {
            const { room: r, player: p } = found;
            setConnected(r, p.id, true);
            if (ws.data.roomId && ws.data.roomId !== r.id) return;
            ws.data.roomId = r.id;
            ws.data.playerId = p.id;
            sockets.set(p.id, ws);
            ws.send(JSON.stringify({ type: "joined", roomId: r.id, player: p, isHost: p.id === r.hostPlayerId }));
            broadcastLobby(r);
            return;
          }
        }
        const wanted = typeof parsed.roomId === "string" ? parsed.roomId.trim().toUpperCase() : "";
        let room: Room | undefined = wanted ? rooms.get(wanted) : (rooms.values().next().value as Room | undefined);
        if (wanted && !room) { ws.send(JSON.stringify({ type: "error", text: "Room code not found. Check the code and try again." })); return; }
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
        ws.send(JSON.stringify({ type: "joined", roomId: room.id, player: result.player, isHost: result.player.id === room.hostPlayerId }));
        broadcastLobby(room);
        return;
      }`;

console.log("join block found:", s.includes(joinOld));
if (s.includes(joinOld)) {
  s = s.replace(joinOld, joinNew);
  console.log("join updated");
}

writeFileSync("server.ts", s);
console.log("DONE");
