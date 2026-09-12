// Builds the site, assembles ./deploy (the exact tree the cPanel Node.js app
// root should contain) and packs it into deploy.zip ready to upload. Run
// locally (`npm run deploy:build`); the shared host does not have the RAM to
// run `next build` itself.
//
// Before extracting the zip into the app root, delete the `node_modules`
// symlink cPanel creates there: it points into the Node virtualenv, so
// extracting over it writes the bundle into the wrong place.
//
// `.htaccess` bukan urusan app root, walau catatan di sini pernah menyuruh
// membiarkannya. Pada aplikasi Node cPanel berkas itu duduk di DOCUMENT ROOT
// domainnya, dan di sanalah cPanel menulis `SetEnv` yang jadi satu-satunya
// jalan env var sampai ke proses Node (lihat blok CRON_SECRET di .env.example).
// App root produksi memang tidak memuatnya, dan bundel ini juga tidak, jadi
// rsync di deploy.yml yang memakai `--delete` akan menghapusnya kalau suatu
// saat ada yang menaruhnya di sana. Kalau nanti benar-benar dibutuhkan di app
// root, tambahkan `--exclude='.htaccess'` di workflow itu juga.

import { execSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'deploy')
const standaloneRoot = join(root, '.next', 'standalone')

// The standalone tree mirrors the workspace layout, so `server.js` sits at its
// root for a single-package repo but nests one level deeper in a monorepo.
// Find it rather than assuming.
function findServerDir(dir, depth = 0) {
  if (existsSync(join(dir, 'server.js'))) return dir
  if (depth >= 3) return null
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules') continue
    const child = join(dir, entry)
    if (!statSync(child).isDirectory()) continue
    const found = findServerDir(child, depth + 1)
    if (found) return found
  }
  return null
}

function step(label, fn) {
  process.stdout.write(`-> ${label}\n`)
  fn()
}

// --skip-build reuses the existing .next/standalone output. Handy when only
// the packaging step is being iterated on; never use it to ship.
if (process.argv.includes('--skip-build')) {
  console.log('-> next build (SKIPPED: reusing existing .next/standalone)')
} else {
  // Before the build, not after: the loader imports the manifest this writes,
  // so a stale manifest would be baked into the bundle.
  step('generate image variants', () => {
    execSync('node scripts/generate-image-variants.mjs', { cwd: root, stdio: 'inherit' })
  })
  step('next build', () => {
    execSync('npx next build', { cwd: root, stdio: 'inherit' })
  })
}

const serverDir = findServerDir(standaloneRoot)
if (!serverDir) {
  console.error(
    "Could not find server.js under .next/standalone. Is output: 'standalone' still set in next.config.ts?"
  )
  process.exit(1)
}
if (serverDir !== standaloneRoot) {
  console.log(`  (standalone nested at ${relative(root, serverDir)})`)
}

