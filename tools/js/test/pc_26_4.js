/* eslint-env mocha */
const assert = require('assert')
const wire = require('./util/wire')
const { pc } = require('../../../data/dataPaths.json')
const load = (version, name) => require(`../../../data/${pc[version][name]}/${name}.json`)

for (const [version, protocol] of [['26.4', 778], ['26.4.1', 779]]) {
  describe('pc ' + version, () => {
    const { decode, idOf, text, float } = wire(version)

    it('has protocol ' + protocol, () => {
      assert.deepStrictEqual(load(version, 'version'), { version: protocol, minecraftVersion: version, majorVersion: '26.4', releaseType: 'release' })
    })
    it('numbers sounds from 0', () => {
      load(version, 'sounds').forEach((sound, index) => assert.strictEqual(sound.id, index))
    })
    it('gives every entity metadata keys', () => {
      assert.deepStrictEqual(load(version, 'entities').filter(entity => !entity.metadataKeys?.length), [])
    })
    it('gives copper tools, swords and shears their mining speeds', () => {
      const materials = load(version, 'materials')
      const id = name => load(version, 'items').find(item => item.name === name).id
      for (const tool of ['shovel', 'pickaxe', 'axe', 'hoe']) assert.strictEqual(materials[`mineable/${tool}`][id(`copper_${tool}`)], 5)
      assert.strictEqual(materials.sword_efficient[id('diamond_sword')], 1.5)
      const speeds = ['extreme', 'major', 'minor'].map(name => materials[`shears_${name}_breaking_speed`][id('shears')])
      assert.deepStrictEqual(speeds, [15, 5, 2])
    })
    it('reads entity_look with onGround first', () => {
      assert.deepStrictEqual(decode('packet_entity_look', [7, 1, 64, 32], 'toClient'), { entityId: 7, onGround: true, yaw: 64, pitch: 32 })
    })
    it('reads the chat filter mask as bytes', () => {
      const [, fields] = load(version, 'protocol').play.toClient.types.packet_player_chat
      assert.strictEqual(fields.find(({ name }) => name === 'filterTypeMask').type[1].fields[2], 'ByteArray')
    })
    it('names the particle and trim fields as 26.3 does', () => {
      assert.strictEqual(decode('Particle', [idOf('Particle', 'geyser_plume'), 0, 0, 0, 3]).data.waterBlocks, 3)
      assert.deepStrictEqual(decode('ArmorTrimMaterial', [...text('a:b'), 0]), { paletteId: 'a:b', description: 'nbt' })
    })
    it('reads the strength of water column particles', () => {
      for (const name of ['current_down', 'bubble_column_up']) {
        assert.strictEqual(decode('Particle', [idOf('Particle', name), ...float(0.5)]).data, 0.5)
      }
    })
    it('reads equippable slots by their wire ID', () => {
      const slot = id => decode('SlotComponent', [idOf('SlotComponentType', 'equippable'), id, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0]).data.slot
      assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6, 7].map(slot), ['main_hand', 'feet', 'legs', 'chest', 'head', 'off_hand', 'body', 'saddle'])
    })
  })
}

describe('pc set_game_rule', () => {
  it('names the rule on 26.4', () => {
    const { decode, text } = wire('26.4')
    assert.deepStrictEqual(decode('packet_set_game_rule', [1, ...text('a:b'), ...text('1')]), { entries: [{ name: 'a:b', value: '1' }] })
  })
  it('numbers the rule on 26.4.1', () => {
    const { decode, text } = wire('26.4.1')
    assert.deepStrictEqual(decode('packet_set_game_rule', [1, 5, ...text('1')]), { entries: [{ id: 5, value: '1' }] })
  })
})
