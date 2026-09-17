import { useState } from 'react'
import { Button, Card, Flex, Stack, Text, TextArea } from '@sanity/ui'
import { set, setIfMissing, type FormPatch, type ObjectInputProps } from 'sanity'
import { bacaDraf, NAMA_BAGIAN, pecahDaftar } from '../lib/tempelDraf'

function daftarString(nilai: unknown): string[] {
  return Array.isArray(nilai) ? nilai.filter((v): v is string => typeof v === 'string') : []
}

// Dipasang di level dokumen (bukan di field SEO) karena satu draf mengisi field
// di luar objek seo juga: judul, slug, ringkasan, dan tags.
export function ImporDrafInput(props: ObjectInputProps) {
  const { value, onChange, renderDefault } = props
  const [terbuka, setTerbuka] = useState(false)
  const [teks, setTeks] = useState('')
  const [laporan, setLaporan] = useState<string[]>([])

  function isiForm() {
    const hasil = bacaDraf(teks)
    const patch: FormPatch[] = [setIfMissing({}, ['seo'])]
    const terisi: string[] = []
    const kosong: string[] = []

    if (hasil.title) {
      patch.push(set(hasil.title, ['title']))
      terisi.push('Judul')
    }

    for (const [kunci, isi] of Object.entries(hasil.teks)) {
      if (kunci === 'slug') {
        patch.push(set({ _type: 'slug', current: isi }, ['slug']))
      } else {
        patch.push(set(isi, ['seo', kunci]))
      }
      terisi.push(NAMA_BAGIAN[kunci as keyof typeof NAMA_BAGIAN])
    }
    for (const kunci of ['seoTitle', 'metaDescription', 'slug', 'focusKeyword', 'imageAlt'] as const) {
      if (!hasil.teks[kunci]) kosong.push(NAMA_BAGIAN[kunci])
    }

    // Ringkasan wajib diisi tapi draf tidak punya bagiannya. Meta description
    // adalah pengganti terdekat; hanya dipakai kalau ringkasan masih kosong
    // supaya tidak menimpa ringkasan yang sudah ditulis tangan.
    if (hasil.teks.metaDescription && !value?.excerpt) {
      patch.push(set(hasil.teks.metaDescription, ['excerpt']))
      terisi.push('Ringkasan Singkat (dari Meta Description)')
    }

    // Keyword dan tag digabung dengan yang sudah ada, bukan ditimpa, supaya tag
    // yang ditambah manual tidak hilang kalau impor diulang.
    const seoLama = (value?.seo ?? {}) as Record<string, unknown>
    const keywordLama = daftarString(seoLama.secondaryKeywords)
    if (hasil.secondaryKeywords.length) {
      const baru = pecahDaftar(hasil.secondaryKeywords.join('\n'), keywordLama)
      patch.push(set([...keywordLama, ...baru], ['seo', 'secondaryKeywords']))
      terisi.push(`${hasil.secondaryKeywords.length} Secondary Keywords`)
    } else {
      kosong.push('Secondary Keywords')
    }
    const tagLama = daftarString(value?.tags)
    if (hasil.tags.length) {
      const baru = pecahDaftar(hasil.tags.join('\n'), tagLama)
      patch.push(set([...tagLama, ...baru], ['tags']))
      terisi.push(`${hasil.tags.length} Tags`)
    } else {
      kosong.push('Tags')
    }

    // FAQ justru ditimpa: kalau digabung, impor ulang draf yang sama akan
    // menggandakan semua pertanyaan.
    if (hasil.faq.length) {
      patch.push(
        set(
          hasil.faq.map((p) => ({
            _type: 'faqItem',
            _key: Math.random().toString(36).slice(2, 12),
            ...p,
          })),
          ['seo', 'faq'],
        ),
      )
      terisi.push(`${hasil.faq.length} FAQ`)
    } else {
      kosong.push('FAQ')
    }

    onChange(patch)
    setLaporan([
      terisi.length ? `Terisi: ${terisi.join(', ')}.` : 'Tidak ada yang terbaca dari draf.',
      ...(kosong.length ? [`Tidak ditemukan di draf, isi manual: ${kosong.join(', ')}.`] : []),
      ...hasil.catatan,
      'Isi Artikel tidak ikut diimpor: salin dari Google Docs lalu tempel ke field Isi Artikel supaya heading dan bold tetap terbawa.',
    ])
    setTeks('')
  }

  return (
    <Stack gap={5}>
      <Card padding={3} radius={2} border tone="primary">
        <Stack gap={3}>
          <Flex align="center" justify="space-between" gap={2}>
            <Text size={1} weight="semibold">
              Impor dari Draf
            </Text>
            <Button
              text={terbuka ? 'Tutup' : 'Buka'}
              mode="ghost"
              fontSize={1}
              onClick={() => setTerbuka(!terbuka)}
            />
          </Flex>
          {terbuka && (
            <>
              <Text size={1} muted>
                Di Google Docs tekan Ctrl+A lalu Ctrl+C, tempel di sini, lalu klik Isi Form.
              </Text>
              <TextArea
                rows={8}
                value={teks}
                onChange={(e) => setTeks(e.currentTarget.value)}
                placeholder="Tempel seluruh isi draf di sini"
              />
              <Button text="Isi Form" tone="primary" onClick={isiForm} disabled={!teks.trim()} />
            </>
          )}
          {laporan.map((baris) => (
            <Text key={baris} size={1}>
              {baris}
            </Text>
          ))}
        </Stack>
      </Card>
      {renderDefault(props)}
    </Stack>
  )
}