step('reset ./deploy', () => {
  // On Windows a smoke-test server left running from an earlier run keeps a
  // handle on these files, so give the delete a few chances before failing.
  rmSync(outDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  mkdirSync(outDir, { recursive: true })
})

// The standalone bundle carries server.js plus the traced node_modules.
//
// pnpm makes this delicate. Its node_modules is a tree of symlinks into a
// local .pnpm store, and the tracer copies those links verbatim, pointing at
// absolute paths on THIS machine. Copied as-is they dangle on the server and
// the app dies with MODULE_NOT_FOUND. So: dereference every link into a real
// file, and drop the .pnpm store itself, since the tracer already hoists each
// runtime package to the top level where Node will find it.
const bundleCopyOpts = {
  recursive: true,
  dereference: true,
  filter: (src) => !src.split(/[\\/]/).includes('.pnpm'),
}

// Copying a single package OUT of the store is the one case where that filter
// must not apply: the package's own path contains .pnpm, so it would reject
// every file and silently produce an empty directory.
const packageCopyOpts = { recursive: true, dereference: true }

// Copy a package into the bundle and refuse to believe it worked without
// checking. An empty copy is worse than a failed one: it looks fixed.
function installPackage(name, real, dest) {
  cpSync(real, dest, packageCopyOpts)
  const n = countPackageFiles(dest)
  if (n === 0) {
    throw new Error(`copied ${name} from ${real} but the destination is empty`)
  }
  return n
}

step('copy standalone bundle (dereferencing pnpm links)', () => {
  cpSync(serverDir, outDir, bundleCopyOpts)
  // A monorepo-shaped bundle keeps shared node_modules at the tree root.
  const sharedModules = join(standaloneRoot, 'node_modules')
  if (serverDir !== standaloneRoot && existsSync(sharedModules)) {
    cpSync(sharedModules, join(outDir, 'node_modules'), bundleCopyOpts)
  }
})

// Packages that Next pulls in through its runtime require-hook rather than a
// static import get traced down to a bare package.json: the code never comes
// along. Rather than name them one by one, find every package in the bundle
// that has nothing but a package.json and refill it from the real tree.
function findRealPackage(name) {
  const direct = join(root, 'node_modules', name)
  if (existsSync(join(direct, 'package.json'))) return direct

  // pnpm keeps non-hoisted packages in its virtual store.
  const store = join(root, 'node_modules', '.pnpm')
  if (!existsSync(store)) return null
  for (const entry of readdirSync(store)) {
    const candidate = join(store, entry, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return candidate
  }
  return null
}

function countPackageFiles(dir) {
  let n = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countPackageFiles(join(dir, entry.name)) : 1
  }
  return n
}

// `next` is excluded on purpose: the tracer trims it deliberately, and it is
// the one package big enough that shipping it whole would defeat standalone.
function findIncomplete(dir, prefix = '') {
  const found = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const child = join(dir, entry.name)
    if (entry.name.startsWith('@')) {
      found.push(...findIncomplete(child, `${entry.name}/`))
      continue
    }
    const name = `${prefix}${entry.name}`
    if (name === 'next') continue

    const real = findRealPackage(name)
    if (!real) continue
    const have = countPackageFiles(child)
    const want = countPackageFiles(real)
    if (have < want) found.push({ name, dest: child, have, want, real })
  }
  return found
}

// Tracing a package is all-or-nothing in theory and partial in practice. Next
// resolves some packages lazily through its require-hook, so the tracer sees
// no static reference and copies a fraction of them, and how much varies by
// platform, which is how a bundle that booted on Windows died on Linux
// looking for @swc/helpers/_/. Comparing file counts against the real package
// catches partial copies, not just the empty ones an earlier version looked
// for.
step('complete partially-traced packages', () => {
  const incomplete = findIncomplete(join(outDir, 'node_modules'))
  if (incomplete.length === 0) {
    console.log('  none')
    return
  }
  for (const { name, dest, have, want, real } of incomplete) {
    installPackage(name, real, dest)
    console.log(`  ${name} (${have} -> ${want} files)`)
  }
})

// Client JS/CSS and /public are deliberately excluded from the standalone
// bundle: Next assumes a CDN serves them. Self-hosted, we serve them
// ourselves, so they have to be copied in alongside.
step('copy .next/static', () => {
  cpSync(join(root, '.next', 'static'), join(outDir, '.next', 'static'), { recursive: true })
})

step('copy public', () => {
  cpSync(join(root, 'public'), join(outDir, 'public'), { recursive: true })
})

function countFiles(dir) {
  let files = 0
  let bytes = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const child = join(dir, entry.name)
    if (entry.isDirectory()) {
      const sub = countFiles(child)
      files += sub.files
      bytes += sub.bytes
    } else {
      files++
      bytes += statSync(child).size
    }
  }
  return { files, bytes }
}

// NEXT_PUBLIC_* values are frozen into the output at build time, so a dev
// value in .env.local ships to production and no amount of fixing it in cPanel
// afterwards helps. Catch it here instead of in a customer's inbox.
//
// The sandbox marker matters most: a sandbox build still renders a working Snap
// popup, so the buyer sees a normal checkout and we see a normal order, but the
// payment never actually happens. Nothing downstream would flag it.
const FORBIDDEN_MARKERS = [
  {
    marker: 'localhost:3000',
    why: 'a NEXT_PUBLIC_* variable still holds a dev value',
  },
  {
    marker: 'app.sandbox.midtrans.com',
    why: 'NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION is not "true": checkout would run against the Midtrans sandbox and collect no real money',
  },
]

