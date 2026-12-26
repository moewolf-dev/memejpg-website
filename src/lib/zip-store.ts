/**
 * Minimal store-only (method 0) ZIP writer. Image archives are already compressed
 * (JPEG/PNG/WebP), so deflate saves nothing. This replaces a ~30 kB general-purpose
 * archive library with the ~2 kB ZIP structure we actually need.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
})()

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let index = 0; index < data.length; index += 1) {
    crc = CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

export function zipStore(entries: Record<string, Uint8Array>, date = new Date()): Uint8Array {
  const encoder = new TextEncoder()
  const names = Object.keys(entries)
  const encoded = names.map((name) => encoder.encode(name))
  let localSize = 0
  let centralSize = 0
  for (let index = 0; index < names.length; index += 1) {
    localSize += 30 + encoded[index].length + entries[names[index]].length
    centralSize += 46 + encoded[index].length
  }
  const output = new Uint8Array(localSize + centralSize + 22)
  const view = new DataView(output.buffer)
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  const flags = 0x0800 // UTF-8 file names

  let localOffset = 0
  let centralOffset = localSize
  for (let index = 0; index < names.length; index += 1) {
    const name = encoded[index]
    const data = entries[names[index]]
    const crc = crc32(data)

    view.setUint32(localOffset, 0x04034b50, true)
    view.setUint16(localOffset + 4, 20, true)
    view.setUint16(localOffset + 6, flags, true)
    view.setUint16(localOffset + 8, 0, true)
    view.setUint16(localOffset + 10, time, true)
    view.setUint16(localOffset + 12, day, true)
    view.setUint32(localOffset + 14, crc, true)
    view.setUint32(localOffset + 18, data.length, true)
    view.setUint32(localOffset + 22, data.length, true)
    view.setUint16(localOffset + 26, name.length, true)
    view.setUint16(localOffset + 28, 0, true)
    output.set(name, localOffset + 30)
    output.set(data, localOffset + 30 + name.length)

    view.setUint32(centralOffset, 0x02014b50, true)
    view.setUint16(centralOffset + 4, 20, true)
    view.setUint16(centralOffset + 6, 20, true)
    view.setUint16(centralOffset + 8, flags, true)
    view.setUint16(centralOffset + 10, 0, true)
    view.setUint16(centralOffset + 12, time, true)
    view.setUint16(centralOffset + 14, day, true)
    view.setUint32(centralOffset + 16, crc, true)
    view.setUint32(centralOffset + 20, data.length, true)
    view.setUint32(centralOffset + 24, data.length, true)
    view.setUint16(centralOffset + 28, name.length, true)
    view.setUint16(centralOffset + 30, 0, true)
    view.setUint16(centralOffset + 32, 0, true)
    view.setUint16(centralOffset + 34, 0, true)
    view.setUint16(centralOffset + 36, 0, true)
    view.setUint32(centralOffset + 38, 0, true)
    view.setUint32(centralOffset + 42, localOffset, true)
    output.set(name, centralOffset + 46)

    localOffset += 30 + name.length + data.length
    centralOffset += 46 + name.length
  }

  view.setUint32(centralOffset, 0x06054b50, true)
  view.setUint16(centralOffset + 4, 0, true)
  view.setUint16(centralOffset + 6, 0, true)
  view.setUint16(centralOffset + 8, names.length, true)
  view.setUint16(centralOffset + 10, names.length, true)
  view.setUint32(centralOffset + 12, centralSize, true)
  view.setUint32(centralOffset + 16, localSize, true)
  view.setUint16(centralOffset + 20, 0, true)
  return output
}
