'use client';

import { useEffect } from 'react';
import { kirimEventDataLayer } from '../lib/dataLayer';
import { adalahTautanWhatsapp, eventKlikWhatsapp } from '../lib/klikWhatsapp';

/**
 * Satu pendengar klik untuk seluruh situs yang mengirim `whatsapp_click` ke GTM.
 * Label asal tombolnya diambil dari `data-wa`; lihat lib/klikWhatsapp.ts.
 *
 * Didengarkan di fase capture pada document supaya tetap tercatat walaupun
 * tombolnya menghentikan propagasi (menu mobile menutup dirinya saat diklik).
 * `auxclick` ikut didengar karena klik tengah juga membuka WhatsApp di tab baru.
 *
 * Di halaman yang dikecualikan pelacak.ts GTM tidak pernah mulai, jadi event-nya
 * dibuang oleh kirimEventDataLayer setelah batas tunggu, tidak bocor ke mana pun.
 */
export default function PelacakWhatsapp() {
  useEffect(() => {
    const tangani = (e: MouseEvent) => {
      if (e.type === 'auxclick' && e.button !== 1) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const tautan = target.closest('a[href]');
      if (!(tautan instanceof HTMLAnchorElement) || !adalahTautanWhatsapp(tautan.href)) return;

      // closest(), bukan atribut tautannya saja, supaya label bisa dipasang di
      // pembungkus sekelompok tautan kalau suatu saat itu lebih praktis.
      const berlabel = tautan.closest('[data-wa]');
      kirimEventDataLayer(
        eventKlikWhatsapp({
          href: tautan.href,
          sumber: berlabel?.getAttribute('data-wa') ?? null,
          detail: tautan.closest('[data-wa-detail]')?.getAttribute('data-wa-detail') ?? null,
          label: tautan.getAttribute('aria-label') || tautan.textContent || '',
          halaman: window.location.pathname,
        })
      );
    };

    document.addEventListener('click', tangani, true);
    document.addEventListener('auxclick', tangani, true);
    return () => {
      document.removeEventListener('click', tangani, true);
      document.removeEventListener('auxclick', tangani, true);
    };
  }, []);

  return null;
}
