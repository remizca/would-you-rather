const proc = Bun.spawn(["bun", "server.ts"], { env: { ...process.env, PORT: "3118" }, stdout: "pipe", stderr: "pipe" });
await Bun.sleep(800);
const url = "ws://localhost:3118/ws";
function open(name: string): Promise<{ ws: WebSocket; msgs: any[] }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const msgs: any[] = [];
    ws.onmessage = (e) => msgs.push(JSON.parse(e.data));
    ws.onopen = () => { ws.send(JSON.stringify({ type: "join", name })); resolve({ ws, msgs }); };
    ws.onerror = reject;
  });
}
const a = await open("Alice");
const b = await open("Bob");
await Bun.sleep(300);
console.log("A got isHost:", a.msgs.find(m => m.type === "joined")?.isHost);
console.log("B got isHost:", b.msgs.find(m => m.type === "joined")?.isHost);
// B tries to start - should fail
b.ws.send(JSON.stringify({ type: "start" }));
await Bun.sleep(150);
console.log("B start error:", JSON.stringify(b.msgs.filter(m => m.type === "error")));
// A (host) starts with only 2 players - should work now
a.ws.send(JSON.stringify({ type: "start" }));
await Bun.sleep(150);
console.log("A started:", JSON.stringify(a.msgs.filter(m => m.type === "started")));
a.ws.close(); b.ws.close(); proc.kill(); process.exit(0);
