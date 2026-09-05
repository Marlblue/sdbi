'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Kunci panitia/admin yang tersimpan di localStorage, dibaca sebagai external
 * store lewat useSyncExternalStore.
 *
 * Cara yang lebih jelas, `useEffect` yang membaca localStorage lalu memanggil
 * setState, memicu render bertingkat dan ditolak aturan lint React yang
 * dipasang di CI. useSyncExternalStore memang dibuat untuk kasus ini: nilai di
 * luar React yang harus ikut memicu render, dengan snapshot server terpisah
 * supaya hasil render di server (yang tidak punya localStorage) tidak bentrok
 * dengan hidrasi di browser.
 */

/** Perubahan dari tab lain datang lewat event 'storage'; dari tab ini sendiri lewat sini. */
const listeners = new Set<() => void>();

/**
 * Umur kunci yang diingat browser panitia.
 *
 * Kuncinya statis dan dipakai bersama seluruh panitia, jadi tidak ada cara
 * mencabut akses satu HP tanpa mengganti kunci untuk semua orang. Batas waktu
 * ini yang menggantikannya: HP yang hilang atau dipinjam sehari setelah acara
 * tidak lagi membawa kunci yang hidup. Sehari penuh dipilih supaya panitia tidak
 * perlu mengetik ulang di tengah acara, yang justru mendorong kunci itu ditulis
 * di tempat yang lebih mudah bocor.
 */
const MASA_BERLAKU_MS = 24 * 60 * 60 * 1000;

interface KunciTersimpan {
  kunci: string;
  /** Epoch ms saat kunci ini berhenti dipakai. */
  sampai: number;
}

export function readStoredKey(name: string): string | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(name);
  } catch {
    // Mode privat / cookie diblokir: perlakukan seperti belum pernah login.
    return null;
  }
  if (!raw) return null;

  // Tanpa efek samping, sengaja: fungsi ini dipakai sebagai getSnapshot
  // useSyncExternalStore, jadi dipanggil SAAT render. Membuang entri basi dari
  // sini berarti memberi tahu listener di tengah render, yaitu persis update
  // saat render yang dilarang React. Entri kedaluwarsa cukup dibaca sebagai
  // "belum login": nilainya tidak pernah dipercaya tanpa lolos pemeriksaan di
  // bawah, dan tertimpa sendiri begitu panitia mengetik kuncinya lagi.
  let tersimpan: KunciTersimpan;
  try {
    tersimpan = JSON.parse(raw) as KunciTersimpan;
  } catch {
    // Nilai dari versi sebelum ada masa berlaku: kunci polos tanpa tenggat.
    // Dibaca sebagai kedaluwarsa, bukan diberi tenggat baru diam-diam, supaya
    // tidak ada kunci yang lolos hidup selamanya cuma karena tersimpan lebih
    // dulu. Ongkosnya satu kali ketik ulang.
    return null;
  }

  if (
    typeof tersimpan?.kunci !== 'string' ||
    typeof tersimpan?.sampai !== 'number' ||
    Date.now() >= tersimpan.sampai
  ) {
    return null;
  }

  return tersimpan.kunci;
}

export function writeStoredKey(name: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(name);
    else {
      const tersimpan: KunciTersimpan = { kunci: value, sampai: Date.now() + MASA_BERLAKU_MS };
      localStorage.setItem(name, JSON.stringify(tersimpan));
    }
  } catch {
    // Penyimpanan ditolak browser: sesi ini tetap jalan, hanya tidak diingat.
  }
  for (const listener of listeners) listener();
}

export function useStoredKey(name: string): string | null {
  const subscribe = useCallback((onStoreChange: () => void) => {
    listeners.add(onStoreChange);
    window.addEventListener('storage', onStoreChange);
    return () => {
      listeners.delete(onStoreChange);
      window.removeEventListener('storage', onStoreChange);
    };
  }, []);

  return useSyncExternalStore(
    subscribe,
    () => readStoredKey(name),
    // Di server tidak ada kunci tersimpan, jadi yang dirender selalu layar
    // gerbang kunci, sama seperti kunjungan pertama di browser.
    () => null
  );
}
