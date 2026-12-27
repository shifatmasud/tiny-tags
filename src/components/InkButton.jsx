import React, { forwardRef, useEffect, useRef } from 'react';
import { bindInk, inkKeyDown, inkKeyUp } from './inkButton.js';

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
    secondary ? 'pill--ink-secondary' : '',
    ghost ? 'pill--ink-ghost' : '',
    compact ? 'pill--ink-compact' : '',
    xs ? 'pill--ink-xs' : '',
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
      <span className="ink" aria-hidden="true" />
      <span className="ink-base">{children}</span>
    </Tag>
  );
});
