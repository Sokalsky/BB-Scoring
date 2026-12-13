import test from 'node:test'
import assert from 'node:assert/strict'
import { computeRecords, personalBests, statsGames } from '../src/engine/records.js'
import { calculateRoundScore, computePlayerStats } from '../src/engine/scoring.js'

function game(rounds, date = '2026-06-01') {
  const players = ['Sam', 'Jo', 'Lee', 'Al'].slice(0, rounds[0].length)
    .map(name => ({ name, id: name + date }))
  return {
    id: 'game-' + date, status: 'complete', players, completedAt: date,
    completedRounds: rounds.map(round => ({
      trumpSuit: 'Hearts',
      bids: round.map(([bid], i) => ({ playerId: players[i].id, bid })),
      tricks: round.map(([, tricks], i) => ({ playerId: players[i].id, tricks })),
      scores: round.map(([bid, tricks], i) => ({
        playerId: players[i].id, bid, tricks, roundScore: calculateRoundScore(bid, tricks),
      })),
    })),
  }
}

test('streaks include zeros, reset on a miss and never span games', () => {
  const a = game([
    [[0, 0], [1, 2]],
    [[0, 0], [0, 1]],
    [[1, 0], [1, 1]],
    [[2, 2], [1, 0]],
  ])
  const b = game([[[1, 1], [0, 1]], [[0, 0], [0, 1]]], '2026-06-02')
  for (const games of [[a, b], [b, a]]) {
    const { streak, bigBid } = computeRecords(games)
    assert.deepEqual(streak.map(r => [r.name, r.value]), [['Sam', 2], ['Sam', 2], ['Jo', 1]])
    assert.deepEqual(personalBests(streak).map(r => r.name), ['Sam', 'Jo'])
    assert.equal(streak[0].date, b.completedAt)
    assert.equal(streak[0].gameId, b.id)
    assert.equal(streak[0].startRound, 1)
    assert.equal(streak[0].roundNumber, 2)
    assert.deepEqual(bigBid[0], {
      gameId: a.id, playerId: a.players[0].id, wonGame: true,
      name: 'Sam', value: 2, roundNumber: 4, date: a.completedAt, suit: 'Hearts',
    })
  }
})

test('crowns follow the final winner of each game, including shared wins and personal bests', () => {
  const loss = game([[[3, 3], [1, 1], [0, 1]], [[1, 0], [1, 1], [0, 2]]])
  const tie = game([[[1, 1], [1, 1], [1, 0]]], '2026-06-02')
  const boards = computeRecords([loss, tie])
  assert.equal(boards.bigBid[0].name, 'Sam')
  assert.equal(boards.bigBid[0].wonGame, false)
  assert.equal(personalBests(boards.bigBid).find(r => r.name === 'Sam').wonGame, false)
  assert.ok(personalBests(boards.closeWin).every(row => row.wonGame))
  for (const [key, rows] of Object.entries(boards)) {
    const results = key === 'wins' ? rows.flatMap(r => r.games) : rows
    assert.ok(results.length > 0, key)
    for (const row of results) {
      const won = row.gameId === loss.id ? row.name === 'Jo' : row.name !== 'Lee'
      assert.equal(row.wonGame, won, key + ' ' + row.name)
    }
  }
})

test('records point to the exact game, seat and round even on the same date', () => {
  const first = game([[[1, 1], [1, 0]]])
  const second = game([
    [[1, 0], [1, 1]],
    [[2, 2], [1, 0]],
    [[0, 0], [0, 1]],
  ])
  second.id = 'evening'
  second.players[0].id = 'evening-sam'
  for (const round of second.completedRounds) round.scores[0].playerId = 'evening-sam'
  for (const games of [[first, second], [second, first]]) {
    const boards = computeRecords(games)
    for (const [key, round] of Object.entries({ streak: 3, comeback: 1, bigBid: 2, closeWin: 3 })) {
      const row = boards[key].find(r => r.name === 'Sam')
      assert.equal(row.gameId, second.id)
      assert.equal(row.playerId, second.players[0].id)
      assert.equal(row.roundNumber, round)
    }
    assert.equal(boards.streak[0].startRound, 2)
  }
})

