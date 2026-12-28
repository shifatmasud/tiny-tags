import { useCallback, useMemo, useRef, useState } from 'react';
import { LayoutGroup } from 'framer-motion';
import {
  CHAPTER_PITCH,
  TAGS,
  type FilterGroupId,
  type TagPreset
} from './data/tags.js';
import { Sound } from './sound/sound.js';
import { CurtainFooter } from './components/CurtainFooter.jsx';
import { TagModal } from './components/TagModal.jsx';
import { useLenis } from './hooks/useLenis.js';
import { useToasts } from './hooks/useToasts.js';
import { SiteHeader } from './features/header/SiteHeader.js';
import { HeroSection } from './features/hero/HeroSection.js';
import { CatalogToolbar } from './features/catalog/CatalogToolbar.js';
import { CatalogGrid } from './features/catalog/CatalogGrid.js';
import { filterTags } from './features/catalog/filterTags.js';
import { PromptBag } from './features/bag/PromptBag.js';
import { ToastStack } from './features/toasts/ToastStack.js';

function copyTextSafe(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => {});
  }
  return Promise.resolve();
}

export default function App() {
  const [activeGroup, setActiveGroup] = useState<FilterGroupId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(['WDYM', 'IPOS']);
  const [topic, setTopic] = useState('');
  const [openTagId, setOpenTagId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const heroShowcaseRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  const { syncScrollBounds } = useLenis(Boolean(openTagId));
  const { toasts, showToast, dismissToast } = useToasts();

  const handleCopy = useCallback(
    (text: string, label: string, keyId: string | null = null) => {
      Sound.copy();
      copyTextSafe(text).then(() => {
        showToast(label);
        if (keyId) {
          setCopiedId(keyId);
          setTimeout(() => {
            setCopiedId((cur) => (cur === keyId ? null : cur));
          }, 1600);
        }
      });
    },
    [showToast]
  );

  const toggleSelected = useCallback(
    (id: string) => {
      const tagObj = TAGS.find((item) => item.id === id);
      const label = tagObj ? tagObj.tag : id;
      setSelectedIds((prev) => {
        if (prev.includes(id)) {
          Sound.deselect();
          showToast(`Removed ${label} from bag`, 'bag');
          return prev.filter((item) => item !== id);
        }
        Sound.select();
        showToast(`Added ${label} to bag`, 'bag');
        return [...prev, id];
      });
    },
    [showToast]
  );

  const handleCardRef = useCallback((tagId: string, node: HTMLElement | null) => {
    if (node) cardRefs.current.set(tagId, node);
    else cardRefs.current.delete(tagId);
  }, []);

  const getCardElement = useCallback(
    (tagId: string) => cardRefs.current.get(tagId) ?? null,
    []
  );

  const openModal = useCallback((tagId: string, triggerEl: HTMLElement | null) => {
    lastFocusedRef.current =
      triggerEl ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setOpenTagId(tagId);
  }, []);

  const handleGroupClick = useCallback((groupId: FilterGroupId) => {
    setActiveGroup(groupId);
    if (groupId === 'all') Sound.tap();
    else Sound.chapter(CHAPTER_PITCH[groupId]);
  }, []);

  const handleClearBag = useCallback(() => {
    Sound.deselect();
    setSelectedIds([]);
    setTopic('');
    showToast('Cleared bag');
  }, [showToast]);

  const handleLoadPreset = useCallback(
    (preset: TagPreset) => {
      Sound.select();
      setSelectedIds([...preset.ids]);
      showToast(`Loaded preset: ${preset.label}`);
    },
    [showToast]
  );

  const handleCopyCombined = useCallback(
    (combinedPrompt: string) => {
      handleCopy(combinedPrompt, 'Copied combined prompt', 'builder');
    },
    [handleCopy]
  );

  const filteredTags = useMemo(
    () => filterTags(TAGS, activeGroup, searchQuery),
    [activeGroup, searchQuery]
  );

  const openTag = useMemo(
    () => TAGS.find((t) => t.id === openTagId) ?? null,
    [openTagId]
  );

  return (
    <LayoutGroup>
      <div className="skip-link-mask">
        <a href="#main" className="skip-link L">
          Skip to catalog
        </a>
      </div>

      <SiteHeader
        heroShowcaseRef={heroShowcaseRef}
        selectedCount={selectedIds.length}
      />

      <main id="main">
        <HeroSection heroShowcaseRef={heroShowcaseRef} />

        <CatalogToolbar
          activeGroup={activeGroup}
          searchQuery={searchQuery}
          onSelectGroup={handleGroupClick}
          onSearchChange={setSearchQuery}
        />

        <CatalogGrid
          tags={filteredTags}
          searchQuery={searchQuery}
          selectedIds={selectedIds}
          openTagId={openTagId}
          copiedId={copiedId}
          onCardRef={handleCardRef}
          onOpenModal={openModal}
          onToggleSelected={toggleSelected}
          onCopy={handleCopy}
          onResizeFrame={syncScrollBounds}
        />

        <PromptBag
          selectedIds={selectedIds}
          topic={topic}
          isCopied={copiedId === 'builder'}
          onTopicChange={setTopic}
          onToggleSelected={toggleSelected}
          onClearBag={handleClearBag}
          onLoadPreset={handleLoadPreset}
          onCopyCombined={handleCopyCombined}
          onResizeFrame={syncScrollBounds}
        />
      </main>

      <CurtainFooter
        title="Tiny Tags"
        author="Shifat Masud"
        href="https://shifatmasud-framer.vercel.app/"
        date="December 2026"
      />

      {openTag && (
        <TagModal
          key={openTag.id}
          tag={openTag}
          getCardElement={getCardElement}
          returnFocusTo={lastFocusedRef.current}
          isSelected={selectedIds.includes(openTag.id)}
          isCopied={copiedId === `modal-${openTag.id}`}
          onToggleSelected={toggleSelected}
          onCopy={handleCopy}
          onClosed={() => setOpenTagId(null)}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </LayoutGroup>
  );
}
