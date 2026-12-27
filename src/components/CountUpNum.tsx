'use client';

import React, { useEffect, useState } from 'react';
import { animate } from 'motion/react';

interface CountUpNumProps {
  from: number;
  to: number;
  duration?: number;
  suffix?: string;
}

/**
 * Toss-style tactile number roll-up powered by motion/react.
 */
export function CountUpNum({ from, to, duration = 0.65, suffix = '' }: CountUpNumProps) {
  const [val, setVal] = useState(from);

  useEffect(() => {
    const controls = animate(from, to, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setVal(Math.round(latest)),
    });
    return () => controls.stop();
  }, [from, to, duration]);

  return (
    <>
      {val}
      {suffix}
    </>
  );
}
