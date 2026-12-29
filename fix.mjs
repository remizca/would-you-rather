import { readFileSync, writeFileSync } from "fs";
let html = readFileSync("public/index.html", "utf8");

// Check what is there
console.log("has onopen:", html.includes("socket.onopen"));
console.log("has tryRejoin:", html.includes("tryRejoin"));
console.log("has storedName:", html.includes("storedName"));

// 1. Add persistence after question bank
const marker = `  .catch(() => {
    questionBank = [
      { id: "fallback", text: "Sinigang o Adobo?", optionA: "Sinigang", optionB: "Adobo" }
    ];
  });`;
const persist = `
// Persist player identity across refreshes
const storedName = localStorage.getItem("wyrm_name");
const storedToken = localStorage.getItem("wyrm_token");
if (storedName) {
  document.getElementById("name").value = storedName;
  document.getElementById("room-id").value = storedToken || "";
}`;
if (!html.includes("Persist player identity")) {
  html = html.replace(marker, marker + persist);
  console.log("persist added");
}

// 2. Add tryRejoin() to onopen
const onopenLine = 'status.textContent = "Connected to game server.";';
const onopenNew = 'status.textContent = "Connected to game server."; tryRejoin();';
if (!html.includes("tryRejoin()")) {
  html = html.replace(onopenLine, onopenNew);
  console.log("tryRejoin added to onopen");
}

// 3. Add tryRejoin function and store identity on join
const closeBlock = `  socket.onclose = () => {
    status.textContent = "Disconnected. Reconnecting...";
    setTimeout(connect, 2000);
  };
}`;
const tryRejoinFn = `  socket.onclose = () => {
    status.textContent = "Disconnected. Reconnecting...";
    setTimeout(connect, 2000);
  };
}

function tryRejoin() {
  const storedName = localStorage.getItem("wyrm_name");
  const storedToken = localStorage.getItem("wyrm_token");
  if (!storedName || !storedToken) return;
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify({ type: "join", name: storedName, roomId: "", token: storedToken }));
}`;
if (!html.includes("function tryRejoin")) {
  html = html.replace(closeBlock, tryRejoinFn);
  console.log("tryRejoin function added");
}

// 4. Store identity when joined
const joinedMarker = `      myPlayerId = m.player.id;`;
const joinedNew = `      myPlayerId = m.player.id;
      if (m.player.token) {
        localStorage.setItem("wyrm_name", m.player.name);
        localStorage.setItem("wyrm_token", m.player.token);
      }`;
if (!html.includes('localStorage.setItem("wyrm_name"')) {
  html = html.replace(joinedMarker, joinedNew);
  console.log("identity stored on join");
}

writeFileSync("public/index.html", html);
console.log("DONE");
