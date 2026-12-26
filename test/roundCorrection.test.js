import test from 'node:test'
import assert from 'node:assert/strict'
import { correctRound, matchesRound, validateCorrection } from '../src/engine/roundCorrection.js'
import { calculateRoundScore, getWinners, computePlayerStats } from '../src/engine/scoring.js'
import { computeRecords } from '../src/engine/records.js'

const correctBids = (game, index, bids) => correctRound(game, index, 'bids', bids)
const validateBids = (bids, scores, cards) => validateCorrection('bids', bids, scores, cards)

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

test('correcting tricks changes bonuses, the winner and stats without affecting bids', () => {
  const game = finishedGame()
  const last = game.completedRounds[1]
  const tricks = last.tricks.map((t, i) => ({ ...t, tricks: [1, 2, 0][i] })).reverse()
  const updated = correctRound(game, 1, 'tricks', tricks)
  const result = updated.completedRounds[1]
  assert.deepEqual(result.bids, last.bids)
  assert.deepEqual(result.tricks, tricks)
  assert.deepEqual(result.scores.map(s => s.bid), [2, 1, 1])
  assert.deepEqual(result.scores.map(s => s.roundScore), [1, 2, 0])
  assert.deepEqual(result.scores.map(s => s.cumulative), [3, 3, 10])
  assert.equal(getWinners(updated)[0].name, 'Cam')
  assert.equal(computeRecords([updated]).mostTricks[0].value, 3)
  assert.equal(computePlayerStats([updated]).find(p => p.name === 'Ana').avgTricks, '3.0')
  assert.equal(updated.status, 'complete')
  assert.equal(updated.completedAt, game.completedAt)
  assert.deepEqual(game, finishedGame())
})

test('tricks must be whole, in range and add up to the hand, independent of the dealer bid rule', () => {
  const game = finishedGame()
  const { tricks } = game.completedRounds[0]
  for (const count of [-1, 0, 1, 3, 4, 0.5, null, '']) {
    assert.throws(() => correctRound(game, 0, 'tricks', [{ ...tricks[0], tricks: count }, ...tricks.slice(1)]))
  }
  assert.throws(() => correctRound(game, 0, 'tricks', tricks.slice(1)))
  assert.throws(() => correctRound(game, 0, 'tricks', [tricks[0], tricks[1], tricks[1]]))
  const earlier = correctRound(game, 0, 'tricks', tricks.map((e, i) => ({ ...e, tricks: [1, 0, 2][i] })))
  assert.deepEqual(earlier.completedRounds[1].scores.map(s => s.cumulative), [23, 21, 2])
  assert.deepEqual(earlier.completedRounds[1].tricks, game.completedRounds[1].tricks)
})
