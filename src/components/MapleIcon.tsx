import React from 'react';

interface MapleIconProps {
  size?: number;
  color?: string;
  style?: React.CSSProperties;
}

/**
 * Icono oficial de marca MAPLE STYLE — hoja de maple de 11 puntas.
 * Dibujado a mano para la identidad visual de la tienda (neón ámbar).
 */
export const MapleIcon: React.FC<MapleIconProps> = ({ size = 16, color = 'currentColor', style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    aria-hidden="true"
    style={{ display: 'inline-block', flexShrink: 0, ...style }}
  >
    <path d="M12 1.2l1.75 4.35 3.05-1.45-1.05 3.9 4.05-.35-2.35 3.45 3.55 1.6-3.95 2.55 2.55 3.5-4.55-.75.15 4.15h-1.4l.15-4.15-4.55.75 2.55-3.5-3.95-2.55 3.55-1.6-2.35-3.45 4.05.35-1.05-3.9 3.05 1.45L12 1.2zm0 15.35c.55 1.7.8 3.05.85 4.05h-1.7c.05-1 .3-2.35.85-4.05z" />
  </svg>
);

export default MapleIcon;
