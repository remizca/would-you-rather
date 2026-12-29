const proc = Bun.spawn(["bun", "server.ts"], { env: { ...process.env, PORT: "3112" }, stdout: "pipe", stderr: "pipe" });
await Bun.sleep(800);
const url = "ws://localhost:3112/ws";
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
const c = await open("Carol");
await Bun.sleep(200);
a.ws.send(JSON.stringify({ type: "start" }));
await Bun.sleep(100);
a.ws.send(JSON.stringify({ type: "beginRound", question: { id: "q1", text: "Q?", optionA: "Tea", optionB: "Coffee" } }));
await Bun.sleep(150);
console.log("A roundStarted:", JSON.stringify(a.msgs.filter(m => m.type === "roundStarted")));
console.log("B roundStarted:", JSON.stringify(b.msgs.filter(m => m.type === "roundStarted")));
a.ws.send(JSON.stringify({ type: "vote", choice: "A" }));
b.ws.send(JSON.stringify({ type: "vote", choice: "A" }));
await Bun.sleep(100);
console.log("C sees results before voting?", c.msgs.some(m => m.type === "results"));
c.ws.send(JSON.stringify({ type: "vote", choice: "B" }));
await Bun.sleep(200);
console.log("A results:", JSON.stringify(a.msgs.filter(m => m.type === "results")));
console.log("B results:", JSON.stringify(b.msgs.filter(m => m.type === "results")));
console.log("C results:", JSON.stringify(c.msgs.filter(m => m.type === "results")));
a.ws.close(); b.ws.close(); c.ws.close();
proc.kill();
process.exit(0);
