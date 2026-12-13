import { useRef, useState } from 'react'
import { personalBests } from '../engine/records'
import RecordScorecard from './RecordScorecard'
import { Crown } from './RoundHeader'

const points = value => value === 1 ? '1 pt' : `${value} pts`
const tricks = value => value === 1 ? '1 trick' : `${value} tricks`
const records = [
  {
    key: 'streak', title: 'Hot Streak', suit: '♠',
    rule: 'Most consecutive bids made in one game. A perfect zero counts too.',
    format: value => `${value} in a row`,
    recap: ({ roundNumber, startRound }) => startRound === roundNumber
      ? `Round ${roundNumber}` : `Rounds ${startRound}–${roundNumber}`,
  },
  {
    key: 'comeback', title: 'Comeback Kid', suit: '♥',
    rule: 'Furthest behind the leader after a round before winning or tying for first.',
    format: value => `${points(value)} back`,
    recap: ({ roundNumber }) => `After round ${roundNumber}`,
  },
  {
    key: 'bigBid', title: 'Biggest Bid Made', suit: '♦',
    rule: 'Highest bid matched exactly, starting at one trick.',
    format: tricks,
    recap: ({ roundNumber, suit }) => [`Round ${roundNumber}`, suit].filter(Boolean).join(' · '),
  },
  {
    key: 'closeWin', title: 'Photo Finish', suit: '♣',
    rule: 'Closest final scores for first and second place. Ties count as zero points.',
    format: value => value === 0 ? 'Tie' : points(value),
    recap: ({ winnerScore, runnerUpScore }) => `${winnerScore}–${runnerUpScore}`,
  },
]

const finalRound = ({ roundNumber }) => `${roundNumber} rounds`
const highlights = [
  {
    key: 'wins', title: 'Most Wins', suit: '♠',
    rule: 'Each first-place finish counts, including ties. Pick a player to see their wins.',
    format: value => value === 1 ? '1 win' : `${value} wins`,
  },
  {
    key: 'accuracy', title: 'Best Game Accuracy', label: 'Best Game Acc.', suit: '♥',
    rule: 'Share of bids made in one game, ranked before rounding.',
    format: value => `${value.toFixed(0)}%`,
    recap: ({ made, roundNumber }) => `${made} of ${roundNumber} bids`,
  },
  {
    key: 'score', title: 'Highest Score', suit: '♦',
    rule: 'Highest final score in one game.',
    format: points, recap: finalRound,
  },
  {
    key: 'made', title: 'Most Bids Made', suit: '♣',
    rule: 'Most bids matched exactly in one game, including zeros.',
    format: value => value === 1 ? '1 bid' : `${value} bids`, recap: finalRound,
  },
]

const trickRecords = [
  {
    key: 'mostTricks', title: 'Most Tricks Won', suit: '♠',
    rule: 'Most tricks taken across all rounds of one game, including missed bids.',
    format: tricks, recap: finalRound,
  },
  {
    key: 'fewestTricks', title: 'Fewest Tricks Won', suit: '♥',
    rule: 'Fewest tricks taken across all rounds of one game, including missed bids.',
    format: tricks, recap: finalRound,
  },
  {
    key: 'mostTricksBid', title: 'Most Tricks Bid', suit: '♦',
    rule: 'Highest sum of one player’s bids across all rounds of a game, including missed bids.',
    format: tricks, recap: finalRound,
  },
  {
    key: 'fewestTricksBid', title: 'Fewest Tricks Bid', suit: '♣',
    rule: 'Lowest sum of one player’s bids across all rounds of a game, including missed bids.',
    format: tricks, recap: finalRound,
  },
]

const win = {
  title: 'Winning score', format: points,
  recap: row => `${row.shared ? 'Shared win' : 'Win'} · ${finalRound(row)}`,
}

function leaders(rows) {
  const names = rows.filter(row => row.value === rows[0].value)
    .flatMap(row => row.winners?.map(w => w.name) ?? [row.name])
  return [...new Set(names)].join(' · ') || 'Up for grabs'
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short', day: 'numeric', year: 'numeric',
})

