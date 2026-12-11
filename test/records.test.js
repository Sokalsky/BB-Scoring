import test from 'node:test'
import assert from 'node:assert/strict'
import { computeRecords } from '../src/engine/records.js'
import { calculateRoundScore } from '../src/engine/scoring.js'

function game(rounds, date = '2026-06-01') {
  const players = ['Sam', 'Jo', 'Lee'].slice(0, rounds[0].length)
    .map(name => ({ name, id: name + date }))
  return {
    status: 'complete', players, completedAt: date,
    completedRounds: rounds.map(round => ({
      trumpSuit: 'Hearts',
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
    assert.deepEqual(streak.map(r => [r.name, r.value]), [['Sam', 2], ['Jo', 1]])
    assert.equal(streak[0].date, b.completedAt)
    assert.equal(streak[0].roundNumber, 2)
    assert.deepEqual(bigBid[0], {
      name: 'Sam', value: 2, roundNumber: 4, date: a.completedAt, suit: 'Hearts',
    })
  }
})

test('comeback uses the largest end-of-round deficit, including a shared win', () => {
  const { comeback, closeWin } = computeRecords([game([
    [[0, 0], [0, 1]],
    [[0, 1], [0, 0]],
  ])])
  assert.deepEqual(comeback.map(r => [r.name, r.value, r.roundNumber]), [['Jo', 9, 1]])
  assert.deepEqual(closeWin, [])
})

test('photo finish uses second place, keeps the narrowest win and credits ties across games', () => {
  const a = game([[[1, 1], [0, 0], [0, 2]]])
  const b = game([[[0, 0], [1, 1], [0, 2]]])
  const c = game([[[3, 3], [0, 0], [1, 0]]])
  const { closeWin, comeback } = computeRecords([a, b, c])
  assert.deepEqual(closeWin.map(r => [r.name, r.value]), [['Jo', 1], ['Sam', 1]])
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
  assert.deepEqual(computeRecords([active]), {
    streak: [], comeback: [], bigBid: [], closeWin: [],
  })
})
