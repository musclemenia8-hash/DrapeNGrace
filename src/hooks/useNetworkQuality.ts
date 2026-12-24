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

function readSnapshot(): Omit<NetworkQuality, 'isPageVisible'> {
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
    allowVideoAutoplay: !isSlow && !saveData,
    allowPrefetch: !isSlow && !saveData,
    preferCompactImages: isSlow || saveData,
  };
}

/**
 * Progressive, feature-detected network awareness hook.
 * Safely defaults to balanced settings when the Network Information API is unavailable.
 */
export function useNetworkQuality(): NetworkQuality {
  const [net, setNet] = useState<Omit<NetworkQuality, 'isPageVisible'>>(() => readSnapshot());
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );

  useEffect(() => {
    const conn = getConnection();
    const handleConnChange = () => setNet(readSnapshot());
    const handleVisibility = () => setIsPageVisible(!document.hidden);

    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', handleConnChange);
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (conn && typeof conn.removeEventListener === 'function') {
        conn.removeEventListener('change', handleConnChange);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return { ...net, isPageVisible };
}
