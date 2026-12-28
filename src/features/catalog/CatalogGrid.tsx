import { AnimatePresence, motion } from 'framer-motion';
import type { TagItem } from '../../data/tags.js';
import { SmoothHeight } from '../../components/SmoothHeight.jsx';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../../tokens/designTokens.js';
import { TagCard } from './TagCard.js';

export interface CatalogGridProps {
  tags: readonly TagItem[];
  searchQuery: string;
  selectedIds: readonly string[];
  openTagId: string | null;
  copiedId: string | null;
  onCardRef: (tagId: string, node: HTMLElement | null) => void;
  onOpenModal: (tagId: string, triggerEl: HTMLElement | null) => void;
  onToggleSelected: (tagId: string) => void;
  onCopy: (text: string, label: string, keyId: string) => void;
  onResizeFrame: () => void;
}

export function CatalogGrid({
  tags,
  searchQuery,
  selectedIds,
  openTagId,
  copiedId,
  onCardRef,
  onOpenModal,
  onToggleSelected,
  onCopy,
  onResizeFrame
}: CatalogGridProps) {
  return (
    <section className="catalog-grid-section" aria-label="Tiny Tags catalog">
      <div className="container">
        <SmoothHeight
          measureKey={tags.map((t) => t.id).join(',')}
          enterTransition={MOTION_ENTER_TRANSITION}
          exitTransition={MOTION_EXIT_TRANSITION}
          onResizeFrame={onResizeFrame}
          overflow="visible"
        >
          <div className="cards-grid">
            <AnimatePresence mode="popLayout" initial={false}>
              {tags.length === 0 ? (
                <motion.p
                  key="catalog-empty"
                  layout="position"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1, transition: MOTION_ENTER_TRANSITION }}
                  exit={{ opacity: 0, scale: 0.96, transition: MOTION_EXIT_TRANSITION }}
                  transition={{ layout: MOTION_ENTER_TRANSITION }}
                  className="P"
                  style={{ color: 'var(--content-2)', gridColumn: '1 / -1' }}
                >
                  No tags matched “{searchQuery}”. Clear your search to see all 12 tags.
                </motion.p>
              ) : (
                tags.map((tag) => (
                  <TagCard
                    key={tag.id}
                    tag={tag}
                    isSelected={selectedIds.includes(tag.id)}
                    isOpen={openTagId === tag.id}
                    isCopied={copiedId === tag.id}
                    onCardRef={onCardRef}
                    onOpenModal={onOpenModal}
                    onToggleSelected={onToggleSelected}
                    onCopy={onCopy}
                  />
                ))
              )}
            </AnimatePresence>
          </div>
        </SmoothHeight>
      </div>
    </section>
  );
}
