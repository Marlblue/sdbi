import type { Metadata } from 'next';
import Hero from './components/Hero';
import AngkaLebaran from './components/AngkaLebaran';
import TrustedBy from './components/TrustedBy';
import WhyChooseUs from './components/WhyChooseUs';
import Services from './components/Services';
import PartnerBadges from './components/PartnerBadges';
import Portfolio from './components/Portfolio';
import FounderProfile from './components/FounderProfile';
import Gallery from './components/Gallery';
import Transformation from './components/Transformation';
import Testimonials from './components/Testimonials';
import CTAForm from './components/CTAForm';
import MediaCoverage from './components/MediaCoverage';
import FAQ from './components/FAQ';
import Articles from './components/Articles';
import Footer from './components/Footer';
import { siteBaseAtauBawaan } from './lib/siteUrl';
import { serializeJsonLd } from './lib/jsonLd';
import { masaLebaran, ucapanMasa } from './lib/lebaran';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

// Identitas organisasi untuk Google: nama, logo, dan akun sosial yang resmi.
// Tanpa ini panel pengetahuan dan logo di hasil pencarian ditebak dari isi
// halaman. sameAs disalin dari Footer; kalau akunnya berubah, ubah keduanya.
// Sengaja "Organization", bukan EducationalOrganization atau agensi: SDBI
// menjual keduanya, dan tipe yang lebih sempit akan menyangkal salah satunya.
const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Sekolah Digital Bisnis Indonesia',
  alternateName: 'SDBI',
  url: siteBaseAtauBawaan(),
  logo: `${siteBaseAtauBawaan()}/logos-navbar/logo-sdbi-new.webp`,
  founder: { '@type': 'Person', name: 'Yoso Lukito' },
  sameAs: [
    'https://www.instagram.com/sekolahdigitalbisnisindonesia/',
    'https://www.facebook.com/SekolahDigitalBisnisIndonesia/',
    'https://www.youtube.com/@sekolahdigitalbisnis',
  ],
};

export default function Home() {
  // Dihitung di server, bukan di browser, supaya halaman tidak bergeser setelah tampil.
  // Pergantian tanggalnya ikut `revalidate` di layout, jadi bisa terlambat sampai
  // sekitar satu jam (ditambah cache nginx).
  const ucapan = ucapanMasa(masaLebaran());

  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(ORGANIZATION_JSON_LD) }}
      />
      <main>
        {/* Jangkarnya di pembungkus, bukan di Hero, supaya menu Beranda tetap
            mendarat di paling atas saat ucapan Lebaran ada di atas Hero. */}
        <div id="beranda">
          {ucapan && <AngkaLebaran ucapan={ucapan} />}
          <Hero dibawahUcapan={ucapan !== null} />
        </div>
        <TrustedBy />
        <WhyChooseUs />
        <Services />
        <PartnerBadges />
        {/* Urutan dari Transformation sampai Articles ditetapkan sengaja. Jangan
            dirapikan balik ke urutan lama. */}
        <Transformation />
        <MediaCoverage />
        <FounderProfile />
        <Portfolio />
        <Articles />
        <Gallery />
        <Testimonials />
        <CTAForm />
        <FAQ />
      </main>
      <Footer />
    </div>
  );
}
