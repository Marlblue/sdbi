// Pembaca teks draf artikel yang ditempel dari Google Docs ke Studio.
//
// Sengaja tanpa impor React/Sanity supaya bisa dites langsung dengan node --test.
// Format bagian SEO di draf tidak baku (label bisa "Supporting keyword" atau
// "Secondary Keyword (LSI)", SEO Title kadang berisi beberapa usulan plus komentar
// penulis), jadi pembaca ini mengenali variasi label yang umum dan melaporkan apa
// yang tidak ketemu atau meragukan, alih-alih diam-diam menebak.

export function pecahDaftar(teks: string, sudahAda: readonly string[] = []): string[] {
  const terlihat = new Set(sudahAda.map((s) => s.toLowerCase()))
  const hasil: string[] = []
  for (const mentah of teks.split(/[,;\n]/)) {
    // Draf sering berupa bullet atau daftar bernomor, dan item terakhir biasanya
    // ditutup titik; penanda itu ikut tersalin dan tidak boleh masuk ke tag.
    const item = mentah
      .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')
      .trim()
      .replace(/\.+$/, '')
      .trim()
    if (!item || terlihat.has(item.toLowerCase())) continue
    terlihat.add(item.toLowerCase())
    hasil.push(item)
  }
  return hasil
}

export type PasanganFaq = { question: string; answer: string }

export function pecahFaq(teks: string): PasanganFaq[] {
  const hasil: PasanganFaq[] = []
  for (const baris of teks.split('\n')) {
    const bersih = baris.replace(/^\s*(?:\d+[.)]|Q:|T:)\s*/i, '').trim()
    if (!bersih) continue
    if (bersih.endsWith('?')) {
      hasil.push({ question: bersih, answer: '' })
    } else if (hasil.length > 0) {
      // Jawaban bisa lebih dari satu baris; semua baris sampai pertanyaan
      // berikutnya dianggap satu jawaban.
      const terakhir = hasil[hasil.length - 1]
      const jawaban = bersih.replace(/^(?:A:|J:)\s*/i, '')
      terakhir.answer = terakhir.answer ? `${terakhir.answer}\n${jawaban}` : jawaban
    }
  }
  return hasil.filter((p) => p.answer)
}

type KunciTeks =
  | 'seoTitle'
  | 'metaDescription'
  | 'slug'
  | 'focusKeyword'
  | 'imageAlt'
  | 'ogTitle'
  | 'ogDescription'
  | 'twitterTitle'
  | 'twitterDescription'
type KunciBagian = KunciTeks | 'secondaryKeywords' | 'tags' | 'faq'

export const NAMA_BAGIAN: Record<KunciBagian, string> = {
  seoTitle: 'SEO Title',
  metaDescription: 'Meta Description',
  slug: 'Slug',
  focusKeyword: 'Focus Keyword',
  secondaryKeywords: 'Secondary Keywords',
  tags: 'Tags',
  imageAlt: 'Alt Text',
  ogTitle: 'OG Title',
  ogDescription: 'OG Description',
  twitterTitle: 'Twitter Title',
  twitterDescription: 'Twitter Description',
  faq: 'FAQ',
}

// "url" masuk ke slug karena draf lama menulis "Permalink / URL". Tambahkan variasi
// label baru di sini kalau penulis mulai memakai istilah lain.
const LABEL: [KunciBagian, string][] = [
  ['ogTitle', 'og\\s*title'],
  ['ogDescription', 'og\\s*desc(?:ription)?'],
  ['twitterTitle', 'twitter\\s*title'],
  ['twitterDescription', 'twitter\\s*desc(?:ription)?'],
  ['seoTitle', 'seo\\s*title|meta\\s*title|judul\\s*seo'],
  ['metaDescription', 'meta\\s*desc(?:ription)?|deskripsi\\s*meta'],
  ['slug', 'slug|permalink(?:\\s*/\\s*url)?|url'],
  ['focusKeyword', 'focus\\s*keywords?|main\\s*keywords?|keyword\\s*utama'],
  [
    'secondaryKeywords',
    '(?:secondary|supporting|semantic|related)\\s*keywords?|lsi(?:\\s*keywords?)?|keywords?\\s*pendukung',
  ],
  ['tags', 'tags?'],
  ['imageAlt', 'alt\\s*text|alt'],
]

