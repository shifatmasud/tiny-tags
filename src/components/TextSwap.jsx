import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const SPRING_SWAP = { type: 'spring', stiffness: 420, damping: 36, mass: 0.72 };

export function TextSwap({ text, bg = 'var(--white)', className = '', style, align = 'left', as = 'span' }) {
  const nextIdRef = useRef(1);
  const [layers, setLayers] = useState([{ id: 0, text, settled: true }]);

  useEffect(() => {
    setLayers((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.text === text) return prev;
      return [...prev.slice(-2), { id: nextIdRef.current++, text, settled: false }];
    });
  }, [text]);

  const handleComplete = (id) => {
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      return [{ ...prev[idx], settled: true }];
    });
  };

  const Tag = as;
  const justify = align === 'center' ? 'center' : align === 'right' ? 'end' : 'start';

  return (
    <Tag className={`text-swap ${className}`} style={{ justifyItems: justify, ...style }}>
      {layers.map((layer, index) => (
        <motion.span
          key={layer.id}
          className="text-swap-layer"
          style={{ backgroundColor: bg, zIndex: index + 1, justifySelf: justify }}
          initial={layer.settled ? false : { y: '108%' }}
          animate={{ y: '0%' }}
          transition={layer.settled ? { duration: 0 } : SPRING_SWAP}
          onAnimationComplete={!layer.settled ? () => handleComplete(layer.id) : undefined}
          aria-hidden={index < layers.length - 1 ? true : undefined}
        >
          {layer.text}
        </motion.span>
      ))}
    </Tag>
  );
}
