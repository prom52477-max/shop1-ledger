import React, { useEffect, useRef } from 'react';
import { createMountainBaseTextures, paintBackdropCanvas } from '../../utils/mountainScene';

interface ResponsiveBackdropProps {
  isNight: boolean;
}

/**
 * Zero-lag static procedural backdrop for mobile, tablet, and compact laptop viewports.
 * Uses GPU-composited opacity crossfade with zero WebGL, blur, or scroll JS overhead.
 */
export const ResponsiveBackdrop: React.FC<ResponsiveBackdropProps> = ({ isNight }) => {
  const dayRef = useRef<HTMLCanvasElement>(null);
  const nightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const textures = createMountainBaseTextures();
    const maxW = window.innerWidth < 768 ? 720 : 1440;
    if (dayRef.current) paintBackdropCanvas(dayRef.current, textures.day, maxW);
    if (nightRef.current) paintBackdropCanvas(nightRef.current, textures.night, maxW);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="no-print fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[var(--lg-outer)]"
    >
      <canvas
        ref={dayRef}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <canvas
        ref={nightRef}
        className={[
          'absolute inset-0 w-full h-full object-cover transition-opacity duration-[1400ms] ease-in-out',
          isNight ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      />
      <div
        className="absolute inset-0 transition-colors duration-[1400ms]"
        style={{
          background: isNight
            ? 'linear-gradient(180deg, rgba(6,13,27,0.34) 0%, rgba(6,13,27,0.18) 55%, rgba(5,11,22,0.42) 100%)'
            : 'linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.06) 55%, rgba(15,28,46,0.12) 100%)',
        }}
      />
    </div>
  );
};
