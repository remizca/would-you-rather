import { test, expect } from "bun:test";
import { createRoom, joinRoom } from "./rooms";

test("join adds player to room", () => {
  const room = createRoom();
  const r = joinRoom(room, "Alice", "t1");
  expect(r.ok).toBe(true);
  if (r.ok) {
    expect(room.players.size).toBe(1);
    expect(room.players.get(r.player.id)?.name).toBe("Alice");
  }
});

test("duplicate name rejected (case-insensitive)", () => {
  const room = createRoom();
  const a = joinRoom(room, "Alice", "t1");
  expect(a.ok).toBe(true);
  const b = joinRoom(room, "alice", "t2");
  expect(b.ok).toBe(false);
  if (!b.ok) expect(b.reason).toContain("taken");
});

test("blank name rejected", () => {
  const room = createRoom();
  const r = joinRoom(room, "   ", "t1");
  expect(r.ok).toBe(false);
});

test("51st player rejected", () => {
  const room = createRoom();
  for (let i = 0; i < 50; i++) {
    const r = joinRoom(room, "p" + i, "t" + i);
    expect(r.ok).toBe(true);
  }
  const r = joinRoom(room, "p51", "t51");
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toContain("full");
});

test("leave removes player and frees name", () => {
  const room = createRoom();
  const a = joinRoom(room, "Alice", "t1");
  if (!a.ok) throw new Error("join failed");
  const b = joinRoom(room, "Bob", "t2");
  if (!b.ok) throw new Error("join failed");
  expect(room.players.size).toBe(2);
  room.players.delete(b.player.id);
  room.nameToId.delete("bob");
  const c = joinRoom(room, "Bob", "t3");
  expect(c.ok).toBe(true);
});

test("generateRoomCode returns 6 chars", () => {
  expect(createRoom().id.length).toBe(6);
});
