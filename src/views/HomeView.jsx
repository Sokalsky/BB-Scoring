import { useState, useEffect, useRef } from 'react'
import { deleteGame } from '../storage'
import { getCumulativeScores } from '../engine/scoring'
import Scoreboard from '../components/Scoreboard'
import EditRound from '../components/EditRound'
import emblem from '../assets/scorekeeper.svg'

const onlineUrl = import.meta.env.VITE_BB_ONLINE_URL
const suits = ['♠', '♥', '♦', '♣']

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6 3l5 5-5 5" />
    </svg>
  )
}

function NewGame({ navigate }) {
  return (
    <section className="club-intro">
      <img src={emblem} alt="" width="320" height="196" />
      <h1>Scorekeeper</h1>
      <div className="club-suits" aria-hidden="true">{suits.join(' ')}</div>
      <div className="club-actions">
        <button onClick={() => navigate('setup')}>
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M10 3v14M3 10h14" />
          </svg>
          Deal a New Game
        </button>
        {onlineUrl && (
          <a href={onlineUrl}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="10" cy="10" r="8" />
              <ellipse cx="10" cy="10" rx="3.5" ry="8" />
              <path d="M2 10h16" />
            </svg>
            Play Online
            <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </section>
  )
}

function GameOptions({ game, onRemove }) {
  const [open, setOpen] = useState(false)
  const active = game.status === 'active'
  const verb = active ? 'Abandon' : 'Delete'
  const names = game.players.map(p => p.name).join(', ')
  const dialog = useRef(null)

  useEffect(() => {
    if (open) dialog.current.showModal()
  }, [open])

  return (
    <>
      <button className="club-more" aria-label={`Game options for ${names}`} aria-haspopup="dialog"
        onClick={() => setOpen(true)}>
        <span aria-hidden="true">•••</span>
      </button>
      {open && (
        <dialog ref={dialog} className="club-dialog" aria-label="Game options" onClose={() => setOpen(false)}>
          <h3>{names}</h3>
          <p>{formatDate(game.createdAt)} · {active
            ? `Round ${game.currentRoundIndex + 1} of ${game.roundSequence.length}`
            : `${game.roundSequence.length} rounds`}</p>
          <form method="dialog">
            <button autoFocus>Cancel</button>
            <button className="text-card-red" onClick={() => onRemove(game.id, verb)}>{verb} game</button>
          </form>
        </dialog>
      )}
    </>
  )
}

function CompletedGame({ game, expanded, onToggle, onRemove, onSaved }) {
  const scores = getCumulativeScores(game.completedRounds, game.players)
  const ranked = [...game.players].sort((a, b) => scores[b.id] - scores[a.id])
  return (
    <article className="club-result">
      <div className="flex items-center">
        <button className="club-summary" onClick={onToggle} aria-expanded={expanded}>
          <span className="sr-only">{expanded ? 'Hide' : 'View'} scoresheet</span>
          <span className="club-date">{formatDate(game.createdAt)}
            <small>{game.roundSequence.length} rounds</small>
          </span>
          <span className="club-scores">
            {ranked.map(p => {
              const winner = scores[p.id] === scores[ranked[0].id]
              return (
                <span key={p.id} className={winner ? 'club-winner' : ''}>
                  {winner && <><span className="sr-only">Winner</span><span aria-hidden="true">♛</span></>}
                  {p.name} <b>{scores[p.id]}</b>
                </span>
              )
            })}
          </span>
          <Arrow />
        </button>
        <GameOptions game={game} onRemove={onRemove} />
      </div>
      {expanded && (
        <div className="pb-4">
          {game.completedRounds.length > 0 && <EditRound game={game} onSaved={onSaved} />}
          <Scoreboard players={game.players} completedRounds={game.completedRounds}
            currentRoundIndex={game.roundSequence.length} totalRounds={game.roundSequence.length} />
        </div>
      )}
    </article>
  )
}

export default function HomeView({ navigate, games, setGames }) {
  const [expandedGameId, setExpandedGameId] = useState(null)

  const handleRemove = async (id, verb) => {
    if (!confirm(`${verb} this game? This cannot be undone.`)) return
    await deleteGame(id)
    setGames(prev => prev.filter(game => game.id !== id))
  }

  const active = games?.filter(game => game.status === 'active') ?? []
  const completed = games?.filter(game => game.status === 'complete') ?? []

  return (
    <>
      <NewGame navigate={navigate} />
      {!games ? <p role="status">Loading games…</p> : (
        <div className="min-w-0">
          {active.length > 0 && (
            <section className="club-active">
              <h2>Games in progress <span>{active.length}</span></h2>
              {active.map((game, index) => {
                const round = game.currentRoundIndex + 1
                const total = game.roundSequence.length
                return (
                  <article className="club-row" key={game.id}>
                    <span className="club-ring" aria-hidden="true" style={{ '--progress': `${100 * round / total}%` }}>
                      <span>{suits[index % suits.length]}</span>
                    </span>
                    <div className="club-players">
                      {game.players.map(p => p.name).join(', ')}
                      <small>Round {round} of {total}</small>
                    </div>
                    <button className="club-resume" onClick={() => navigate('game', game.id)}>
                      Resume <Arrow />
                    </button>
                    <GameOptions game={game} onRemove={handleRemove} />
                  </article>
                )
              })}
            </section>
          )}
          <section className="club-history">
            <h2>Completed games <span>{completed.length}</span></h2>
            {!completed.length && <p>Your game history will appear here.</p>}
            {completed.map(game => (
              <CompletedGame key={game.id} game={game} expanded={expandedGameId === game.id}
                onSaved={updated => setGames(prev => prev.map(g => g.id === updated.id ? updated : g))}
                onToggle={() => setExpandedGameId(expandedGameId === game.id ? null : game.id)}
                onRemove={handleRemove} />
            ))}
          </section>
        </div>
      )}
    </>
  )
}
