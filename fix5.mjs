import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");
const orphan = `        return;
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
      }

      if (parsed.type === "start") {`;
const fixed = `        return;
      }

      if (parsed.type === "start") {`;
console.log("orphan found:", s.includes(orphan));
s = s.replace(orphan, fixed);
writeFileSync("server.ts", s);
console.log("DONE");
