import { useState, useEffect, useMemo } from 'react'
import { loadGames } from '../storage'
import { computePlayerStats } from '../engine/scoring'
import { computeRecords } from '../engine/records'
import BraggingRights from '../components/BraggingRights'

function KPICard({ label, stats, field, format }) {
  const best = Math.max(...stats.map(s => s[field]))
  const names = stats.filter(s => s[field] === best).map(s => s.name)
  return (
    <div className="bg-felt-500 rounded-xl p-3 border border-felt-400/40 flex-1 min-w-0">
      <p className="text-felt-100 text-[11px] uppercase tracking-wide mb-1">{label}</p>
      <p className="font-display font-bold text-white text-lg sm:text-xl">{format(best)}</p>
      <p className="text-felt-100 text-xs mt-0.5 break-words">{names.join(' · ')}</p>
    </div>
  )
}

function StatsTable({ stats }) {
  const statCols = [
    { key: 'gamesPlayed', label: 'Games', short: 'GP' },
    { key: 'wins', label: 'Wins', short: 'W' },
    { key: 'winRate', label: 'Win %', short: 'W%' },
    { key: 'avgScore', label: 'Avg Score', short: 'Avg' },
    { key: 'bestGameScore', label: 'Best Score', short: 'Best' },
    { key: 'bidAccuracy', label: 'Bid Acc %', short: 'Bid%' },
  ]

  if (stats.length === 0) {
    return (
      <div className="text-center py-8">
          <p className="text-felt-200 text-sm">No completed games in this category yet.</p>
      </div>
    )
  }

  return (
    <>
      {/* Card grid for mobile */}
      <div className="space-y-3 sm:hidden">
        {stats.map((s, i) => (
          <div key={s.name} className="card-surface p-4">
            <div className="flex items-center gap-2 mb-3">
              {i === 0 && <span className="text-gold-500">♛</span>}
              <p className="font-display font-bold text-gray-800">{s.name}</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {statCols.map(col => (
                <div key={col.key} className="text-center">
                  <p className="text-xs text-gray-400 mb-0.5">{col.label}</p>
                  <p className={`text-base font-bold ${
                    col.key === 'winRate' && parseInt(s[col.key]) > 50 ? 'text-felt-600' :
                    col.key === 'bidAccuracy' && parseInt(s[col.key]) > 60 ? 'text-gold-600' :
                    'text-gray-800'
                  }`}>{s[col.key]}{col.key === 'winRate' || col.key === 'bidAccuracy' ? '%' : ''}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Table for larger screens */}
      <div className="hidden sm:block overflow-x-auto">
        <div className="card-surface overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-felt-600 text-white">
                <th className="text-left text-xs font-semibold px-4 py-3 uppercase tracking-wider">#</th>
                <th className="text-left text-xs font-semibold px-4 py-3 uppercase tracking-wider">Player</th>
                {statCols.map(col => (
                  <th key={col.key} className="text-right text-xs font-semibold px-3 py-3 uppercase tracking-wider">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.map((s, i) => (
                <tr key={s.name} className={`border-b border-gray-100 ${i % 2 === 0 ? '' : 'bg-gray-50/50'} hover:bg-felt-50/50 transition-colors`}>
                  <td className="px-4 py-3 text-sm text-gray-400 font-medium">
                    {i === 0 ? <span className="text-gold-500">♛</span> : i + 1}
                  </td>
                  <td className="px-4 py-3 font-display font-semibold text-gray-800">{s.name}</td>
                  {statCols.map(col => (
                    <td key={col.key} className={`px-3 py-3 text-right text-sm font-medium ${
                      col.key === 'wins' && s[col.key] > 0 ? 'text-felt-600 font-bold' :
                      col.key === 'bidAccuracy' && parseInt(s[col.key]) > 60 ? 'text-gold-600 font-bold' :
                      'text-gray-700'
                    }`}>
                      {s[col.key]}{col.key === 'winRate' || col.key === 'bidAccuracy' ? '%' : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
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

  if (!completed) {
    return (
      <div className="text-center py-16 text-felt-400">
        <div className="animate-pulse text-3xl mb-3">♠ ♥ ♦ ♣</div>
        <p className="font-display">Loading stats...</p>
      </div>
    )
  }

  if (completed.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-5xl mb-4 opacity-30">♛</p>
        <p className="font-display text-lg font-medium text-felt-300">No stats yet</p>
        <p className="text-sm mt-1 text-felt-200">Complete a game to see player statistics.</p>
        <button
          onClick={() => navigate('home')}
          className="mt-6 text-gold-500 text-sm font-medium hover:text-gold-400 transition-colors"
        >
          Back to Home
        </button>
      </div>
    )
  }

  const tabs = [
    { id: 'all', label: 'All Games' },
    { id: '3p', label: '3 Player' },
    { id: '4p', label: '4 Player' },
  ]

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold text-gold-500">Player Statistics</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-felt-800 rounded-lg p-1 border border-felt-700/40">
        {tabs.map(tab => (
          <button
            key={tab.id}
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2 px-1 sm:px-3 rounded-md text-sm font-semibold transition-all ${
              activeTab === tab.id
                ? 'bg-felt-500 text-white shadow-md'
                : 'text-felt-200 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {currentStats.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <KPICard label="Most Wins" stats={currentStats} field="wins"
              format={n => n === 1 ? '1 win' : `${n} wins`} />
            <KPICard label="Best Game Acc." stats={currentStats} field="bestGameAcc"
              format={n => `${n.toFixed(0)}%`} />
            <KPICard label="Highest Score" stats={currentStats} field="bestGameScore"
              format={n => `${n} pts`} />
            <KPICard label="Most Bids Made" stats={currentStats} field="bestGameBids"
              format={n => n === 1 ? '1 bid' : `${n} bids`} />
          </div>
          <BraggingRights key={activeTab} boards={boards} />
          <h2 className="text-xl font-bold font-display text-gold-400">By Player</h2>
        </>
      )}

      <StatsTable stats={currentStats} />

      <div className="text-xs text-felt-200 space-y-1 felt-surface p-3 border border-felt-700/30">
        <p><span className="text-felt-100 font-medium">Bid Acc %</span> — rounds where tricks won matched the bid</p>
        <p><span className="text-felt-100 font-medium">Avg Score</span> — average final score per completed game</p>
      </div>
    </div>
  )
}
