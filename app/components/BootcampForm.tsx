'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import IsianJebakan, { bacaIsianJebakan } from './IsianJebakan';
import {
  BOOTCAMP_EVENT,
  jenisKelaminOptions,
  jenisUsahaOptions,
  jumlahKaryawanOptions,
  lamaUsahaOptions,
  omzetOptions,
} from '../lib/bootcampEvent';

interface FormState {
  nama: string;
  whatsapp: string;
  jenisKelamin: string;
  namaUsaha: string;
  domisili: string;
  jenisUsaha: string;
  /** Diisi hanya kalau jenis usaha = "lainnya". */
  jenisUsahaLainnya: string;
  jumlahKaryawan: string;
  lamaUsaha: string;
  omzet: string;
}

const emptyForm: FormState = {
  nama: '',
  whatsapp: '',
  jenisKelamin: '',
  namaUsaha: '',
  domisili: '',
  jenisUsaha: '',
  jenisUsahaLainnya: '',
  jumlahKaryawan: '',
  lamaUsaha: '',
  omzet: '',
};

/** Nilai dropdown yang memunculkan isian bebas. */
const JENIS_USAHA_LAINNYA = 'lainnya';

type FormErrors = Partial<Record<keyof FormState, string>>;

/** Desktop mockup: underlined inputs. Mobile mockup: boxed inputs with gold focus glow. */
const desktopInputClass =
  'border-0 border-b border-[#E2E8F0] rounded-none bg-transparent px-0 w-full text-base leading-6 text-[#0b1c30] placeholder:text-[#c6c5cf] py-3 outline-none focus:shadow-none focus:border-[#01072b] transition-colors duration-200';

const mobileInputClass =
  'w-full h-12 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-4 text-base leading-6 text-[#01072b] placeholder-[#46464e] outline-none transition-all focus:border-[#01072b] focus:shadow-[0_0_0_2px_rgba(254,186,66,0.4)]';

const benefits = BOOTCAMP_EVENT.benefits;

const partnerLogos = BOOTCAMP_EVENT.partners;

const selectOptions: Record<
  'jenisKelamin' | 'jenisUsaha' | 'jumlahKaryawan' | 'lamaUsaha' | 'omzet',
  { value: string; label: string }[]
> = {
  jenisKelamin: jenisKelaminOptions,
  jenisUsaha: jenisUsahaOptions,
  jumlahKaryawan: jumlahKaryawanOptions,
  lamaUsaha: lamaUsahaOptions,
  omzet: omzetOptions,
};

