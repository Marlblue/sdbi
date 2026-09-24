"use client";

import {
  useEffect,
  useRef,
  type ReactNode,
  type ElementType,
  type JSX,
} from "react";

// One motion for the whole site. There used to be seven (slides from both
// sides, scale, blur) at 500-900ms picked per call site, which read as noise
// rather than polish; a short rise is enough to say "this just arrived".
// blur-in in particular was dropped because animating filter is expensive on
// the low-end phones most visitors use.
const DURATION_MS = 500;
const OFFSET_PX = 16;
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

// Call sites stagger lists with delay={index * N}. Uncapped, the last card of
// a long list (job openings, portfolio) waited well over a second after it was
// already on screen, so the stagger is clamped here instead of at every site.
const MAX_DELAY_MS = 300;

interface AnimateOnScrollProps {
  children: ReactNode;
  /** Delay in milliseconds, clamped to MAX_DELAY_MS */
  delay?: number;
  /** Extra CSS class names */
  className?: string;
  /** Render as a specific HTML tag */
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

    // The server renders everything visible and this effect only runs after
    // hydration. Hiding what is already on screen at that point made it
    // appear, vanish, then fade back in, so it is left alone and only content
    // still below the fold (which nobody has seen yet) gets hidden. Hiding via
    // CSS before hydration was rejected: on a slow phone the first screen
    // would stay blank until the JS arrived.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.opacity = "0";
    el.style.transform = `translateY(${OFFSET_PX}px)`;

    const wait = Math.min(Math.max(delay, 0), MAX_DELAY_MS);
    let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();

        // Only opacity and transform: "transition: all" used to override the
        // element's own hover transitions, making hover on cards lag.
        el.style.transition = `opacity ${DURATION_MS}ms ${EASING} ${wait}ms, transform ${DURATION_MS}ms ${EASING} ${wait}ms`;
        el.style.willChange = "opacity, transform";
        // Clearing rather than setting 1/none hands control back to the
        // element's own classes.
        el.style.opacity = "";
        el.style.transform = "";

        // will-change kept every revealed block on its own GPU layer for the
        // rest of the visit, which made scrolling heavy on cheap phones.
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

  // ElementType rather than `any`: it still accepts every intrinsic tag, but
  // keeps ref/className checked instead of switching type-checking off here.
  const Component = Tag as ElementType;

  return (
    <Component ref={ref} className={className}>
      {children}
    </Component>
  );
}
