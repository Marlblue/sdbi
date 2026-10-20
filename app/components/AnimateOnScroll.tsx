"use client";

import {
  useEffect,
  useRef,
  type ReactNode,
  type ElementType,
  type JSX,
} from "react";

// Satu gerakan untuk seluruh situs: naik sedikit sudah cukup bilang "ini baru muncul".
// Tanpa blur, karena menganimasikan filter berat di HP murah yang dipakai kebanyakan
// pengunjung.
const DURATION_MS = 500;
const OFFSET_PX = 16;
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

// Daftar memakai delay={index * N}. Tanpa batas, kartu terakhir daftar panjang (lowongan,
// portofolio) menunggu lebih dari sedetik padahal sudah di layar.
const MAX_DELAY_MS = 300;

interface AnimateOnScrollProps {
  children: ReactNode;
  /** Jeda dalam milidetik, dibatasi MAX_DELAY_MS */
  delay?: number;
  /** Kelas CSS tambahan */
  className?: string;
  /** Tag HTML yang dirender */
  as?: keyof JSX.IntrinsicElements;
}

export default function AnimateOnScroll({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: AnimateOnScrollProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Efek ini jalan setelah hidrasi. Menyembunyikan yang sudah di layar membuatnya muncul,
    // hilang, lalu muncul lagi, jadi yang disembunyikan cuma konten di bawah layar. Tidak
    // disembunyikan lewat CSS sebelum hidrasi: di HP lambat layar pertama kosong sampai JS tiba.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.opacity = "0";
    el.style.transform = `translateY(${OFFSET_PX}px)`;

    const wait = Math.min(Math.max(delay, 0), MAX_DELAY_MS);
    let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();

        // Hanya opacity dan transform: "transition: all" menimpa transisi hover elemennya.
        el.style.transition = `opacity ${DURATION_MS}ms ${EASING} ${wait}ms, transform ${DURATION_MS}ms ${EASING} ${wait}ms`;
        el.style.willChange = "opacity, transform";
        // Dikosongkan, bukan diisi 1/none, supaya kendali kembali ke kelas elemennya.
        el.style.opacity = "";
        el.style.transform = "";

        // will-change dilepas: dibiarkan, tiap blok menempati layer GPU sendiri dan scroll di
        // HP murah jadi berat.
        cleanupTimer = setTimeout(() => {
          el.style.transition = "";
          el.style.willChange = "";
        }, DURATION_MS + wait + 50);
      },
      { rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      clearTimeout(cleanupTimer);
    };
  }, [delay]);

  // ElementType, bukan `any`: tetap menerima semua tag, tapi ref/className tetap dicek tipenya.
  const Component = Tag as ElementType;

  return (
    <Component ref={ref} className={className}>
      {children}
    </Component>
  );
}
