import { useId, useLayoutEffect, useRef, useState } from 'react'

export default function PlayerNameInput({ label, value, options, onChange }) {
  const id = useId()
  const input = useRef(null)
  const list = useRef(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const visible = open && options.length > 0

  // Keep the list clear of the phone keyboard, including on the last seat.
  useLayoutEffect(() => {
    if (!visible) return
    const viewport = window.visualViewport
    function position() {
      const bounds = input.current.getBoundingClientRect()
      const top = viewport?.offsetTop ?? 0
      const above = bounds.top - top - 70
      const below = top + (viewport?.height ?? window.innerHeight) - bounds.bottom - 10
      const up = below < Math.min(188, list.current.scrollHeight + 2) && above > below
      list.current.style.bottom = up ? 'calc(100% + 4px)' : 'auto'
      list.current.style.top = up ? 'auto' : 'calc(100% + 4px)'
      list.current.style.maxHeight = `${Math.max(48, Math.min(188, up ? above : below))}px`
    }
    position()
    viewport?.addEventListener('resize', position)
    viewport?.addEventListener('scroll', position)
    window.addEventListener('scroll', position)
    return () => {
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
      window.removeEventListener('scroll', position)
    }
  }, [visible, options.length])

  useLayoutEffect(() => {
    if (visible && active >= 0) list.current.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [visible, active])

  function toggle(show) {
    setOpen(show)
    setActive(-1)
  }

  function choose(name) {
    onChange(name)
    toggle(false)
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing || !options.length) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const down = event.key === 'ArrowDown'
      setOpen(true)
      setActive(active < 0 ? (down ? 0 : options.length - 1)
        : (active + (down ? 1 : -1) + options.length) % options.length)
    } else if (event.key === 'Escape' && visible) {
      event.preventDefault()
      toggle(false)
    } else if (event.key === 'Enter' && visible && (active >= 0 || value.trim())) {
      event.preventDefault()
      choose(options[active] ?? options[0])
    }
  }

  return (
    <div className="relative flex-1 min-w-0">
      <input ref={input} type="text" role="combobox" aria-label={label} placeholder={label}
        aria-autocomplete="list" aria-expanded={visible} aria-controls={visible ? id : undefined}
        aria-activedescendant={visible && active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off" autoCorrect="off" spellCheck={false}
        className="input-field text-base pr-11" value={value}
        onFocus={() => toggle(true)} onClick={() => toggle(true)} onBlur={() => toggle(false)}
        onChange={event => { onChange(event.target.value); toggle(true) }}
        onKeyDown={handleKey}
      />
      {options.length > 0 && (
        <button type="button" tabIndex={-1} aria-label={`Toggle suggestions for ${label}`}
          className="absolute right-0 inset-y-0 w-11 grid place-items-center text-[#125648]"
          onMouseDown={event => event.preventDefault()}
          onClick={() => { input.current.focus(); toggle(!visible) }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"
            className={visible ? 'rotate-180' : ''}>
            <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {visible && (
        <ul ref={list} id={id} role="listbox" aria-label={`${label} suggestions`}
          className="absolute z-20 w-full overflow-y-auto overscroll-contain rounded-lg border border-[#90b8a5] bg-[#f4faf6] p-1 shadow-lg"
          onMouseDown={event => event.preventDefault()}>
          {options.map((name, index) => (
            <li key={name} role="option" id={`${id}-${index}`} aria-selected={index === active}
              className="flex items-center gap-2 cursor-pointer rounded-md px-3 py-3 break-all text-sm font-medium text-[#103c33] hover:bg-[#e2efe7] aria-selected:bg-[#dcece1]"
              onClick={() => { choose(name); input.current.blur() }}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0">
                <circle cx="8" cy="5" r="3" />
                <path d="M2.5 14a5.5 4.5 0 0 1 11 0" />
              </svg>
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
