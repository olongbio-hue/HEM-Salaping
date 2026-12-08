import React, { useEffect, useRef } from 'react';
import { useSchool } from '../context/SchoolContext';

/**
 * Lapisan global untuk kesan motion graphic & cahaya apabila sebarang butang
 * atau pautan navigasi disentuh, diklik, atau diketik.
 */
export const ButtonMotionLayer: React.FC = () => {
  const { lowDataMode } = useSchool();
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lowDataMode) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

    const activeTimeouts = new WeakMap<HTMLElement, number>();

    const triggerButtonMotion = (el: HTMLElement, clientX: number, clientY: number) => {
      // 1. Kesan denyutan cahaya & lantunan pada butang itu sendiri
      const existingTimeout = activeTimeouts.get(el);
      if (existingTimeout) {
        window.clearTimeout(existingTimeout);
      }
      el.classList.remove('hem-btn-touched');
      requestAnimationFrame(() => {
        el.classList.add('hem-btn-touched');
      });

      const timer = window.setTimeout(() => {
        el.classList.remove('hem-btn-touched');
        activeTimeouts.delete(el);
      }, 480);
      activeTimeouts.set(el, timer);

      // 2. Kesan gelombang cahaya lembut pada titik sentuhan
      const container = overlayRef.current;
      if (!container || (clientX === 0 && clientY === 0)) return;

      const ring = document.createElement('span');
      ring.className = 'hem-touch-ring';
      ring.style.left = `${clientX}px`;
      ring.style.top = `${clientY}px`;
      container.appendChild(ring);

      window.setTimeout(() => {
        ring.remove();
      }, 520);
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget) return;

      const interactive = rawTarget.closest(
        'button, a[href], [role="button"]'
      ) as HTMLElement | null;

      if (!interactive) return;
      if (interactive.hasAttribute('disabled')) return;
      if (interactive.getAttribute('aria-disabled') === 'true') return;
      if (interactive.classList.contains('no-btn-motion')) return;

      triggerButtonMotion(interactive, e.clientX, e.clientY);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const active = document.activeElement as HTMLElement | null;
      if (!active) return;
      if (!active.matches('button, a[href], [role="button"]')) return;
      if (active.hasAttribute('disabled') || active.getAttribute('aria-disabled') === 'true') return;

      const rect = active.getBoundingClientRect();
      triggerButtonMotion(active, rect.left + rect.width / 2, rect.top + rect.height / 2);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [lowDataMode]);

  if (lowDataMode) return null;

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden"
    />
  );
};
