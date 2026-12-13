(function (global) {
  'use strict';

  var containerEl = null;
  var hideTimer = null;

  function ensureContainer() {
    if (typeof document === 'undefined') return null;
    if (containerEl && document.body.contains(containerEl)) return containerEl;
    containerEl = document.createElement('div');
    containerEl.id = 'ff-toast-region';
    containerEl.className = 'ff-toast-region';
    containerEl.setAttribute('aria-live', 'polite');
    containerEl.setAttribute('aria-atomic', 'true');
    document.body.appendChild(containerEl);
    return containerEl;
  }

  function dismissToast() {
    if (hideTimer) {
      global.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (!containerEl) return;
    containerEl.innerHTML = '';
  }

  function showToast(options) {
    var opts = typeof options === 'string' ? { message: options } : (options || {});
    var message = String(opts.message || '').trim();
    if (!message || typeof document === 'undefined') return;

    var region = ensureContainer();
    if (!region) return;
    dismissToast();

    var variant = opts.variant === 'error' || opts.variant === 'success' || opts.variant === 'warn'
      ? opts.variant
      : 'info';

    var toast = document.createElement('div');
    toast.className = 'ff-toast ff-toast--' + variant;
    toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');

    var textSpan = document.createElement('span');
    textSpan.className = 'ff-toast-message';
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    var actionsWrap = document.createElement('div');
    actionsWrap.className = 'ff-toast-actions';

    if (typeof opts.onUndo === 'function') {
      var undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'ff-toast-undo';
      undoBtn.textContent = opts.undoLabel || 'Undo';
      undoBtn.addEventListener('click', function () {
        dismissToast();
        opts.onUndo();
      });
      actionsWrap.appendChild(undoBtn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ff-toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', dismissToast);
    actionsWrap.appendChild(closeBtn);

    toast.appendChild(actionsWrap);
    region.appendChild(toast);

    var duration = Number(opts.duration) || (variant === 'error' || typeof opts.onUndo === 'function' ? 5000 : 3200);
    hideTimer = global.setTimeout(dismissToast, duration);
  }

  function getFocusableElements(container) {
    if (!container) return [];
    var selector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');
    return Array.prototype.slice.call(container.querySelectorAll(selector)).filter(function (el) {
      return el.offsetParent !== null || el.getClientRects().length > 0;
    });
  }

  function trapFocus(event, modalContainer) {
    if (!event || event.key !== 'Tab' || !modalContainer) return;
    var focusables = getFocusableElements(modalContainer);
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    var active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !modalContainer.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !modalContainer.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function setBackgroundInert(selectors, isInert) {
    if (typeof document === 'undefined' || !Array.isArray(selectors)) return;
    selectors.forEach(function (sel) {
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if ('inert' in el) {
          el.inert = Boolean(isInert);
        }
        if (isInert) {
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.removeAttribute('aria-hidden');
        }
      }
    });
  }

  var api = {
    showToast: showToast,
    dismissToast: dismissToast,
    trapFocus: trapFocus,
    getFocusableElements: getFocusableElements,
    setBackgroundInert: setBackgroundInert
  };

  global.FunFusionUI = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
