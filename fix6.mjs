import { readFileSync, writeFileSync } from "fs";
const s = readFileSync("server.ts", "utf8");
const eol = s.includes("\r\n") ? "\r\n" : "\n";
const lines = s.split(eol);
// Lines 111-122 in 1-based = indices 110..121. Verify content then remove.
console.log("idx110:", JSON.stringify(lines[110]));
console.log("idx121:", JSON.stringify(lines[121]));
if (lines[110].includes("const result = joinRoom") && lines[121].trim() === "}") {
  lines.splice(110, 12);
  writeFileSync("server.ts", lines.join(eol));
  console.log("REMOVED");
} else {
  console.log("MISMATCH");
}
