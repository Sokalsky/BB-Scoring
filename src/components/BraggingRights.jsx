import { useState } from 'react'

const points = value => value === 1 ? '1 pt' : `${value} pts`
const records = [
  {
    key: 'streak', title: 'Hot Streak', suit: '♠',
    rule: 'Most consecutive bids made in one game. A perfect zero counts too.',
    format: value => `${value} in a row`,
    recap: ({ roundNumber, value }) => value === 1
      ? `Round ${roundNumber}` : `Rounds ${roundNumber - value + 1}–${roundNumber}`,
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
    format: value => value === 1 ? '1 trick' : `${value} tricks`,
    recap: ({ roundNumber, suit }) => [`Round ${roundNumber}`, suit].filter(Boolean).join(' · '),
  },
  {
    key: 'closeWin', title: 'Photo Finish', suit: '♣',
    rule: 'Smallest margin over second place in a game with a single winner.',
    format: points,
    recap: ({ winnerScore, runnerUpScore }) => `${winnerScore}–${runnerUpScore}`,
  },
]

const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short', day: 'numeric', year: 'numeric',
})

function RecordRow({ record, rows, open, onToggle }) {
  const { key, title, suit, rule, format, recap } = record
  const leaders = rows.filter(row => row.value === rows[0].value)
  const red = suit === '♥' || suit === '♦'
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`record-${key}`}
        onClick={onToggle}
        className="stats-record"
      >
        <span aria-hidden="true" className={red ? 'stats-suit stats-red' : 'stats-suit'}>
          {suit}
        </span>
        <span className="min-w-0">
          <span className="stats-title">{title}</span>
          <span className="stats-owner">
            {leaders.length ? leaders.map(row => row.name).join(' · ') : 'Up for grabs'}
          </span>
        </span>
        {rows.length > 0 && <span className="stats-amount">{format(rows[0].value)}</span>}
        <svg aria-hidden="true" viewBox="0 0 16 16" className="stats-chevron">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={`record-${key}`} hidden={!open} className="stats-detail">
        <p>{rule}</p>
        {open && rows.map(row => {
          const date = Date.parse(row.date)
          return (
            <div key={row.name} className="stats-result">
              <div className="min-w-0">
                <p className="font-semibold">{row.name}</p>
                <p className="stats-recap">
                  {recap(row)}{Number.isFinite(date) && ` · ${dateFormat.format(date)}`}
                </p>
              </div>
              <span className="stats-amount">{format(row.value)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function BraggingRights({ boards }) {
  const [expanded, setExpanded] = useState(null)
  return (
    <section aria-labelledby="bragging-rights">
      <div className="stats-heading">
        <h2 id="bragging-rights">Bragging Rights</h2>
        <span>Tap to compare</span>
      </div>
      <div className="stats-panel stats-records">
        {records.map(record => (
          <RecordRow
            key={record.key}
            record={record}
            rows={boards[record.key]}
            open={expanded === record.key}
            onToggle={() => setExpanded(expanded === record.key ? null : record.key)}
          />
        ))}
      </div>
    </section>
  )
}
