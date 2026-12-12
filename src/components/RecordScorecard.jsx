import { useLayoutEffect, useRef } from 'react'
import { getCumulativeScores } from '../engine/scoring'
import LiveScoresheet from './LiveScoresheet'

export default function RecordScorecard({ game, record, row, date, onClose }) {
  const dialog = useRef(null)
  const swipeHint = useRef(null)
  const { players, completedRounds } = game
  const { roundNumber, startRound = roundNumber } = row
  const streak = startRound !== roundNumber

  function jumpTo(round) {
    const area = dialog.current.querySelector('.round-scroll')
    const table = area.querySelector('table')
    const target = table.tBodies[0].rows[round - 1]
    const player = table.tHead.querySelector('[data-selected]')
    // Position the record in the space left by the sticky heading and round column.
    const top = table.tHead.getBoundingClientRect().bottom
    const left = table.tHead.rows[0].cells[0].getBoundingClientRect().right
    const bounds = area.getBoundingClientRect()
    const room = bounds.top + area.clientHeight - top - target.offsetHeight
    const context = streak ? Math.min(target.offsetHeight, room / 2) : room / 2
    const offset = round === startRound ? context : room - context
    area.scrollTop += target.getBoundingClientRect().top - top - offset
    const width = bounds.left + area.clientWidth - left
    area.scrollLeft += player.getBoundingClientRect().left - left - (width - player.offsetWidth) / 2
  }

  useLayoutEffect(() => {
    dialog.current.showModal()
    const area = dialog.current.querySelector('.round-scroll')
    const updateHint = () => { swipeHint.current.hidden = area.scrollWidth <= area.clientWidth }
    updateHint()
    jumpTo(startRound)
    const observer = new ResizeObserver(updateHint)
    observer.observe(area)
    return () => observer.disconnect()
  }, [])

  return (
    <dialog ref={dialog} className="round-page record-dialog" aria-labelledby="record-title"
      aria-describedby="record-context" onClose={onClose}>
      <div className="record-summary">
        <div>
          <p className="stats-label">{record.title}{date && ` · ${date}`}</p>
          <h2 id="record-title">{row.name} · {record.format(row.value)}</h2>
          <p id="record-context">{record.recap(row)} · {players.length} players</p>
        </div>
        <button type="button" aria-label="Close scorecard" onClick={() => dialog.current.close()}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l12 12M3 15L15 3" />
          </svg>
        </button>
      </div>
      <div className="record-jumps">
        <div>
          <strong>Scorecard</strong>
          <p ref={swipeHint} hidden>↔ More players</p>
        </div>
        {streak && <button type="button" onClick={() => jumpTo(startRound)}>Start · R{startRound}</button>}
        <button type="button" onClick={() => jumpTo(roundNumber)}>
          {streak ? `End · R${roundNumber}` : `Jump to round ${roundNumber}`}
        </button>
      </div>
      <LiveScoresheet players={players} completedRounds={completedRounds} highlight={row}
        totals={getCumulativeScores(completedRounds, players)} />
    </dialog>
  )
}
