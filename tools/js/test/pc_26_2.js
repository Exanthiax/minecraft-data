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
  it('gives copper tools and shears their mining speeds', () => {
    const materials = load('materials')
    const id = name => load('items').find(item => item.name === name).id
    for (const tool of ['shovel', 'pickaxe', 'axe', 'hoe']) {
      assert.strictEqual(materials[`mineable/${tool}`][id(`copper_${tool}`)], 5)
    }
    assert.strictEqual(materials.leaves[id('shears')], 15)
    assert.strictEqual(materials.wool[id('shears')], 5)
  })
  it('keeps the tool speeds of 26.1', () => {
    const speeds = version => {
      const names = Object.fromEntries(require(`../../../data/pc/${version}/items.json`).map(item => [item.id, item.name]))
      return Object.fromEntries(Object.entries(require(`../../../data/pc/${version}/materials.json`))
        .map(([material, tools]) => [material, Object.fromEntries(Object.entries(tools).map(([id, speed]) => [names[id], speed]))]))
    }
    assert.deepStrictEqual(speeds('26.2'), speeds('26.1'))
  })
})
