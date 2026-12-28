import React, { forwardRef, useEffect, useRef } from 'react';
import { bindInk } from './inkButton.js';

/**
 * Pure clip-path Material 3 semi-transparent state-layer ink button.
 * Content sits on .ink-base above the translucent .ink state-layer overlay
 * so text and icons remain crisp with zero doubled glyphs.
 */
export const InkButton = forwardRef(function InkButton(
  {
    as = 'button',
    type,
    sm = false,
    full = false,
    icon = false,
    light = false,
    secondary = false,
    ghost = false,
    compact = false,
    xs = false,
    disabled = false,
    className = '',
    children,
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
    secondary ? 'pill--ink-secondary' : '',
    ghost ? 'pill--ink-ghost' : '',
    compact ? 'pill--ink-compact' : '',
    xs ? 'pill--ink-xs' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');


  return (
    <Tag
      ref={setRef}
      type={Tag === 'button' ? type || 'button' : undefined}
      className={classes}
      disabled={Tag === 'button' ? disabled : undefined}
      aria-disabled={Tag !== 'button' && disabled ? true : undefined}
      {...rest}
    >
      <span className="ink" aria-hidden="true" />
      <span className="ink-base">{children}</span>
    </Tag>
  );
});
