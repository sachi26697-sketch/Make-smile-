'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export function useReveal<T extends HTMLElement>(delay = 0) {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return {
    ref,
    visibilityClass: isVisible ? 'is-visible' : '',
    style: { '--reveal-delay': `${delay}s` } as CSSProperties,
  };
}

export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const { ref, visibilityClass, style } = useReveal<HTMLDivElement>(delay);
  return (
    <div ref={ref} className={`reveal ${visibilityClass} ${className}`.trim()} style={style}>
      {children}
    </div>
  );
}
