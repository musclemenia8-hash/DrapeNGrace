import { useEffect, useState } from 'react';

interface NetworkInformationLike extends EventTarget {
  effectiveType?: 'slow-2g' | '2g' | '3g' | '4g';
  saveData?: boolean;
  downlink?: number;
}

export interface NetworkQuality {
  effectiveType: 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';
  saveData: boolean;
  isVerySlow: boolean;
  isSlow: boolean;
  isOnline: boolean;
  allowVideoAutoplay: boolean;
  allowPrefetch: boolean;
  preferCompactImages: boolean;
  isPageVisible: boolean;
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  return nav.connection || nav.mozConnection || nav.webkitConnection;
}

function readSnapshot(): Omit<NetworkQuality, 'isPageVisible' | 'isOnline'> {
  const conn = getConnection();
  const effectiveType = conn?.effectiveType || 'unknown';
  const saveData = Boolean(conn?.saveData);
  const downlink = typeof conn?.downlink === 'number' ? conn.downlink : null;
  const isVerySlow = saveData || effectiveType === 'slow-2g' || effectiveType === '2g';
  const isSlow =
    isVerySlow || effectiveType === '3g' || (downlink !== null && downlink > 0 && downlink < 1.8);

  return {
    effectiveType,
    saveData,
    isVerySlow,
    isSlow,
    // Allow muted inline hero videos on 3G/4G/Wi-Fi/unknown connections instead of silently blocking playback.
    // Only disable automatic video streaming when the user explicitly enables Data Saver or is on 2G/slow-2g.
    allowVideoAutoplay: !saveData && effectiveType !== 'slow-2g' && effectiveType !== '2g',
    allowPrefetch: !isSlow && !saveData,
    preferCompactImages: isSlow || saveData,
  };
}

/**
 * Progressive, feature-detected network and connectivity awareness hook.
 * Safely defaults to balanced playback when the Network Information API is unavailable.
 */
export function useNetworkQuality(): NetworkQuality {
  const [net, setNet] = useState<Omit<NetworkQuality, 'isPageVisible' | 'isOnline'>>(() =>
    readSnapshot()
  );
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  useEffect(() => {
    const conn = getConnection();
    const handleConnChange = () => setNet(readSnapshot());
    const handleVisibility = () => setIsPageVisible(!document.hidden);
    const handleOnline = () => {
      setIsOnline(true);
      setNet(readSnapshot());
    };
    const handleOffline = () => setIsOnline(false);

    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', handleConnChange);
    }
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      if (conn && typeof conn.removeEventListener === 'function') {
        conn.removeEventListener('change', handleConnChange);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { ...net, isPageVisible, isOnline };
}
