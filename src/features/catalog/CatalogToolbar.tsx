import { AnimatePresence, motion } from 'framer-motion';
import { GROUPS, type FilterGroupId } from '../../data/tags.js';
import { FilterChips } from '../../components/FilterChips.jsx';
import { InkButton } from '../../components/InkButton.jsx';
import { DomRefractSurface } from '../../components/DomRefractSurface.jsx';
import { IconSearch, IconX } from '../../components/Icons.jsx';
import {
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION
} from '../../tokens/designTokens.js';

export interface CatalogToolbarProps {
  activeGroup: FilterGroupId;
  searchQuery: string;
  onSelectGroup: (groupId: FilterGroupId) => void;
  onSearchChange: (query: string) => void;
}

export function CatalogToolbar({
  activeGroup,
  searchQuery,
  onSelectGroup,
  onSearchChange
}: CatalogToolbarProps) {
  return (
    <section
      className="toolbar-section"
      id="catalog"
      aria-label="Filter and search tags"
    >
      <DomRefractSurface className="toolbar-refract">
      <div className="container toolbar-bar">
        <FilterChips
          groups={GROUPS}
          activeGroup={activeGroup}
          onSelect={onSelectGroup}
        />

        <div className="search-wrap" role="search">
          <IconSearch size={16} />
          <input
            type="search"
            className="search-input P"
            aria-label="Search tags"
            placeholder="Search tag or use case..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <AnimatePresence initial={false}>
            {searchQuery && (
              <motion.div
                key="search-clear"
                layout="position"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1, transition: MOTION_ENTER_TRANSITION }}
                exit={{ opacity: 0, scale: 0.8, transition: MOTION_EXIT_TRANSITION }}
                transition={{ layout: MOTION_ENTER_TRANSITION }}
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                <InkButton
                  icon
                  className="search-clear-btn"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                >
                  <IconX size={13} />
                </InkButton>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </DomRefractSurface>
    </section>
  );
}
