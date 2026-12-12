import { Fragment, useEffect, useRef } from 'react'
import { Crown, Suit } from './RoundHeader'

export default function LiveScoresheet({ players, completedRounds, totalRounds, totals, highlight }) {
  const scrollArea = useRef(null)
  const count = completedRounds.length
  useEffect(() => {
    const area = scrollArea.current
    if (!highlight) area.scrollTop = area.scrollHeight
  }, [count, highlight])

  const high = Math.max(...Object.values(totals))
  const leads = id => count > 0 && totals[id] === high
  const running = Object.fromEntries(players.map(p => [p.id, 0]))
  const start = highlight?.startRound ?? highlight?.roundNumber
  const isMoment = round => highlight && round >= start && round <= highlight.roundNumber
  const isSelected = id => highlight && (highlight.playerId === id || highlight.winners?.some(w => w.playerId === id))

  return (
    <section className="round-panel round-sheet">
      {!highlight && <div className="round-top">
        <h2>Scoresheet</h2>
        <span>{count} of {totalRounds} rounds played</span>
      </div>}
      <div className="round-scroll" ref={scrollArea} role="region" aria-label="Round scores" tabIndex={0}>
        <table style={{ '--players': players.length }}>
          <thead>
            <tr>
              <th rowSpan={2} scope="col" className="cards-label">
                {highlight && <span className="record-number">Rnd</span>}Cards
              </th>
              {players.map(p => (
                <th key={p.id} colSpan={3} scope="colgroup" className={leads(p.id) ? 'leading' : ''}
                  data-selected={isSelected(p.id) || undefined}>
                  {leads(p.id) && <Crown />} {p.name} <strong>{totals[p.id]}</strong>
                </th>
              ))}
            </tr>
            <tr>
              {players.map(p => ['Bid', 'Won', 'Total'].map(label => (
                <th key={p.id + label} scope="col" className={leads(p.id) ? 'leading' : ''}>{label}</th>
              )))}
            </tr>
          </thead>
          <tbody>
            {completedRounds.map((round, index) => (
              <tr key={round.roundIndex} data-moment={isMoment(index + 1) || undefined}>
                <th scope="row" aria-label={`Round ${round.roundIndex + 1}, ${round.cardsInRound} cards, ${round.trumpSuit}`}>
                  {highlight && <span className="record-number">{index + 1}</span>}
                  {round.cardsInRound} {round.trumpSuit === 'No Trump' ? 'NT' : <Suit suit={round.trumpSuit} />}
                </th>
                {players.map(p => {
                  const score = round.scores.find(s => s.playerId === p.id)
                  const selected = isSelected(p.id) || undefined
                  running[p.id] += score?.roundScore ?? 0
                  return (
                    <Fragment key={p.id}>
                      <td data-selected={selected}>{score?.bid ?? '—'}</td>
                      <td data-selected={selected}><span className={score && score.bid === score.tricks ? 'made-bid' : ''}>
                        {score?.tricks ?? '—'}
                      </span></td>
                      <td data-selected={selected}><strong>{running[p.id]}</strong></td>
                    </Fragment>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {count === 0 ? (
        <p className="round-legend">Scores will appear here after the first round.</p>
      ) : (
        <div className="round-legend">
          <span><i />Made bid</span>
          <span><Crown />{highlight ? 'Winner' : 'Current leader'}</span>
          {highlight && <span><i className="record-key" />{highlight.name} · {highlight.startRound && highlight.startRound !== highlight.roundNumber
            ? `Rounds ${highlight.startRound}–${highlight.roundNumber}` : `Round ${highlight.roundNumber}`}</span>}
        </div>
      )}
    </section>
  )
}
