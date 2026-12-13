import { useState, useEffect, useMemo } from 'react'
import { loadGames } from '../storage'
import { computePlayerStats } from '../engine/scoring'
import { computeRecords, statsGames } from '../engine/records'
import BraggingRights from '../components/BraggingRights'

const columns = [
  { key: 'gamesPlayed', label: 'Games' },
  { key: 'wins', label: 'Wins' },
  { key: 'winRate', label: 'Win %', suffix: '%' },
  { key: 'avgScore', label: 'Avg Score' },
  { key: 'bestGameScore', label: 'Best Score' },
  { key: 'avgTricks', label: <>Avg <span className="whitespace-nowrap">Tricks Won</span></> },
  { key: 'avgTricksBid', label: <>Avg <span className="whitespace-nowrap">Tricks Bid</span></> },
  { key: 'bidAccuracy', label: 'Bid Acc %', suffix: '%' },
]

function StatsTable({ stats }) {
  return (
    <section>
      <h2 className="stats-heading">By Player</h2>
      <div className="stats-players">
        {stats.map(s => (
          <article key={s.name} className="stats-panel">
            <h3>{s.wins === stats[0].wins && <span className="stats-crown">♛ </span>}{s.name}</h3>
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
                <td>{s.wins === stats[0].wins ? <span className="stats-crown">♛</span> : i + 1}</td>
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
        <p><strong>Avg Tricks Won</strong> — average total tricks won per completed game</p>
        <p><strong>Avg Tricks Bid</strong> — average total tricks bid per completed game, including missed bids</p>
      </div>
    </section>
  )
}

export default function StatsView({ navigate }) {
  const [games, setGames] = useState(null)
  const [activeTab, setActiveTab] = useState(() => {
    const saved = window.history.state?.statsTab
    return saved === '3p' || saved === '4p' ? saved : 'all'
  })

  // Keep the table size for this history entry only. New bookmarks start on All.
  function selectTab(statsTab) {
    window.history.replaceState({ ...window.history.state, statsTab }, '')
    setActiveTab(statsTab)
  }

  useEffect(() => {
    loadGames().then(setGames)
  }, [])

  const { selected, currentStats, boards } = useMemo(() => {
    const selected = statsGames(games || [], activeTab)
    const currentStats = computePlayerStats(selected).sort((a, b) => b.wins - a.wins)
    return { selected, currentStats, boards: computeRecords(selected) }
  }, [games, activeTab])

  if (!games) return <p className="stats-empty">Loading stats…</p>

  if (activeTab === 'all' && !selected.length) {
    return (
      <div className="stats-empty">
        <h1>No stats yet</h1>
        <p>Complete a game with at least three players to see player statistics.</p>
        <button onClick={() => navigate('home')}>Back to Home</button>
      </div>
    )
  }

  const tabs = [
    { id: 'all', label: 'All (3+)' },
    { id: '3p', label: '3 Player' },
    { id: '4p', label: '4 Player' },
  ]

  return (
    <>
      <h1>Player Statistics</h1>
      <div className="stats-filters" role="group" aria-label="Table size">
        {tabs.map(tab => (
          <button key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => selectTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>
      {currentStats.length > 0 ? (
        <>
          <BraggingRights key={activeTab} boards={boards} games={selected} />
          <StatsTable stats={currentStats} />
        </>
      ) : (
        <p className="stats-empty">No completed games in this category yet.</p>
      )}
    </>
  )
}
