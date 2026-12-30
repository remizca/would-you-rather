import {
  createGame,
  alivePlayers,
  castVote,
  resolveRound,
  type GameState,
  type Choice,
} from "./game";

export type { Choice, GameState };
export { createGame, alivePlayers, castVote, resolveRound };

export const MAX_PLAYERS = 50;

export interface Player {
  id: string;
  name: string;
  token: string;
  connected: boolean;
}

export interface Question {
  id: string;
  text: string;
  optionA: string;
  optionB: string;
}

export interface RoundResults {
  question: Question;
  groups: Record<Choice, string[]>;
  notified: string[];
  eliminated: string[];
  culled: boolean;
  stalled: boolean;
  winner: string | null;
  alive: string[];
}

export interface Room {
  id: string;
  phase: "waiting" | "voting" | "results" | "ended";
  hostPlayerId: string | null;
  hostToken: string;
  hostConnected: boolean;
  players: Map<string, Player>;
  nameToId: Map<string, string>;
  game: GameState | null;
  question: Question | null;
  roundEndsAt: number | null;
  lastResults: RoundResults | null;
  createdAt: number;
  lastActive: number;
}

export type JoinResult =
  | { ok: true; player: Player }
  | { ok: false; reason: string };

const CODES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODES[Math.floor(Math.random() * CODES.length)];
  }
  return code;
}

export function createRoom(): Room {
  const now = Date.now();
  return {
    id: generateRoomCode(),
    phase: "waiting",
    hostPlayerId: null,
    hostToken: crypto.randomUUID(),
    hostConnected: false,
    players: new Map(),
    nameToId: new Map(),
    game: null,
    question: null,
    roundEndsAt: null,
    lastResults: null,
    createdAt: now,
    lastActive: now,
  };
}

function normalizeName(name: string): string {
  return name.trim().slice(0, 40);
}

export function joinRoom(
  room: Room,
  name: string,
  token: string,
  rand: () => number = Math.random
): JoinResult {
  const clean = normalizeName(name);
  if (!clean) return { ok: false, reason: "Name is required." };
  const key = clean.toLowerCase();
  if (room.nameToId.has(key)) {
    return { ok: false, reason: "That name is already taken. Pick another." };
  }
  if (room.players.size >= MAX_PLAYERS) {
    return { ok: false, reason: "Room is full (50 players max)." };
  }
  if (room.phase === "voting" || room.phase === "results" || room.phase === "ended") {
    return { ok: false, reason: "Game already in progress." };
  }
  const id = Math.floor(rand() * 1e9).toString(36) + room.players.size;
  const player: Player = { id, name: clean, token, connected: true };
  if (!room.hostPlayerId) room.hostPlayerId = id;
  room.players.set(id, player);
  room.nameToId.set(key, id);
  room.lastActive = Date.now();
  return { ok: true, player };
}

export function leaveRoom(room: Room, playerId: string): void {
  const p = room.players.get(playerId);
  if (!p) return;
  room.nameToId.delete(p.name.toLowerCase());
  room.players.delete(playerId);
  room.lastActive = Date.now();
}

export function setConnected(room: Room, playerId: string, connected: boolean): void {
  const p = room.players.get(playerId);
  if (!p) return;
  p.connected = connected;
  room.lastActive = Date.now();
}

export function findPlayerByToken(rooms: Map<string, Room>, token: string): { room: Room; player: Player } | null {
  for (const [, room] of rooms) {
    for (const [, p] of room.players) {
      if (p.token === token) return { room, player: p };
    }
  }
  return null;
}

export function resetGame(room: Room): { ok: true } | { ok: false; reason: string } {
  room.phase = "waiting";
  room.game = null;
  room.question = null;
  room.roundEndsAt = null;
  room.lastResults = null;
  room.lastActive = Date.now();
  return { ok: true };
}

