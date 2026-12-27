import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion
} from 'framer-motion';
import Lenis from 'lenis';
import {
  GROUPS,
  TAGS,
  PRESETS,
  CHAPTER_PITCH,
  buildCombinedPrompt
} from './data/tags.js';
import { Sound } from './sound/sound.js';
import { TextSwap } from './components/TextSwap.jsx';
import { TagStage3D, setUnifiedLenis } from './components/ThreeStage.jsx';
import {
  IconCopy,
  IconCheck,
  IconPlus,
  IconX,
  IconSearch,
  IconBag,
  TinyTagsMark
} from './components/Icons.jsx';

const SPRING_PANEL = { type: 'spring', stiffness: 360, damping: 34, mass: 0.8 };

function copyTextSafe(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(ta);
  }
}

export default function App() {
  const [activeGroup, setActiveGroup] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState(['WDYM', 'IPOS']);
  const [topic, setTopic] = useState('');
  const [openTagId, setOpenTagId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  const toastIdRef = useRef(1);
  const toastTimersRef = useRef(new Map());
  const lenisRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const modalCloseBtnRef = useRef(null);
  const filterTrackRef = useRef(null);
  const filterBtnRefs = useRef({});
  const [filterRect, setFilterRect] = useState(null);
  const filterReadyRef = useRef(false);

  useLayoutEffect(() => {
    const measure = () => {
      const btn = filterBtnRefs.current[activeGroup];
      if (!btn) return;
      setFilterRect({
        x: btn.offsetLeft,
        y: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight
      });
    };
    measure();
    const raf = requestAnimationFrame(() => {
      filterReadyRef.current = true;
    });
    const ro = typeof ResizeObserver !== 'undefined' && filterTrackRef.current
      ? new ResizeObserver(measure)
      : null;
    if (ro && filterTrackRef.current) ro.observe(filterTrackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeGroup]);

  useEffect(() => {
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.0
    });
    lenisRef.current = lenis;
    setUnifiedLenis(lenis);

    return () => {
      setUnifiedLenis(null);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.body.dataset.modalOpen = openTagId ? 'true' : 'false';
    if (lenisRef.current) {
      if (openTagId) lenisRef.current.stop();
      else lenisRef.current.start();
    }
    if (openTagId) {
      setTimeout(() => modalCloseBtnRef.current?.focus(), 40);
      const onKey = (e) => {
        if (e.key === 'Escape') closeModal();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    return undefined;
  }, [openTagId]);

  const showToast = (msg) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, msg }]);
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimersRef.current.delete(id);
    }, 2200);
    toastTimersRef.current.set(id, timer);
  };

  const handleCopy = (text, label, keyId = null) => {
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
  };

  const toggleSelected = (id) => {
    const tagObj = TAGS.find((item) => item.id === id);
    const label = tagObj ? tagObj.tag : id;
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        Sound.deselect();
        showToast(`Removed ${label} from bag`);
        return prev.filter((item) => item !== id);
      }
      Sound.select();
      showToast(`Added ${label} to bag`);
      return [...prev, id];
    });
  };

  const openModal = (tagId, triggerEl) => {
    lastFocusedRef.current = triggerEl || document.activeElement;
    Sound.open();
    setOpenTagId(tagId);
  };

  const closeModal = () => {
    Sound.close();
    setOpenTagId(null);
    setTimeout(() => lastFocusedRef.current?.focus?.(), 40);
  };

  const handleGroupClick = (groupId) => {
    setActiveGroup(groupId);
    if (groupId === 'all') Sound.tap();
    else Sound.chapter(CHAPTER_PITCH[groupId]);
  };

  const filteredTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TAGS.filter((t) => {
      const groupMatch = activeGroup === 'all' || t.group === activeGroup;
      if (!groupMatch) return false;
      if (!q) return true;
      const hay = `${t.tag} ${t.meaning} ${t.shortSummary} ${t.keywords}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activeGroup, searchQuery]);

  const combinedPrompt = useMemo(
    () => buildCombinedPrompt(selectedIds, topic),
    [selectedIds, topic]
  );

  const openTag = useMemo(
    () => TAGS.find((t) => t.id === openTagId) || null,
    [openTagId]
  );

  return (
    <>
      <div className="skip-link-mask">
        <a href="#main" className="skip-link t-label">
          Skip to catalog
        </a>
      </div>

      <header className="site-header">
        <div className="header-pill">
          <a href="#top" className="wordmark">
            <TinyTagsMark size={18} />
            <span>Tiny Tags</span>
          </a>
          <nav className="header-nav" aria-label="Primary">
            <a
              href="#bag"
              className="pill-btn pill-btn-sm pill-black t-label"
              aria-label={`Shopping bag, ${selectedIds.length} tags selected`}
            >
              <motion.span
                key={selectedIds.length}
                style={{ display: 'inline-flex', alignItems: 'center' }}
                initial={{ scale: 0.82 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 460, damping: 22 }}
              >
                <IconBag size={15} />
              </motion.span>
              <TextSwap text={String(selectedIds.length)} />
            </a>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* Hero — 1 Exclusive 3D Protagonist, Every Piece Earns Its Place */}
        <section className="hero" id="top" aria-labelledby="hero-heading">
          <div className="hero-fullbleed-grid">
            <div className="hero-copy">
              <h1 id="hero-heading" className="t-headline-hero">
                <span className="mask-slot">
                  <motion.span
                    style={{ display: 'block', willChange: 'transform' }}
                    initial={{ y: '115%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
                  >
                    SMALL TAGS
                  </motion.span>
                </span>
                <span className="mask-slot">
                  <motion.span
                    style={{ display: 'block', willChange: 'transform' }}
                    initial={{ y: '115%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.76, ease: [0.22, 1, 0.36, 1], delay: 0.18 }}
                  >
                    CLEARER INSTRUCTIONS
                  </motion.span>
                </span>
              </h1>
              <div className="mask-slot">
                <motion.p
                  className="t-paragraph hero-sub"
                  style={{ willChange: 'transform' }}
                  initial={{ y: '115%' }}
                  animate={{ y: '0%' }}
                  transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1], delay: 0.28 }}
                >
                  Twelve reusable prompt tags you can add to your
                  bag, combine, and copy in one click.
                </motion.p>
              </div>
            </div>

            <div className="hero-showcase">
              <TagStage3D
                tagId="HERO"
                radius={0}
                isHero
                className="hero-stage"
                ariaLabel="Interactive 4-stage Tiny Tags 3D prism"
              />
            </div>
          </div>
        </section>

        {/* Filter + Search */}
        <section
          className="toolbar-section"
          id="catalog"
          aria-label="Filter and search tags"
        >
          <div className="container toolbar-bar">
            <div
              ref={filterTrackRef}
              className="filter-track"
              role="group"
              aria-label="Tag groups"
            >
              {filterRect && (
                <motion.span
                  className="filter-pill-bg"
                  aria-hidden="true"
                  initial={false}
                  animate={{
                    x: filterRect.x,
                    y: filterRect.y,
                    width: filterRect.width,
                    height: filterRect.height
                  }}
                  transition={
                    filterReadyRef.current
                      ? { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                      : { duration: 0 }
                  }
                />
              )}
              {GROUPS.map((g) => {
                const active = activeGroup === g.id;
                return (
                  <button
                    key={g.id}
                    ref={(el) => {
                      filterBtnRefs.current[g.id] = el;
                    }}
                    type="button"
                    className="filter-pill t-label"
                    aria-pressed={active}
                    onClick={() => handleGroupClick(g.id)}
                  >
                    <span className="filter-pill-label">
                      {g.label} · {g.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="search-wrap" aria-label="Search tags">
              <IconSearch size={16} />
              <input
                type="search"
                className="search-input"
                placeholder="Search tag or use case..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="pill-btn-icon"
                  style={{ minWidth: 28, minHeight: 28 }}
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <IconX size={14} />
                </button>
              )}
            </label>
          </div>
        </section>

        {/* Unified Continuous 4x3 Gallery Grid — Zero Section Breaks, Zero Orphan Cards */}
        <section className="catalog-grid-section" aria-label="Tiny Tags catalog">
          <div className="container">
            {filteredTags.length === 0 ? (
              <p className="t-paragraph" style={{ color: 'var(--ink-secondary)' }}>
                No tags matched “{searchQuery}”. Clear your search to see all 12 tags.
              </p>
            ) : (
              <div className="cards-grid">
                <AnimatePresence mode="popLayout">
                  {filteredTags.map((tag) => {
                    const isSelected = selectedIds.includes(tag.id);
                    const isCopied = copiedId === tag.id;
                    return (
                      <motion.article
                        key={tag.id}
                        layout="position"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={SPRING_PANEL}
                        className="tag-card"
                      >
                        <TagStage3D
                          tagId={tag.id}
                          radius={12}
                          className="tag-card-stage"
                          ariaLabel={`Inspect ${tag.tag} 3D sculpture`}
                          onClick={(e) => openModal(tag.id, e.currentTarget)}
                        />
                        <div className="tag-card-body">
                          <div className="tag-card-top">
                            <h2 className="t-headline-card">{tag.tag}</h2>
                          </div>
                          <div className="t-label tag-meaning">{tag.meaning}</div>
                          <div className="tag-card-actions">
                            <button
                              type="button"
                              className={`pill-btn tag-cta-primary t-label ${
                                isSelected ? 'pill-surface' : 'pill-black'
                              }`}
                              aria-pressed={isSelected}
                              onClick={() => toggleSelected(tag.id)}
                            >
                              {isSelected ? (
                                <IconCheck size={14} />
                              ) : (
                                <IconPlus size={14} />
                              )}
                              <TextSwap
                                text={isSelected ? 'In bag' : 'Add to bag'}
                              />
                            </button>

                            <button
                              type="button"
                              className="pill-btn tag-cta-icon"
                              aria-label={isCopied ? `Copied ${tag.tag} prompt` : `Copy ${tag.tag} prompt`}
                              title={isCopied ? 'Copied' : 'Copy prompt'}
                              onClick={() =>
                                handleCopy(
                                  tag.prompt,
                                  `Copied ${tag.tag} prompt`,
                                  tag.id
                                )
                              }
                            >
                              {isCopied ? (
                                <IconCheck size={15} />
                              ) : (
                                <IconCopy size={15} />
                              )}
                            </button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </section>

        {/* Prompt Builder — Full-Bleed Dark Monochrome Band */}
        <section
          className="builder-section dark-surface"
          id="bag"
          aria-labelledby="bag-heading"
        >
          <div className="container">
            <div className="builder-panel">
              <div className="builder-head">
                <h2 id="bag-heading" className="t-headline-section">
                  Your tag bag
                </h2>
                <p className="t-paragraph builder-sub">
                  Review your selected tags, add your topic, and
                  copy one ready prompt.
                </p>
              </div>

              <div className="preset-row" aria-label="Quick tag bundles">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="pill-btn pill-btn-sm pill-dark t-label"
                    onClick={() => {
                      Sound.select();
                      setSelectedIds(preset.ids);
                      showToast(`Loaded preset: ${preset.label}`);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="builder-grid">
                <div className="builder-controls">
                  <div className="pipeline-mask" aria-label="Selected tag sequence">
                    {selectedIds.length === 0 ? (
                      <span className="t-label pipeline-empty">
                        Your bag is empty — add tags above or pick a bundle.
                      </span>
                    ) : (
                      <AnimatePresence initial={false}>
                        {selectedIds.map((id, idx) => {
                          const t = TAGS.find((item) => item.id === id);
                          if (!t) return null;
                          return (
                            <motion.span
                              key={id}
                              layout="position"
                              className="pipeline-chip t-label"
                              initial={{ opacity: 0, scale: 0.86 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.86 }}
                              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            >
                              <span>
                                {idx + 1}. {t.tag}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${t.tag}`}
                                onClick={() => toggleSelected(id)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center'
                                }}
                              >
                                <IconX size={12} />
                              </button>
                            </motion.span>
                          );
                        })}
                      </AnimatePresence>
                    )}
                  </div>

                  <label className="sr-only" htmlFor="builder-topic">
                    Topic or problem statement
                  </label>
                  <textarea
                    id="builder-topic"
                    className="topic-input"
                    placeholder="What are you working on? (e.g., onboarding drop-off on mobile checkout)"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                </div>

                <div className="builder-output-box">
                  <pre className="builder-output-pre">
                    {combinedPrompt ||
                      'Your combined multi-step instruction will appear here.'}
                  </pre>
                  <div className="builder-actions">
                    <button
                      type="button"
                      className="pill-btn pill-btn-sm pill-dark t-label"
                      disabled={selectedIds.length === 0}
                      onClick={() => {
                        Sound.deselect();
                        setSelectedIds([]);
                        setTopic('');
                      }}
                    >
                      Clear bag
                    </button>
                    <button
                      type="button"
                      className="pill-btn pill-white t-label"
                      disabled={!combinedPrompt}
                      onClick={() =>
                        handleCopy(combinedPrompt, 'Copied combined prompt', 'builder')
                      }
                    >
                      {copiedId === 'builder' ? (
                        <IconCheck size={16} />
                      ) : (
                        <IconCopy size={16} />
                      )}
                      <TextSwap
                        text={
                          copiedId === 'builder'
                            ? 'Copied prompt'
                            : 'Copy prompt'
                        }
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <p className="t-paragraph footer-copy">
            Reusable prompt frames—not magic syntax. Each
            tag invokes a clear way to think and write.
          </p>
        </div>
      </footer>

      {/* Modal Inspector — masked concentric slide via Framer Motion */}
      <AnimatePresence>
        {openTag && (
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-heading"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div className="modal-mask">
              <motion.div
                className="modal-card"
                initial={{ y: '104%' }}
                animate={{ y: '0%' }}
                exit={{ y: '104%' }}
                transition={SPRING_PANEL}
              >
                <div className="modal-stage-wrap">
                  <TagStage3D
                    tagId={openTag.id}
                    radius={12}
                    isModal
                    className="modal-stage"
                    ariaLabel={`Interactive 3D specimen for ${openTag.tag}`}
                  />
                </div>

                <div className="modal-body">
                  <div className="modal-top">
                    <div className="modal-title-group">
                      <h2 id="modal-heading" className="t-headline-section">
                        {openTag.tag}
                      </h2>
                      <div className="t-label" style={{ color: 'var(--ink-secondary)' }}>
                        {openTag.meaning}
                      </div>
                    </div>
                    <button
                      ref={modalCloseBtnRef}
                      type="button"
                      className="pill-btn pill-btn-icon pill-surface"
                      onClick={closeModal}
                      aria-label="Close inspector"
                    >
                      <IconX size={16} />
                    </button>
                  </div>

                  <p className="t-paragraph">{openTag.explanation}</p>

                  <div className="modal-template-box">
                    <span className="t-label" style={{ color: 'var(--ink-secondary)' }}>
                      Prompt template
                    </span>
                    <p className="modal-template-text">{openTag.prompt}</p>
                  </div>

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="pill-btn pill-black t-label"
                      onClick={() =>
                        handleCopy(
                          openTag.prompt,
                          `Copied ${openTag.tag} prompt`,
                          `modal-${openTag.id}`
                        )
                      }
                    >
                      <IconCopy size={15} />
                      <span>Copy prompt</span>
                    </button>
                    <button
                      type="button"
                      className="pill-btn pill-surface t-label"
                      onClick={() => toggleSelected(openTag.id)}
                    >
                      {selectedIds.includes(openTag.id) ? (
                        <IconCheck size={15} />
                      ) : (
                        <IconPlus size={15} />
                      )}
                      <TextSwap
                        text={
                          selectedIds.includes(openTag.id)
                            ? 'In bag'
                            : 'Add to bag'
                        }
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Stacked Masked Toast Notifications (position-only layout, max 3 visible) */}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              layout="position"
              className="toast-item-mask"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              transition={SPRING_PANEL}
            >
              <div className="toast-pill t-label">{item.msg}</div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
