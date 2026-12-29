const clients = new Map<number, { ws: any; name: string }>();
let nextId = 1;
const server = Bun.serve<{ id: number }>({
  port: Number(process.env.PORT) || 3000,
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const id = nextId++;
      if (server.upgrade(req, { data: { id } })) return;
      return new Response("Upgrade failed", { status: 400 });
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      const file = Bun.file("public/index.html");
      if (!file.size) return new Response("Not found", { status: 404 });
      return new Response(file);
    }
    return new Response("Not found", { status: 404 });
  },
  websocket: {
    open(ws) {
      clients.set(ws.data.id, { ws, name: "" });
    },
    message(ws, raw) {
      const c = clients.get(ws.data.id);
      if (!c) return;
      const text = typeof raw === "string" ? raw : "";
      let parsed: any = null;
      try { parsed = JSON.parse(text); } catch {}
      if (parsed && typeof parsed.name === "string") c.name = parsed.name.slice(0, 40);
      const body = parsed && typeof parsed.text === "string" ? parsed.text : text;
      const payload = JSON.stringify({ from: c.name || "client-" + ws.data.id, text: body });
      for (const [id, o] of clients) {
        if (id === ws.data.id) continue;
        o.ws.send(payload);
      }
    },
    close(ws) {
      clients.delete(ws.data.id);
    },
  },
});
console.log("Listening on http://localhost:" + server.port);
