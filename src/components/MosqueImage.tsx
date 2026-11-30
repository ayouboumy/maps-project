import { useState, useEffect } from 'react';
import fallbackMosqueImg from '../assets/images/mosque_fallback_hero_1796073342674.jpg';
import { cn } from '../lib/utils';

interface MosqueImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export default function MosqueImage({ src, alt, className }: MosqueImageProps) {
  const [imgSrc, setImgSrc] = useState<string>(src || fallbackMosqueImg);

  useEffect(() => {
    setImgSrc(src || fallbackMosqueImg);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => {
        if (imgSrc !== fallbackMosqueImg) {
          setImgSrc(fallbackMosqueImg);
        }
      }}
      className={cn('bg-emerald-950/10 dark:bg-gray-800', className)}
    />
  );
}
