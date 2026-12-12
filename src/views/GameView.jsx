import { useState, useEffect, useRef } from 'react'
import { loadGames, saveGame } from '../storage'
import {
  getTrumpForRound,
  getDealerIndex,
  getBiddingOrder,
  getForbiddenDealerBid,
  calculateRoundScore,
  getCumulativeScores,
  getWinners,
} from '../engine/scoring'
import LiveScoresheet from '../components/LiveScoresheet'
import RoundHeader, { Crown } from '../components/RoundHeader'

function NumberInput({ label, value, onChange, max, forbidden }) {
  const number = Number(value)
  const invalid = value === '' || number === forbidden || number > max
  const step = delta => {
    const next = number + delta
    return next === forbidden ? next + delta : next
  }

  return (
    <div className="round-entry">
      <button aria-label={`Decrease ${label}`} disabled={step(-1) < 0}
        onClick={() => onChange(step(-1))}>−</button>
      <input aria-label={label} inputMode="numeric" value={value} aria-invalid={invalid}
        onFocus={e => e.target.select()}
        onChange={e => {
          const raw = e.target.value
          if (/^\d{0,2}$/.test(raw)) onChange(raw === '' ? '' : Number(raw))
        }}
        onKeyDown={e => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          const next = step(e.key === 'ArrowUp' ? 1 : -1)
          if (next >= 0 && next <= max) onChange(next)
        }}
      />
      <button aria-label={`Increase ${label}`} disabled={step(1) > max}
        onClick={() => onChange(step(1))}>+</button>
    </div>
  )
}

function Submit({ children, onClick, disabled }) {
  return (
    <button className="round-submit" onClick={onClick} disabled={disabled}>
      {children}
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
        strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" aria-hidden="true">
        <path d="M3 10h14m-6-6 6 6-6 6" />
      </svg>
    </button>
  )
}

function Results({ result, players, nextDealer, advance, saving }) {
  const { roundRecord, scores, winners, isGameOver } = result
  const high = Math.max(...scores.map(score => score.cumulative))
  return (
    <>
      <h2>{isGameOver ? 'Game over!' : `Round ${roundRecord.roundIndex + 1} results`}</h2>
      <p className="round-hint">
        {isGameOver
          ? winners.length === 1 ? `${winners[0].name} wins!` : `Tie: ${winners.map(w => w.name).join(' & ')} win!`
          : `Next dealer is ${nextDealer}.`}
      </p>
      {scores.map(score => (
        <div className="round-row" key={score.playerId}>
          <div className="min-w-0">
            <div className="round-name">
              {players.find(p => p.id === score.playerId)?.name}
              {score.cumulative === high && <Crown />}
            </div>
            <p className="round-sub">Bid {score.bid} · Won {score.tricks}</p>
          </div>
          <div className="round-points">
            <span className={score.bid === score.tricks ? 'made-bid' : ''}>+{score.roundScore}</span>
            {score.cumulative} pts
          </div>
        </div>
      ))}
      <Submit onClick={advance} disabled={saving}>
        {isGameOver ? 'View Home' : `Start Round ${roundRecord.roundIndex + 2}`}
      </Submit>
    </>
  )
}


