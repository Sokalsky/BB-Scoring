import { calculateRoundScore } from './scoring.js'

export function validateCorrection(kind, entries, scores, cards) {
  if (kind !== 'bids' && kind !== 'tricks') return 'Choose bids or tricks won.'
  const field = kind === 'bids' ? 'bid' : 'tricks'
  if (!Array.isArray(entries) || entries.length !== scores.length ||
      !scores.every(s => entries.some(e => e?.playerId === s.playerId))) {
    return 'Enter a value for every player.'
  }
  const values = entries.map(e => e[field])
  if (values.some(n => !Number.isInteger(n) || n < 0 || n > cards)) {
    return `Enter whole numbers from 0 to ${cards}.`
  }
  const total = values.reduce((sum, n) => sum + n, 0)
  if (kind === 'tricks' && total !== cards) {
    const count = Math.abs(cards - total)
    return `${total} of ${cards} tricks recorded. ${total < cards ? 'Add' : 'Remove'} ${count} ${count === 1 ? 'trick' : 'tricks'}.`
  }
  if (kind === 'bids' && total === cards) {
    return `Total bids can’t equal the number of tricks (${cards}). Change a bid to continue.`
  }
  return ''
}

// Comparing by player ID keeps the check independent of database row order.
export function matchesRound(scores, previous) {
  return Array.isArray(previous) && previous.length === scores.length &&
    scores.every(s => previous.some(p => p?.playerId === s.playerId && p.bid === s.bid && p.tricks === s.tricks))
}

export function correctRound(game, roundIndex, kind, entries) {
  const round = game.completedRounds.find(r => r.roundIndex === roundIndex)
  if (game.status !== 'complete' || !round) throw new Error('Choose a round from a completed game.')
  const error = validateCorrection(kind, entries, round.scores, round.cardsInRound)
  if (error) throw new Error(error)

  const field = kind === 'bids' ? 'bid' : 'tricks'
  const totals = new Map()
  const completedRounds = game.completedRounds.map(r => {
    const scores = r.scores.map(s => {
      let score = s
      if (r === round) {
        const value = entries.find(e => e.playerId === s.playerId)[field]
        if (value !== s[field]) {
          score = { ...s, [field]: value }
          score.roundScore = calculateRoundScore(score.bid, score.tricks)
        }
      }
      const cumulative = (totals.get(s.playerId) ?? 0) + score.roundScore
      totals.set(s.playerId, cumulative)
      // Only locally stored games cache running totals.
      return 'cumulative' in s ? { ...score, cumulative } : score
    })
    return r === round ? { ...r, [kind]: entries, scores } : { ...r, scores }
  })
  return { ...game, completedRounds }
}
