const proc = Bun.spawn(["bun", "server.ts"], { env: { ...process.env, PORT: "3119" }, stdout: "pipe", stderr: "pipe" });
await Bun.sleep(800);
const url = "ws://localhost:3119/ws";
function open(): Promise<{ ws: WebSocket; msgs: any[] }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const msgs: any[] = [];
    ws.onmessage = (e) => msgs.push(JSON.parse(e.data));
    ws.onopen = () => resolve({ ws, msgs });
    ws.onerror = reject;
  });
}
const a = await open();
a.ws.send(JSON.stringify({ type: "join", name: "Alice" }));
await Bun.sleep(200);
const code = a.msgs.find(m => m.type === "joined")?.roomId;
console.log("Created room:", code);

const bad = await open();
bad.ws.send(JSON.stringify({ type: "join", name: "Bob", roomId: "ZZZZZZ" }));
await Bun.sleep(200);
console.log("Wrong code error:", JSON.stringify(bad.msgs.filter(m => m.type === "error")));

const b = await open();
b.ws.send(JSON.stringify({ type: "join", name: "Bob", roomId: code.toLowerCase() }));
await Bun.sleep(200);
console.log("Bob joined same room:", b.msgs.find(m => m.type === "joined")?.roomId === code, "isHost:", b.msgs.find(m => m.type === "joined")?.isHost);

a.ws.close(); b.ws.close(); bad.ws.close(); proc.kill(); process.exit(0);