export default function BootcampForm({ variant = 'desktop' }: { variant?: 'desktop' | 'mobile' }) {
  const router = useRouter();
  const isMobile = variant === 'mobile';
  const inputClass = isMobile ? mobileInputClass : desktopInputClass;
  const labelClass = isMobile
    ? 'text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b]'
    : 'text-[14px] leading-[16px] tracking-[0.05em] font-semibold text-[#01072b] mb-2 uppercase';

  const [formData, setFormData] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Guard sinkron. State React baru berlaku setelah render, jadi dua klik
  // beruntun (atau double-tap di HP) masih sempat lolos cek `isSubmitting` dan
  // mengirim dua pendaftaran. Ref berubah seketika di klik pertama.
  const submitLockRef = useRef(false);
  const [submitError, setSubmitError] = useState('');

  const namaRef = useRef<HTMLInputElement>(null);
  const whatsappRef = useRef<HTMLInputElement>(null);
  const jenisKelaminRef = useRef<HTMLSelectElement>(null);
  const namaUsahaRef = useRef<HTMLInputElement>(null);
  const domisiliRef = useRef<HTMLInputElement>(null);
  const jenisUsahaRef = useRef<HTMLSelectElement>(null);
  const jenisUsahaLainnyaRef = useRef<HTMLInputElement>(null);
  const jumlahKaryawanRef = useRef<HTMLSelectElement>(null);
  const lamaUsahaRef = useRef<HTMLSelectElement>(null);
  const omzetRef = useRef<HTMLSelectElement>(null);

  const fieldRefs: Record<keyof FormState, React.RefObject<HTMLInputElement | HTMLSelectElement | null>> = {
    nama: namaRef,
    whatsapp: whatsappRef,
    jenisKelamin: jenisKelaminRef,
    namaUsaha: namaUsahaRef,
    domisili: domisiliRef,
    jenisUsaha: jenisUsahaRef,
    jenisUsahaLainnya: jenisUsahaLainnyaRef,
    jumlahKaryawan: jumlahKaryawanRef,
    lamaUsaha: lamaUsahaRef,
    omzet: omzetRef,
  };

  const isLainnya = formData.jenisUsaha === JENIS_USAHA_LAINNYA;

  const setField = (field: keyof FormState, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
      // Pindah dari "Lainnya" ke kategori lain: buang isian bebasnya supaya
      // teks lama nggak ikut terkirim.
      ...(field === 'jenisUsaha' && value !== JENIS_USAHA_LAINNYA ? { jenisUsahaLainnya: '' } : {}),
    }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Dibaca sebelum await pertama: React melepas currentTarget setelahnya.
    const situs = bacaIsianJebakan(e.currentTarget as HTMLFormElement);
    if (submitLockRef.current) return;

    const nama = formData.nama.trim();
    const whatsappDigits = formData.whatsapp.replace(/\D/g, '').replace(/^0+/, '');
    const namaUsaha = formData.namaUsaha.trim();
    const domisili = formData.domisili.trim();
    const jenisUsahaLainnya = formData.jenisUsahaLainnya.trim();

    const newErrors: FormErrors = {};
    if (!nama) newErrors.nama = 'Nama lengkap wajib diisi.';
    if (!whatsappDigits) newErrors.whatsapp = 'Nomor WhatsApp wajib diisi.';
    if (!formData.jenisKelamin) newErrors.jenisKelamin = 'Pilih jenis kelamin.';
    if (!namaUsaha) newErrors.namaUsaha = 'Nama usaha wajib diisi.';
    if (!domisili) newErrors.domisili = 'Domisili usaha wajib diisi.';
    if (!formData.jenisUsaha) newErrors.jenisUsaha = 'Pilih jenis usaha.';
    if (isLainnya && !jenisUsahaLainnya) newErrors.jenisUsahaLainnya = 'Tuliskan jenis usaha Anda.';
    if (!formData.jumlahKaryawan) newErrors.jumlahKaryawan = 'Pilih jumlah karyawan.';
    if (!formData.lamaUsaha) newErrors.lamaUsaha = 'Pilih lama usaha berjalan.';
    if (!formData.omzet) newErrors.omzet = 'Pilih rata-rata omzet usaha.';

    setErrors(newErrors);

    const firstInvalidField = (Object.keys(newErrors) as (keyof FormState)[])[0];
    if (firstInvalidField) {
      const ref = fieldRefs[firstInvalidField].current;
      ref?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      ref?.focus();
      return;
    }

    const whatsapp = `62${whatsappDigits.replace(/^62/, '')}`;

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/bootcamp-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama,
          whatsapp,
          jenisKelamin: formData.jenisKelamin,
          namaUsaha,
          domisili,
          jenisUsaha: formData.jenisUsaha,
          jenisUsahaLainnya: isLainnya ? jenisUsahaLainnya : '',
          jumlahKaryawan: formData.jumlahKaryawan,
          lamaUsaha: formData.lamaUsaha,
          omzet: formData.omzet,
          situs,
        }),
      });

      if (!res.ok) throw new Error('failed');

      // Kunci sengaja tidak dilepas di jalur sukses: render halaman konfirmasi
      // butuh waktu, dan tombol yang hidup lagi selama itu mengundang klik kedua.
      router.push(`/bootcamp/konfirmasi?nama=${encodeURIComponent(nama)}`);
    } catch {
      setSubmitError('Maaf, terjadi kesalahan saat mengirim data. Silakan coba lagi.');
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const renderInput = (
    field: 'nama' | 'whatsapp' | 'namaUsaha' | 'domisili' | 'jenisUsahaLainnya',
    label: string,
    placeholder: string,
    type: string,
    ref: React.RefObject<HTMLInputElement | null>
  ) => (
    <div className={isMobile ? 'flex flex-col gap-2' : 'flex flex-col'}>
      <label className={labelClass} htmlFor={`${variant}-${field}`}>
        {label}
      </label>
      <input
        ref={ref}
        id={`${variant}-${field}`}
        type={type}
        {...(type === 'tel' ? { inputMode: 'numeric' as const } : {})}
        placeholder={placeholder}
        value={formData[field]}
        onChange={(e) =>
          setField(field, type === 'tel' ? e.target.value.replace(/[^\d]/g, '') : e.target.value)
        }
        className={`${inputClass} ${errors[field] ? 'border-red-400' : ''}`}
      />
      {errors[field] && <p className="mt-1 text-xs text-red-500">{errors[field]}</p>}
    </div>
  );

  const renderSelect = (
    field: 'jenisKelamin' | 'jenisUsaha' | 'jumlahKaryawan' | 'lamaUsaha' | 'omzet',
    label: string,
    placeholder: string,
    ref: React.RefObject<HTMLSelectElement | null>,
    fullWidth = false
  ) => {
    const select = (
      <select
        ref={ref}
        id={`${variant}-${field}`}
        value={formData[field]}
        onChange={(e) => setField(field, e.target.value)}
        className={`${inputClass} ${isMobile ? 'appearance-none' : 'text-[#0b1c30]/70 focus:text-[#0b1c30]'} ${
          errors[field] ? 'border-red-400' : ''
        }`}
      >
        <option disabled value="">
          {placeholder}
        </option>
        {selectOptions[field].map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );

    return (
      <div
        className={
          isMobile ? 'flex flex-col gap-2' : `flex flex-col${fullWidth ? ' md:col-span-2' : ''}`
        }
      >
        <label className={labelClass} htmlFor={`${variant}-${field}`}>
          {label}
        </label>
        {isMobile ? (
          <div className="relative">
            {select}
            <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-[#46464e] pointer-events-none">
              expand_more
            </span>
          </div>
        ) : (
          select
        )}
        {errors[field] && <p className="mt-1 text-xs text-red-500">{errors[field]}</p>}
      </div>
    );
  };

  const submittingSpinner = (
    <svg className="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );

  // ---- Mobile mockup layout -------------------------------------------------
  if (isMobile) {
    return (
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {renderInput('nama', 'Nama Lengkap', 'Masukkan nama lengkap', 'text', namaRef)}
        {renderInput('whatsapp', 'No. WhatsApp', '08xx-xxxx-xxxx', 'tel', whatsappRef)}
        {renderSelect('jenisKelamin', 'Jenis Kelamin', 'Pilih jenis kelamin', jenisKelaminRef)}
        {renderInput('namaUsaha', 'Nama Usaha / Brand', 'Contoh: Kopi Senja', 'text', namaUsahaRef)}
        {renderInput('domisili', 'Domisili Usaha', 'Kota / Kabupaten', 'text', domisiliRef)}
        {renderSelect('jenisUsaha', 'Jenis Usaha', 'Pilih jenis usaha', jenisUsahaRef)}
        {/* Isian bebas, muncul begitu "Lainnya" dipilih */}
        {isLainnya && (
          <div className="flex flex-col gap-2">
            <label className={labelClass} htmlFor={`${variant}-jenisUsahaLainnya`}>
              Sebutkan Jenis Usaha
            </label>
            <input
              ref={jenisUsahaLainnyaRef}
              id={`${variant}-jenisUsahaLainnya`}
              type="text"
              placeholder="Contoh: Agrikultur, Otomotif, Kesehatan"
              value={formData.jenisUsahaLainnya}
              onChange={(e) => setField('jenisUsahaLainnya', e.target.value)}
              className={`${inputClass} ${errors.jenisUsahaLainnya ? 'border-red-400' : ''}`}
            />
            {errors.jenisUsahaLainnya && (
              <p className="mt-1 text-xs text-red-500">{errors.jenisUsahaLainnya}</p>
            )}
          </div>
        )}
        {renderSelect('jumlahKaryawan', 'Jumlah Karyawan', 'Pilih jumlah karyawan', jumlahKaryawanRef)}
        {renderSelect('lamaUsaha', 'Lama Usaha Berjalan', 'Pilih durasi usaha', lamaUsahaRef)}
        {renderSelect('omzet', 'Rata-rata Omzet per Bulan', 'Pilih rata-rata omzet', omzetRef)}

        {submitError && <p className="text-sm text-red-500 text-center">{submitError}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full h-12 mt-8 bg-[#01072b] hover:bg-[#171f42] disabled:opacity-70 text-white text-base leading-6 font-semibold rounded-lg items-center justify-center gap-2 transition-colors shadow-md border border-[#7f5600]"
        >
          {isSubmitting ? (
            <>
              {submittingSpinner}
              Mengirim...
            </>
          ) : (
            'DAFTAR SEKARANG'
          )}
        </button>
        <IsianJebakan />
      </form>
    );
  }

  // ---- Desktop mockup layout ------------------------------------------------
  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {renderInput('nama', 'NAMA LENGKAP', 'Masukkan nama lengkap', 'text', namaRef)}
        {renderInput('whatsapp', 'NO. WHATSAPP', '+62 8xx-xxxx-xxxx', 'tel', whatsappRef)}
        {renderSelect('jenisKelamin', 'JENIS KELAMIN', 'Pilih jenis kelamin', jenisKelaminRef)}
        {renderInput('namaUsaha', 'NAMA USAHA / BRAND', 'Nama bisnis Anda', 'text', namaUsahaRef)}
        {renderInput('domisili', 'DOMISILI USAHA', 'Kota operasional', 'text', domisiliRef)}
        {renderSelect('jenisUsaha', 'JENIS USAHA', 'Pilih kategori', jenisUsahaRef)}
        {/* Isian bebas, muncul begitu "Lainnya" dipilih */}
        {isLainnya && (
          <div className="flex flex-col">
            <label className={labelClass} htmlFor={`${variant}-jenisUsahaLainnya`}>
              SEBUTKAN JENIS USAHA
            </label>
            <input
              ref={jenisUsahaLainnyaRef}
              id={`${variant}-jenisUsahaLainnya`}
              type="text"
              placeholder="Contoh: Agrikultur, Otomotif, Kesehatan"
              value={formData.jenisUsahaLainnya}
              onChange={(e) => setField('jenisUsahaLainnya', e.target.value)}
              className={`${inputClass} ${errors.jenisUsahaLainnya ? 'border-red-400' : ''}`}
            />
            {errors.jenisUsahaLainnya && (
              <p className="mt-1 text-xs text-red-500">{errors.jenisUsahaLainnya}</p>
            )}
          </div>
        )}
        {renderSelect('jumlahKaryawan', 'JUMLAH KARYAWAN', 'Pilih estimasi', jumlahKaryawanRef)}
        {renderSelect('lamaUsaha', 'LAMA USAHA BERJALAN', 'Berapa lama bisnis beroperasi', lamaUsahaRef)}
        {/* Jumlah field di grid ini ganjil (9), jadi omzet jatuh sendirian di
            kolom kiri, kecuali isian "Lainnya" muncul dan genapkan lagi. */}
        {renderSelect('omzet', 'RATA-RATA OMZET PER BULAN', 'Pilih rata-rata omzet', omzetRef, !isLainnya)}
      </div>

      {/* Benefit Box */}
      <div className="bg-[#eff4ff] mt-10 p-8 rounded-2xl border-2 border-[#01072b]/5 shadow-sm">
        {/* Value Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          <div className="bg-[#171f42] p-6 rounded-xl text-center">
            <span className="text-xs font-semibold text-[#7f87b0] uppercase tracking-widest mb-2 block">
              INVESTASI ONLY
            </span>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-[40px] leading-[48px] tracking-[-0.02em] font-bold text-white">Rp149K</span>
              <span className="text-sm leading-5 text-[#7f87b0]">/ Peserta</span>
            </div>
          </div>
          <div className="bg-[#d3e4fe] p-6 rounded-xl text-center border border-[#01072b]/10">
            <span className="text-xs font-semibold text-[#01072b] uppercase tracking-widest mb-2 block">
              TOTAL BENEFIT
            </span>
            <div className="flex flex-col">
              <span className="text-[40px] leading-[48px] tracking-[-0.02em] font-bold text-[#01072b]">
                Rp1.250.000
              </span>
              <span className="text-xs text-[#46464e]">Senilai benefit yang didapatkan peserta</span>
            </div>
          </div>
        </div>

        {/* Benefit Grid */}
        <div className="mb-8">
          <h3 className="text-2xl leading-8 font-semibold text-[#01072b] mb-6 text-center">
            Benefit yang Anda Dapatkan
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {benefits.map((benefit) => (
              <div key={benefit.title} className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex flex-col gap-1">
                <div className="flex items-center gap-2 text-[#01072b] mb-1">
                  <span className="material-symbols-outlined text-xl">{benefit.icon}</span>
                  <span className="font-bold text-sm">{benefit.title}</span>
                </div>
                <p className="text-xs text-[#46464e]">{benefit.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Event Reminder */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 pt-6 border-t border-[#01072b]/10">
          <div className="flex items-center gap-2 text-[#46464e] text-sm">
            <span className="material-symbols-outlined text-sm">event_available</span>
            <span>
              {BOOTCAMP_EVENT.location} • {BOOTCAMP_EVENT.date} • {BOOTCAMP_EVENT.time}
            </span>
          </div>
          <span className="bg-[#01072b] text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">
            ONLY {BOOTCAMP_EVENT.quota} SEATS
          </span>
        </div>
      </div>

      {submitError && <p className="text-sm text-red-500 text-center">{submitError}</p>}

      {/* Submit Button */}
      <div className="mt-8 flex flex-col items-center">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full md:w-auto bg-[#01072b] hover:bg-[#171f42] disabled:opacity-70 text-white text-base leading-6 font-semibold py-4 px-12 rounded-lg transition-colors duration-200 shadow-md uppercase flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              {submittingSpinner}
              Mengirim...
            </>
          ) : (
            'DAFTAR SEKARANG · Rp149K'
          )}
        </button>
        <p className="text-sm leading-5 text-[#76767f] mt-4 italic">Kuota eksklusif hanya untuk {BOOTCAMP_EVENT.quota} peserta.</p>

        <div className="mt-4 pt-6 border-t border-[#E2E8F0] text-center w-full">
          <p className="text-xs font-semibold text-[#46464e] mb-4 uppercase tracking-widest">
            Official Partners &amp; Sponsors
          </p>
          <div className="flex flex-wrap justify-center items-center gap-8 opacity-60 grayscale hover:grayscale-0 transition-all duration-300">
            {partnerLogos.map((logo) => (
              // Fixed box per logo: the three marks have very different aspect
              // ratios, so capping both sides keeps their optical weight even.
              <div key={logo.name} className="h-10 w-24 flex items-center justify-center">
                <Image
                  src={logo.logo}
                  alt={logo.name}
                  width={600}
                  height={600}
                  className="max-h-full max-w-full w-auto h-auto object-contain"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <IsianJebakan />
    </form>
  );
}