function Results({ record, rows, onSelect }) {
  const [limit, setLimit] = useState(5)
  return (
    <>
      {rows.slice(0, limit).map(row => {
        const time = Date.parse(row.date)
        const date = Number.isFinite(time) ? dateFormat.format(time) : ''
        return (
          <button key={row.gameId + ':' + row.playerId} type="button" className="stats-result" aria-haspopup="dialog"
            onClick={() => onSelect({ record, row, date })}>
            <span className="sr-only">View scorecard for </span>
            <span className="min-w-0">
              <span className="font-semibold">{row.name}</span>
              <span className="stats-recap block">
                {record.recap(row)}{date && ` · ${date}`}
              </span>
            </span>
            <span className="stats-amount">
              {row.wonGame && <span title="Won this game"><Crown label="Won this game" /></span>}
              {record.format(row.value)}
            </span>
            <svg aria-hidden="true" viewBox="0 0 16 16" className="stats-chevron">
              <path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )
      })}
      {rows.length > limit && (
        <button className="stats-more" type="button" onClick={() => setLimit(limit + 10)}>Show more</button>
      )}
    </>
  )
}

function Breakdown({ record, rows, onSelect }) {
  const [personal, setPersonal] = useState(false)
  if (!rows.length) return <p>No qualifying games yet.</p>
  if (record.key === 'wins') return rows.map(row => (
    <details className="stats-wins" key={row.name}>
      <summary>{row.name}<span className="stats-amount">{record.format(row.value)}</span></summary>
      <Results record={win} rows={row.games} onSelect={onSelect} />
    </details>
  ))
  return (
    <>
      <div className="stats-filters" role="group" aria-label="Record ranking">
        <button type="button" aria-pressed={!personal} onClick={() => setPersonal(false)}>Top results</button>
        <button type="button" aria-pressed={personal} onClick={() => setPersonal(true)}>Personal bests</button>
      </div>
      <Results key={String(personal)} record={record} rows={personal ? personalBests(rows) : rows} onSelect={onSelect} />
    </>
  )
}

function RecordRow({ record, rows, open, onToggle, onSelect }) {
  const { key, title, suit, rule, format } = record
  const red = suit === '♥' || suit === '♦'
  return (
    <div>
      <button id={`heading-${key}`} type="button" aria-expanded={open}
        aria-controls={`record-${key}`} onClick={onToggle} className="stats-record">
        <span aria-hidden="true" className={red ? 'stats-suit stats-red' : 'stats-suit'}>{suit}</span>
        <span className="min-w-0">
          <span className="stats-title">{title}</span>
          <span className="stats-owner">{leaders(rows)}</span>
        </span>
        {rows.length > 0 && <span className="stats-amount">{format(rows[0].value)}</span>}
        <svg aria-hidden="true" viewBox="0 0 16 16" className="stats-chevron">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={`record-${key}`} hidden={!open} className="stats-detail">
        <p>{rule}</p>
        {open && <Breakdown record={record} rows={rows} onSelect={onSelect} />}
      </div>
    </div>
  )
}

export default function BraggingRights({ boards, games }) {
  const [expanded, setExpanded] = useState(null)
  const [selection, setSelection] = useState(null)
  const panel = useRef(null)
  const sizes = new Set(games.map(game => game.players.length))

  function showRecord(key) {
    setExpanded(key)
    requestAnimationFrame(() => {
      const heading = panel.current?.querySelector(`#heading-${key}`)
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
  }

  return (
    <section aria-labelledby="bragging-rights">
      <div className="stats-highlights">
        {highlights.map(({ key, title, label, format }) => {
          const rows = boards[key]
          const [value, unit] = rows.length ? format(rows[0].value).split(' ') : ['—']
          return (
            <button type="button" className="stats-highlight" key={key}
              aria-controls={`record-${key}`} onClick={() => showRecord(key)}>
              <span className="stats-label">{label || title}</span>
              <span className="stats-value">{value}{unit && <small> {unit}</small>}</span>
              <span>{leaders(rows)}</span>
            </button>
          )
        })}
      </div>
      <div className="stats-heading">
        <h2 id="bragging-rights">Bragging Rights</h2>
        <span>{games.length} {games.length === 1 ? 'game' : 'games'} · {sizes.size === 1 ? games[0].players.length : '3+'} players</span>
      </div>
      <div ref={panel} className="stats-panel stats-records">
        {[...records, ...highlights, ...trickRecords].map(record => (
          <RecordRow
            key={record.key}
            record={record}
            rows={boards[record.key]}
            open={expanded === record.key}
            onSelect={setSelection}
            onToggle={() => setExpanded(expanded === record.key ? null : record.key)}
          />
        ))}
      </div>
      {selection && (
        <RecordScorecard {...selection} game={games.find(game => game.id === selection.row.gameId)}
          onClose={() => setSelection(null)} />
      )}
    </section>
  )
}
