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

export function TinyTagsMark({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 6C2 4.89543 2.89543 4 4 4H14.5858C15.1162 4 15.6249 4.21071 16 4.58579L21.4142 10C22.5188 11.1046 22.5188 12.8954 21.4142 14L16 19.4142C15.6249 19.7893 15.1162 20 14.5858 20H4C2.89543 20 2 19.1046 2 18V6ZM16.5 14C17.6046 14 18.5 13.1046 18.5 12C18.5 10.8954 17.6046 10 16.5 10C15.3954 10 14.5 10.8954 14.5 12C14.5 13.1046 15.3954 14 16.5 14Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function IconBag({ size = 16 }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M40 88h176l12 128a12 12 0 0 1-12 12H40a12 12 0 0 1-12-12z" />
      <path d="M88 88V68a40 40 0 0 1 80 0v20" />
    </svg>
  );
}
