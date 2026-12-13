import faceOff from '../assets/face-off.svg'

const suits = {
  Spades: 'M50 3C42 19 9 33 9 57C9 80 36 87 47 68Q46 84 31 94H69Q54 84 53 68C64 87 91 80 91 57C91 33 58 19 50 3Z',
  Hearts: 'M50 95C42 80 5 58 5 33C5 6 34 0 50 23C66 0 95 6 95 33C95 58 58 80 50 95Z',
  Diamonds: 'M50 2Q68 31 89 50Q68 69 50 98Q32 69 11 50Q32 31 50 2Z',
  Clubs: 'M45 68C36 91 5 82 5 59C5 42 21 34 34 40A22 22 0 1 1 66 40C79 34 95 42 95 59C95 82 64 91 55 68Q54 84 70 94H30Q46 84 45 68Z',
  'No Trump': 'M50 2L62 34 97 36 71 58 80 94 50 73 20 94 29 58 3 36 38 34Z',
}

function isRedSuit(suit) {
  return suit === 'Hearts' || suit === 'Diamonds'
}

export function Suit({ suit, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path fill={isRedSuit(suit) ? '#be4237' : '#123e35'} d={suits[suit]} />
    </svg>
  )
}

export function Crown({ label = 'Leader' }) {
  return (
    <svg className="round-crown" width="17" height="17" viewBox="0 0 20 20" role="img" aria-label={label}>
      <path fill="currentColor" d="M1 4l5 4 4-6 4 6 5-4-2 10H3zm3 12h12v2H4z" />
    </svg>
  )
}

function TrumpCards({ suit }) {
  return (
    <svg className="trump-art" viewBox="0 0 172 120" aria-hidden="true">
      <g fill="none" stroke="#ffd378" opacity=".64">
        <circle cx="86" cy="60" r="54" strokeDasharray="1 4" />
        <circle cx="86" cy="60" r="46" />
        {Array.from({ length: 32 }, (_, i) =>
          <path key={i} d="M86 10v-5" transform={`rotate(${i * 11.25} 86 60)`} />
        )}
      </g>
      <path fill="#ffda7d" d="M20 28q1 8 7 8-6 1-7 8-1-7-7-8 6 0 7-8m130 40q1 9 7 9-6 1-7 8-1-7-7-8 6 0 7-9M36 87l4 5-4 5-4-5zm96-67 4 5-4 5-4-5z" />
      <g transform="rotate(-16 78 76)">
        <rect x="49" y="20" width="60" height="82" rx="6" fill="#104636" stroke="#ffda7e" strokeWidth="2" />
        <rect x="53" y="24" width="52" height="74" rx="4" fill="none" stroke="#f5cb70" />
        <path d="M62 28l8 12-8 12-8-12Z" fill="#f5cb70" />
      </g>
      <g transform="rotate(10 97 60)">
        <rect x="64" y="17" width="63" height="88" rx="7" opacity=".2" />
        <rect x="64" y="13" width="63" height="88" rx="7" fill="#fffbec" />
        <rect x="68" y="17" width="55" height="80" rx="4" fill="none" stroke="#dfbd72" />
        <g transform="translate(74 35)"><Suit suit={suit} size={44} /></g>
        <g transform="translate(72 22)"><Suit suit={suit} size={10} /></g>
        <g transform="translate(119 92) rotate(180)"><Suit suit={suit} size={10} /></g>
      </g>
    </svg>
  )
}

export default function RoundHeader({ index, total, suit, cards, dealer, totalBid, played }) {
  const overbid = totalBid > cards
  return (
    <section className="round-banner">
      <div className="round-meta">
        <div className="round-title">
          <TrumpCards suit={suit} />
          <div>
            <p>Round {index + 1} of {total}</p>
            <h1>
              {suit === 'No Trump' ? suit : (
                <>
                  <span className={isRedSuit(suit) ? 'round-suit red-suit' : 'round-suit'}>{suit}</span>
                  <small>Trump</small>
                </>
              )}
            </h1>
          </div>
        </div>
        <div className="round-metric round-dealer"><small>Dealer</small><b>{dealer}</b></div>
        <div className={overbid ? 'round-balance is-overbid' : 'round-balance'} aria-live="polite" aria-atomic="true">
          <span><b>{totalBid}</b> bid</span>
          <span className="round-slash" aria-hidden="true">/</span>
          <span><b>{cards}</b> {cards === 1 ? 'trick' : 'tricks'}</span>
          {overbid && <img src={faceOff} alt="Table overbid" />}
        </div>
      </div>
      <div className="round-track" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < played ? 'done' : i === index ? 'current' : ''} />
        ))}
      </div>
    </section>
  )
}
