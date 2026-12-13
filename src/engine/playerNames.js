import { statsGames } from './records.js'

const key = name => name.trim().toLowerCase()

export function statsNames(games) {
  const names = new Map()
  for (const game of statsGames(games)) {
    for (const { name } of game.players) {
      const id = key(name)
      if (id && !names.has(id)) names.set(id, name.trim())
    }
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b))
}

export function matchingNames(names, seats, index) {
  const query = key(seats[index])
  const taken = new Set(seats.filter((_, i) => i !== index).map(key))
  return names.filter(name => key(name).startsWith(query) && !taken.has(key(name)))
}

// Only an exact match should adopt the spelling used in Statistics.
export function resolveName(names, value) {
  const query = key(value)
  return names.find(name => key(name) === query) ?? value.trim()
}