// Label harus berdiri sendiri: diikuti titik dua atau akhir baris. Tanpa syarat
// ini, kalimat biasa seperti "Tagline produk ..." ikut dianggap label Tags.
const POLA_LABEL = LABEL.map(
  ([kunci, pola]) =>
    [kunci, new RegExp(`^\\s*(?:${pola})\\s*(?:\\([^)]*\\))?\\s*(?::\\s*(.*))?$`, 'i')] as const,
)
// Judul FAQ di draf biasanya kalimat bebas ("10 FAQ untuk SEO + AI Search"),
// jadi cukup diawali kata FAQ dan cukup pendek untuk bukan paragraf.
const POLA_FAQ = /^\s*(?:\d+\s+)?faq\b/i
const POLA_PEMISAH = /^\s*[=_\-*]{5,}\s*$/

function kenaliLabel(baris: string): { kunci: KunciBagian; isi: string } | null {
  if (POLA_FAQ.test(baris) && baris.trim().length <= 60 && !baris.trim().endsWith('?')) {
    return { kunci: 'faq', isi: '' }
  }
  for (const [kunci, pola] of POLA_LABEL) {
    const cocok = baris.match(pola)
    if (cocok) return { kunci, isi: (cocok[1] ?? '').trim() }
  }
  return null
}

export type HasilDraf = {
  title?: string
  teks: Partial<Record<KunciTeks, string>>
  secondaryKeywords: string[]
  tags: string[]
  faq: PasanganFaq[]
  catatan: string[]
}

export function bacaDraf(teksDraf: string): HasilDraf {
  const semuaBaris = teksDraf.replace(/\r\n?/g, '\n').split('\n')

  // Kalau draf punya garis pemisah (=====), label hanya dicari sesudahnya. Isi
  // artikel sering punya bagian "FAQ" sendiri, dan itu tidak boleh terbaca
  // sebagai FAQ schema.
  let indeksPemisah = -1
  semuaBaris.forEach((baris, i) => {
    if (POLA_PEMISAH.test(baris)) indeksPemisah = i
  })
  const barisSeo = indeksPemisah >= 0 ? semuaBaris.slice(indeksPemisah + 1) : semuaBaris

  // Baris pertama draf utuh adalah judul artikel. Kalau yang ditempel cuma
  // bagian SEO, baris pertamanya label dan judul dibiarkan kosong.
  const barisPertama = semuaBaris.find((b) => b.trim())?.trim()
  const title = barisPertama && !kenaliLabel(barisPertama) && !POLA_PEMISAH.test(barisPertama)
    ? barisPertama
    : undefined

  const bagian = new Map<KunciBagian, string[]>()
  let aktif: KunciBagian | null = null
  for (const baris of barisSeo) {
    const label = kenaliLabel(baris)
    if (label) {
      aktif = label.kunci
      // Label yang muncul dua kali: yang terakhir menang, sama seperti penulis
      // yang merevisi di bawah.
      bagian.set(aktif, label.isi ? [label.isi] : [])
    } else if (aktif && baris.trim()) {
      bagian.get(aktif)?.push(baris.trim())
    }
  }

  const catatan: string[] = []
  const teks: HasilDraf['teks'] = {}
  for (const kunci of [
    'seoTitle',
    'metaDescription',
    'slug',
    'focusKeyword',
    'imageAlt',
    'ogTitle',
    'ogDescription',
    'twitterTitle',
    'twitterDescription',
  ] as const) {
    const isi = bagian.get(kunci)
    if (!isi?.length) continue
    if (kunci === 'seoTitle' || kunci === 'ogTitle' || kunci === 'twitterTitle') {
      // Penulis kadang memberi beberapa usulan judul diselingi komentar. Komentar
      // biasanya panjang atau diakhiri titik dua, usulan judul tidak.
      const usulan = isi.filter((b) => b.length <= 80 && !b.endsWith(':'))
      if (!usulan.length) continue
      teks[kunci] = usulan[0]
      if (usulan.length > 1) {
        catatan.push(
          `${NAMA_BAGIAN[kunci]}: draf memberi ${usulan.length} usulan. Yang dipakai yang pertama. Usulan lain: ${usulan
            .slice(1)
            .map((u) => `"${u}"`)
            .join(', ')}`,
        )
      }
    } else if (kunci === 'slug') {
      const slug = isi[0]
        .replace(/^https?:\/\/[^/]+/i, '')
        .replace(/^\/+|\/+$/g, '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
      if (slug) teks.slug = slug
    } else {
      // Hanya baris pertama: baris berikutnya di bawah label seperti ini
      // biasanya komentar penulis, bukan lanjutan isinya.
      teks[kunci] = isi[0]
    }
  }

  return {
    title,
    teks,
    secondaryKeywords: pecahDaftar((bagian.get('secondaryKeywords') ?? []).join('\n')),
    tags: pecahDaftar((bagian.get('tags') ?? []).join('\n')),
    faq: pecahFaq((bagian.get('faq') ?? []).join('\n')),
    catatan,
  }
}
