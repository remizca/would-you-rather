export type Choice = "A" | "B";

export interface Player {
  id: string;
  name: string;
}

export interface GameState {
  players: Player[];
  eliminated: string[];
  votes: Map<string, Choice>;
  stalls: number;
  winner: Player | null;
}

export interface RoundOutcome {
  eliminated: string[];
  culled: boolean;
  stalled: boolean;
  stallCount: number;
  winner: Player | null;
}

export function createGame(players: Player[]): GameState {
  return { players, eliminated: [], votes: new Map(), stalls: 0, winner: null };
}

export function alivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !state.eliminated.includes(p.id));
}

export function castVote(state: GameState, playerId: string, choice: Choice): boolean {
  if (state.winner) return false;
  if (choice !== "A" && choice !== "B") return false;
  if (state.eliminated.includes(playerId)) return false;
  if (!state.players.some((p) => p.id === playerId)) return false;
  if (state.votes.has(playerId)) return false;
  state.votes.set(playerId, choice);
  return true;
}

export function resetVotes(state: GameState): void {
  state.votes.clear();
}

export function countByChoice(votes: Map<string, Choice>): Record<Choice, number> {
  const counts: Record<Choice, number> = { A: 0, B: 0 };
  for (const v of votes.values()) counts[v] += 1;
  return counts;
}

export function majorityChoice(votes: Map<string, Choice>): Choice | null {
  const counts = countByChoice(votes);
  if (counts.A > counts.B) return "A";
  if (counts.B > counts.A) return "B";
  return null;
}

function coinFlip(players: Player[], random: () => number): Player | null {
  if (players.length === 0) return null;
  const idx = Math.floor(random() * players.length);
  return players[idx] ?? null;
}

export function resolveRound(state: GameState, random: () => number = Math.random): RoundOutcome {
  if (state.winner) {
    return { eliminated: [], culled: false, stalled: false, stallCount: state.stalls, winner: state.winner };
  }

  const alive = alivePlayers(state);
  const eliminated: string[] = [];

  if (state.votes.size > 0) {
    for (const p of alive) {
      if (!state.votes.has(p.id)) eliminated.push(p.id);
    }
    const majority = majorityChoice(state.votes);
    if (majority !== null) {
      for (const p of alive) {
        const vote = state.votes.get(p.id);
        if (vote !== undefined && vote !== majority) eliminated.push(p.id);
      }
    }
  }

  const stalled = eliminated.length === 0;
  let stallCount = stalled ? state.stalls + 1 : 0;
  let culled = false;

  if (stallCount >= 3) {
    culled = true;
    const remaining = alive.filter((p) => !eliminated.includes(p.id));
    const removeCount = Math.floor(remaining.length / 2);
    const pool = remaining.map((p) => p.id);
    for (let i = 0; i < removeCount; i++) {
      const idx = Math.floor(random() * pool.length);
      const [id] = pool.splice(idx, 1);
      if (id) eliminated.push(id);
    }
    stallCount = 0;
  }

  state.stalls = stallCount;
  state.eliminated = state.eliminated.concat(eliminated);

  const survivors = alivePlayers(state);
  if (survivors.length === 2 && eliminated.length === 0) {
    state.winner = coinFlip(survivors, random);
    // Eliminate the non-winning player
    const winnerId = state.winner!.id;
    survivors.forEach((p) => {
      if (p.id !== winnerId) eliminated.push(p.id);
    });
  } else if (survivors.length === 1) {
    state.winner = survivors[0]!;
  }

  return { eliminated, culled, stalled, stallCount, winner: state.winner };
}

export function checkWinner(state: GameState, random: () => number = Math.random): Player | null {
  if (state.winner) return state.winner;
  const alive = alivePlayers(state);
  if (alive.length === 1) {
    state.winner = alive[0]!;
    return state.winner;
  }
  return null;
}
