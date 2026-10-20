// Build situs, rakit ./deploy (isi persis app root Node.js cPanel), lalu bungkus jadi
// deploy.zip. Dijalankan di CI (`--no-zip`) atau di laptop (`pnpm deploy:build`); hosting
// tidak punya RAM untuk `next build` sendiri.
//
// Sebelum mengekstrak zip ke app root, hapus symlink `node_modules` buatan cPanel di sana:
// ia menunjuk ke virtualenv Node, jadi ekstrak di atasnya menaruh bundel di tempat yang salah.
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

// Pohon standalone mengikuti tata letak workspace: `server.js` di akar untuk repo satu
// paket, satu tingkat lebih dalam di monorepo. Dicari, bukan diasumsikan.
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

// --skip-build memakai ulang .next/standalone yang ada. Untuk mencoba langkah pembungkusan
// saja; jangan dipakai untuk rilis.
if (process.argv.includes('--skip-build')) {
  console.log('-> next build (SKIPPED: reusing existing .next/standalone)')
} else {
  // Sebelum build: loader gambar mengimpor manifest ini, jadi manifest basi ikut terbawa.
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
  // Di Windows server uji dari run sebelumnya bisa masih memegang berkas ini, jadi
  // penghapusan dicoba beberapa kali.
  rmSync(outDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  mkdirSync(outDir, { recursive: true })
})

// Bundel standalone berisi server.js plus node_modules hasil tracing.
//
// pnpm membuatnya rumit: node_modules-nya symlink ke store .pnpm lokal, dan tracer
// menyalinnya apa adanya (menunjuk path absolut di mesin INI). Di server tautannya putus
// dan app mati dengan MODULE_NOT_FOUND. Jadi setiap tautan diganti berkas asli, dan store
// .pnpm dibuang karena tracer sudah mengangkat tiap paket runtime ke tingkat atas.
const bundleCopyOpts = {
  recursive: true,
  dereference: true,
  filter: (src) => !src.split(/[\\/]/).includes('.pnpm'),
}

// Menyalin satu paket KELUAR dari store tidak boleh memakai filter itu: path paketnya
// sendiri memuat .pnpm, jadi semua berkas tertolak dan hasilnya folder kosong.
const packageCopyOpts = { recursive: true, dereference: true }

// Salin paket ke bundel lalu periksa hasilnya. Salinan kosong lebih buruk dari gagal:
// kelihatannya beres.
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
  // Bundel berbentuk monorepo menaruh node_modules bersama di akar pohon.
  const sharedModules = join(standaloneRoot, 'node_modules')
  if (serverDir !== standaloneRoot && existsSync(sharedModules)) {
    cpSync(sharedModules, join(outDir, 'node_modules'), bundleCopyOpts)
  }
})

// Paket yang dimuat Next lewat require-hook (bukan impor statis) cuma tersalin
// package.json-nya. Daripada disebut satu per satu, setiap paket di bundel yang isinya
// hanya package.json diisi ulang dari pohon aslinya.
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

// `next` sengaja dikecualikan: tracer memangkasnya dengan sengaja, dan mengirimnya utuh
// menggagalkan tujuan standalone.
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

// Tracing bisa menyalin paket sebagian: Next memuat sebagian paket secara malas lewat
// require-hook, dan berapa yang tersalin beda per platform (bundel yang jalan di Windows
// mati di Linux mencari @swc/helpers/_/). Jumlah berkas dibandingkan dengan paket aslinya
// supaya salinan sebagian ikut tertangkap.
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

// JS/CSS klien dan /public tidak masuk bundel standalone (Next menganggap CDN yang
// menyajikannya). Di hosting sendiri kita yang menyajikan, jadi disalin ke sini.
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

// NEXT_PUBLIC_* dibekukan saat build, jadi nilai dev di .env.local ikut ke produksi dan
// tidak bisa dibetulkan dari cPanel sesudahnya. Ditangkap di sini.
//
// Penanda sandbox paling penting: build sandbox tetap menampilkan Snap yang berfungsi, jadi
// pembeli melihat checkout normal dan kita melihat order normal, tapi pembayarannya tidak
// pernah terjadi.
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

// Bundel dijalankan dulu sebelum dikirim. Tracing di bawah pnpm pernah diam-diam membuang
// paket runtime (@swc/helpers), dan kegagalannya baru muncul di server setelah diunggah.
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
    // Tunggu prosesnya benar-benar mati: di Windows pegangan yang tersisa membuat
    // penghapusan ./deploy berikutnya gagal EPERM.
    const exited = new Promise((r) => server.once('exit', r))
    server.kill()
    await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))])
  }
}

// Paket yang dibuang tracer beda per platform, jadi pemeriksaan isi bundel tidak cukup.
// Kegagalan saat dijalankan menyebut persis paket yang tidak ditemukan Node; paket itu
// ditambahkan lalu dicoba lagi.
function packageNameFrom(specifier) {
  if (specifier.startsWith('.') || specifier.startsWith('/')) return null
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

// Ujinya harus di LUAR proyek ini. Node mencari modul ke atas pohon folder, jadi ./deploy
// di dalam repo bisa memakai node_modules proyek: paket yang hilang dari bundel tetap
// ketemu, server jalan, dan bundel yang rusak lolos.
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

        // Ke kedua salinan: yang terisolasi supaya terlihat saat dicoba ulang, ./deploy
        // supaya ikut terkirim.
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

// Di-zip di sini dengan bsdtar. Zip bawaan Windows (dan Compress-Archive PowerShell 5.1)
// menulis pemisah path backslash, melanggar spesifikasi ZIP: di Linux hasilnya ~10 ribu
// berkas bernama dengan backslash, bukan pohon folder.
// CI mengirim ./deploy lewat rsync, jadi --no-zip melewati ini (GNU tar di runner Linux
// juga tidak bisa menulis zip dan akan diam-diam membuat tar bernama .zip).
// node_modules (194 MB) dan public (38 MB) paling besar tapi jarang berubah; `--app-only`
// hanya membungkus hasil build, kira-kira seperlima ukurannya. Aman diekstrak di atas app
// root: nama chunk Next memakai hash isi, jadi sisa build lama tidak berpengaruh.
const appOnly = process.argv.includes('--app-only')
const APP_ONLY_ENTRIES = ['.next', 'server.js', 'package.json']

if (process.argv.includes('--no-zip')) {
  console.log('-> zip -> deploy.zip (SKIPPED: --no-zip)')
} else {
  const zipName = appOnly ? 'deploy-app.zip' : 'deploy.zip'
  const zipPath = join(root, zipName)
  step(`zip -> ${zipName}`, () => {
    rmSync(zipPath, { force: true })
    // Di Windows `tar` di PATH bisa GNU tar milik Git (keterbatasan yang sama), jadi bsdtar
    // bawaan disebut langsung.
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
