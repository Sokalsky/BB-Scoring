import { useEffect, useState } from 'react'
import { loadGames } from './storage'
import HomeView from './views/HomeView'
import SetupView from './views/SetupView'
import GameView from './views/GameView'
import StatsView from './views/StatsView'
import './scorekeeper.css'
import './round.css'
import './stats.css'

function viewFromUrl() {
  return /^\/stats\/?$/.test(window.location.pathname) ? 'stats' : 'home'
}

export default function App() {
  const [view, setView] = useState(viewFromUrl)
  const [currentGameId, setCurrentGameId] = useState(null)
  const [games, setGames] = useState(null)
  const needsHistory = view === 'home' || view === 'setup'

  useEffect(() => {
    function restoreView() {
      setView(viewFromUrl())
    }
    window.addEventListener('popstate', restoreView)
    return () => window.removeEventListener('popstate', restoreView)
  }, [])

  useEffect(() => {
    document.title = view === 'stats' ? 'Statistics · Bugger Bridge' : 'Bugger Bridge'
  }, [view])

  // Setup can open before the homepage finishes loading the game history.
  useEffect(() => {
    if (!needsHistory) {
      setGames(null)
      return
    }
    let current = true
    loadGames().then(history => { if (current) setGames(history) })
    return () => { current = false }
  }, [needsHistory])

  const navigate = (v, gameId = null) => {
    if (window.location.protocol !== 'file:' && (v === 'stats') !== (viewFromUrl() === 'stats')) {
      window.history.pushState(null, '', v === 'stats' ? '/stats' : '/')
    }
    setView(v)
    if (gameId !== null) setCurrentGameId(gameId)
    window.scrollTo(0, 0)
  }

  const home = view === 'home'
  const atTable = view === 'game'
  const stats = view === 'stats'
  const openStats = event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate('stats')
  }
  const width = stats ? 'stats-width' : home || atTable ? 'club-width' : 'max-w-2xl mx-auto px-4'
  const layout = home ? 'club-layout' : atTable ? 'round-page' : stats ? 'stats-page' : 'py-6 pb-20'
  return (
    <div className={home || atTable || stats ? 'clubhouse' : 'min-h-screen pattern-bg'}>
      <header className="club-header">
        <div className={width}>
          <button className="club-brand" onClick={() => navigate('home')}>
            <img src="/bb-spade.svg" alt="" width="29" height="29" />
            Bugger Bridge
          </button>
          <a className="club-stats" href="/stats" onClick={openStats} aria-current={stats ? 'page' : undefined}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M3 15v-5m6 5V2m6 13V6" />
            </svg>
            Statistics
          </a>
        </div>
      </header>
      <main className={`${width} ${layout}`}>
        {home && <HomeView navigate={navigate} games={games} setGames={setGames} />}
        {view === 'setup' && <SetupView navigate={navigate} games={games} />}
        {view === 'game' && <GameView gameId={currentGameId} navigate={navigate} />}
        {stats && <StatsView navigate={navigate} />}
      </main>
    </div>
  )
}
