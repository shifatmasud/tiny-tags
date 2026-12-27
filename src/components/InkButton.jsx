import React, { forwardRef, useEffect, useRef } from 'react';
import { bindInk, inkKeyDown, inkKeyUp } from './inkButton.js';

/**
 * Pure clip-path ink-flood button.
 * Base layer and ink mask overlay share identical static geometry:
 * NO text slide, NO icon slide, NO opacity fade on state change.
 * Content swaps are revealed strictly by the circular ink fill mask.
 */
export const InkButton = forwardRef(function InkButton(
  {
    as = 'button',
    type,
    sm = false,
    full = false,
    icon = false,
    light = false,
    noRoll = true,
    disabled = false,
    className = '',
    children,
    onKeyDown,
    onKeyUp,
    ...rest
  },
  forwardedRef
) {
  const localRef = useRef(null);

  const setRef = (node) => {
    localRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };

  useEffect(() => {
    const el = localRef.current;
    if (!el || disabled) return undefined;
    return bindInk(el, icon ? 'sound' : 'cta');
  }, [icon, disabled]);

  const Tag = as;
  const classes = [
    'pill--ink',
    sm ? 'pill--ink-sm' : '',
    full ? 'pill--ink-full' : '',
    icon ? 'pill--ink-icon' : '',
    light ? 'pill--ink-light' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');

  const handleKeyDown = (e) => {
    if (!disabled && (e.key === 'Enter' || e.key === ' ') && localRef.current) {
      inkKeyDown(localRef.current);
    }
    if (onKeyDown) onKeyDown(e);
  };

  const handleKeyUp = (e) => {
    if (!disabled && (e.key === 'Enter' || e.key === ' ') && localRef.current) {
      inkKeyUp(localRef.current);
    }
    if (onKeyUp) onKeyUp(e);
  };

  return (
    <Tag
      ref={setRef}
      type={Tag === 'button' ? type || 'button' : undefined}
      className={classes}
      disabled={Tag === 'button' ? disabled : undefined}
      aria-disabled={Tag !== 'button' && disabled ? true : undefined}
      data-no-roll={noRoll ? '' : undefined}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...rest}
    >
      <span className="ink-base">{children}</span>
      <span className="ink" aria-hidden="true">
        {children}
      </span>
    </Tag>
  );
});
