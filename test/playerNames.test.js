import test from 'node:test'
import assert from 'node:assert/strict'
import { matchingNames, resolveName, statsNames } from '../src/engine/playerNames.js'

const game = (...names) => ({
  status: 'complete', completedRounds: [{}], players: names.map(name => ({ name })),
})

test('suggestions use distinct names from qualifying stats games', () => {
  const names = statsNames([
    game('Sharon', 'Max', 'Kerry'),
    game(' SHARON ', 'Max', 'Benji', 'Kerry'),
    game('Heads', 'Up'),
    { ...game('New', 'Active', 'Players'), status: 'active' },
  ])
  assert.deepEqual(names, ['Benji', 'Kerry', 'Max', 'Sharon'])
  assert.deepEqual(statsNames([]), [])
})

test('prefixes ignore case and other seats are hidden, including exact typed names', () => {
  const names = ['Max', 'Shane', 'Sharon']
  assert.deepEqual(matchingNames(names, ['Sh', ''], 0), ['Shane', 'Sharon'])
  assert.deepEqual(matchingNames(names, [' sh', 'SHANE '], 0), ['Sharon'])
  assert.deepEqual(matchingNames(names, ['Sharon', ''], 1), ['Max', 'Shane'])
  assert.deepEqual(matchingNames(names, ['Sharon', ''], 0), ['Sharon'])
})

test('only full matches use the stored spelling, and new names stay as entered', () => {
  const names = ['Sharon']
  assert.equal(resolveName(names, ' shARon '), 'Sharon')
  assert.equal(resolveName(names, ' Sh '), 'Sh')
  assert.equal(resolveName(names, 'Shona'), 'Shona')
  assert.equal(resolveName([], ' Jordan '), 'Jordan')
})
