import { memo } from 'react';
import { motion } from 'framer-motion';
import type { TagItem } from '../../data/tags.js';
import { InkButton } from '../../components/InkButton.jsx';
import { TagStage3D } from '../../components/ThreeStage.jsx';
import { IconCheck, IconCopy, IconPlus } from '../../components/Icons.jsx';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../../tokens/designTokens.js';

export interface TagCardProps {
  tag: TagItem;
  isSelected: boolean;
  isOpen: boolean;
  isCopied: boolean;
  onCardRef: (tagId: string, node: HTMLElement | null) => void;
  onOpenModal: (tagId: string, triggerEl: HTMLElement | null) => void;
  onToggleSelected: (tagId: string) => void;
  onCopy: (text: string, label: string, keyId: string) => void;
}

export const TagCard = memo(function TagCard({
  tag,
  isSelected,
  isOpen,
  isCopied,
  onCardRef,
  onOpenModal,
  onToggleSelected,
  onCopy
}: TagCardProps) {
  return (
    <motion.article
      ref={(node) => onCardRef(tag.id, node)}
      layout="position"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1, transition: MOTION_ENTER_TRANSITION }}
      exit={{ opacity: 0, scale: 0.96, transition: MOTION_EXIT_TRANSITION }}
      transition={{ layout: MOTION_ENTER_TRANSITION }}
      className={`tag-card${isOpen ? ' tag-card--morphed' : ''}`}
      aria-hidden={isOpen || undefined}
    >
      <div className="tag-card-stage-wrap">
        <TagStage3D
          tagId={tag.id}
          radius={12}
          className="tag-card-stage"
          ariaLabel={`Inspect ${tag.tag} 3D sculpture`}
          onClick={(e) => onOpenModal(tag.id, e.currentTarget)}
        />
      </div>
      <div className="tag-card-body">
        <div className="tag-card-top">
          <h2 className="D">{tag.tag}</h2>
        </div>
        <div className="P tag-meaning">{tag.meaning}</div>
        <div className="tag-card-actions">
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
            onClick={() => onCopy(tag.prompt, `Copied ${tag.tag} prompt`, tag.id)}
            aria-label={`Copy ${tag.tag} prompt`}
          >
            {isCopied ? <IconCheck size={15} /> : <IconCopy size={15} />}
          </InkButton>
        </div>
      </div>
    </motion.article>
  );
});
