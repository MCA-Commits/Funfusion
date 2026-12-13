import { useEffect } from 'react';

function getFocusableElements(container) {
  if (!container) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');
  return Array.from(container.querySelectorAll(selector)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0
  );
}

export function useFocusTrap(containerRef, isOpen, onClose) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const previouslyFocused = document.activeElement;
    const container = containerRef.current;

    if (container) {
      const focusables = getFocusableElements(container);
      const preferred = container.querySelector('[data-autofocus], input, textarea, select, button');
      if (preferred && typeof preferred.focus === 'function') {
        preferred.focus();
      } else if (focusables[0]) {
        focusables[0].focus();
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (typeof onClose === 'function') onClose();
        return;
      }
      if (event.key === 'Tab' && containerRef.current) {
        const focusables = getFocusableElements(containerRef.current);
        if (!focusables.length) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !containerRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !containerRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && document.contains(previouslyFocused) && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [containerRef, isOpen, onClose]);
}
