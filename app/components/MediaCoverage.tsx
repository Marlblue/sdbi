import Image from 'next/image';
import Link from 'next/link';
import AnimateOnScroll from './AnimateOnScroll';

export default function MediaCoverage() {
  const mediaLogos = [
    { name: 'NET.', sub: 'NET TV' },
    { name: 'iNews', sub: 'iNews TV' },
    { name: 'SWA', sub: 'Majalah SMA' },
    { name: 'CNNC', sub: 'CNN Indonesia' },
    { name: 'Bisnis', sub: 'Bisnis Indonesia' },
    { name: 'Detik', sub: 'detik.com' },
  ];

  /* brandColor diambil dari CSS situs medianya masing-masing, dari warna tautan
     dan navigasi utama mereka, bukan dikira-kira dari ingatan soal logonya.
     Kalau ada media baru ditambahkan, ambil warnanya dengan cara yang sama. */
  const newsArticles = [
    {
      source: 'wartaekonomi.co.id',
      brandColor: '#CB0000',
      title: 'Yoso Lukito Sekolah Digital Bisnis Indonesia (SDBI) Sukses Dongkrak Pendaftaran Siswa Baru Labschool Cibubur',
      quote: '"Branding digital jangan dilakukan dengan sistem pemadam kebakaran." Strategi digital marketing SDBI mendongkrak pendaftaran siswa baru Labschool Cibubur hingga 130% pada tahun ajaran 2023/2024.',
      image: '/images-mediacoverage/serba-serbi_183848_big.webp',
      link: 'https://wartaekonomi.co.id/read553733/yoso-lukito-sekolah-digital-bisnis-indonesia-sdbi-sukses-dongkrak-pendaftaran-siswa-baru-labschool-cibubur',
    },
    {
      source: 'tvonenews.com',
      brandColor: '#CB0000',
      title: 'Bank Indonesia Kolaborasi dengan BKKBN Beri Edukasi Keuangan Inklusif ke Masyarakat',
      quote: 'Kolaborasi ini diawali dalam acara bertajuk "Edukasi Keuangan Inklusif, Perlindungan Konsumen, dan Pemasaran Digital untuk Pemberdayaan Ekonomi Keluarga" yang berlangsung di Sheraton Tunjungan Plaza Surabaya.',
      image: '/images-mediacoverage/675e57c6dd04d-bi-dan-bkkbn-sukses-menyelenggarakan-acara-bertajuk-edukasi-keuangan-inklusif-perlindungan-konsumen-dan-pemasaran-digital-untuk-pemberdayaan-ekonomi-keluarga_990_557.webp',
      link: 'https://www.tvonenews.com/berita/nasional/278402-bank-indonesia-kolaborasi-dengan-bkkbn-beri-edukasi-keuangan-inklusif-ke-masyarakat?page=all',
    },
    {
      source: 'mnctrijaya.com',
      brandColor: '#DA2C31',
      title: 'Yoso Lukito Berkolaborasi dengan BPJS Ketenagakerjaan Jabar: Tingkatkan Kompetensi Digital Marketing di Era Digital',
      quote: 'Dalam sesi yang dinantikan tersebut, Coach Yoso Lukito founder Sekolah Digital Bisnis Indonesia, seorang Google Certified Digital Marketing Expert, hadir sebagai salah satu pembicara dalam acara "Social Media Winning".',
      image: '/images-mediacoverage/serba-serbi_183556_big.webp',
      link: 'https://www.mnctrijaya.com/news/detail/69657/yoso-lukito-berkolaborasi-dengan-bpjs-ketenagakerjaan-jabar-tingkatkan-kompetensi-digital',
    },
    {
      source: 'wartaekonomi.co.id',
      brandColor: '#CB0000',
      title: 'Kolaborasi Yoso Lukito Sekolah Digital Bisnis Indonesia (SDBI) Bersama KPMI: Strategi Pemasaran Digital untuk Para Pebisnis',
      quote: '"Kami berusaha memberikan wawasan yang aplikatif dan mudah dipahami, sehingga para Muslimat dapat meraih peluang bisnis digital yang lebih besar di era kompetisi global ini."',
      image: '/images-mediacoverage/IMG-20241221-WA0059.webp',
      link: 'https://wartaekonomi.co.id/read553732/kolaborasi-yoso-lukito-sekolah-digital-bisnis-indonesia-sdbi-bersama-kpmi-strategi-pemasaran-digital-untuk-para-pebisnis',
    },
  ];

  return (
    <section className="bg-white py-16 md:py-24" id="media">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Label */}
        <AnimateOnScroll>
          <div className="text-center mb-4">
            <span className="text-[#AE5D16] font-semibold text-xs uppercase tracking-widest">
              LIPUTAN MEDIA
            </span>
          </div>

          <h2 className="text-2xl md:text-4xl font-bold text-center text-[#0A1E3F] mb-4">
            Media yang Telah{' '}
            <span className="text-[#F5821F]">Meliput SDBI</span>
          </h2>

          <p className="text-center text-[#6B7280] text-sm md:text-base max-w-2xl mx-auto mb-10">
            Aktivitas dan kontribusi SDBI dalam ekosistem digital bisnis Indonesia mendapat perhatian dari berbagai media nasional terkemuka.
          </p>
        </AnimateOnScroll>

        {/* Media Logos */}
        <AnimateOnScroll delay={200}>
          <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8 mb-16">
            {mediaLogos.map((media, index) => (
              <div
                key={index}
                className="text-center px-4 py-3 border-r border-gray-200 last:border-r-0 flex flex-col items-center justify-center min-w-[120px]"
              >
                <p className="font-bold text-[#0A1E3F] text-lg leading-tight">{media.name}</p>
                <p className="text-xs text-[#6B7280]">{media.sub}</p>
              </div>
            ))}
          </div>
        </AnimateOnScroll>

        {/* News Section */}
        <AnimateOnScroll delay={100}>
          <h3 className="text-2xl md:text-3xl font-bold text-center text-[#0A1E3F] mb-10">
            Liputan Media N<span className="text-[#F5821F]">asional</span>
          </h3>
        </AnimateOnScroll>

        {/* News Cards */}
        {/* Kepala kartu memakai warna utama situs medianya masing-masing, jadi
            kartunya terbaca sebagai kutipan dari media itu, bukan sebagai kartu
            SDBI sendiri. Yang lama memakai gradasi karangan; ini warna yang
            benar-benar dipakai situsnya. */}
        {/* Empat kolom di desktop, dua di tablet: dengan empat berita, tiga
            kolom menyisakan satu kartu sendirian di baris kedua. */}
        <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8 overflow-x-auto overflow-y-hidden md:overflow-visible snap-x snap-mandatory md:snap-none scroll-smooth -mx-4 px-4 md:mx-0 md:px-0 pb-2 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {newsArticles.map((article, index) => (
            <AnimateOnScroll key={index} delay={index * 120} className="shrink-0 w-[80%] sm:w-[45%] snap-center md:shrink md:w-auto">
              <Link
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition duration-300 hover:-translate-y-1 h-full flex flex-col"
              >
                {/* Source bar */}
                {/* Warna lewat style, bukan kelas Tailwind: nilainya datang dari
                    data, dan kelas yang dirangkai saat runtime tidak terpindai
                    JIT Tailwind sehingga CSS-nya tidak ikut terbangun. */}
                <div
                  className="px-5 py-3 flex items-center justify-between gap-2"
                  style={{ backgroundColor: article.brandColor }}
                >
                  <span className="text-white font-bold text-sm truncate">{article.source}</span>
                  {/* Kartunya membuka situs medianya di tab baru, dan sebelumnya
                      tidak ada tanda apa pun soal itu. */}
                  <svg
                    className="w-4 h-4 shrink-0 text-white/80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </div>

                {/* Content */}
                <div className="p-5 flex flex-col flex-grow">
                  <h4 className="font-bold text-base text-[#0A1E3F] mb-3 leading-snug line-clamp-2 min-h-[2lh] group-hover:text-[#F5821F] transition-colors">
                    {article.title}
                  </h4>

                  {/* Image */}
                  <div className="relative w-full aspect-video rounded-xl mb-4 overflow-hidden border border-gray-100">
                    <Image
                      src={article.image}
                      alt={article.title}
                      fill
                      sizes="(max-width: 768px) 80vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  {/* Garisnya ikut warna medianya, bukan kuning seperti sebelumnya:
                      kuning itu warna keempat yang tidak menandakan apa-apa, sedangkan
                      warna yang sama dengan kepala kartu mengikat kutipan ini ke
                      medianya. */}
                  <p
                    className="text-xs text-[#6B7280] leading-relaxed line-clamp-4 border-l-2 pl-3 mt-auto"
                    style={{ borderColor: article.brandColor }}
                  >
                    {article.quote}
                  </p>
                </div>
              </Link>
            </AnimateOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
