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
        className="flex items-center gap-3 w-full text-left p-3 sm:px-4 hover:bg-felt-50 focus-visible:outline-offset-[-3px] focus-visible:outline-felt-500"
      >
        <span aria-hidden="true" className={`shrink-0 grid place-items-center w-8 h-10 rounded-md border bg-white shadow-sm font-display text-2xl ${red ? 'text-card-red border-red-100' : 'text-card-black border-gray-200'}`}>
          {suit}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display font-bold text-gray-900 leading-tight">{title}</span>
          <span className="block mt-1 text-sm text-gray-600 break-words">
            {leaders.length ? leaders.map(row => row.name).join(' · ') : 'Up for grabs'}
          </span>
        </span>
        {rows.length > 0 && <span className="text-felt-700 font-bold text-sm sm:text-base tabular-nums">{format(rows[0].value)}</span>}
        <svg aria-hidden="true" viewBox="0 0 16 16" className={`w-4 h-4 text-gray-500 shrink-0 ${open ? 'rotate-180' : ''}`}>
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={`record-${key}`} hidden={!open} className="bg-felt-50 border-t border-felt-100 px-4 py-3">
        <p className="text-sm text-felt-800">{rule}</p>
        {open && rows.map(row => {
          const date = Date.parse(row.date)
          return (
            <div key={row.name} className="flex items-center justify-between gap-3 mt-3 pt-2 border-t border-felt-100">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-gray-800 break-words">{row.name}</p>
                <p className="text-xs mt-0.5 text-gray-600">
                  {recap(row)}{Number.isFinite(date) && ` · ${dateFormat.format(date)}`}
                </p>
              </div>
              <span className="text-sm font-semibold text-felt-700 tabular-nums shrink-0">{format(row.value)}</span>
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
      <div className="flex flex-wrap items-baseline justify-between gap-1 mb-2">
        <h2 id="bragging-rights" className="text-xl font-bold font-display text-gold-400">Bragging Rights</h2>
        <span className="text-xs text-felt-200">Tap to compare</span>
      </div>
      <div className="card-surface divide-y divide-gray-200 overflow-hidden">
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
