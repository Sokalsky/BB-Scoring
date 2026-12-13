import { addTricks } from './scoring.js'

// Keep two-player games in history, but out of every statistics view.
export function statsGames(games, tab = 'all') {
  return games.filter(game => game.status === 'complete' && game.completedRounds.length > 0
    && game.players.length > 2 && (tab === 'all' || tab === `${game.players.length}p`))
}

// Boards are already ranked, with the latest game first for equal results.
export function personalBests(rows) {
  const best = new Map()
  for (const row of rows) {
    // A first-place tie appears once in Top results and once for each winner here.
    for (const player of row.winners ?? [row]) {
      if (!best.has(player.name)) {
        best.set(player.name, row.winners ? { ...row, ...player, winners: [player] } : row)
      }
    }
  }
  return [...best.values()]
}

export function computeRecords(games) {
  const boards = {
    streak: [], comeback: [], bigBid: [], closeWin: [], accuracy: [], score: [], made: [],
    mostTricks: [], fewestTricks: [], mostTricksBid: [], fewestTricksBid: [],
  }
  const wins = new Map()

  for (const game of games) {
    if (game.status !== 'complete' || !game.completedRounds.length) continue
    const date = game.completedAt || game.createdAt || ''
    const rounds = game.completedRounds.length
    const seats = game.players.map(({ id, name }) => ({
      id, name, score: 0, tricks: 0, tricksBid: 0, made: 0, streak: 0, longest: 0, biggest: 0, deficit: 0,
    }))

    for (const [index, round] of game.completedRounds.entries()) {
      const roundNumber = index + 1
      for (const seat of seats) {
        const entry = round.scores.find(s => s.playerId === seat.id)
        seat.score += entry?.roundScore ?? 0
        seat.tricks = addTricks(seat.tricks, entry?.tricks)
        seat.tricksBid = addTricks(seat.tricksBid, round.bids.find(b => b.playerId === seat.id)?.bid)
        if (!entry || entry.bid == null || entry.bid !== entry.tricks) {
          seat.streak = 0
          continue
        }
        seat.made++
        seat.streak++
        if (seat.streak > seat.longest) {
          seat.longest = seat.streak
          seat.endRound = roundNumber
        }
        if (entry.bid > seat.biggest) {
          seat.biggest = entry.bid
          seat.bidRound = roundNumber
          seat.suit = round.trumpSuit
        }
      }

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
    const winners = seats.filter(s => s.score === first.score)
      .map(s => ({ name: s.name, playerId: s.id }))
    const final = { gameId: game.id, date, roundNumber: rounds }
    if (second) {
      boards.closeWin.push({
        ...final, name: winners.map(w => w.name).join(' & '), playerId: first.id, winners, wonGame: true,
        value: first.score - second.score, winnerScore: first.score, runnerUpScore: second.score,
      })
    }

    // Keep a player's best performance in each game before ranking across games.
    for (const seat of seats) {
      const { name, id, score, made, longest, endRound } = seat
      const result = { ...final, name, playerId: id, wonGame: score === first.score }
      boards.score.push({ ...result, value: score })
      boards.made.push({ ...result, value: made })
      if (seat.tricks !== null) {
        const total = { ...result, value: seat.tricks }
        boards.mostTricks.push(total)
        boards.fewestTricks.push(total)
      }
      if (seat.tricksBid !== null) {
        const total = { ...result, value: seat.tricksBid }
        boards.mostTricksBid.push(total)
        boards.fewestTricksBid.push(total)
      }
      boards.accuracy.push({ ...result, value: made / rounds * 100, made })
      if (longest) boards.streak.push({
        ...result, value: longest, roundNumber: endRound, startRound: endRound - longest + 1,
      })
      if (seat.biggest) boards.bigBid.push({
        ...result, value: seat.biggest, roundNumber: seat.bidRound, suit: seat.suit,
      })
      if (result.wonGame) {
        if (!wins.has(name)) wins.set(name, [])
        wins.get(name).push({ ...result, value: score, shared: winners.length > 1 })
        if (seat.deficit) boards.comeback.push({ ...result, value: seat.deficit, roundNumber: seat.behindAt })
      }
    }
  }

  const latest = (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name)
  for (const [key, rows] of Object.entries(boards)) {
    const direction = ['closeWin', 'fewestTricks', 'fewestTricksBid'].includes(key) ? 1 : -1
    rows.sort((a, b) => direction * (a.value - b.value) || latest(a, b))
  }
  boards.wins = [...wins].map(([name, games]) => ({ name, value: games.length, games: games.sort(latest) }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
  return boards
}