export function startGame(room: Room): { ok: true } | { ok: false; reason: string } {
  if (room.phase === "voting") return { ok: false, reason: "Round already running." };
  if (room.phase === "ended") {
    if (room.game) {
      room.game.winner = null;
      room.game.votes.clear();
    }
    room.roundEndsAt = null;
    room.phase = "waiting";
  }
  if (!room.game) {
    const active = [...room.players.values()].filter(p => p.id !== room.hostPlayerId).map((p) => ({ id: p.id, name: p.name }));
    room.game = createGame(active);
  }
  return { ok: true };
}

export function beginRound(room: Room, question: Question): { ok: true } | { ok: false; reason: string } {
  const started = startGame(room);
  if (!started.ok) return started;
  if (!room.game) return { ok: false, reason: "No game." };
  room.game.votes.clear();
  room.question = question;
  room.phase = "voting";
  room.lastResults = null;
  room.roundEndsAt = Date.now() + 30_000;
  room.lastActive = Date.now();
  return { ok: true };
}

export function vote(room: Room, playerId: string, choice: Choice): boolean {
  if (room.phase !== "voting" || !room.game) return false;
  return castVote(room.game, playerId, choice);
}

export function allAliveVoted(room: Room): boolean {
  if (!room.game) return false;
  return alivePlayers(room.game).every((p) => room.game!.votes.has(p.id));
}

export function closeRound(
  room: Room,
  random: () => number = Math.random
): RoundResults | null {
  if (room.phase !== "voting" || !room.game || !room.question) return null;
  const game = room.game;
  const question = room.question;
  const outcome = resolveRound(game, random);
  const nameOf = (id: string) => game.players.find((p) => p.id === id)?.name ?? id;
  const groups: Record<Choice, string[]> = { A: [], B: [] };
  for (const [pid, choice] of game.votes) groups[choice].push(nameOf(pid));
  const notified: string[] = [];
  for (const p of alivePlayers(game)) {
    if (!game.votes.has(p.id) && outcome.eliminated.includes(p.id)) notified.push(p.name);
  }
  const results: RoundResults = {
    question,
    groups,
    notified,
    eliminated: outcome.eliminated.map(nameOf),
    culled: outcome.culled,
    stalled: outcome.stalled,
    winner: outcome.winner ? outcome.winner.name : null,
    alive: alivePlayers(game).map((p) => p.name),
  };
  room.lastResults = results;
  room.roundEndsAt = null;
  room.phase = outcome.winner ? "ended" : "results";
  if (outcome.winner) game.winner = outcome.winner;
  room.lastActive = Date.now();
  return results;
}

export function markStaleRooms(rooms: Map<string, Room>, maxAgeMs: number): string[] {
  const now = Date.now();
  const removed: string[] = [];
  for (const [id, room] of rooms) {
    if (now - room.lastActive > maxAgeMs) {
      rooms.delete(id);
      removed.push(id);
    }
  }
  return removed;
}

export function renamePlayer(room: Room, playerId: string, name: string): { ok: true; name: string } | { ok: false; reason: string } {
  const p = room.players.get(playerId);
  if (!p) return { ok: false, reason: "Player not found." };
  const clean = normalizeName(name);
  if (!clean) return { ok: false, reason: "Name is required." };
  const key = clean.toLowerCase();
  const existing = room.nameToId.get(key);
  if (existing && existing !== playerId) {
    return { ok: false, reason: "That name is already taken. Pick another." };
  }
  room.nameToId.delete(p.name.toLowerCase());
  p.name = clean;
  room.nameToId.set(key, playerId);
  if (room.game) {
    const gp = room.game.players.find((x) => x.id === playerId);
    if (gp) gp.name = clean;
  }
  room.lastActive = Date.now();
  return { ok: true, name: clean };
}

export function quitRoom(room: Room, playerId: string): { roomEnded: boolean } {
  const isHost = room.hostPlayerId === playerId;
  leaveRoom(room, playerId);
  if (isHost) {
    room.phase = "ended";
    room.game = null;
    room.question = null;
    room.roundEndsAt = null;
    return { roomEnded: true };
  }
  return { roomEnded: false };
}




