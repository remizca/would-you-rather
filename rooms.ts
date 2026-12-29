export const MAX_PLAYERS = 50;

export interface Player {
  id: string;
  name: string;
  token: string;
  connected: boolean;
}

export interface Room {
  id: string;
  phase: "waiting" | "playing" | "ended";
  hostToken: string;
  players: Map<string, Player>;
  nameToId: Map<string, string>;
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
    hostToken: crypto.randomUUID(),
    players: new Map(),
    nameToId: new Map(),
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
  const id = Math.floor(rand() * 1e9).toString(36) + room.players.size;
  const player: Player = { id, name: clean, token, connected: true };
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
