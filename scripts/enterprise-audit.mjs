import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoots = ['src', 'backend', 'shared', 'scripts', 'e2e']
const ignoredDirectories = new Set(['node_modules', 'dist', 'test-results', 'playwright-report'])
const sourceExtensions = new Set(['.js', '.mjs', '.ts', '.vue'])
const errors = []
const warnings = []

const walk = (directory) => {
  if (!fs.existsSync(directory)) return []
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (ignoredDirectories.has(entry.name)) return []
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(target) : [target]
  })
}

const projectFiles = sourceRoots.flatMap((directory) => walk(path.join(root, directory)))
const sourceFiles = projectFiles.filter((file) => sourceExtensions.has(path.extname(file)))

const resolveLocalImport = (sourceFile, specifier) => {
  const target = specifier.startsWith('@/')
    ? path.join(root, 'src', specifier.slice(2))
    : path.resolve(path.dirname(sourceFile), specifier)
  const candidates = [
    target,
    ...['.js', '.mjs', '.ts', '.vue', '.json'].map((extension) => `${target}${extension}`),
    ...['index.js', 'index.mjs', 'index.ts', 'index.vue'].map((file) => path.join(target, file)),
  ]
  return candidates.some((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
}

for (const file of sourceFiles) {
  const content = fs.readFileSync(file, 'utf8')
  const importPattern = /(?:\bfrom\s*|\bimport\s*\()\s*['"]([^'"]+)['"]/g
  let match
  while ((match = importPattern.exec(content)) !== null) {
    const specifier = match[1]
    if (!specifier.startsWith('.') && !specifier.startsWith('@/')) continue
    if (!resolveLocalImport(file, specifier)) {
      errors.push(`Missing local import: ${path.relative(root, file)} -> ${specifier}`)
    }
  }

  const lines = content.split(/\r?\n/).length
  if (lines > 1200) {
    warnings.push(`Large source file (${lines} lines): ${path.relative(root, file)}`)
  }
}

const jsonFiles = [
  'package.json',
  'package-lock.json',
  'backend/package.json',
  'backend/package-lock.json',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'tsconfig.vitest.json',
]
for (const file of jsonFiles) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
  } catch (error) {
    errors.push(`Invalid JSON: ${file} (${error.message})`)
  }
}

for (const [manifestFile, lockFile] of [
  ['package.json', 'package-lock.json'],
  ['backend/package.json', 'backend/package-lock.json'],
]) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestFile), 'utf8'))
  const lockRoot = JSON.parse(fs.readFileSync(path.join(root, lockFile), 'utf8')).packages?.[''] || {}
  for (const field of ['dependencies', 'devDependencies', 'engines']) {
    if (JSON.stringify(manifest[field] || {}) !== JSON.stringify(lockRoot[field] || {})) {
      errors.push(`${manifestFile} ${field} does not match ${lockFile}`)
    }
  }
}

const migrationDirectory = path.join(root, 'backend', 'migrations')
const migrations = fs.readdirSync(migrationDirectory)
  .filter((file) => file.endsWith('.sql'))
  .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
const migrationNumbers = migrations.map((file) => Number(file.match(/^(\d+)[-_]/)?.[1]))
for (let index = 0; index < migrationNumbers.length; index += 1) {
  if (migrationNumbers[index] !== index + 1) {
    errors.push(`Migration sequence is not continuous at ${migrations[index]}`)
  }
}

for (const envFile of ['.env.example', 'backend/.env.example']) {
  const keys = fs.readFileSync(path.join(root, envFile), 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => line.slice(0, line.indexOf('=')))
  const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index)
  if (duplicates.length > 0) {
    errors.push(`Duplicate environment keys in ${envFile}: ${[...new Set(duplicates)].join(', ')}`)
  }
}

const routerSource = fs.readFileSync(path.join(root, 'src', 'router', 'index.js'), 'utf8')
const routePaths = [...routerSource.matchAll(/\bpath:\s*['"]([^'"]+)['"]/g)].map((match) => match[1])
const duplicateRoutes = routePaths.filter((route, index) => routePaths.indexOf(route) !== index)
if (duplicateRoutes.length > 0) {
  errors.push(`Duplicate route paths: ${[...new Set(duplicateRoutes)].join(', ')}`)
}

const unitTests = sourceFiles.filter((file) => (
  /\.(?:spec|test)\.(?:js|ts)$/.test(file) && !file.includes(`${path.sep}e2e${path.sep}`)
)).length
const e2eTests = projectFiles.filter((file) => file.endsWith('.spec.ts') && file.includes(`${path.sep}e2e${path.sep}`)).length

warnings.forEach((warning) => console.warn(`WARN ${warning}`))
errors.forEach((error) => console.error(`ERROR ${error}`))
console.log(`Audited ${sourceFiles.length} source files, ${migrations.length} migrations, ${unitTests} unit test files, ${e2eTests} E2E files.`)

if (errors.length > 0) process.exitCode = 1
