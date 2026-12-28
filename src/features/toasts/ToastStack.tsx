import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ToastItem } from '../../hooks/useToasts.js';
import { InkButton } from '../../components/InkButton.jsx';
import { IconBag, IconCheck, IconX } from '../../components/Icons.jsx';
import {
  SPACE,
  SIZE,
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../../tokens/designTokens.js';

export interface ToastStackProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  const [toastHovered, setToastHovered] = useState(false);

  return (
    <div
      className={`toast-stack ${toasts.length > 0 ? 'toast-stack-active' : ''}`}
      aria-live="polite"
      aria-atomic="false"
      style={{
        height:
          toastHovered && toasts.length > 1
            ? `${SIZE.controlXl + (toasts.length - 1) * SIZE.toastStep}px`
            : `${SIZE.controlXl}px`
      }}
      onMouseEnter={() => setToastHovered(true)}
      onMouseLeave={() => setToastHovered(false)}
    >
      <AnimatePresence initial={false}>
        {toasts.map((item, idx) => {
          const expandedY = -idx * SIZE.toastStep;
          const stackedY =
            idx === 0
              ? SPACE[0]
              : idx === 1
                ? -SPACE[3]
                : idx === 2
                  ? -SPACE[6]
                  : -SPACE[8];
          const stackedScale = idx === 0 ? 1 : idx === 1 ? 0.94 : idx === 2 ? 0.88 : 0.82;
          const stackedOpacity = idx === 0 ? 1 : idx === 1 ? 0.88 : idx === 2 ? 0.70 : 0.45;
          return (
            <motion.div
              key={item.id}
              className="toast-card"
              style={{ zIndex: 40 - idx }}
              initial={{ y: SPACE[10], scale: 0.92, opacity: 0 }}
              animate={{
                y: toastHovered ? expandedY : stackedY,
                scale: toastHovered ? 1 : stackedScale,
                opacity: toastHovered ? 1 : stackedOpacity,
                transition: MOTION_ENTER_TRANSITION
              }}
              exit={{
                y: SIZE.controlCompact,
                scale: 0.9,
                opacity: 0,
                transition: MOTION_EXIT_TRANSITION
              }}
              onClick={() => onDismiss(item.id)}
            >
              <span className="toast-card-content">
                <span className="toast-card-icon" aria-hidden="true">
                  {item.kind === 'bag' ? <IconBag size={12} /> : <IconCheck size={12} />}
                </span>
                <span className="toast-card-msg P">{item.msg}</span>
              </span>
              <InkButton
                light
                ghost
                icon
                xs
                aria-label="Dismiss notification"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(item.id);
                }}
              >
                <IconX size={12} />
              </InkButton>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
