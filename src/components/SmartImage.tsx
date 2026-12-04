import { useEffect, useRef, useState, type CSSProperties, type MouseEventHandler } from 'react';
import { ImageOff, RefreshCw } from 'lucide-react';
import { MapleIcon } from './MapleIcon';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  style?: CSSProperties;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
  title?: string;
  variant?: 'card' | 'compact' | 'hero' | 'thumb';
  showRetryOnError?: boolean;
  onClick?: MouseEventHandler<HTMLImageElement>;
}

/**
 * Imagen con carga elegante: shimmer de fondo + anillo giratorio con la hoja
 * maple de MAPLE STYLE mientras la foto llega (nunca texto feo de alt).
 */
export function SmartImage({
  src,
  alt,
  className = '',
  wrapperClassName = '',
  style,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  width,
  height,
  title,
  variant = 'card',
  showRetryOnError = false,
  onClick,
}: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setStatus('loaded');
    } else {
      setStatus('loading');
    }
    setRetryCount(0);
  }, [src]);

  // Reintento silencioso único ante redes lentas o fallos transitorios
  useEffect(() => {
    if (status !== 'error' || retryCount >= 1) return;
    const timer = window.setTimeout(() => {
      setRetryCount((n) => n + 1);
      setStatus('loading');
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [status, retryCount]);

  const effectiveSrc =
    retryCount > 0 && src
      ? `${src}${src.includes('?') ? '&' : '?'}r=${retryCount}`
      : src;

  const handleManualRetry = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setRetryCount((n) => n + 1);
    setStatus('loading');
  };

  return (
    <span
      className={`smart-img-wrap smart-img-wrap--${variant}${
        wrapperClassName ? ` ${wrapperClassName}` : ''
      }`}
    >
      {status === 'loading' && (
        <span className="smart-img-loader" aria-hidden="true">
          <span className="smart-img-shimmer" />
          <span className="smart-img-center">
            <span className="smart-img-spinner" />
            {variant !== 'compact' && variant !== 'thumb' && (
              <span className="smart-img-brand">
                <MapleIcon size={13} color="var(--maple-400, #ff6a00)" />
              </span>
            )}
          </span>
        </span>
      )}

      {status === 'error' && retryCount >= 1 && (
        <span className="smart-img-fallback">
          <ImageOff size={variant === 'compact' || variant === 'thumb' ? 14 : 20} />
          {variant !== 'compact' && variant !== 'thumb' && <small>Foto no disponible</small>}
          {showRetryOnError && (
            <button type="button" className="smart-img-retry" onClick={handleManualRetry} aria-label={`Reintentar cargar ${alt}`}>
              <RefreshCw size={12} />
              <span>Reintentar</span>
            </button>
          )}
        </span>
      )}

      <img
        ref={imgRef}
        src={effectiveSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        width={width}
        height={height}
        title={title}
        style={style}
        onClick={onClick}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={`smart-img is-${status}${className ? ` ${className}` : ''}`}
      />
    </span>
  );
}

export default SmartImage;
