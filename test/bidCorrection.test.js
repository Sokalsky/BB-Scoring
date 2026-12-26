import test from 'node:test'
import assert from 'node:assert/strict'
import { correctBids, matchesRound, validateBids } from '../src/engine/bidCorrection.js'
import { calculateRoundScore, getWinners, computePlayerStats } from '../src/engine/scoring.js'
import { computeRecords } from '../src/engine/records.js'

function finishedGame() {
  const players = ['Ana', 'Bo', 'Cam'].map(name => ({ id: name, name }))
  const totals = [0, 0, 0]
  const completedRounds = [[1, 0, 0], [2, 1, 1]].map((values, roundIndex) => {
    const scores = players.map(({ id: playerId }, i) => {
      const bid = values[i]
      const tricks = [2, 1, 0][i]
      const roundScore = calculateRoundScore(bid, tricks)
      totals[i] += roundScore
      return { playerId, bid, tricks, roundScore, cumulative: totals[i] }
    })
    return {
      roundIndex, cardsInRound: 3, scores,
      bids: scores.map(({ playerId, bid }) => ({ playerId, bid })),
      tricks: scores.map(({ playerId, tricks }) => ({ playerId, tricks })),
    }
  })
  return { id: 'one', players, completedRounds, status: 'complete', completedAt: '2026-01-02' }
}

test('last hand correction changes the winner and stats without reopening the game', () => {
  const game = finishedGame()
  const original = structuredClone(game)
  const bids = structuredClone(game.completedRounds[1].bids).reverse()
  bids[0].bid = 2
  bids[2].bid = 1
  const updated = correctBids(game, 1, bids)
  assert.deepEqual(game, original)
  assert.equal(updated.status, 'complete')
  assert.equal(updated.completedAt, original.completedAt)
  assert.deepEqual(updated.completedRounds[0], original.completedRounds[0])
  assert.deepEqual(updated.completedRounds[1].tricks, original.completedRounds[1].tricks)
  assert.deepEqual(updated.completedRounds[1].scores.map(s => s.cumulative), [4, 12, 10])
  assert.equal(getWinners(game)[0].name, 'Ana')
  assert.equal(getWinners(updated)[0].name, 'Bo')
  assert.equal(computeRecords([updated]).score[0].name, 'Bo')
  assert.equal(computePlayerStats([updated]).find(p => p.name === 'Ana').avgTricksBid, '2.0')
})

test('earlier edits update later totals while preserving later bids and tricks', () => {
  const game = finishedGame()
  const updated = correctBids(game, 0, game.completedRounds[0].bids.map(b => ({ ...b, bid: 0 })))
  const last = updated.completedRounds[1]
  assert.deepEqual(last.bids, game.completedRounds[1].bids)
  assert.deepEqual(last.tricks, game.completedRounds[1].tricks)
  assert.deepEqual(last.scores.map(s => s.cumulative), [14, 12, 10])
  const changed = correctBids(game, 0, game.completedRounds[0].bids.map(b => ({ ...b, bid: b.playerId === 'Ana' ? 2 : 0 })))
  assert.equal(changed.completedRounds[1].scores[0].cumulative, 24)
})

test('reject invalid, missing, duplicate or forbidden bids, active games and missing hands', () => {
  const game = finishedGame()
  const { bids, scores } = game.completedRounds[0]
  for (const bid of [-1, 4, 0.5, '', null, 3]) {
    assert.throws(() => correctBids(game, 0, [{ ...bids[0], bid }, ...bids.slice(1)]))
  }
  assert.ok(validateBids(bids.slice(1), scores, 3))
  assert.ok(validateBids([bids[1], bids[1], bids[2]], scores, 3))
  assert.throws(() => correctBids({ ...game, status: 'active' }, 0, bids))
  assert.throws(() => correctBids(game, 2, bids))
})

test('stale hand detection compares bids and tricks by player, independent of row order', () => {
  const { scores } = finishedGame().completedRounds[0]
  assert.ok(matchesRound(scores, [...scores].reverse()))
  assert.ok(!matchesRound(scores, scores.slice(1)))
  for (const field of ['bid', 'tricks', 'playerId']) {
    assert.ok(!matchesRound(scores, [{ ...scores[0], [field]: 9 }, ...scores.slice(1)]))
  }
})
