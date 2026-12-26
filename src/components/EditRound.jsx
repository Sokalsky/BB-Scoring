import { useEffect, useRef, useState } from 'react'
import { correctRound, validateCorrection } from '../engine/roundCorrection'
import { getCumulativeScores, getForbiddenDealerBid } from '../engine/scoring'
import { saveRoundCorrection } from '../storage'
import NumberInput from './NumberInput'
import { Crown } from './RoundHeader'

const labels = { bids: 'Edit bids', tricks: 'Edit tricks won' }

function RoundEditor({ game, kind, onSaved, onClose }) {
  const bidding = kind === 'bids'
  const field = bidding ? 'bid' : 'tricks'
  const dialog = useRef(null)
  const { players, completedRounds } = game
  const [round, setRound] = useState(completedRounds.at(-1))
  const [entries, setEntries] = useState(round[kind])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changed = entries.some(e => e[field] !== round[kind].find(old => old.playerId === e.playerId)?.[field])
  const validation = validateCorrection(kind, entries, round.scores, round.cardsInRound)
  const preview = validation || !changed ? game : correctRound(game, round.roundIndex, kind, entries)
  const before = getCumulativeScores(completedRounds, players)
  const after = getCumulativeScores(preview.completedRounds, players)
  const high = Math.max(...Object.values(after))
  const dealer = players[round.dealerIndex]
  const others = entries.filter(e => e.playerId !== dealer.id).map(e => e.bid)
  const forbidden = bidding && others.every(Number.isInteger) ? getForbiddenDealerBid(others, round.cardsInRound) : null

  useEffect(() => { dialog.current.showModal() }, [])

  function chooseRound(index) {
    if (changed && !confirm('Discard the unsaved changes for this round?')) return
    const next = completedRounds[index]
    setRound(next)
    setEntries(next[kind])
    setError('')
  }

  async function save() {
    if (!changed || validation || saving) return
    setSaving(true)
    setError('')
    try {
      const updated = await saveRoundCorrection(game, round, kind, entries)
      onSaved(updated)
      dialog.current.close()
    } catch (err) {
      setError(err instanceof TypeError ? 'Could not confirm the save. Check your connection and try again.' : err.message)
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialog} className="round-page bid-editor" aria-labelledby="edit-title"
      onCancel={e => { if (saving) e.preventDefault() }} onClose={onClose}>
      <h2 id="edit-title">{labels[kind]}</h2>
      <p className="round-hint">{new Date(game.createdAt).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric',
      })} · {bidding ? 'Tricks won stay the same.' : 'Bids stay the same.'}</p>
      <fieldset disabled={saving}>
        <select aria-label="Round" value={completedRounds.indexOf(round)}
          onChange={e => chooseRound(Number(e.target.value))}>
          {completedRounds.map((r, i) => (
            <option key={r.roundIndex} value={i}>
              Round {i + 1} · {r.cardsInRound} {r.cardsInRound === 1 ? 'card' : 'cards'} · {r.trumpSuit}
            </option>
          ))}
        </select>
        {players.map(({ id, name }) => {
          const original = round.scores.find(s => s.playerId === id)
          const value = entries.find(e => e.playerId === id)?.[field] ?? ''
          return (
            <div key={id} className="round-row">
              <div className="min-w-0">
                <div className="round-name">{name}{id === dealer.id && <small>Dealer</small>}</div>
                <p className="round-sub">Bid {original.bid} · Won {original.tricks}</p>
              </div>
              <NumberInput label={`${name} ${field}`} value={value} max={round.cardsInRound}
                forbidden={id === dealer.id ? forbidden : null}
                onChange={count => {
                  setEntries(entries.map(e => e.playerId === id ? { ...e, [field]: count } : e))
                  setError('')
                }} />
            </div>
          )
        })}
      </fieldset>
      {validation ? <p role="alert" className="round-error">{validation}</p> : (
        <div className="bid-preview" aria-live="polite">
          <strong>{changed ? 'Updated final scores' : 'Final scores'}</strong>
          <div>
            {players.map(({ id, name }) => (
              <span key={id}>
                {after[id] === high && <Crown label="Winner" />}
                {name} {before[id] !== after[id] && <>{before[id]} → </>}<b>{after[id]}</b>
              </span>
            ))}
          </div>
        </div>
      )}
      {error && <p role="alert" className="round-error">{error}</p>}
      <div className="bid-actions">
        <button className="round-back" disabled={saving} onClick={() => dialog.current.close()}>Cancel</button>
        <button className="round-submit" disabled={saving || !changed || !!validation} onClick={save}>
          {saving ? 'Saving…' : `Save ${kind}`}
        </button>
      </div>
    </dialog>
  )
}

export default function EditRound({ game, onSaved, disabled }) {
  const [kind, setKind] = useState(null)
  const [saved, setSaved] = useState('')
  return (
    <div className="round-corrections">
      {Object.entries(labels).map(([key, label]) => (
        <button key={key} className="edit-bids" aria-haspopup="dialog" disabled={disabled}
          onClick={() => { setSaved(''); setKind(key) }}>
          <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 13 14 2l4 4L7 17l-5 1zM11 5l4 4" />
          </svg>
          {label}
        </button>
      ))}
      {saved && <span role="status" className="bid-saved">{saved}</span>}
      {kind && <RoundEditor game={game} kind={kind} onClose={() => setKind(null)}
        onSaved={updated => { setSaved(kind === 'bids' ? 'Bids saved' : 'Tricks saved'); onSaved(updated) }} />}
    </div>
  )
}
