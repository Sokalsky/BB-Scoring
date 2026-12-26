import { useEffect, useRef, useState } from 'react'
import { correctBids, validateBids } from '../engine/bidCorrection'
import { getCumulativeScores, getForbiddenDealerBid } from '../engine/scoring'
import { saveBidCorrection } from '../storage'
import NumberInput from './NumberInput'
import { Crown } from './RoundHeader'

function BidEditor({ game, onSaved, onClose }) {
  const dialog = useRef(null)
  const { players, completedRounds } = game
  const [round, setRound] = useState(completedRounds.at(-1))
  const [bids, setBids] = useState(round.bids)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const changed = bids.some(b => b.bid !== round.bids.find(old => old.playerId === b.playerId)?.bid)
  const validation = validateBids(bids, round.scores, round.cardsInRound)
  const preview = validation ? game : correctBids(game, round.roundIndex, bids)
  const before = getCumulativeScores(completedRounds, players)
  const after = getCumulativeScores(preview.completedRounds, players)
  const high = Math.max(...Object.values(after))
  const dealer = players[round.dealerIndex]
  const others = bids.filter(b => b.playerId !== dealer.id).map(b => b.bid)
  const forbidden = others.every(Number.isInteger) ? getForbiddenDealerBid(others, round.cardsInRound) : null

  useEffect(() => { dialog.current.showModal() }, [])

  function chooseRound(index) {
    if (changed && !confirm('Discard the unsaved bids for this round?')) return
    const next = completedRounds[index]
    setRound(next)
    setBids(next.bids)
    setError('')
  }

  async function save() {
    if (!changed || validation || saving) return
    setSaving(true)
    setError('')
    try {
      const updated = await saveBidCorrection(game, round, bids)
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
      <h2 id="edit-title">Edit bids</h2>
      <p className="round-hint">{new Date(game.createdAt).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric',
      })} · Tricks won stay the same.</p>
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
          const value = bids.find(b => b.playerId === id)?.bid ?? ''
          return (
            <div key={id} className="round-row">
              <div className="min-w-0">
                <div className="round-name">{name}{id === dealer.id && <small>Dealer</small>}</div>
                <p className="round-sub">Bid {original.bid} · Won {original.tricks}</p>
              </div>
              <NumberInput label={`${name} bid`} value={value} max={round.cardsInRound}
                forbidden={id === dealer.id ? forbidden : null}
                onChange={bid => {
                  setBids(bids.map(b => b.playerId === id ? { ...b, bid } : b))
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
          {saving ? 'Saving…' : 'Save bids'}
        </button>
      </div>
    </dialog>
  )
}

export default function EditBids({ game, onSaved, disabled }) {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <>
      <button className="edit-bids" aria-haspopup="dialog" disabled={disabled}
        onClick={() => { setSaved(false); setOpen(true) }}>
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 13 14 2l4 4L7 17l-5 1zM11 5l4 4" />
        </svg>
        Edit bids
      </button>
      {saved && <span role="status" className="bid-saved">Bids saved</span>}
      {open && <BidEditor game={game} onClose={() => setOpen(false)}
        onSaved={updated => { setSaved(true); onSaved(updated) }} />}
    </>
  )
}
