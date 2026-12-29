import { readFileSync } from "fs";
const s = readFileSync("server.ts", "utf8");
const lines = s.split(/\r?\n/);
lines.forEach((l, i) => { if (i >= 70 && i <= 130) console.log((i+1) + ": " + l); });
