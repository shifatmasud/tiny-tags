import React, { useEffect, useRef } from 'react';
import { bindLogo3D, DEFAULT_LOGO_PATH_D } from './logo3d.js';

/**
 * Reusable interactive 3D extruded SVG logo mark ported from shifatmasud/cost-of-design.
 * Renders the flat SVG immediately as zero-CLS fallback, then upgrades via the shared
 * logo3d engine (pointer tilt, 1:1 horizontal drag scrub + momentum snap, 1500ms spin on click).
 */
export function Logo3D({
  className = 'foot-mark',
  href = 'https://shifatmasud-framer.vercel.app/',
  ariaLabel = 'Shifat Masud, portfolio',
  pathD = DEFAULT_LOGO_PATH_D,
  fill = 'var(--content-7)',
  pad,
  ...rest
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    return bindLogo3D(el, pad ? { pad } : undefined);
  }, [pad]);

  return (
    <a
      ref={ref}
      className={className}
      href={href}
      aria-label={ariaLabel}
      draggable="false"
      {...rest}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-2 -2 204 204"
        aria-hidden="true"
      >
        <path fill={fill} d={pathD} />
      </svg>
    </a>
  );
}
