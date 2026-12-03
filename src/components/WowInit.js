'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function WowInit() {
  const pathname = usePathname();

  useEffect(() => {
    let timeoutId;
    let attempts = 0;
    const maxAttempts = 50;

    const initWow = () => {
      if (typeof window !== 'undefined' && window.WOW) {
        try {
          // Stop the previous instance first – every WOW.init() starts its own
          // setInterval, so without this they pile up on each page change.
          if (window.__wowInstance && typeof window.__wowInstance.stop === 'function') {
            window.__wowInstance.stop();
          }
          const wow = new window.WOW({
            boxClass: 'wow',
            animateClass: 'animated',
            offset: 0,
            mobile: true,
            live: false,
          });
          window.__wowInstance = wow;
          wow.init();
        } catch (e) {
          console.warn('WOW.js initialization failed:', e);
        }
      } else if (attempts < maxAttempts) {
        attempts++;
        timeoutId = setTimeout(initWow, 100);
      }
    };

    // Wait for the browser to finish any pending paint/hydration
    timeoutId = setTimeout(initWow, 300);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [pathname]);

  return null;
}