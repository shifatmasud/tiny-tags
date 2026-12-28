import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sound } from '../sound/sound.js';
import { InkButton } from './InkButton.jsx';
import { MotionSplitText } from './SplitText.jsx';
import { TagStage3D } from './ThreeStage.jsx';
import { IconCheck, IconCopy, IconPlus, IconX } from './Icons.jsx';
import {
  MOTION_DURATION_MS,
  MOTION_DURATION_S,
  MOTION_TEXT_BLOCK_STAGGER,
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../tokens/designTokens.js';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function readRect(node) {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/**
 * Decoupled single-instance React Portal modal with pure declarative exit sequencing:
 * - Outer phase: 'entering' | 'open' | 'closing-morph' (zero crossfade, highest z-index).
 * - Layout Morph Enter = ease out (MOTION_ENTER_TRANSITION, 400ms).
 * - Layout Morph Leave = ease in  (MOTION_EXIT_TRANSITION, 400ms).
 * - Inner content (close button + MotionSplitText blocks) finishes its ease-in exit
 *   before triggering the ease-in return morph — zero counters, zero WeakMap, zero overshoot.
 */
export function TagModal({
  tag,
  getCardElement,
  returnFocusTo,
  isSelected,
  isCopied,
  onToggleSelected,
  onCopy,
  onClosed
}) {
  const [phase, setPhase] = useState(() =>
    prefersReducedMotion() ? 'open' : 'entering'
  );
  const [contentVisible, setContentVisible] = useState(true);
  const [cardRect, setCardRect] = useState(() =>
    tag ? readRect(getCardElement(tag.id)) : null
  );

  const closeBtnRef = useRef(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const morphTimerRef = useRef(null);
  const rafRef = useRef(0);

  // Clean up pending timers/RAFs on unmount
  useEffect(() => {
    return () => {
      if (morphTimerRef.current) clearTimeout(morphTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Enter sequence: pin to cardRect for 2 frames so Framer Motion `layout` captures source rect, then expand
  useEffect(() => {
    if (!tag) return undefined;
    Sound.open();
    if (prefersReducedMotion()) {
      setPhase('open');
      setContentVisible(true);
      return undefined;
    }
    const rect = readRect(getCardElement(tag.id));
    setCardRect(rect);
    if (!rect) {
      setPhase('open');
      setContentVisible(true);
      return undefined;
    }
    setPhase('entering');
    setContentVisible(true);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        if (phaseRef.current === 'entering') {
          setPhase('open');
        }
      });
    });
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [tag, getCardElement]);

  // Focus close button once open
  useEffect(() => {
    if (phase !== 'open' || !contentVisible) return undefined;
    const t = setTimeout(() => closeBtnRef.current?.focus?.(), 40);
    return () => clearTimeout(t);
  }, [phase, contentVisible]);

  const finishClose = useCallback(() => {
    onClosed();
    setTimeout(() => returnFocusTo?.focus?.(), 40);
  }, [onClosed, returnFocusTo]);

  const startReturnMorph = useCallback(() => {
    if (!tag || phaseRef.current === 'closing-morph') return;
    const freshRect = readRect(getCardElement(tag.id));
    if (freshRect) setCardRect(freshRect);
    setPhase('closing-morph');
    morphTimerRef.current = setTimeout(() => {
      morphTimerRef.current = null;
      finishClose();
    }, MOTION_DURATION_MS + 40);
  }, [tag, getCardElement, finishClose]);

  const requestClose = useCallback(() => {
    if (!tag || phaseRef.current === 'closing-morph' || !contentVisible) return;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    Sound.close();
    if (prefersReducedMotion()) {
      finishClose();
      return;
    }
    // Flip inner content off; <AnimatePresence onExitComplete> triggers startReturnMorph
    setContentVisible(false);
  }, [tag, contentVisible, finishClose]);

  // Escape key closes modal
  useEffect(() => {
    if (!tag) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tag, requestClose]);

  if (!tag || typeof document === 'undefined') return null;

  const isMorphingCard = phase === 'entering' || phase === 'closing-morph';
  const showInnerContent = phase === 'open' && contentVisible;
  const morphTransition =
    phase === 'closing-morph' ? MOTION_EXIT_TRANSITION : MOTION_ENTER_TRANSITION;

  return createPortal(
    <>
      <motion.div
        className="modal-scrim"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: isMorphingCard ? 0 : 1 }}
        transition={morphTransition}
        onClick={requestClose}
      />
      <div
        className={`modal-overlay${isMorphingCard ? ' modal-overlay--morphing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        onClick={(e) => {
          if (e.target === e.currentTarget) requestClose();
        }}
      >
        <motion.div
          layout
          transition={morphTransition}
          data-morph={isMorphingCard ? 'card' : 'modal'}
          className="modal-card"
          style={
            isMorphingCard && cardRect
              ? {
                  position: 'fixed',
                  top: cardRect.top,
                  left: cardRect.left,
                  width: cardRect.width,
                  height: cardRect.height,
                  maxWidth: 'none',
                  minHeight: 0
                }
              : undefined
          }
        >
          <motion.div
            layout
            transition={morphTransition}
            className="modal-stage-wrap"
          >
            <TagStage3D
              tagId={tag.id}
              radius={null}
              isModal
              className="modal-stage"
              ariaLabel={`Interactive 3D specimen for ${tag.tag}`}
            />
          </motion.div>

          <div className="modal-body">
            <div className="modal-top">
              <div className="modal-title-group">
                <motion.h2
                  id="modal-heading"
                  layout="position"
                  transition={morphTransition}
                  className="D"
                >
                  {tag.tag}
                </motion.h2>
                <motion.div
                  layout="position"
                  transition={morphTransition}
                  className={isMorphingCard ? 'P tag-meaning' : 'P'}
                  style={{ color: 'var(--content-2)' }}
                >
                  {tag.meaning}
                </motion.div>
              </div>

              <AnimatePresence>
                {showInnerContent && (
                  <motion.div
                    key="modal-close"
                    className="modal-close-mask"
                    initial={{ scale: 0, rotate: -90, opacity: 0 }}
                    animate={{
                      scale: 1,
                      rotate: 0,
                      opacity: 1,
                      transition: {
                        ...MOTION_ENTER_TRANSITION,
                        delay: MOTION_DURATION_S
                      }
                    }}
                    exit={{
                      scale: 0,
                      rotate: 90,
                      opacity: 0,
                      transition: MOTION_EXIT_TRANSITION
                    }}
                    style={{
                      transformOrigin: 'center center',
                      willChange: 'transform, opacity'
                    }}
                  >
                    <InkButton
                      ref={closeBtnRef}
                      ghost
                      icon
                      noRoll
                      onClick={requestClose}
                      aria-label="Close inspector"
                    >
                      <IconX size={16} />
                    </InkButton>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence onExitComplete={startReturnMorph}>
              {showInnerContent && (
                <motion.div
                  key="modal-content-group"
                  className="modal-content-group"
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <MotionSplitText
                    as="p"
                    className="P"
                    text={tag.explanation}
                    delay={MOTION_DURATION_S}
                    exitDelay={0}
                  />

                  <div className="modal-template-box">
                    <MotionSplitText
                      as="span"
                      className="L"
                      style={{ color: 'var(--content-2)' }}
                      text="Prompt template"
                      delay={MOTION_DURATION_S + MOTION_TEXT_BLOCK_STAGGER}
                      exitDelay={MOTION_TEXT_BLOCK_STAGGER}
                    />
                    <MotionSplitText
                      as="p"
                      className="modal-template-text P"
                      text={tag.prompt}
                      delay={MOTION_DURATION_S + MOTION_TEXT_BLOCK_STAGGER * 2}
                      exitDelay={MOTION_TEXT_BLOCK_STAGGER * 2}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              layout="position"
              transition={morphTransition}
              className="modal-actions"
            >
              <InkButton
                sm
                full
                className="pill--stable-action"
                aria-pressed={isSelected}
                onClick={() => onToggleSelected(tag.id)}
              >
                {isSelected ? <IconCheck size={14} /> : <IconPlus size={14} />}
                <span>{isSelected ? 'In bag' : 'Add to bag'}</span>
              </InkButton>
              <InkButton
                icon
                secondary
                noRoll
                onClick={() =>
                  onCopy(tag.prompt, `Copied ${tag.tag} prompt`, `modal-${tag.id}`)
                }
                aria-label={`Copy ${tag.tag} prompt`}
              >
                {isCopied ? <IconCheck size={15} /> : <IconCopy size={15} />}
              </InkButton>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </>,
    document.body
  );
}
