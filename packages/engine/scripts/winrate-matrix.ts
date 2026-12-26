import {
  applyMove,
  chooseAIMove,
  createMatch,
  getAllDeckRecipes,
  getPlayerView
} from '../src/index.js';

interface PairStats {
  wins: number;
  losses: number;
  draws: number;
  errors: number;
  timeouts: number;
  totalTurns: number;
}

interface DeckTotals {
  id: string;
  name: string;
  wins: number;
  losses: number;
  draws: number;
  errors: number;
  timeouts: number;
  totalTurns: number;
  winReasons: Record<string, number>;
}

function parseFlag(name: string, fallback: number): number {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  if (!found) return fallback;
  const parsed = Number(found.slice(prefix.length));
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function main() {
  const gamesPerSeat = parseFlag('games', 10);
  const maxSteps = parseFlag('max-steps', 2500);
  const asJson = process.argv.includes('--json');

  const decks = getAllDeckRecipes();
  const matrix: Record<string, Record<string, PairStats>> = {};
  const totals: Record<string, DeckTotals> = {};

  for (const d of decks) {
    matrix[d.id] = {};
    totals[d.id] = {
      id: d.id,
      name: d.name,
      wins: 0,
      losses: 0,
      draws: 0,
      errors: 0,
      timeouts: 0,
      totalTurns: 0,
      winReasons: {}
    };
    for (const o of decks) {
      matrix[d.id]![o.id] = {
        wins: 0,
        losses: 0,
        draws: 0,
        errors: 0,
        timeouts: 0,
        totalTurns: 0
      };
    }
  }

  let pairIndex = 0;
  let totalMatches = 0;
  let totalErrors = 0;
  let totalTimeouts = 0;
  const sampleErrors: string[] = [];

  for (let i = 0; i < decks.length; i++) {
    for (let j = 0; j < decks.length; j++) {
      if (i === j) continue;
      pairIndex++;
      const p1Deck = decks[i]!;
      const p2Deck = decks[j]!;
      const p1Pair = matrix[p1Deck.id]![p2Deck.id]!;
      const p2Pair = matrix[p2Deck.id]![p1Deck.id]!;
      const t1 = totals[p1Deck.id]!;
      const t2 = totals[p2Deck.id]!;

      for (let g = 0; g < gamesPerSeat; g++) {
        totalMatches++;
        const seed = pairIndex * 1000 + g + 1;
        try {
          let state = createMatch({
            seed,
            p1Deck,
            p2Deck,
            bluffMode: { p1: true, p2: true }
          });

          let steps = 0;
          while (state.winner === null && steps < maxSteps) {
            const actor = state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
            const move = chooseAIMove(getPlayerView(state, actor));
            state = applyMove(state, actor, move);
            steps++;
          }

          if (state.winner === null) {
            p1Pair.timeouts++;
            p2Pair.timeouts++;
            t1.timeouts++;
            t2.timeouts++;
            totalTimeouts++;
            if (sampleErrors.length < 10) {
              sampleErrors.push(`TIMEOUT ${p1Deck.id} vs ${p2Deck.id} seed=${seed} turn=${state.turnNumber}`);
            }
            continue;
          }

          p1Pair.totalTurns += state.turnNumber;
          p2Pair.totalTurns += state.turnNumber;
          t1.totalTurns += state.turnNumber;
          t2.totalTurns += state.turnNumber;

          if (state.winner === 'p1') {
            p1Pair.wins++;
            p2Pair.losses++;
            t1.wins++;
            t2.losses++;
            const reason = state.winReason ?? 'UNKNOWN';
            t1.winReasons[reason] = (t1.winReasons[reason] ?? 0) + 1;
          } else if (state.winner === 'p2') {
            p1Pair.losses++;
            p2Pair.wins++;
            t1.losses++;
            t2.wins++;
            const reason = state.winReason ?? 'UNKNOWN';
            t2.winReasons[reason] = (t2.winReasons[reason] ?? 0) + 1;
          } else {
            p1Pair.draws++;
            p2Pair.draws++;
            t1.draws++;
            t2.draws++;
          }
        } catch (err) {
          p1Pair.errors++;
          p2Pair.errors++;
          t1.errors++;
          t2.errors++;
          totalErrors++;
          if (sampleErrors.length < 10) {
            const msg = err instanceof Error ? err.message : String(err);
            sampleErrors.push(`ERROR ${p1Deck.id} vs ${p2Deck.id} seed=${seed}: ${msg}`);
          }
        }
      }
    }
  }

  const leaderboard = decks
    .map((d) => {
      const t = totals[d.id]!;
      const decided = t.wins + t.losses + t.draws;
      const winPct = decided > 0 ? (t.wins / decided) * 100 : 0;
      const avgTurns = decided > 0 ? t.totalTurns / decided : 0;
      const topReason =
        Object.entries(t.winReasons).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'N/A';
      return { ...t, decided, winPct, avgTurns, topReason };
    })
    .sort((a, b) => b.winPct - a.winPct);

  if (asJson) {
    console.log(
      JSON.stringify(
        { gamesPerSeat, maxSteps, totalMatches, totalErrors, totalTimeouts, sampleErrors, leaderboard, matrix },
        null,
        2
      )
    );
  } else {
    console.log(`## 6-Deck Winrate Matrix (${gamesPerSeat * 2} games/pair · ${totalMatches} total matches)`);
    console.log('');
    const shortName = (name: string) =>
      name.length > 18 ? name.slice(0, 17).trimEnd() + '…' : name;
    const header = ['Deck (Row vs Col)', ...decks.map((d) => shortName(d.name))];
    console.log(`| ${header.join(' | ')} |`);
    console.log(`| ${header.map(() => '---').join(' | ')} |`);
    for (const row of decks) {
      const cells = decks.map((col) => {
        if (row.id === col.id) return '—';
        const st = matrix[row.id]![col.id]!;
        const played = st.wins + st.losses + st.draws;
        if (played === 0) return 'N/A';
        return `${((st.wins / played) * 100).toFixed(0)}% (${st.wins}-${st.losses}${st.draws ? `-${st.draws}` : ''})`;
      });
      console.log(`| **${row.name}** | ${cells.join(' | ')} |`);
    }
    console.log('');
    console.log('### Overall Leaderboard');
    console.log('');
    console.log('| Deck | W-L-D | Win% | Avg Turns | Top Win Reason | Errors | Timeouts |');
    console.log('| --- | --- | --- | --- | --- | --- | --- |');
    for (const entry of leaderboard) {
      console.log(
        `| **${entry.name}** | ${entry.wins}-${entry.losses}-${entry.draws} | ${entry.winPct.toFixed(1)}% | ${entry.avgTurns.toFixed(1)} | \`${entry.topReason}\` | ${entry.errors} | ${entry.timeouts} |`
      );
    }
    console.log('');
    console.log(`Health check: ${totalMatches} matches · ${totalErrors} errors · ${totalTimeouts} timeouts`);
    if (sampleErrors.length > 0) {
      console.log('Sample issues:');
      for (const s of sampleErrors) console.log(`- ${s}`);
    }
  }

  if (totalErrors > 0 || totalTimeouts > 0) {
    process.exitCode = 1;
  }
}

main();
