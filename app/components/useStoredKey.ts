'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Kunci panitia/admin yang tersimpan di localStorage, dibaca sebagai external
 * store lewat useSyncExternalStore.
 *
 * Cara yang lebih jelas — `useEffect` yang membaca localStorage lalu memanggil
 * setState — memicu render bertingkat dan ditolak aturan lint React yang
 * dipasang di CI. useSyncExternalStore memang dibuat untuk kasus ini: nilai di
 * luar React yang harus ikut memicu render, dengan snapshot server terpisah
 * supaya hasil render di server (yang tidak punya localStorage) tidak bentrok
 * dengan hidrasi di browser.
 */

/** Perubahan dari tab lain datang lewat event 'storage'; dari tab ini sendiri lewat sini. */
const listeners = new Set<() => void>();

export function readStoredKey(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    // Mode privat / cookie diblokir: perlakukan seperti belum pernah login.
    return null;
  }
}

export function writeStoredKey(name: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  } catch {
    // Penyimpanan ditolak browser — sesi ini tetap jalan, hanya tidak diingat.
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
    // gerbang kunci — sama seperti kunjungan pertama di browser.
    () => null
  );
}
