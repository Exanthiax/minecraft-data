/* eslint-env mocha */
const assert = require('assert')

for (const version of ['26.2', '26.3', '26.4', '26.4.1']) {
  const { decode, idOf, text, float } = require('./util/wire')(version)
  const read = (name, bytes) => decode('SlotComponent', [idOf('SlotComponentType', name), ...bytes]).data

  describe('pc ' + version + ' item components', () => {
    const cases = {
      damage_type: [[3], 3],
      damage_resistant: [[0, ...text('a:b')], { name: 'a:b' }],
      instrument: [[4], { instrumentId: 3 }],
      provides_trim_material: [[4], { materialId: 3 }],
      jukebox_playable: [[4], { songId: 3 }],
      provides_banner_patterns: [[3, 7, 8], { ids: [7, 8] }],
      bees: [[1, 5, 0, 20, 40], { bees: [{ entityType: 5, nbtData: 'nbt', ticksInHive: 20, minTicksInHive: 40 }] }],
      'chicken/variant': [[0], 0],
      'chicken/sound_variant': [[2], 2],
      'zombie_nautilus/variant': [[1], 1]
    }
    for (const [name, [bytes, expected]] of Object.entries(cases)) {
      it('reads ' + name, () => assert.deepStrictEqual(read(name, bytes), expected))
    }
    it('reads the bypass tag of blocks_attacks', () => {
      const data = read('blocks_attacks', [...float(0), ...float(1), 0, ...float(1), ...float(0), ...float(1), 1, 0, ...text('a:b'), 0, 0])
      assert.deepStrictEqual(data.bypassedBy, { name: 'a:b' })
    })
  })
}
