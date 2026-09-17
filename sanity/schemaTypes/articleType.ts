import { defineField, defineType } from 'sanity'
import { KATEGORI_ARTIKEL } from '../../app/lib/kategoriArtikel'
import { ImporDrafInput } from '../components/ImporDrafInput'
import { TempelDaftarInput } from '../components/TempelDaftarInput'

export const articleType = defineType({
  name: 'article',
  title: 'Artikel',
  type: 'document',
  components: { input: ImporDrafInput },
  // Urutan field sengaja mengikuti urutan draf artikel yang ditulis tim konten
  // (Judul -> Kategori -> isi -> blok SEO -> blok gambar), bukan urutan
  // teknis/alfabetis. Tujuannya supaya form ini bisa diisi sekali jalan dari
  // atas ke bawah sambil menyalin draf, tanpa lompat-lompat. Kalau format draf
  // berubah, urutan di sini ikut disesuaikan.
  fields: [
    defineField({
      name: 'title',
      title: 'Judul',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'category',
      title: 'Kategori',
      type: 'string',
      // Daftar tertutup supaya chip filter di /blog selalu punya isi. Artikel
      // lama yang masih 'Uncategorized' tetap tersimpan dan tampil di "Semua",
      // tinggal dipilih ulang kategorinya lewat dropdown ini.
      options: {
        list: KATEGORI_ARTIKEL.map((kategori) => ({ title: kategori, value: kategori })),
      },
      description: 'Menentukan artikel ini muncul di filter kategori mana pada halaman /blog.',
      initialValue: 'Digital Marketing',
    }),
    defineField({
      name: 'slug',
      title: 'Slug (untuk URL)',
      type: 'slug',
      description:
        'Bagian "Permalink / URL" di draf, tanpa garis miring depan. Huruf kecil, pisahkan kata dengan tanda hubung. Contoh: cara-menaikkan-omzet-umkm',
      options: { source: 'title', maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'date',
      title: 'Tanggal',
      type: 'date',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'excerpt',
      title: 'Ringkasan Singkat',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'content',
      title: 'Isi Artikel',
      type: 'blockContent',
    }),
    defineField({
      name: 'tags',
      title: 'Tags',
      type: 'array',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
      components: { input: TempelDaftarInput },
      description: 'Isi dari bagian "Tag" di draf. Tag ini tampil sebagai link yang bisa diklik di halaman artikel, mengarah ke /blog yang sudah difilter per tag.',
    }),
    defineField({
      name: 'readTime',
      title: 'Estimasi Waktu Baca',
      type: 'string',
      initialValue: '5 MENIT BACA',
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'object',
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({
          name: 'seoTitle',
          title: 'SEO Title',
          type: 'string',
          description: 'Maksimal sekitar 60 karakter. Override judul yang tampil di tab browser & hasil pencarian Google. Kosongkan untuk pakai Judul di atas.',
        }),
        defineField({
          name: 'metaDescription',
          title: 'Meta Description',
          type: 'text',
          rows: 2,
          description: '150-160 karakter. Kosongkan untuk pakai Ringkasan Singkat.',
        }),
        defineField({
          name: 'focusKeyword',
          title: 'Focus Keyword',
          type: 'string',
        }),
        defineField({
          name: 'secondaryKeywords',
          title: 'Secondary Keywords',
          type: 'array',
          of: [{ type: 'string' }],
          options: { layout: 'tags' },
          components: { input: TempelDaftarInput },
          description: 'Gabungkan "Secondary Keyword" dan "Semantic Keyword (LSI)" dari draf di sini. Keduanya berakhir di meta keywords yang sama, jadi tidak perlu dipisah.',
        }),
        defineField({
          name: 'ogTitle',
          title: 'OG Title (Facebook)',
          type: 'string',
        }),
        defineField({
          name: 'ogDescription',
          title: 'OG Description (Facebook)',
          type: 'text',
          rows: 2,
        }),
        defineField({
          name: 'twitterTitle',
          title: 'Twitter Title',
          type: 'string',
        }),
        defineField({
          name: 'twitterDescription',
          title: 'Twitter Description',
          type: 'text',
          rows: 2,
        }),
        defineField({
          name: 'imageAlt',
          title: 'Alt Text Gambar Utama',
          type: 'string',
          description: 'Bagian "ALT TEXT" di draf. Kosongkan untuk pakai Judul.',
        }),
        defineField({
          name: 'faq',
          title: 'FAQ',
          type: 'array',
          of: [
            {
              type: 'object',
              name: 'faqItem',
              fields: [
                defineField({ name: 'question', title: 'Pertanyaan', type: 'string' }),
                defineField({ name: 'answer', title: 'Jawaban', type: 'text', rows: 3 }),
              ],
              preview: {
                select: { title: 'question' },
              },
            },
          ],
        }),
      ],
    }),
    defineField({
      name: 'image',
      title: 'Gambar Utama',
      type: 'image',
      options: { hotspot: true },
    }),
  ],
  preview: {
    select: { title: 'title', subtitle: 'category', media: 'image' },
  },
})
