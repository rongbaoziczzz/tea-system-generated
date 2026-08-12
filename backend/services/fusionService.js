import fs from 'fs/promises'
import path from 'path'
import { config } from '../config.js'
import { NotFoundError, RequestValidationError, ServiceUnavailableError } from '../errors.js'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp'])
const CSV_EXTENSIONS = new Set(['.csv'])
export const isPathInside = (parentPath, childPath) => {
  const relative = path.relative(parentPath, childPath)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

const fileTypeFromExt = (ext) => {
  if (IMAGE_EXTENSIONS.has(ext)) return 'image'
  if (CSV_EXTENSIONS.has(ext)) return 'csv'
  return 'other'
}

const toIso = (value) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export const resolveFusionDirectory = async (inputDir) => {
  const configuredDir = config.fusion.resultsDir
  if (!configuredDir) {
    throw new ServiceUnavailableError('Fusion results directory is not configured')
  }

  const configuredRoot = path.resolve(configuredDir)
  const rootStat = await fs.stat(configuredRoot).catch(() => null)
  if (!rootStat || !rootStat.isDirectory()) {
    throw new ServiceUnavailableError('Configured fusion results directory was not found')
  }

  const requestedDir = String(inputDir || '').trim()
  const absoluteDir = requestedDir
    ? path.isAbsolute(requestedDir)
      ? path.resolve(requestedDir)
      : path.resolve(configuredRoot, requestedDir)
    : configuredRoot
  const stat = await fs.stat(absoluteDir).catch(() => null)
  if (!stat || !stat.isDirectory()) {
    throw new NotFoundError('Fusion results directory was not found')
  }

  const [realRoot, realDirectory] = await Promise.all([fs.realpath(configuredRoot), fs.realpath(absoluteDir)])
  if (!isPathInside(realRoot, realDirectory)) {
    throw new RequestValidationError('Fusion directory is outside the configured results root')
  }

  return realDirectory
}

export const listFusionFiles = async (inputDir) => {
  const directory = await resolveFusionDirectory(inputDir)
  const dirents = await fs.readdir(directory, { withFileTypes: true })

  const files = await Promise.all(
    dirents
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const ext = path.extname(entry.name).toLowerCase()
        const fileType = fileTypeFromExt(ext)
        if (fileType === 'other') return null

        const absolutePath = path.join(directory, entry.name)
        const stat = await fs.stat(absolutePath)
        return {
          name: entry.name,
          fileType,
          extension: ext,
          sizeBytes: stat.size,
          sizeKb: Number((stat.size / 1024).toFixed(1)),
          modifiedAt: toIso(stat.mtime),
        }
      })
  )

  return {
    files: files
      .filter(Boolean)
      .sort((a, b) => new Date(b.modifiedAt || 0).getTime() - new Date(a.modifiedAt || 0).getTime()),
  }
}

export const resolveFusionFile = async ({ inputDir, fileName }) => {
  if (!fileName) {
    throw new RequestValidationError('Fusion file name is required')
  }

  const directory = await resolveFusionDirectory(inputDir)
  const safeName = path.basename(String(fileName))
  if (safeName !== fileName) {
    throw new RequestValidationError('Invalid fusion file name')
  }

  const absolutePath = path.join(directory, safeName)
  const stat = await fs.stat(absolutePath).catch(() => null)
  if (!stat || !stat.isFile()) {
    throw new NotFoundError(`Fusion file not found: ${safeName}`)
  }

  const ext = path.extname(safeName).toLowerCase()
  const fileType = fileTypeFromExt(ext)
  if (fileType === 'other') {
    throw new RequestValidationError('Unsupported fusion file type')
  }

  const realFilePath = await fs.realpath(absolutePath)
  if (!isPathInside(directory, realFilePath)) {
    throw new RequestValidationError('Fusion file is outside the selected results directory')
  }

  return {
    absolutePath: realFilePath,
    directory,
    fileName: safeName,
    fileType,
  }
}
