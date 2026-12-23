/* eslint-env mocha */
const assert = require('assert')
const load = file => require(`../../../data/pc/26.3/${file}.json`)
const mappingWith = (node, name) => {
  if (Array.isArray(node) && node[0] === 'mapper' && Object.values(node[1].mappings).includes(name)) return node[1].mappings
  if (!node || typeof node !== 'object') return undefined
  for (const child of Object.values(node)) {
    const found = mappingWith(child, name)
    if (found) return found
  }
}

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
  it('starts the 26.3 features at 26.3', () => {
    const features = require('../../../data/pc/common/features.json')
    for (const name of ['playerActionHasChangeDestroyDirection', 'swingUsesPunchPacket', 'teleportConfirmHasPosition', 'animateWithoutSwings']) {
      const { versions, values } = features.find(feature => feature.name === name) ?? {}
      assert.deepStrictEqual(versions ?? values?.[0].versions, ['26.3', 'latest'], name)
    }
  })
})

const { ProtoDef } = require('protodef')

const holder = function (buffer, offset, { baseName, otherwise }, root) {
  const id = this.read(buffer, offset, 'varint', root)
  if (id.value) return { value: { [baseName]: id.value - 1 }, size: id.size }
  const inline = this.read(buffer, offset + id.size, otherwise.type, root)
  return { value: { [otherwise.name]: inline.value }, size: id.size + inline.size }
}
const unused = [() => { throw new Error('unexpected type') }, () => {}, () => 0]

const decoder = () => {
  const { types, play } = load('protocol')
  const proto = new ProtoDef(false)
  for (const [name, type] of Object.entries(types)) {
    if (type === 'native' && !proto.types[name]) proto.addType(name, unused)
  }
  proto.addType('registryEntryHolder', [holder, () => {}, () => 0])
  proto.addType('anonymousNbt', [() => ({ value: 'nbt', size: 1 }), () => {}, () => 1])
  proto.addTypes(types)
  proto.addTypes(play.toServer.types)
  return proto
}
const text = string => [string.length, ...Buffer.from(string)]
const float = number => [...new Uint8Array(new Float32Array([number]).buffer)].reverse()
const idOf = (type, name) => Number(Object.entries(mappingWith(load('protocol').types[type], name)).find(([, value]) => value === name)[0])
const decode = (type, bytes) => {
  const buffer = Buffer.from(bytes)
  const { value, size } = decoder().read(buffer, 0, type, {})
  assert.strictEqual(size, buffer.length)
  return value
}

describe('pc 26.3 wire format', () => {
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
