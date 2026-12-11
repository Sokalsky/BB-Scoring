// Like the stats table, combine returning players by their display name.
export function computeRecords(games) {
  const boards = {
    streak: new Map(),
    comeback: new Map(),
    bigBid: new Map(),
    closeWin: new Map(),
  }

  function record(key, name, value, date, details) {
    const current = boards[key].get(name)
    // A smaller winning margin is better. For equal records show the latest game.
    if (current) {
      if (key === 'closeWin' ? value > current.value : value < current.value) return
      if (value === current.value && date <= current.date) return
    }
    boards[key].set(name, { name, value, date, ...details })
  }

  for (const game of games) {
    if (game.status !== 'complete' || !game.completedRounds.length) continue
    const date = game.completedAt || game.createdAt || ''
    const seats = game.players.map(({ id, name }) => ({
      id, name, score: 0, streak: 0, deficit: 0, behindAt: 0,
    }))

    for (const [index, round] of game.completedRounds.entries()) {
      const roundNumber = index + 1
      for (const seat of seats) {
        const entry = round.scores.find(s => s.playerId === seat.id)
        seat.score += entry?.roundScore ?? 0
        if (!entry || entry.bid == null || entry.bid !== entry.tricks) {
          seat.streak = 0
          continue
        }
        seat.streak++
        record('streak', seat.name, seat.streak, date, { roundNumber })
        if (entry.bid > 0) {
          record('bigBid', seat.name, entry.bid, date, { roundNumber, suit: round.trumpSuit })
        }
      }

      // Compare only after everyone's score for this round has been counted.
      const lead = Math.max(...seats.map(s => s.score))
      for (const seat of seats) {
        if (lead - seat.score > seat.deficit) {
          seat.deficit = lead - seat.score
          seat.behindAt = roundNumber
        }
      }
    }

    seats.sort((a, b) => b.score - a.score)
    const [first, second] = seats
    for (const seat of seats) {
      if (seat.score === first.score && seat.deficit > 0) {
        record('comeback', seat.name, seat.deficit, date, { roundNumber: seat.behindAt })
      }
    }
    if (second && first.score > second.score) {
      record('closeWin', first.name, first.score - second.score, date, {
        winnerScore: first.score, runnerUpScore: second.score,
      })
    }
  }

  return Object.fromEntries(Object.entries(boards).map(([key, board]) => {
    const direction = key === 'closeWin' ? 1 : -1
    const rows = [...board.values()].sort((a, b) =>
      direction * (a.value - b.value) || a.name.localeCompare(b.name)
    )
    return [key, rows]
  }))
}
