import fs from 'node:fs'
import path from 'node:path'

const GLB_MAGIC = 0x46546c67
const JSON_CHUNK = 0x4e4f534a
const BIN_CHUNK = 0x004e4942
const COMPONENT_BYTES = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }
const COMPONENT_READERS = {
  5121: (buffer, offset) => buffer.readUInt8(offset),
  5123: (buffer, offset) => buffer.readUInt16LE(offset),
  5125: (buffer, offset) => buffer.readUInt32LE(offset),
  5126: (buffer, offset) => buffer.readFloatLE(offset),
}

const sourcePath = path.resolve('model-sources/tea_tree_modle.glb')
const outputPath = path.resolve(process.argv[3] || 'public/assets/tea-tree-single.glb')
const resolution = Math.max(24, Number(process.argv[2]) || 36)

function parseGlb(filePath) {
  const file = fs.readFileSync(filePath)
  if (file.readUInt32LE(0) !== GLB_MAGIC) throw new Error('Invalid GLB header')

  let json
  let binary
  let offset = 12
  while (offset < file.length) {
    const length = file.readUInt32LE(offset)
    const type = file.readUInt32LE(offset + 4)
    const content = file.subarray(offset + 8, offset + 8 + length)
    if (type === JSON_CHUNK) json = JSON.parse(content.toString('utf8'))
    if (type === BIN_CHUNK) binary = content
    offset += 8 + length
  }
  if (!json || !binary) throw new Error('GLB is missing JSON or BIN data')
  return { json, binary }
}

function createAccessorReader(document, binary, accessorIndex) {
  const accessor = document.accessors[accessorIndex]
  const view = document.bufferViews[accessor.bufferView]
  const componentBytes = COMPONENT_BYTES[accessor.componentType]
  const readComponent = COMPONENT_READERS[accessor.componentType]
  const componentCount = accessor.type === 'VEC3' ? 3 : 1
  const stride = view.byteStride || componentBytes * componentCount
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0)

  return {
    count: accessor.count,
    read(index, component = 0) {
      return readComponent(binary, start + index * stride + component * componentBytes)
    },
  }
}

function padBuffer(buffer, fill = 0) {
  const padding = (4 - (buffer.length % 4)) % 4
  if (!padding) return buffer
  return Buffer.concat([buffer, Buffer.alloc(padding, fill)])
}

function makeGlb(positions, normals, indices, bounds) {
  const positionBuffer = Buffer.from(positions.buffer)
  const normalBuffer = Buffer.from(normals.buffer)
  const indexBuffer = Buffer.from(indices.buffer)
  const binary = padBuffer(Buffer.concat([positionBuffer, normalBuffer, indexBuffer]))
  const normalOffset = positionBuffer.length
  const indexOffset = normalOffset + normalBuffer.length

  const document = {
    asset: { version: '2.0', generator: 'tea-tree spatial cluster builder' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'TeaTreeSingle', mesh: 0 }],
    meshes: [{
      name: 'TeaTreeSingle',
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }],
    }],
    materials: [{
      name: 'TeaLeaves',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.19, 0.43, 0.25, 1],
        metallicFactor: 0,
        roughnessFactor: 0.9,
      },
    }],
    buffers: [{ byteLength: binary.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positionBuffer.length, target: 34962 },
      { buffer: 0, byteOffset: normalOffset, byteLength: normalBuffer.length, target: 34962 },
      { buffer: 0, byteOffset: indexOffset, byteLength: indexBuffer.length, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: positions.length / 3, type: 'VEC3', min: bounds.min, max: bounds.max },
      { bufferView: 1, componentType: 5126, count: normals.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5125, count: indices.length, type: 'SCALAR' },
    ],
  }

  const json = padBuffer(Buffer.from(JSON.stringify(document)), 0x20)
  const output = Buffer.alloc(12 + 8 + json.length + 8 + binary.length)
  output.writeUInt32LE(GLB_MAGIC, 0)
  output.writeUInt32LE(2, 4)
  output.writeUInt32LE(output.length, 8)
  output.writeUInt32LE(json.length, 12)
  output.writeUInt32LE(JSON_CHUNK, 16)
  json.copy(output, 20)
  const binaryHeader = 20 + json.length
  output.writeUInt32LE(binary.length, binaryHeader)
  output.writeUInt32LE(BIN_CHUNK, binaryHeader + 4)
  binary.copy(output, binaryHeader + 8)
  return output
}

