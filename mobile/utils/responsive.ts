import { useWindowDimensions } from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  scale: number;
  isCompactHeight: boolean;
  cardScale: number;
}

/**
 * Computes responsive scale factors for landscape phones, tablets, and web viewports.
 * Baseline design: 844 x 390 (standard landscape smartphone).
 */
export function useResponsiveLayout(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const safeW = Math.max(width, 320);
  const safeH = Math.max(height, 300);

  const rawScale = Math.min(safeW / 844, safeH / 390);
  const scale = Math.max(0.76, Math.min(1.32, rawScale));
  const cardScale = Math.max(0.78, Math.min(1.25, rawScale));

  return {
    width: safeW,
    height: safeH,
    scale,
    isCompactHeight: safeH < 375,
    cardScale,
  };
}
