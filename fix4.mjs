import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");
const lines = s.split("\n");

let start = -1, end = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('parsed.type === "join"')) { start = i; }
  if (start >= 0 && lines[i].trim() === "}" && i > start) { end = i; break; }
}
console.log("start:", start, "end:", end);

const newBlock = [
  "      if (parsed.type === \"join\") {",
  "        if (ws.data.roomId) return;",
  "        const name = typeof parsed.name === \"string\" ? parsed.name : \"\";",
  "        // Rejoin path: token proves identity. Allow re-joining even if name taken.",
  "        const token = typeof parsed.token === \"string\" ? parsed.token : \"\";",
  "        if (token) {",
  "          const found = findPlayerByToken(rooms, token);",
  "          if (found) {",
  "            const { room: r, player: p } = found;",
  "            setConnected(r, p.id, true);",
  "            ws.data.roomId = r.id;",
  "            ws.data.playerId = p.id;",
  "            sockets.set(p.id, ws);",
  "            ws.send(JSON.stringify({ type: \"joined\", roomId: r.id, player: p, isHost: p.id === r.hostPlayerId }));",
  "            broadcastLobby(r);",
  "            return;",
  "          }",
  "        }",
  "        const wanted = typeof parsed.roomId === \"string\" ? parsed.roomId.trim().toUpperCase() : \"\";",
  "        let room: Room | undefined = wanted ? rooms.get(wanted) : (rooms.values().next().value as Room | undefined);",
  "        if (wanted && !room) { ws.send(JSON.stringify({ type: \"error\", text: \"Room code not found. Check the code and try again.\" })); return; }",
  "        if (!room) {",
  "          room = createRoom();",
  "          rooms.set(room.id, room);",
  "        }",
  "        const result = joinRoom(room, name, crypto.randomUUID());",
  "        if (!result.ok) {",
  "          ws.send(JSON.stringify({ type: \"error\", text: result.reason }));",
  "          return;",
  "        }",
  "        ws.data.roomId = room.id;",
  "        ws.data.playerId = result.player.id;",
  "        sockets.set(result.player.id, ws);",
  "        ws.send(JSON.stringify({ type: \"joined\", roomId: room.id, player: result.player, isHost: result.player.id === room.hostPlayerId }));",
  "        broadcastLobby(room);",
  "        return;",
  "      }",
];

const used = start >= 0 && end > start;
if (used) {
  lines.splice(start, end - start + 1, ...newBlock);
  // Remove the blank line that was after old block (now double blank)
  let s2 = lines.join("\n");
  writeFileSync("server.ts", s2);
  console.log("REPLACED");
} else {
  console.log("boundaries bad");
}
