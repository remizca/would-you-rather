import { readFileSync } from "fs";
const s = readFileSync("server.ts", "utf8");
const idx = s.IndexOf("close(ws: WS)");
console.log("found at:", idx);
if (idx >= 0) {
  console.log("context:");
  console.log(s.substring(idx, idx + 200));
}
