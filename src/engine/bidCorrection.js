import { calculateRoundScore } from './scoring.js'

export function validateBids(bids, scores, cards) {
  if (!Array.isArray(bids) || bids.length !== scores.length ||
      !scores.every(s => bids.some(b => b?.playerId === s.playerId))) {
    return 'Enter a bid for every player.'
  }
  if (bids.some(b => !Number.isInteger(b.bid) || b.bid < 0 || b.bid > cards)) {
    return `Enter whole numbers from 0 to ${cards}.`
  }
  if (bids.reduce((sum, b) => sum + b.bid, 0) === cards) {
    return `Total bids can’t equal the number of tricks (${cards}). Change a bid to continue.`
  }
  return ''
}

// Comparing by player ID keeps the check independent of database row order.
export function matchesRound(scores, previous) {
  return Array.isArray(previous) && previous.length === scores.length &&
    scores.every(s => previous.some(p => p?.playerId === s.playerId && p.bid === s.bid && p.tricks === s.tricks))
}

export function correctBids(game, roundIndex, bids) {
  const round = game.completedRounds.find(r => r.roundIndex === roundIndex)
  if (game.status !== 'complete' || !round) throw new Error('Choose a round from a completed game.')
  const error = validateBids(bids, round.scores, round.cardsInRound)
  if (error) throw new Error(error)

  const totals = new Map()
  const completedRounds = game.completedRounds.map(r => {
    const scores = r.scores.map(s => {
      const bid = r === round ? bids.find(b => b.playerId === s.playerId).bid : s.bid
      const roundScore = bid === s.bid ? s.roundScore : calculateRoundScore(bid, s.tricks)
      const cumulative = (totals.get(s.playerId) ?? 0) + roundScore
      totals.set(s.playerId, cumulative)
      // Only locally stored games cache running totals.
      if ('cumulative' in s) return { ...s, bid, roundScore, cumulative }
      return bid === s.bid ? s : { ...s, bid, roundScore }
    })
    return r === round ? { ...r, bids, scores } : { ...r, scores }
  })
  return { ...game, completedRounds }
}
