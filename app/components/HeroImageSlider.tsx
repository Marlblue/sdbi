'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

const SLIDES = [
  '/hero-images/hero-slide-1.webp',
  '/hero-images/hero-slide-2.webp',
  '/hero-images/hero-slide-3.webp',
  '/hero-images/hero-slide-4.webp',
];

const INTERVAL_MS = 4000;

export default function HeroImageSlider() {
  const [active, setActive] = useState(0);
  // Slides 2-4 sit in the viewport from the start, stacked under slide 1 at
  // opacity 0. `loading="lazy"` does not hold them back there — the browser
  // loads anything that intersects the viewport — so all four raced on first
  // paint at High priority, 286 KB of which 206 KB is invisible for the next
  // four seconds. Rendering only slide 1 until the main thread goes idle keeps
  // that bandwidth for the hero background, which is the LCP element.
  const [restMounted, setRestMounted] = useState(false);

  useEffect(() => {
    const mount = () => setRestMounted(true);
    if (typeof requestIdleCallback === 'function') {
      // The timeout is the ceiling, not the target: on a busy main thread the
      // callback still has to fire well before the first rotation at 4s.
      const handle = requestIdleCallback(mount, { timeout: 2000 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(mount, 1500);
    return () => clearTimeout(handle);
  }, []);

  // Rotating before the other slides exist would fade slide 1 out to nothing,
  // so the timer waits for them.
  useEffect(() => {
    if (!restMounted) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [restMounted]);

  return (
    <div className="relative w-full aspect-[4/3]">
      {SLIDES.slice(0, restMounted ? SLIDES.length : 1).map((src, index) => (
        <Image
          key={src}
          src={src}
          alt={`SDBI - Digital Marketing Experts ${index + 1}`}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className={`object-cover transition-opacity duration-1000 ease-in-out ${
            index === active ? 'opacity-100' : 'opacity-0'
          }`}
          priority={index === 0}
        />
      ))}

      {/* Slide indicators */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
        {SLIDES.map((_, index) => (
          <span
            key={index}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === active ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