const { json: document, binary } = parseGlb(sourcePath)
const primitives = document.meshes.flatMap((mesh) => mesh.primitives)
const positionAccessors = primitives.map((primitive) => document.accessors[primitive.attributes.POSITION])
const sourceMin = [0, 1, 2].map((axis) => Math.min(...positionAccessors.map((accessor) => accessor.min[axis])))
const sourceMax = [0, 1, 2].map((axis) => Math.max(...positionAccessors.map((accessor) => accessor.max[axis])))
const extent = sourceMax.map((value, axis) => value - sourceMin[axis])
const cellSize = Math.max(...extent) / resolution
const gridSize = extent.map((value) => Math.ceil(value / cellSize) + 1)
const clusters = new Map()
const sumX = []
const sumY = []
const sumZ = []
const sampleCount = []
const remaps = []

for (const primitive of primitives) {
  const positions = createAccessorReader(document, binary, primitive.attributes.POSITION)
  const remap = new Uint32Array(positions.count)
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.read(index, 0)
    const y = positions.read(index, 1)
    const z = positions.read(index, 2)
    const gridX = Math.floor((x - sourceMin[0]) / cellSize)
    const gridY = Math.floor((y - sourceMin[1]) / cellSize)
    const gridZ = Math.floor((z - sourceMin[2]) / cellSize)
    const key = gridX + gridY * gridSize[0] + gridZ * gridSize[0] * gridSize[1]
    let clusterIndex = clusters.get(key)
    if (clusterIndex === undefined) {
      clusterIndex = clusters.size
      clusters.set(key, clusterIndex)
      sumX.push(0)
      sumY.push(0)
      sumZ.push(0)
      sampleCount.push(0)
    }
    sumX[clusterIndex] += x
    sumY[clusterIndex] += y
    sumZ[clusterIndex] += z
    sampleCount[clusterIndex] += 1
    remap[index] = clusterIndex
  }
  remaps.push(remap)
}

const positions = new Float32Array(clusters.size * 3)
const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
for (let index = 0; index < clusters.size; index += 1) {
  const values = [sumX[index], sumY[index], sumZ[index]].map((sum) => sum / sampleCount[index])
  values.forEach((value, axis) => {
    positions[index * 3 + axis] = value
    bounds.min[axis] = Math.min(bounds.min[axis], value)
    bounds.max[axis] = Math.max(bounds.max[axis], value)
  })
}

const triangleKeys = new Set()
const triangleIndices = []
const keyBase = clusters.size
primitives.forEach((primitive, primitiveIndex) => {
  const remap = remaps[primitiveIndex]
  const indices = primitive.indices === undefined
    ? null
    : createAccessorReader(document, binary, primitive.indices)
  const indexCount = indices?.count || remap.length
  for (let offset = 0; offset + 2 < indexCount; offset += 3) {
    const a = remap[indices ? indices.read(offset) : offset]
    const b = remap[indices ? indices.read(offset + 1) : offset + 1]
    const c = remap[indices ? indices.read(offset + 2) : offset + 2]
    if (a === b || b === c || a === c) continue
    const sorted = [a, b, c].sort((left, right) => left - right)
    const key = sorted[0] + sorted[1] * keyBase + sorted[2] * keyBase * keyBase
    if (triangleKeys.has(key)) continue
    triangleKeys.add(key)
    triangleIndices.push(a, b, c)
  }
})

const normals = new Float32Array(positions.length)
for (let offset = 0; offset < triangleIndices.length; offset += 3) {
  const a = triangleIndices[offset] * 3
  const b = triangleIndices[offset + 1] * 3
  const c = triangleIndices[offset + 2] * 3
  const abX = positions[b] - positions[a]
  const abY = positions[b + 1] - positions[a + 1]
  const abZ = positions[b + 2] - positions[a + 2]
  const acX = positions[c] - positions[a]
  const acY = positions[c + 1] - positions[a + 1]
  const acZ = positions[c + 2] - positions[a + 2]
  const normalX = abY * acZ - abZ * acY
  const normalY = abZ * acX - abX * acZ
  const normalZ = abX * acY - abY * acX
  for (const vertex of [a, b, c]) {
    normals[vertex] += normalX
    normals[vertex + 1] += normalY
    normals[vertex + 2] += normalZ
  }
}

for (let offset = 0; offset < normals.length; offset += 3) {
  const length = Math.hypot(normals[offset], normals[offset + 1], normals[offset + 2]) || 1
  normals[offset] /= length
  normals[offset + 1] /= length
  normals[offset + 2] /= length
}

const indices = Uint32Array.from(triangleIndices)
const output = makeGlb(positions, normals, indices, bounds)
fs.mkdirSync(path.dirname(outputPath), { recursive: true })
fs.writeFileSync(outputPath, output)
console.log(`Tea tree model: ${positions.length / 3} vertices, ${indices.length / 3} triangles, ${output.length} bytes`)
