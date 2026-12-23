/* eslint-env mocha */
const assert = require('assert')
const { mappingWith } = require('./util/wire')
const load = file => require(`../../../data/pc/26.3/${file}.json`)

describe('pc 26.3', () => {
  it('numbers sounds from 0', () => {
    load('sounds').forEach((sound, index) => assert.strictEqual(sound.id, index))
  })
  it('maps all 40 attributes', () => {
    const mappings = mappingWith(load('protocol').play.toClient.types.packet_entity_update_attributes, 'air_drag_modifier')
    assert.strictEqual(Object.keys(mappings ?? {}).length, 40)
    assert.strictEqual(mappings['0'], 'air_drag_modifier')
  })
  it('names command argument 16 team_color', () => {
    assert.strictEqual(mappingWith(load('protocol'), 'brigadier:bool')['16'], 'minecraft:team_color')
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
  it('gives shears their speed on the shears materials', () => {
    const shears = load('items').find(item => item.name === 'shears').id
    const speeds = ['extreme', 'major', 'minor'].map(name => load('materials')[`shears_${name}_breaking_speed`][shears])
    assert.deepStrictEqual(speeds, [15, 5, 2])
  })
  it('starts the 26.3 features at 26.3', () => {
    const features = require('../../../data/pc/common/features.json')
    for (const name of ['playerActionHasChangeDestroyDirection', 'swingUsesPunchPacket', 'teleportConfirmHasPosition', 'animateWithoutSwings']) {
      const { versions, values } = features.find(feature => feature.name === name) ?? {}
      assert.deepStrictEqual(versions ?? values?.[0].versions, ['26.3', 'latest'], name)
    }
  })
})

const { decode, idOf, text, float } = require('./util/wire')('26.3')

describe('pc 26.3 wire format', () => {
  it('reads entity_look with onGround first', () => {
    assert.deepStrictEqual(decode('packet_entity_look', [7, 1, 64, 32], 'toClient'), { entityId: 7, onGround: true, yaw: 64, pitch: 32 })
  })
  it('reads geyser_plume without an impulse', () => {
    assert.strictEqual(decode('Particle', [idOf('Particle', 'geyser_plume'), 0, 0, 0, 3]).data.waterBlocks, 3)
  })
  it('reads spectator_action as an optional varint', () => {
    assert.strictEqual(decode('packet_spectator_action', [6]).entityId, 6)
  })
  it('reads the durability damage of an instrument', () => {
    assert.strictEqual(decode('InstrumentData', [6, ...float(7), ...float(256), 1, 0]).durabilityDamage, 1)
  })
  it('reads a trim material as a palette and a description', () => {
    assert.deepStrictEqual(decode('ArmorTrimMaterial', [...text('a:b'), 0]), { paletteId: 'a:b', description: 'nbt' })
  })
  it('reads the directional particles of a teleport effect', () => {
    assert.strictEqual(decode('ItemConsumeEffect', [idOf('ItemConsumeEffect', 'teleport_randomly'), ...float(16), 1]).directionalParticles, true)
  })
  it('reads sign text without filtered lines', () => {
    for (const side of ['sign_text_front', 'sign_text_back']) {
      const { data } = decode('SlotComponent', [idOf('SlotComponentType', side), 0, 0, 0, 0, 0, 15, 1])
      assert.deepStrictEqual(data, { messages: ['nbt', 'nbt', 'nbt', 'nbt'], filteredMessages: undefined, color: 15, hasGlowingText: true })
    }
  })
  it('reads constant and referenced fuel values', () => {
    const compostable = idOf('SlotComponentType', 'compostable')
    assert.deepStrictEqual(decode('SlotComponent', [compostable, 1, 0, 0, 0, 2]).data.layers, { constant: true, value: 2 })
    assert.deepStrictEqual(decode('SlotComponent', [compostable, 0, ...text('a:b')]).data.layers, { constant: false, value: 'a:b' })
    const { data } = decode('SlotComponent', [idOf('SlotComponentType', 'cooking_fuel'), 1, 0, 0, 0, 2, 1, ...float(1.5)])
    assert.deepStrictEqual(data.speedMultiplier, { constant: true, value: 1.5 })
  })
  it('reads the chat filter mask as bytes', () => {
    const [, fields] = load('protocol').play.toClient.types.packet_player_chat
    assert.strictEqual(fields.find(({ name }) => name === 'filterTypeMask').type[1].fields[2], 'ByteArray')
  })
  it('reads the previous gamemode as an optional varint', () => {
    const [, fields] = load('protocol').play.toClient.types.SpawnInfo ?? load('protocol').types.SpawnInfo
    assert.strictEqual(fields.find(({ name }) => name === 'previousGamemode').type, 'optvarint')
  })
})