test('comeback uses the largest end-of-round deficit, including a shared win', () => {
  const { comeback, closeWin } = computeRecords([game([
    [[0, 0], [0, 1]],
    [[0, 1], [0, 0]],
  ])])
  assert.deepEqual(comeback.map(r => [r.name, r.value, r.roundNumber]), [['Jo', 9, 1]])
  assert.equal(closeWin.length, 1)
  assert.equal(closeWin[0].value, 0)
  assert.deepEqual(personalBests(closeWin).map(r => r.name), ['Sam', 'Jo'])
})

test('photo finish uses second place, keeps the narrowest win and credits ties across games', () => {
  const a = game([[[1, 1], [0, 0], [0, 2]]])
  const b = game([[[0, 0], [1, 1], [0, 2]]])
  const c = game([[[3, 3], [0, 0], [1, 0]]])
  const { closeWin, comeback } = computeRecords([a, b, c])
  assert.deepEqual(closeWin.map(r => [r.name, r.value]), [['Jo', 1], ['Sam', 1], ['Sam', 3]])
  assert.deepEqual(personalBests(closeWin).map(r => r.name), ['Jo', 'Sam'])
  assert.equal(closeWin[0].winnerScore, 11)
  assert.equal(closeWin[0].runnerUpScore, 10)
  assert.deepEqual(comeback, [])
})

test('unfinished games, missed bids and zero bids cannot claim the highest bid', () => {
  const active = { ...game([[[8, 8], [1, 0]]]), status: 'active' }
  const finished = game([[[0, 0], [2, 3]]])
  const boards = computeRecords([active, finished])
  assert.deepEqual(boards.bigBid, [])
  assert.equal(boards.streak[0].value, 1)
  assert.ok(Object.values(computeRecords([active])).every(board => board.length === 0))
})

test('stats exclude heads-up games and apply the same size filters to every board', () => {
  const two = game([[[13, 13], [13, 13]]])
  const three = game([[[1, 1], [1, 0], [2, 1]], [[2, 2], [0, 0], [1, 0]]], '2026-06-02')
  const four = game([[[2, 2], [2, 2], [0, 1], [1, 0]]], '2026-06-03')
  const games = [two, three, four, { ...three, status: 'active' }]
  assert.deepEqual(statsGames(games), [three, four])
  assert.deepEqual(statsGames(games, '3p'), [three])
  assert.deepEqual(statsGames(games, '4p'), [four])
  const boards = computeRecords(statsGames(games))
  assert.deepEqual(boards.wins.map(r => [r.name, r.value]), [['Sam', 2], ['Jo', 1]])
  assert.deepEqual(boards.wins[0].games.map(r => r.gameId), [four.id, three.id])
  assert.equal(boards.accuracy[0].value, 100)
  assert.equal(boards.score[0].value, 23)
  assert.equal(boards.made[0].value, 2)
  assert.equal(boards.closeWin[0].gameId, four.id)
  assert.equal(boards.bigBid[0].value, 2)
  assert.equal(boards.mostTricks[0].value, 3)
  assert.equal(boards.fewestTricks[0].gameId, four.id)
  assert.equal(boards.mostTricksBid[0].value, 3)
  assert.equal(boards.fewestTricksBid[0].gameId, four.id)
})

test('total tricks bid includes misses and zero bids, ranks both ways and averages per game', () => {
  const a = game([[[3, 1], [1, 1], [0, 1]], [[2, 1], [1, 1], [0, 0]]])
  const b = game([[[0, 2], [5, 1], [1, 2], [2, 0]]], '2026-06-02')
  const games = [a, b, game([[[9, 9], [0, 0]]]), { ...a, status: 'active' }]
  const { mostTricksBid, fewestTricksBid } = computeRecords(statsGames(games))
  assert.deepEqual(mostTricksBid.map(r => r.value), [5, 5, 2, 2, 1, 0, 0])
  assert.deepEqual(fewestTricksBid.map(r => r.value), [0, 0, 1, 2, 2, 5, 5])
  assert.equal(mostTricksBid[0].gameId, b.id)
  assert.equal(mostTricksBid[1].playerId, a.players[0].id)
  assert.equal(mostTricksBid[1].roundNumber, 2)
  assert.deepEqual(personalBests(mostTricksBid).map(r => r.value), [5, 5, 2, 1])
  assert.deepEqual(personalBests(fewestTricksBid).map(r => r.value), [0, 0, 2, 2])
  const averages = tab => Object.fromEntries(computePlayerStats(statsGames(games, tab)).map(s => [s.name, s.avgTricksBid]))
  assert.deepEqual(averages(), { Sam: '2.5', Jo: '3.5', Lee: '0.5', Al: '2.0' })
  assert.equal(averages('3p').Sam, '5.0')
  assert.equal(averages('4p').Sam, '0.0')
})

