import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");
const eol = s.includes("\r\n") ? "\r\n" : "\n";
const lines = s.split(/\r?\n/);

// verify lines 111..122 (1-based) = indices 110..121
if (lines[110].includes("const result = joinRoom") && lines[121].trim() === "}") {
  lines.splice(110, 12);
  console.log("orphan removed");
} else {
  console.log("MISMATCH:", JSON.stringify(lines[110]), JSON.stringify(lines[121]));
}

s = lines.join(eol);

// Update close handler to setConnected instead of leaveRoom
const closeOld = `        if (room) {
          leaveRoom(room, ws.data.playerId);
          broadcastLobby(room);
        }`;
const closeNew = `        if (room) {
          setConnected(room, ws.data.playerId, false);
          broadcastLobby(room);
        }`;
console.log("close block found:", s.includes(closeOld));
s = s.replace(closeOld, closeNew);

writeFileSync("server.ts", s);
console.log("DONE");
