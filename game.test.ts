import { createGame, castVote, resolveRound, checkWinner, type Player } from "./game";

let errors: string[] = [];

function assert(cond: boolean, msg: string) {
  if (!cond) { errors.push(msg); }
}

function testCreateGame() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" }
  ]);
  assert(g.players.length === 3, "createGame: players count");
  assert(g.eliminated.length === 0, "createGame: eliminated count");
  assert(g.votes.size === 0, "createGame: votes size");
  assert(g.stalls === 0, "createGame: stalls");
  assert(g.winner === null, "createGame: winner null");
  console.log("PASS: testCreateGame");
}

function testCastVote() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" }
  ]);
  assert(castVote(g, "p1", "A") === true, "castVote: valid");
  assert(g.votes.get("p1") === "A", "castVote: stored");
  assert(castVote(g, "p1", "B") === false, "castVote: duplicate rejected");
  assert(castVote(g, "p99", "A") === false, "castVote: non-player rejected");
  assert(castVote(g, "p2", "C" as unknown as "A") === false, "castVote: invalid choice rejected");
  g.winner = { id: "p1", name: "A" };
  assert(castVote(g, "p2", "A") === false, "castVote: rejected after winner");
  console.log("PASS: testCastVote");
}

function testNoVotesStalled() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" }
  ]);
  const o = resolveRound(g);
  assert(o.stalled === true, "noVotes: stalled");
  assert(o.eliminated.length === 0, "noVotes: no elim");
  assert(o.culled === false, "noVotes: not culled");
  assert(g.stalls === 1, "noVotes: stalls == 1");
  assert(g.winner === null, "noVotes: no winner");
  console.log("PASS: testNoVotesStalled");
}

function testMajorityEliminatesMinorityAndNonVoters() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" },
    { id: "p4", name: "D" },
    { id: "p5", name: "E" }
  ]);
  castVote(g, "p1", "A");
  castVote(g, "p2", "A");
  castVote(g, "p3", "A");
  castVote(g, "p4", "B");
  // p5 never votes
  const o = resolveRound(g);
  assert(o.eliminated.includes("p4"), "majority: minority voter p4 eliminated");
  assert(o.eliminated.includes("p5"), "majority: non-voter p5 eliminated");
  assert(!o.eliminated.includes("p1"), "majority: majority voter p1 survives");
  const alive = g.players.filter((p) => !g.eliminated.includes(p.id));
  assert(alive.length === 3, "majority: 3 alive");
  console.log("PASS: testMajorityEliminatesMinorityAndNonVoters");
}

function testTieEliminatesNoOne() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" },
    { id: "p4", name: "D" }
  ]);
  castVote(g, "p1", "A");
  castVote(g, "p2", "B");
  castVote(g, "p3", "A");
  castVote(g, "p4", "B");
  const o = resolveRound(g);
  assert(o.eliminated.length === 0, "tie: no elimination");
  assert(o.stalled === true, "tie: counts as stalled");
  console.log("PASS: testTieEliminatesNoOne");
}

function testUnanimousEliminatesNoOne() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" }
  ]);
  castVote(g, "p1", "A");
  castVote(g, "p2", "A");
  castVote(g, "p3", "A");
  const o = resolveRound(g);
  assert(o.eliminated.length === 0, "unanimous: no elimination");
  assert(o.stalled === true, "unanimous: counts as stalled");
  console.log("PASS: testUnanimousEliminatesNoOne");
}

function testThreeStallsCullHalf() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" },
    { id: "p3", name: "C" },
    { id: "p4", name: "D" },
    { id: "p5", name: "E" }
  ]);
  resolveRound(g);
  resolveRound(g);
  assert(g.stalls === 2, "3 stalls: stalls==2 before third");
  const o = resolveRound(g, () => 0);
  assert(o.culled === true, "3 stalls: culled flag");
  assert(o.eliminated.length === 2, "3 stalls: floor(5/2)=2 culled");
  assert(g.stalls === 0, "3 stalls: counter reset");
  const alive = g.players.filter((p) => !g.eliminated.includes(p.id));
  assert(alive.length === 3, "3 stalls: 3 alive");
  console.log("PASS: testThreeStallsCullHalf");
}

function testCoinFlipAt2Players() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" }
  ]);
  const wLow = resolveRound(Object.assign(g, { votes: new Map() }), () => 0).winner;
  assert(wLow !== null && wLow.id === "p1", "coinFlip: random 0 picks p1");
  const g2 = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" }
  ]);
  const wHigh = resolveRound(g2, () => 0.99).winner;
  assert(wHigh !== null && wHigh.id === "p2", "coinFlip: random 0.99 picks p2");
  console.log("PASS: testCoinFlipAt2Players");
}

function testWinnerWhenOneLeft() {
  const g = createGame([
    { id: "p1", name: "A" },
    { id: "p2", name: "B" }
  ]);
  g.eliminated.push("p2");
  const w = checkWinner(g);
  assert(w !== null && w.id === "p1", "checkWinner: last player wins");
  console.log("PASS: testWinnerWhenOneLeft");
}

function testEliminationDownToTwoDoesNotSetWinner() {
  const g = createGame([
    { id: "p1", name: "Alice" },
    { id: "p2", name: "Bob" },
    { id: "p3", name: "Charlie" }
  ]);
  g.votes.set("p1", "A");
  g.votes.set("p2", "B");
  g.votes.set("p3", "B");
  const outcome = resolveRound(g, () => 0.5);
  assert(outcome.eliminated.includes("p1"), "Should eliminate Alice");
  assert(outcome.winner === null, "Should NOT have a winner yet, winner is " + (outcome.winner ? outcome.winner.name : "null"));
  console.log("PASS: testEliminationDownToTwoDoesNotSetWinner");
}
testEliminationDownToTwoDoesNotSetWinner();

testCreateGame();
testCastVote();
testNoVotesStalled();
testMajorityEliminatesMinorityAndNonVoters();
testTieEliminatesNoOne();
testUnanimousEliminatesNoOne();
testThreeStallsCullHalf();
testCoinFlipAt2Players();
testWinnerWhenOneLeft();

if (errors.length > 0) {
  console.log("FAILURES:");
  errors.forEach((e) => console.log("  - " + e));
  process.exit(1);
}
console.log("All tests passed!");
