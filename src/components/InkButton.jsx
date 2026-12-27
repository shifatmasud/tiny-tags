import { useEffect, useRef } from 'react';
import { bindInk } from './inkButton.js';

export function InkButton({
  as = 'button',
  href,
  type = 'button',
  sm = false,
  light = false,
  noRoll = false,
  disabled = false,
  className = '',
  kind = 'cta',
  onClick,
  children,
  ...rest
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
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
        ref={ref}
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
      ref={ref}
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
