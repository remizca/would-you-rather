import { readFileSync, writeFileSync } from "fs";
let s = readFileSync("server.ts", "utf8");

// Find join block by line indices
const lines = s.split("\n");
let start = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('parsed.type === "join"')) { start = i; break; }
}
console.log("join start line:", start);
console.log(lines.slice(start, start + 20).join("\n"));
