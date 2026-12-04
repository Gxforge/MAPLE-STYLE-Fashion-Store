import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CarouselRailProps {
  className: string;
  label: string;
  children: React.ReactNode;
}

/** Scrollable by touch/keyboard, with buttons rather than a visible scrollbar. */
export const CarouselRail: React.FC<CarouselRailProps> = ({ className, label, children }) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ overflow: false, previous: false, next: false });

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      setEdges({ overflow: max > 2, previous: rail.scrollLeft > 2, next: rail.scrollLeft < max - 2 });
    };
    update();
    rail.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(rail);
    Array.from(rail.children).forEach(child => observer.observe(child));
    window.addEventListener('resize', update);
    return () => {
      rail.removeEventListener('scroll', update);
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [children]);

  const move = (direction: number) => {
    const rail = railRef.current;
    if (rail) rail.scrollBy({ left: direction * Math.max(160, rail.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <div className="carousel-wrap">
      <div ref={railRef} className={className} tabIndex={0} role="region" aria-label={`${label}, desplazamiento horizontal`}>
        {children}
      </div>
      {edges.overflow && <>
        <button type="button" className="carousel-arrow carousel-arrow-prev" onClick={() => move(-1)} disabled={!edges.previous} aria-label={`Anterior: ${label}`}><ChevronLeft size={19} /></button>
        <button type="button" className="carousel-arrow carousel-arrow-next" onClick={() => move(1)} disabled={!edges.next} aria-label={`Siguiente: ${label}`}><ChevronRight size={19} /></button>
      </>}
    </div>
  );
};
