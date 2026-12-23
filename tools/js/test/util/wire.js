const assert = require('assert')
const { ProtoDef } = require('protodef')

const mappingWith = (node, name) => {
  if (Array.isArray(node) && node[0] === 'mapper' && Object.values(node[1].mappings).includes(name)) return node[1].mappings
  if (!node || typeof node !== 'object') return undefined
  for (const child of Object.values(node)) {
    const found = mappingWith(child, name)
    if (found) return found
  }
}
const holder = function (buffer, offset, { baseName, otherwise }, root) {
  const id = this.read(buffer, offset, 'varint', root)
  if (id.value) return { value: { [baseName]: id.value - 1 }, size: id.size }
  const inline = this.read(buffer, offset + id.size, otherwise.type, root)
  return { value: { [otherwise.name]: inline.value }, size: id.size + inline.size }
}
const holderSet = function (buffer, offset, { base, otherwise }, root) {
  const count = this.read(buffer, offset, 'varint', root)
  let size = count.size
  const next = type => {
    const { value, size: read } = this.read(buffer, offset + size, type, root)
    size += read
    return value
  }
  if (!count.value) return { value: { [base.name]: next(base.type) }, size }
  const ids = []
  for (let i = 1; i < count.value; i++) ids.push(next(otherwise.type))
  return { value: { [otherwise.name]: ids }, size }
}
const unused = [() => { throw new Error('unexpected type') }, () => {}, () => 0]

// Decodes hand written bytes. anonymousNbt reads one byte as 'nbt'.
module.exports = version => {
  const { types, play } = require(`../../../../data/pc/${version}/protocol.json`)
  const decoder = direction => {
    const proto = new ProtoDef(false)
    for (const [name, type] of Object.entries(types)) {
      if (type === 'native' && !proto.types[name]) proto.addType(name, unused)
    }
    proto.addType('registryEntryHolder', [holder, () => {}, () => 0])
    proto.addType('registryEntryHolderSet', [holderSet, () => {}, () => 0])
    proto.addType('anonymousNbt', [() => ({ value: 'nbt', size: 1 }), () => {}, () => 1])
    proto.addTypes(types)
    proto.addTypes(play[direction].types)
    return proto
  }
  return {
    decode: (type, bytes, direction = 'toServer') => {
      const buffer = Buffer.from(bytes)
      const { value, size } = decoder(direction).read(buffer, 0, type, {})
      assert.strictEqual(size, buffer.length)
      return value
    },
    idOf: (type, name) => Number(Object.entries(mappingWith(types[type], name)).find(([, value]) => value === name)[0]),
    text: string => [string.length, ...Buffer.from(string)],
    float: number => [...new Uint8Array(new Float32Array([number]).buffer)].reverse()
  }
}
module.exports.mappingWith = mappingWith