export default function GameView({ gameId, navigate }) {
  const [game, setGame] = useState(null)
  const [bidInputs, setBidInputs] = useState({})
  const [tricksInputs, setTricksInputs] = useState({})
  const [error, setError] = useState('')
  const [roundResult, setRoundResult] = useState(null)
  const [saving, setSaving] = useState(false)

  // Refs to avoid stale-closure issues in the polling interval.
  // Without these, the poll compares against a captured `game` value
  // that goes stale after local saves (undo, submitTricks, etc.),
  // causing it to mistake our own writes for external changes and
  // overwrite user inputs.
  const gameRef = useRef(null)
  const roundResultRef = useRef(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [game?.currentRoundIndex, game?.phase, roundResult])

  // Load game initially
  useEffect(() => {
    loadGames().then(allGames => {
      const found = allGames.find(g => g.id === gameId)
      if (!found) { navigate('home'); return }
      setGame(found)
      if (found.phase === 'bidding') {
        const init = {}
        found.players.forEach(p => { init[p.id] = '0' })
        found.currentRoundBids.forEach(b => { init[b.playerId] = String(b.bid) })
        setBidInputs(init)
      } else {
        const init = {}
        found.players.forEach(p => { init[p.id] = '0' })
        setTricksInputs(init)
      }
    })
  }, [gameId])

  // Keep refs in sync so the poll always sees current values
  gameRef.current = game
  roundResultRef.current = roundResult

  // Poll for real-time sync across devices (every 3s).
  // Uses refs instead of closure values to avoid stale-closure bugs
  // where local saves (undo, submitTricks) are mistaken for external changes.
  useEffect(() => {
    if (saving) return
    const interval = setInterval(async () => {
      try {
        const current = gameRef.current
        if (!current) return

        // Never overwrite state while the round result is visible —
        // that's always a local transition, not an external one.
        if (roundResultRef.current) return

        const allGames = await loadGames()
        if (current !== gameRef.current || roundResultRef.current) return
        const latest = allGames.find(g => g.id === gameId)
        if (!latest) return

        const changed =
          latest.currentRoundIndex !== current.currentRoundIndex ||
          latest.phase !== current.phase ||
          latest.completedRounds.length !== current.completedRounds.length ||
          latest.status !== current.status

        if (changed) {
          setGame(latest)
          if (latest.phase === 'bidding') {
            const init = {}
            latest.players.forEach(p => { init[p.id] = '0' })
            latest.currentRoundBids.forEach(b => { init[b.playerId] = String(b.bid) })
            setBidInputs(init)
          } else {
            const init = {}
            latest.players.forEach(p => { init[p.id] = '0' })
            setTricksInputs(init)
          }
          setError('')
        }
      } catch { /* ignore poll errors silently */ }
    }, 3000)
    return () => clearInterval(interval)
  }, [gameId, saving])

  // Show the next screen and its inputs together. Hold off on polling and
  // further writes until this save finishes, even on a slow connection.
  const persist = async updatedGame => {
    setGame(updatedGame)
    setError('')
    setSaving(true)
    try {
      await saveGame(updatedGame)
    } finally {
      setSaving(false)
    }
  }

  if (!game) {
    return (
      <div className="text-center py-16">
        <div className="animate-pulse text-3xl mb-3 text-felt-400">🃏</div>
        <p className="text-felt-400 font-display">Loading game...</p>
      </div>
    )
  }

  const { players, roundSequence, currentRoundIndex, phase, completedRounds } = game
  const totalRounds = roundSequence.length
  const cardsInRound = roundSequence[currentRoundIndex]
  const trump = getTrumpForRound(currentRoundIndex)
  const dealerIndex = getDealerIndex(currentRoundIndex, players.length)
  const dealer = players[dealerIndex]
  const biddingOrder = getBiddingOrder(dealerIndex, players.length)
  const cumulativeScores = getCumulativeScores(completedRounds, players)

  // --- BIDDING ---
  const handleBidChange = (playerId, val) => {
    setBidInputs(prev => ({ ...prev, [playerId]: String(val) }))
    setError('')
  }

  const getDealerForbidden = () => {
    const nonDealerOrder = biddingOrder.slice(0, -1)
    const nonDealerBids = nonDealerOrder.map(idx => {
      const pid = players[idx].id
      const v = parseInt(bidInputs[pid])
      return isNaN(v) ? 0 : v
    })
    return getForbiddenDealerBid(nonDealerBids, cardsInRound)
  }

  const submitBids = async () => {
    const bids = players.map(p => ({ playerId: p.id, bid: parseInt(bidInputs[p.id]) }))

    for (const b of bids) {
      if (isNaN(b.bid) || b.bid < 0 || b.bid > cardsInRound) {
        setError(`All bids must be between 0 and ${cardsInRound}.`)
        return
      }
    }

    const dealerPlayer = players[dealerIndex]
    const dealerBid = bids.find(b => b.playerId === dealerPlayer.id)?.bid
    const otherBids = bids.filter(b => b.playerId !== dealerPlayer.id).map(b => b.bid)
    const forbidden = getForbiddenDealerBid(otherBids, cardsInRound)
    if (forbidden !== null && dealerBid === forbidden) {
      setError(`${dealerPlayer.name} (dealer) cannot bid ${forbidden} — total would equal cards in round.`)
      return
    }

    const updatedGame = { ...game, phase: 'tricks', currentRoundBids: bids }
    setTricksInputs(Object.fromEntries(players.map(p => [p.id, '0'])))
    await persist(updatedGame)
  }

  // --- TRICKS ---
  const handleTricksChange = (playerId, val) => {
    setTricksInputs(prev => ({ ...prev, [playerId]: String(val) }))
    setError('')
  }

  const tricksTotal = players.reduce((sum, p) => {
    const v = parseInt(tricksInputs[p.id])
    return sum + (isNaN(v) ? 0 : v)
  }, 0)

  const submitTricks = async () => {
    const tricks = players.map(p => ({ playerId: p.id, tricks: parseInt(tricksInputs[p.id]) }))

    for (const t of tricks) {
      if (isNaN(t.tricks) || t.tricks < 0 || t.tricks > cardsInRound) {
        setError(`All trick counts must be between 0 and ${cardsInRound}.`)
        return
      }
    }

    if (tricksTotal !== cardsInRound) {
      setError(`Tricks must sum to ${cardsInRound}. Currently: ${tricksTotal}.`)
      return
    }

    const scores = players.map(p => {
      const bidEntry = game.currentRoundBids.find(b => b.playerId === p.id)
      const bid = bidEntry?.bid ?? 0
      const tricksWon = tricks.find(t => t.playerId === p.id)?.tricks ?? 0
      const roundScore = calculateRoundScore(bid, tricksWon)
      return {
        playerId: p.id,
        bid,
        tricks: tricksWon,
        roundScore,
        cumulative: (cumulativeScores[p.id] || 0) + roundScore,
      }
    })

    const roundRecord = {
      roundIndex: currentRoundIndex,
      cardsInRound,
      trumpSuit: trump,
      dealerIndex,
      bids: game.currentRoundBids,
      tricks,
      scores,
    }

    const newCompletedRounds = [...completedRounds, roundRecord]
    const nextRoundIndex = currentRoundIndex + 1
    const isGameOver = nextRoundIndex >= totalRounds

    const updatedGame = {
      ...game,
      completedRounds: newCompletedRounds,
      currentRoundIndex: nextRoundIndex,
      phase: 'bidding',
      currentRoundBids: [],
      status: isGameOver ? 'complete' : 'active',
      completedAt: isGameOver ? new Date().toISOString() : null,
    }

    setRoundResult({ scores, roundRecord, isGameOver, winners: isGameOver ? getWinners(updatedGame) : null })
    await persist(updatedGame)
  }

  // --- UNDO LAST ROUND ---
  const undoLastRound = async () => {
    if (completedRounds.length === 0) return
    if (!confirm('Undo the last round? This will let you re-enter the scores.')) return

    const lastRound = completedRounds[completedRounds.length - 1]
    const newCompletedRounds = completedRounds.slice(0, -1)

    const updatedGame = {
      ...game,
      completedRounds: newCompletedRounds,
      currentRoundIndex: lastRound.roundIndex,
      phase: 'tricks',
      currentRoundBids: lastRound.bids,
      status: 'active',
      completedAt: null,
    }

    // Pre-fill the tricks inputs with what was previously entered so they can fix the error
    const trickInit = {}
    lastRound.tricks.forEach(t => { trickInit[t.playerId] = String(t.tricks) })
    setTricksInputs(trickInit)
    setRoundResult(null)
    await persist(updatedGame)
  }

  // --- GO BACK TO BIDDING (from tricks phase) ---
  const goBackToBidding = async () => {
    if (!confirm('Go back to bidding? This will let you re-enter the bids for this round.')) return

    const updatedGame = { ...game, phase: 'bidding' }
    // Pre-fill bid inputs with the current bids so the user can fix them
    const bidInit = {}
    game.currentRoundBids.forEach(b => { bidInit[b.playerId] = String(b.bid) })
    setBidInputs(bidInit)
    await persist(updatedGame)
  }

  const advanceFromResult = () => {
    setRoundResult(null)
    setBidInputs(Object.fromEntries(players.map(p => [p.id, '0'])))
  }

  // A saved round advances the game immediately. Keep its own dealer, suit
  // and card count on screen until the results have been dismissed.
  const finalRound = game.status === 'complete' ? completedRounds.at(-1) : null
  const result = roundResult || (finalRound && {
    roundRecord: finalRound,
    scores: finalRound.scores.map(s => ({ ...s, cumulative: cumulativeScores[s.playerId] })),
    isGameOver: true,
    winners: getWinners(game),
  })
  const shown = result?.roundRecord
  const bidding = !result && phase === 'bidding'
  const inputs = bidding ? bidInputs : tricksInputs
  const forbidden = bidding ? getDealerForbidden() : null
  const invalidDealer = forbidden !== null && parseInt(bidInputs[dealer.id]) === forbidden
  const invalidCount = players.some(p => !/^\d+$/.test(inputs[p.id] ?? '') || Number(inputs[p.id]) > cardsInRound)
  const totalBid = bidding
    ? players.reduce((sum, p) => sum + Number(bidInputs[p.id] || 0), 0)
    : (shown?.bids ?? game.currentRoundBids).reduce((sum, entry) => sum + entry.bid, 0)
  const high = Math.max(...Object.values(cumulativeScores))
  const message = error || (invalidCount
    ? `Enter whole numbers from 0 to ${cardsInRound}.`
    : invalidDealer ? `${dealer.name} cannot bid ${forbidden}. Change a bid to continue.`
    : !bidding && tricksTotal > cardsInRound ? `Only ${cardsInRound} tricks are available.` : '')

  return (
    <>
      <RoundHeader
        index={shown?.roundIndex ?? currentRoundIndex}
        total={totalRounds}
        played={completedRounds.length}
        suit={shown?.trumpSuit ?? trump}
        cards={shown?.cardsInRound ?? cardsInRound}
        dealer={players[shown?.dealerIndex ?? dealerIndex].name}
        totalBid={totalBid}
      />
      <div className="round-columns">
        <section className="round-panel round-form">
          {result ? (
            <Results result={result} players={players} nextDealer={dealer.name} saving={saving}
              advance={result.isGameOver ? () => navigate('home') : advanceFromResult} />
          ) : (
            <>
              <div className="round-top">
                <h2>{bidding ? 'Enter bids' : 'Tricks won'}</h2>
                <div className="round-steps">
                  <span aria-current={bidding ? 'step' : undefined}>Bids</span> →
                  <span aria-current={!bidding ? 'step' : undefined}>Tricks</span>
                </div>
              </div>
              {bidding ? (
                <p className="round-hint">{players[biddingOrder[0]].name} bids first. {dealer.name} bids last.</p>
              ) : (
                <p className="round-hint round-tricks" aria-live="polite">
                  Tricks recorded <strong>{tricksTotal} / {cardsInRound}</strong>
                </p>
              )}
              {biddingOrder.map(i => {
                const { id, name } = players[i]
                const isDealer = i === dealerIndex
                const bid = game.currentRoundBids.find(b => b.playerId === id)?.bid
                return (
                  <div className="round-row" key={id}>
                    <div className="min-w-0">
                      <div className="round-name">
                        {name}
                        {completedRounds.length > 0 && cumulativeScores[id] === high && <Crown />}
                        {isDealer && <small>Dealer</small>}
                      </div>
                      <p className="round-sub">
                        {cumulativeScores[id]} pts
                        {!bidding && ` · Bid ${bid}`}
                        {bidding && isDealer && forbidden !== null && (
                          <span className="round-rule"><span> · </span>Cannot bid {forbidden}</span>
                        )}
                      </p>
                    </div>
                    <NumberInput label={`${name} ${bidding ? 'bid' : 'tricks'}`}
                      value={inputs[id] ?? ''} max={cardsInRound} forbidden={isDealer ? forbidden : null}
                      onChange={v => bidding ? handleBidChange(id, v) : handleTricksChange(id, v)} />
                  </div>
                )
              })}
              {message && <p role="alert" className="round-error">{message}</p>}
              <Submit onClick={bidding ? submitBids : submitTricks}
                disabled={saving || invalidCount || invalidDealer || (!bidding && tricksTotal !== cardsInRound)}>
                {bidding ? 'Submit Bids' : 'Submit Round'}
              </Submit>
              {!bidding && <button className="round-back" disabled={saving} onClick={goBackToBidding}>← Edit bids</button>}
            </>
          )}
        </section>

        <div className="round-history">
          <LiveScoresheet players={players} completedRounds={completedRounds}
            totalRounds={totalRounds} totals={cumulativeScores} />
          {completedRounds.length > 0 && (bidding || result) && (
            <button className="round-undo" disabled={saving} onClick={undoLastRound}>
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 3v6h6M3 9l3-3a6 6 0 1 1 4 11H6" />
              </svg>
              {result ? 'Go back and fix this round' : 'Undo last round'}
            </button>
          )}
        </div>
      </div>
    </>
  )
}