step('check for dev/sandbox values baked into the bundle', () => {
  const offenders = []
  const scan = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = join(dir, entry.name)
      if (entry.isDirectory()) {
        scan(child)
      } else if (/\.(js|json|html|txt|rsc)$/.test(entry.name)) {
        const text = readFileSync(child, 'utf8')
        for (const { marker, why } of FORBIDDEN_MARKERS) {
          if (text.includes(marker)) offenders.push({ file: relative(outDir, child), marker, why })
        }
      }
    }
  }
  scan(join(outDir, '.next'))

  if (offenders.length > 0) {
    const byMarker = new Map()
    for (const o of offenders) {
      if (!byMarker.has(o.marker)) byMarker.set(o.marker, { why: o.why, files: [] })
      byMarker.get(o.marker).files.push(o.file)
    }
    const report = [...byMarker].map(
      ([marker, { why, files }]) =>
        `\n  Found "${marker}" baked into ${files.length} file(s), e.g.:\n` +
        files.slice(0, 3).map((f) => `    ${f}`).join('\n') +
        `\n  Cause: ${why}.`
    )
    console.error(
      report.join('\n') +
        `\n\n  Set the production values in .env.production.local (it outranks` +
        `\n  .env.local) and rebuild.\n`
    )
    process.exit(1)
  }
  console.log('  clean')
})

// Boot the bundle before it ships. File tracing under pnpm has silently
// dropped runtime-only packages before (@swc/helpers), and the failure only
// shows up as a MODULE_NOT_FOUND on the server, after the upload.
async function bootAndFetch(dir) {
  const port = 3987
  const server = spawn(process.execPath, ['server.js'], {
    cwd: dir,
    env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
  })

  let log = ''
  server.stdout.on('data', (d) => (log += d))
  server.stderr.on('data', (d) => (log += d))

  const deadline = Date.now() + 60_000
  try {
    while (Date.now() < deadline) {
      if (server.exitCode !== null) {
        throw new Error(`server exited early (code ${server.exitCode}):\n${log}`)
      }
      try {
        const res = await fetch(`http://127.0.0.1:${port}/`)
        if (!res.ok) throw new Error(`GET / returned ${res.status}:\n${log}`)
        return
      } catch (err) {
        if (err.message.startsWith('GET /')) throw err
        await new Promise((r) => setTimeout(r, 1000))
      }
    }
    throw new Error(`server did not respond within 60s:\n${log}`)
  } finally {
    // Wait for the process to actually die: on Windows a lingering handle
    // makes the next run's rm of ./deploy fail with EPERM.
    const exited = new Promise((r) => server.once('exit', r))
    server.kill()
    await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))])
  }
}

// Which packages the tracer drops varies by platform: on Windows @swc/helpers
// arrived as a stub, on Linux it was absent entirely, so a check that only
// inspects what is already in the bundle cannot see it. Rather than keep
// guessing which package goes missing next, let the boot failure name it.
// Node says exactly what it could not resolve, so add that package and retry.
function packageNameFrom(specifier) {
  if (specifier.startsWith('.') || specifier.startsWith('/')) return null
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

// The test has to run OUTSIDE this project. Node resolves modules by walking
// up the directory tree, so a ./deploy that sits inside the repo can quietly
// satisfy its imports from the project's own node_modules: packages missing
// from the bundle still resolve, the server boots, and the gate passes a
// bundle that cannot survive on a server. Verified: deleting @next/env from
// ./deploy changed nothing until the copy was moved out of the tree.
async function smokeTest() {
  const added = new Set()
  const isolated = mkdtempSync(join(tmpdir(), 'sdbi-smoke-'))

  try {
    cpSync(outDir, isolated, { recursive: true })

    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        await bootAndFetch(isolated)
        return [...added]
      } catch (err) {
        const match = /Cannot find module '([^']+)'/.exec(err.message)
        const name = match && packageNameFrom(match[1])
        if (!name) throw err

        if (added.has(name)) {
          throw new Error(`${name} was added but the bundle still cannot load it.\n\n${err.message}`)
        }
        const real = findRealPackage(name)
        if (!real) {
          throw new Error(`the bundle needs ${name}, which is not in node_modules.\n\n${err.message}`)
        }

        // Into both copies: the isolated one so the retry sees it, ./deploy so
        // the fix is in what actually ships.
        const n = installPackage(name, real, join(isolated, 'node_modules', name))
        installPackage(name, real, join(outDir, 'node_modules', name))
        added.add(name)
        console.log(`  added ${name} (${n} files): required at boot but missing from the trace`)
      }
    }
    throw new Error('still missing modules after 8 rounds; giving up')
  } finally {
    rmSync(isolated, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  }
}

