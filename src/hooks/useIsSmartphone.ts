import { useState, useEffect } from 'react';

/**
 * スマートフォン実機（iPhone / Androidスマホ）および狭幅タッチ環境のみを判定するフック。
 * PCブラウザや非タッチ環境では「喋って作成」を非稼働にするために使用する。
 */
function detectSmartphone(): boolean {
  if (typeof window === 'undefined') return false;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isPhoneUA = /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Mobile Safari/i.test(ua);

  const isNarrowViewport =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : window.innerWidth <= 767;

  const hasCoarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;

  const hasTouch =
    hasCoarsePointer ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);

  return isPhoneUA || (isNarrowViewport && hasTouch);
}

export function useIsSmartphone(): boolean {
  const [isSmartphone, setIsSmartphone] = useState<boolean>(() => detectSmartphone());

  useEffect(() => {
    const update = () => {
      setIsSmartphone(detectSmartphone());
    };

    update();
    window.addEventListener('resize', update);

    const mediaQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 767px)') : null;

    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', update);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(update);
      }
    }

    return () => {
      window.removeEventListener('resize', update);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', update);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(update);
        }
      }
    };
  }, []);

  return isSmartphone;
}