test('incomplete bid histories cannot set records or dilute a player’s average', () => {
  const a = game([[[3, 1], [1, 1], [0, 1]], [[2, 1], [1, 1], [0, 0]]])
  a.completedRounds[0].bids.shift()
  a.completedRounds[1].bids[1].bid = null
  const { mostTricksBid, fewestTricksBid } = computeRecords([a])
  assert.deepEqual(mostTricksBid.map(r => r.name), ['Lee'])
  assert.deepEqual(fewestTricksBid.map(r => r.name), ['Lee'])
  assert.equal(computePlayerStats([a]).find(s => s.name === 'Sam').avgTricksBid, '—')
  const b = game([[[2, 2], [1, 0], [0, 0]]], '2026-06-02')
  assert.equal(computePlayerStats([a, b]).find(s => s.name === 'Sam').avgTricksBid, '2.0')
})

test('trick records total every round, keep zero and rank each player in both directions', () => {
  const a = game([
    [[0, 3], [1, 1], [0, 0]],
    [[1, 2], [1, 1], [0, 0]],
  ])
  const b = game([
    [[1, 1], [0, 3], [0, 0]],
    [[0, 0], [1, 2], [1, 1]],
  ], '2026-06-02')
  const { mostTricks, fewestTricks } = computeRecords([a, b])
  assert.deepEqual(mostTricks.map(r => r.value), [5, 5, 2, 1, 1, 0])
  assert.deepEqual(fewestTricks.map(r => r.value), [0, 1, 1, 2, 5, 5])
  assert.equal(mostTricks[0].gameId, b.id)
  assert.equal(mostTricks[0].playerId, b.players[1].id)
  assert.equal(mostTricks[0].roundNumber, 2)
  assert.equal(fewestTricks[0].gameId, a.id)
  assert.equal(fewestTricks[0].playerId, a.players[2].id)
  assert.deepEqual(personalBests(mostTricks).map(r => r.value), [5, 5, 1])
  assert.deepEqual(personalBests(fewestTricks).map(r => r.value), [0, 1, 2])
})

test('a missing trick count cannot set a record for either extreme', () => {
  const g = game([[[1, 1], [0, 0], [0, 2]], [[1, 1], [1, 1], [0, 0]]])
  g.completedRounds[0].scores[0].tricks = null
  g.completedRounds[1].scores.pop()
  const { mostTricks, fewestTricks } = computeRecords([g])
  assert.deepEqual(mostTricks.map(r => r.name), ['Jo'])
  assert.deepEqual(fewestTricks.map(r => r.name), ['Jo'])
})

test('Avg Tricks averages whole games for each player including zero and missed bids', () => {
  const a = game([[[1, 4], [1, 0], [0, 0]], [[1, 1], [1, 1], [0, 0]]])
  const b = game([[[2, 0], [0, 1], [0, 1], [0, 2]]], '2026-06-02')
  const games = [a, b, game([[[1, 13], [1, 0]]]), { ...a, status: 'active' }]
  const averages = tab => Object.fromEntries(computePlayerStats(statsGames(games, tab)).map(s => [s.name, s.avgTricks]))
  assert.deepEqual(averages(), { Sam: '2.5', Jo: '1.0', Lee: '0.5', Al: '2.0' })
  assert.equal(averages('3p').Sam, '5.0')
  assert.equal(averages('4p').Sam, '0.0')
  a.completedRounds[0].tricks.shift()
  assert.equal(averages().Sam, '0.0')
  assert.equal(averages('3p').Sam, '—')
})