step('smoke-test ./deploy/server.js', () => {})
try {
  const added = await smokeTest()
  console.log(
    added.length > 0
      ? `  bundle boots and serves / (after adding ${added.length} package(s))`
      : '  bundle boots and serves /'
  )
} catch (err) {
  console.error(`\nSmoke test FAILED. Do not upload this build.\n\n${err.message}`)
  process.exit(1)
}

// Zip it here rather than leaving it to the user. Windows' built-in zip (and
// PowerShell's Compress-Archive on 5.1) writes backslash path separators,
// which violates the ZIP spec: Linux extractors then produce ~10k files with
// literal backslashes in their names instead of a directory tree. bsdtar
// writes conformant forward slashes, so shell out to it explicitly.
// CI deploys ./deploy over rsync and never needs the archive, so --no-zip
// skips this. That also keeps CI away from a trap: GNU tar (what Linux
// runners have) cannot write zips and would silently emit a tar named .zip.
// node_modules (194 MB) and public (38 MB) dominate the archive, but they only
// change when a dependency or an image does: for an ordinary code change the
// server re-reads neither. `--app-only` packs just the build output, which is
// roughly a fifth of the upload over a cPanel File Manager form.
//
// Extracting it over the app root is safe: it overwrites the same paths the
// full zip would, and Next's chunk filenames are content-hashed, so leftovers
// from the previous build are inert (the full zip leaves those behind too).
const appOnly = process.argv.includes('--app-only')
const APP_ONLY_ENTRIES = ['.next', 'server.js', 'package.json']

if (process.argv.includes('--no-zip')) {
  console.log('-> zip -> deploy.zip (SKIPPED: --no-zip)')
} else {
  const zipName = appOnly ? 'deploy-app.zip' : 'deploy.zip'
  const zipPath = join(root, zipName)
  step(`zip -> ${zipName}`, () => {
    rmSync(zipPath, { force: true })
    // On Windows, PATH may resolve `tar` to Git's GNU tar, which has the same
    // limitation, so name the built-in bsdtar explicitly.
    const tarBin =
      process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar'
    const entries = appOnly
      ? APP_ONLY_ENTRIES.map((e) => `"${e}"`).join(' ')
      : '.'
    execSync(
      `"${tarBin}" -a -c -f "${zipPath}" --options "zip:compression=deflate" -C "${outDir}" ${entries}`,
      { stdio: 'inherit' }
    )
    console.log(`  ${(statSync(zipPath).size / 1024 / 1024).toFixed(0)} MB`)
  })
}

const { files, bytes } = countFiles(outDir)
console.log(
  `\n./deploy ready: ${files.toLocaleString()} files, ${(bytes / 1024 / 1024).toFixed(0)} MB` +
    (process.argv.includes('--no-zip')
      ? ''
      : appOnly
        ? `\nUpload deploy-app.zip and extract it into the cPanel app root.` +
          `\nDependencies and public/ are NOT included, rerun without --app-only` +
          `\nwhenever package.json or anything in public/ changed.`
        : `\nUpload deploy.zip and extract it into the cPanel app root.`)
)
