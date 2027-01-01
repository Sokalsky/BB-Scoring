export default function NumberInput({ label, value, onChange, max, forbidden, bidHint }) {
  const showingBid = value === '' && bidHint != null
  const number = showingBid ? bidHint : Number(value)
  const invalid = !showingBid && (value === '' || number === forbidden || number > max)
  const step = delta => {
    const next = number + delta
    return next === forbidden ? next + delta : next
  }

  return (
    <div className="round-entry">
      <button aria-label={`Decrease ${label}`} disabled={step(-1) < 0}
        onClick={() => onChange(step(-1))}>−</button>
      <input aria-label={label} inputMode="numeric" value={value} aria-invalid={invalid}
        placeholder={showingBid ? String(bidHint) : undefined}
        aria-description={showingBid ? `Bid ${bidHint}. Tap or press Enter to confirm, or enter tricks won.` : undefined}
        onClick={e => {
          if (!showingBid) return
          const input = e.currentTarget
          onChange(bidHint)
          requestAnimationFrame(() => { if (document.activeElement === input) input.select() })
        }}
        onFocus={e => e.target.select()}
        onChange={e => {
          const raw = e.target.value
          if (/^\d{0,2}$/.test(raw)) onChange(raw === '' ? '' : Number(raw))
        }}
        onKeyDown={e => {
          if (showingBid && e.key === 'Enter') {
            e.preventDefault()
            onChange(bidHint)
            return
          }
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
          e.preventDefault()
          const next = step(e.key === 'ArrowUp' ? 1 : -1)
          if (next >= 0 && next <= max) onChange(next)
        }}
      />
      <button aria-label={`Increase ${label}`} disabled={step(1) > max}
        onClick={() => onChange(step(1))}>+</button>
    </div>
  )
}
