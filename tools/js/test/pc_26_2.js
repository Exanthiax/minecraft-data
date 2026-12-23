/* eslint-env mocha */
const assert = require('assert')
const load = file => require(`../../../data/pc/26.2/${file}.json`)

describe('pc 26.2', () => {
  it('numbers sounds from 0', () => {
    load('sounds').forEach((sound, index) => assert.strictEqual(sound.id, index))
  })
  it('maps all 40 attributes', () => {
    const packet = load('protocol').play.toClient.types.packet_entity_update_attributes
    const text = JSON.stringify(packet)
    const mappings = JSON.parse(text.match(/"mappings":(\{[^}]*\})/)[1])
    assert.strictEqual(Object.keys(mappings).length, 40)
    assert.strictEqual(mappings['0'], 'air_drag_modifier')
  })
  it('gives every entity metadata keys', () => {
    assert.deepStrictEqual(load('entities').filter(entity => !entity.metadataKeys?.length), [])
  })
})
