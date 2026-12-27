import { useEffect, useRef } from 'react';
import { bindInk } from './inkButton.js';

export function InkButton({
  ref: externalRef,
  as = 'button',
  href,
  type = 'button',
  sm = false,
  light = false,
  icon = false,
  full = false,
  noRoll = false,
  disabled = false,
  className = '',
  kind = 'cta',
  onClick,
  children,
  ...rest
}) {
  const internalRef = useRef(null);

  const setRefs = (node) => {
    internalRef.current = node;
    if (typeof externalRef === 'function') {
      externalRef(node);
    } else if (externalRef && typeof externalRef === 'object') {
      externalRef.current = node;
    }
  };

  useEffect(() => {
    const el = internalRef.current;
    if (!el || disabled) return undefined;
    const unbind = bindInk(el, kind);
    return () => {
      if (typeof unbind === 'function') unbind();
    };
  }, [kind, disabled]);

  const cls = [
    'pill-btn',
    'pill--ink',
    'L',
    sm ? 'pill--ink-sm' : '',
    light ? 'pill--ink-light' : '',
    icon ? 'pill--ink-icon' : '',
    full ? 'pill--ink-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      <span className="sroll lab ink-par">
        <span className="ir-a ink-inner">{children}</span>
        {!noRoll && (
          <span className="ir-b ink-inner" aria-hidden="true">
            {children}
          </span>
        )}
      </span>
      <span className="ink" aria-hidden="true">
        <span className="sroll lab ink-par" aria-hidden="true">
          <span className="ir-a ink-inner">{children}</span>
          {!noRoll && (
            <span className="ir-b ink-inner" aria-hidden="true">
              {children}
            </span>
          )}
        </span>
      </span>
    </>
  );

  if (as === 'a') {
    return (
      <a
        ref={setRefs}
        href={href}
        className={cls}
        data-no-roll={noRoll ? '' : undefined}
        onClick={onClick}
        {...rest}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      ref={setRefs}
      type={type}
      className={cls}
      disabled={disabled}
      data-no-roll={noRoll ? '' : undefined}
      onClick={onClick}
      {...rest}
    >
      {inner}
    </button>
  );
}
