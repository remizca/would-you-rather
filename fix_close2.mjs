import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");
const lines = s.split("\n");
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("leaveRoom(room, ws.data.playerId)") && lines[i+1]?.includes("broadcastLobby(room)")) {
    lines[i] = "          setConnected(room, ws.data.playerId, false);";
    console.log("Replaced at line " + (i+1));
  }
}
s = lines.join("\n");
writeFileSync("server.ts", s);
console.log("DONE");
