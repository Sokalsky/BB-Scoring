import { useState, useEffect, useMemo } from 'react'
import { loadGames } from '../storage'
import { computePlayerStats } from '../engine/scoring'
import { computeRecords } from '../engine/records'
import BraggingRights from '../components/BraggingRights'

const columns = [
  { key: 'gamesPlayed', label: 'Games' },
  { key: 'wins', label: 'Wins' },
  { key: 'winRate', label: 'Win %', suffix: '%' },
  { key: 'avgScore', label: 'Avg Score' },
  { key: 'bestGameScore', label: 'Best Score' },
  { key: 'bidAccuracy', label: 'Bid Acc %', suffix: '%' },
]

function Highlight({ label, stats, field, unit }) {
  const best = Math.max(...stats.map(s => s[field]))
  const names = stats.filter(s => s[field] === best).map(s => s.name)
  return (
    <div className="stats-highlight">
      <p className="stats-label">{label}</p>
      <p className="stats-value">
        {unit ? <>{best} <small>{best === 1 ? unit : unit + 's'}</small></> : `${best.toFixed(0)}%`}
      </p>
      <p>{names.join(' · ')}</p>
    </div>
  )
}

function StatsTable({ stats }) {
  return (
    <section>
      <h2 className="stats-heading">By Player</h2>
      <div className="stats-players">
        {stats.map((s, i) => (
          <article key={s.name} className="stats-panel">
            <h3>{i === 0 && <span className="stats-crown">♛ </span>}{s.name}</h3>
            <dl>
              {columns.map(col => (
                <div key={col.key}>
                  <dt>{col.label}</dt>
                  <dd>{s[col.key]}{col.suffix}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
      <div className="stats-panel stats-table">
        <table>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Player</th>
              {columns.map(col => <th key={col.key} scope="col">{col.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {stats.map((s, i) => (
              <tr key={s.name}>
                <td>{i === 0 ? <span className="stats-crown">♛</span> : i + 1}</td>
                <th scope="row">{s.name}</th>
                {columns.map(col => <td key={col.key}>{s[col.key]}{col.suffix}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="stats-notes">
        <p><strong>Bid Acc %</strong> — rounds where tricks won matched the bid</p>
        <p><strong>Avg Score</strong> — average final score per completed game</p>
      </div>
    </section>
  )
}

export default function StatsView({ navigate }) {
  const [games, setGames] = useState(null)
  const [activeTab, setActiveTab] = useState('all')

  useEffect(() => {
    loadGames().then(setGames)
  }, [])

  const completed = useMemo(() => games?.filter(game => game.status === 'complete'), [games])
  const { currentStats, boards } = useMemo(() => {
    const selected = (completed || []).filter(game =>
      activeTab === 'all' || activeTab === `${game.players.length}p`
    )
    return { currentStats: computePlayerStats(selected), boards: computeRecords(selected) }
  }, [completed, activeTab])

  if (!completed) return <p className="stats-empty">Loading stats…</p>

  if (!completed.length) {
    return (
      <div className="stats-empty">
        <h1>No stats yet</h1>
        <p>Complete a game to see player statistics.</p>
        <button onClick={() => navigate('home')}>Back to Home</button>
      </div>
    )
  }

  const tabs = [
    { id: 'all', label: 'All Games' },
    { id: '3p', label: '3 Player' },
    { id: '4p', label: '4 Player' },
  ]

  return (
    <>
      <h1>Player Statistics</h1>
      <div className="stats-filters" role="group" aria-label="Table size">
        {tabs.map(tab => (
          <button key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>
      {currentStats.length > 0 ? (
        <>
          <div className="stats-highlights">
            <Highlight label="Most Wins" stats={currentStats} field="wins" unit="win" />
            <Highlight label="Best Game Acc." stats={currentStats} field="bestGameAcc" />
            <Highlight label="Highest Score" stats={currentStats} field="bestGameScore" unit="pt" />
            <Highlight label="Most Bids Made" stats={currentStats} field="bestGameBids" unit="bid" />
          </div>
          <BraggingRights key={activeTab} boards={boards} />
          <StatsTable stats={currentStats} />
        </>
      ) : (
        <p className="stats-empty">No completed games in this category yet.</p>
      )}
    </>
  )
}
