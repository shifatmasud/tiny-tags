import React from 'react';

const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 256 256',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 18,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
};

export function IconCopy({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size}>
      <rect x="40" y="88" width="128" height="128" rx="16" />
      <path d="M88 88V56a16 16 0 0 1 16-16h96a16 16 0 0 1 16 16v96a16 16 0 0 1-16 16h-32" />
    </svg>
  );
}

export function IconCheck({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size} strokeWidth={22}>
      <polyline points="40 144 96 200 224 72" />
    </svg>
  );
}

export function IconPlus({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size} strokeWidth={20}>
      <line x1="40" y1="128" x2="216" y2="128" />
      <line x1="128" y1="40" x2="128" y2="216" />
    </svg>
  );
}

export function IconX({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size} strokeWidth={22}>
      <line x1="200" y1="56" x2="56" y2="200" />
      <line x1="200" y1="200" x2="56" y2="56" />
    </svg>
  );
}

export function IconArrowUpRight({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size} strokeWidth={20}>
      <line x1="64" y1="192" x2="192" y2="64" />
      <polyline points="88 64 192 64 192 168" />
    </svg>
  );
}

export function IconSpeakerOn({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l72-56v192l-72-56z" />
      <path d="M190.6 105.4a32 32 0 0 1 0 45.2" />
      <path d="M214.6 81.4a66 66 0 0 1 0 93.2" />
    </svg>
  );
}

export function IconSpeakerOff({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l72-56v192l-72-56z" />
      <line x1="240" y1="104" x2="192" y2="152" />
      <line x1="240" y1="152" x2="192" y2="104" />
    </svg>
  );
}

export function IconSearch({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size}>
      <circle cx="112" cy="112" r="72" />
      <line x1="164" y1="164" x2="216" y2="216" />
    </svg>
  );
}

export function TinyTagsMark({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <polygon points="4,3 19,3 22,8.5 1,8.5" fill="currentColor" />
      <polygon points="14.2,9.8 20.6,9.8 11.4,17.8 8.0,15.0" fill="currentColor" />
      <polygon points="7.4,15.6 11.8,19.3 16.2,15.6 16.2,19.4 11.8,23.2 7.4,19.4" fill="currentColor" />
    </svg>
  );
}
