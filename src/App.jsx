import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring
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
  IconSpeakerOn,
  IconSpeakerOff,
  IconSearch,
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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toastMsg, setToastMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const toastTimerRef = useRef(null);
  const lenisRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const modalCloseBtnRef = useRef(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001
  });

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
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2200);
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

  const toggleSound = () => {
    const next = !soundEnabled;
    Sound.enabled = next;
    setSoundEnabled(next);
    if (next) Sound.tap();
    showToast(next ? 'UI sounds on' : 'UI sounds muted');
  };

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        Sound.deselect();
        return prev.filter((item) => item !== id);
      }
      Sound.select();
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

  const groupLabelMap = useMemo(
    () => Object.fromEntries(GROUPS.map((g) => [g.id, g.label])),
    []
  );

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
        <div className="container header-inner">
          <a href="#top" className="wordmark">
            <TinyTagsMark size={18} />
            <span>Tiny Tags</span>
          </a>
          <nav className="header-nav" aria-label="Primary">
            <a href="#builder" className="pill-btn pill-btn-sm pill-black t-label">
              <TextSwap
                text={`Builder · ${selectedIds.length}`}
                bg="var(--black)"
              />
            </a>
            <button
              type="button"
              className="pill-btn pill-btn-icon pill-surface"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              aria-label={
                soundEnabled
                  ? 'Calm UI sounds enabled. Click to mute.'
                  : 'Calm UI sounds muted. Click to enable.'
              }
            >
              {soundEnabled ? <IconSpeakerOn /> : <IconSpeakerOff />}
            </button>
          </nav>
        </div>
        <div className="scroll-progress-track" aria-hidden="true">
          <motion.div
            className="scroll-progress-bar"
            style={{ scaleX: smoothProgress }}
          />
        </div>
      </header>

      <main id="main">
        {/* Hero — Full-Bleed Vibrant Stage + ALL CAPS Masked Slide-Up Typography */}
        <section className="hero" id="top" aria-labelledby="hero-heading">
          <div className="hero-fullbleed-grid">
            <div className="hero-copy">
              <h1 id="hero-heading" className="t-headline-hero">
                <span className="mask-slot">
                  <motion.span
                    style={{ display: 'block' }}
                    initial={{ y: '115%' }}
                    animate={{ y: '0%' }}
                    transition={{ ...SPRING_PANEL, delay: 0.04 }}
                  >
                    SMALL TAGS.
                  </motion.span>
                </span>
                <span className="mask-slot">
                  <motion.span
                    style={{ display: 'block' }}
                    initial={{ y: '115%' }}
                    animate={{ y: '0%' }}
                    transition={{ ...SPRING_PANEL, delay: 0.12 }}
                  >
                    CLEARER INSTRUCTIONS.
                  </motion.span>
                </span>
              </h1>
              <div className="mask-slot">
                <motion.p
                  className="t-paragraph hero-sub"
                  initial={{ y: '115%' }}
                  animate={{ y: '0%' }}
                  transition={{ ...SPRING_PANEL, delay: 0.2 }}
                >
                  Twelve visual shorthand tags that guide how AI
                  understands, diagnoses, decides, and builds.
                </motion.p>
              </div>
              <div className="hero-actions">
                <span className="mask-slot">
                  <motion.a
                    href="#catalog"
                    className="pill-btn pill-white t-label"
                    initial={{ y: '115%' }}
                    animate={{ y: '0%' }}
                    transition={{ ...SPRING_PANEL, delay: 0.28 }}
                  >
                    Explore 12 tags
                  </motion.a>
                </span>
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
            <div className="filter-track" role="group" aria-label="Tag groups">
              {GROUPS.map((g) => {
                const active = activeGroup === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className="filter-pill t-label"
                    aria-pressed={active}
                    onClick={() => handleGroupClick(g.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="activeFilterBg"
                        className="filter-pill-bg"
                        transition={SPRING_PANEL}
                      />
                    )}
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
                    const seqIndex = selectedIds.indexOf(tag.id);
                    const isCopied = copiedId === tag.id;
                    const metaRight = isSelected
                      ? `#${seqIndex + 1}`
                      : activeGroup === 'all'
                        ? groupLabelMap[tag.group]
                        : tag.num;
                    return (
                      <motion.article
                        key={tag.id}
                        layout
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={SPRING_PANEL}
                        className="tag-card"
                      >
                        <TagStage3D
                          tagId={tag.id}
                          radius={24}
                          className="tag-card-stage"
                          ariaLabel={`Inspect ${tag.tag} 3D sculpture`}
                          onClick={(e) => openModal(tag.id, e.currentTarget)}
                        />
                        <div className="tag-card-body">
                          <div className="tag-card-top">
                            <h2 className="t-headline-card">{tag.tag}</h2>
                            <span className="t-label tag-num">
                              <TextSwap
                                text={metaRight}
                                bg="var(--white)"
                                align="right"
                              />
                            </span>
                          </div>
                          <div className="t-label tag-meaning">{tag.meaning}</div>
                          <p className="t-paragraph tag-summary">
                            {tag.shortSummary}
                          </p>
                          <div className="tag-card-actions">
                            <button
                              type="button"
                              className={`pill-btn pill-btn-sm t-label ${
                                isSelected ? 'pill-black' : 'pill-surface'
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
                                text={isSelected ? 'In builder' : 'Add'}
                                bg={isSelected ? 'var(--black)' : 'var(--surface)'}
                              />
                            </button>

                            <button
                              type="button"
                              className="pill-btn pill-btn-sm pill-surface t-label"
                              onClick={() =>
                                handleCopy(
                                  tag.prompt,
                                  `Copied ${tag.tag} prompt`,
                                  tag.id
                                )
                              }
                            >
                              {isCopied ? (
                                <IconCheck size={14} />
                              ) : (
                                <IconCopy size={14} />
                              )}
                              <TextSwap
                                text={isCopied ? 'Copied' : 'Copy'}
                                bg="var(--surface)"
                              />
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
          id="builder"
          aria-labelledby="builder-heading"
        >
          <div className="container">
            <div className="builder-panel">
              <div className="builder-head">
                <h2 id="builder-heading" className="t-headline-section">
                  Combine tags into one prompt
                </h2>
                <p className="t-paragraph builder-sub">
                  Chain tags in sequence, add your topic, and
                  copy one clean prompt.
                </p>
              </div>

              <div className="preset-row" aria-label="Quick prompt presets">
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
                        Select tags above or choose a preset to begin.
                      </span>
                    ) : (
                      <AnimatePresence initial={false}>
                        {selectedIds.map((id, idx) => {
                          const t = TAGS.find((item) => item.id === id);
                          if (!t) return null;
                          return (
                            <motion.span
                              key={id}
                              layout
                              className="pipeline-chip t-label"
                              initial={{ y: '110%' }}
                              animate={{ y: '0%' }}
                              exit={{ y: '110%' }}
                              transition={SPRING_PANEL}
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
                      Clear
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
                            : 'Copy combined prompt'
                        }
                        bg="var(--white)"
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
                    radius={28}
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
                            ? 'In builder'
                            : 'Add to builder'
                        }
                        bg="var(--surface)"
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Masked Toast Notification */}
      <div className="toast-mask" aria-live="polite" aria-atomic="true">
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              key={toastMsg}
              className="toast-pill t-label"
              initial={{ y: '115%' }}
              animate={{ y: '0%' }}
              exit={{ y: '115%' }}
              transition={SPRING_PANEL}
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
