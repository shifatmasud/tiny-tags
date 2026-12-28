import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValueEvent,
  useScroll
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
import { InkButton } from './components/InkButton.jsx';
import { HeroSplitSequence, ScrollSplitText } from './components/SplitText.jsx';
import { FilterChips } from './components/FilterChips.jsx';
import { Odometer } from './components/Odometer.jsx';
import { CurtainFooter } from './components/CurtainFooter.jsx';
import { SPACE, SIZE, MOTION_DURATION_MS, MOTION_DURATION_S, MOTION_TRANSITION } from './tokens/designTokens.js';
import { SmoothHeight } from './components/SmoothHeight.jsx';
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

const SPRING_PANEL = MOTION_TRANSITION;
const SPRING_HEADER = MOTION_TRANSITION;
const HEADER_VARIANTS = {
  hero: {
    y: 0,
    borderRadius: 0,
    boxShadow:
      'inset 0 1px 4px rgba(255, 255, 255, 0), inset 0 0 6px rgba(255, 255, 255, 0), inset 0 -1px 4px rgba(220, 224, 236, 0)'
  },
  pill: {
    y: 12,
    borderRadius: 30,
    boxShadow:
      'inset 0 1px 4px rgba(255, 255, 255, 0.92), inset 0 0 6px rgba(255, 255, 255, 0.55), inset 0 -1px 4px rgba(220, 224, 236, 0.34)'
  }
};
const WORDMARK_VARIANTS = {
  hero: { x: -1.5 },
  pill: { x: 0 }
};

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
  const [modalPhase, setModalPhase] = useState('closed'); // 'closed' | 'entering' | 'open' | 'closing-text' | 'closing-morph'
  const [cardRect, setCardRect] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [toastHovered, setToastHovered] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const toastIdRef = useRef(1);
  const toastTimersRef = useRef(new Map());
  const lenisRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const cardRefs = useRef(new Map());
  const modalCloseBtnRef = useRef(null);
  const modalCloseTimerRef = useRef(null);
  const modalRafRef = useRef(0);
  const modalPhaseRef = useRef('closed');
  const leaveDoneCountRef = useRef(0);
  const closeBtnLeaveDoneRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: MOTION_DURATION_S,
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
      const focusTimer = setTimeout(() => modalCloseBtnRef.current?.focus(), 40);
      const onKey = (e) => {
        if (e.key === 'Escape') closeModal();
      };
      window.addEventListener('keydown', onKey);
      return () => {
        clearTimeout(focusTimer);
        window.removeEventListener('keydown', onKey);
      };
    }
    return undefined;
  }, [openTagId]);

  const dismissToast = (id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const showToast = (msg, kind = 'check') => {
    const id = toastIdRef.current++;
    setToasts((prev) => {
      const next = [{ id, msg, kind }, ...prev];
      if (next.length > 4) {
        next.slice(4).forEach((d) => {
          const t = toastTimersRef.current.get(d.id);
          if (t) {
            clearTimeout(t);
            toastTimersRef.current.delete(d.id);
          }
        });
      }
      return next.slice(0, 4);
    });
    const timer = setTimeout(() => dismissToast(id), 3400);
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
        showToast(`Removed ${label} from bag`, 'bag');
        return prev.filter((item) => item !== id);
      }
      Sound.select();
      showToast(`Added ${label} to bag`, 'bag');
      return [...prev, id];
    });
  };

  const measureCardRect = (tagId) => {
    const node = cardRefs.current.get(tagId);
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  };

  const startReturnMorph = (tagId) => {
    if (modalPhaseRef.current !== 'closing-text') return;
    if (modalCloseTimerRef.current) {
      clearTimeout(modalCloseTimerRef.current);
      modalCloseTimerRef.current = null;
    }
    const freshRect = measureCardRect(tagId);
    if (freshRect) setCardRect(freshRect);
    modalPhaseRef.current = 'closing-morph';
    setModalPhase('closing-morph');
    modalCloseTimerRef.current = setTimeout(() => {
      modalCloseTimerRef.current = null;
      modalPhaseRef.current = 'closed';
      setModalPhase('closed');
      setOpenTagId(null);
      setCardRect(null);
      setTimeout(() => lastFocusedRef.current?.focus?.(), 40);
    }, MOTION_DURATION_MS + 20);
  };

  const maybeStartReturnMorph = () => {
    if (modalPhaseRef.current !== 'closing-text') return;
    if (leaveDoneCountRef.current >= 3 && closeBtnLeaveDoneRef.current) {
      startReturnMorph(openTagId);
    }
  };

  const handleModalTextLeaveDone = () => {
    if (modalPhaseRef.current !== 'closing-text') return;
    leaveDoneCountRef.current += 1;
    maybeStartReturnMorph();
  };

  const handleCloseBtnLeaveDone = () => {
    if (modalPhaseRef.current !== 'closing-text') return;
    closeBtnLeaveDoneRef.current = true;
    maybeStartReturnMorph();
  };

  const openModal = (tagId, triggerEl) => {
    if (modalCloseTimerRef.current) {
      clearTimeout(modalCloseTimerRef.current);
      modalCloseTimerRef.current = null;
    }
    if (modalRafRef.current) {
      cancelAnimationFrame(modalRafRef.current);
      modalRafRef.current = 0;
    }
    lastFocusedRef.current = triggerEl || document.activeElement;
    Sound.open();
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = measureCardRect(tagId);
    setCardRect(rect);
    setOpenTagId(tagId);
    if (prefersReduced || !rect) {
      modalPhaseRef.current = 'open';
      setModalPhase('open');
      return;
    }
    modalPhaseRef.current = 'entering';
    setModalPhase('entering');
    modalRafRef.current = requestAnimationFrame(() => {
      modalRafRef.current = requestAnimationFrame(() => {
        modalRafRef.current = 0;
        if (modalPhaseRef.current === 'entering') {
          modalPhaseRef.current = 'open';
          setModalPhase('open');
        }
      });
    });
  };

  const closeModal = () => {
    if (!openTagId || modalPhaseRef.current === 'closing-text' || modalPhaseRef.current === 'closing-morph') return;
    if (modalRafRef.current) {
      cancelAnimationFrame(modalRafRef.current);
      modalRafRef.current = 0;
    }
    Sound.close();
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      modalPhaseRef.current = 'closed';
      setModalPhase('closed');
      setOpenTagId(null);
      setCardRect(null);
      setTimeout(() => lastFocusedRef.current?.focus?.(), 40);
      return;
    }
    leaveDoneCountRef.current = 0;
    closeBtnLeaveDoneRef.current = false;
    modalPhaseRef.current = 'closing-text';
    setModalPhase('closing-text');
    // Generous safety net only for backgrounded/throttled tabs (never cuts off normal exits)
    modalCloseTimerRef.current = setTimeout(() => {
      startReturnMorph(openTagId);
    }, 2000);
  };

  const handleGroupClick = (groupId) => {
    setActiveGroup(groupId);
    if (groupId === 'all') Sound.tap();
    else Sound.chapter(CHAPTER_PITCH[groupId]);
  };

  const filteredTags = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    const norm = raw.replace(/[^a-z0-9\s]/g, '');
    if (!raw) {
      return TAGS.filter((t) => activeGroup === 'all' || t.group === activeGroup);
    }
    const queryWords = norm.split(/\s+/).filter(Boolean);
    const matches = TAGS.map((t) => {
      const idLow = t.id.toLowerCase();
      const tagLow = t.tag.toLowerCase();
      const tagNorm = tagLow.replace(/[^a-z0-9]/g, '');
      const meaningLow = t.meaning.toLowerCase();
      const fields = `${t.id} ${t.tag} ${tagNorm} ${t.meaning} ${t.shortSummary} ${t.useWhen || ''} ${t.keywords}`.toLowerCase();
      const tokens = fields.split(/[^a-z0-9]+/).filter(Boolean);

      let score = 0;
      if (idLow === norm || tagLow === raw || tagNorm === norm) {
        score = 100;
      } else if (idLow.startsWith(norm) || tagLow.startsWith(raw) || tagNorm.startsWith(norm)) {
        score = 80;
      } else if (meaningLow.split(/[^a-z0-9]+/).some((w) => w.startsWith(norm))) {
        score = 60;
      } else if (queryWords.length > 0 && queryWords.every((qw) => (
        qw.length <= 2
          ? tokens.some((tok) => tok.startsWith(qw))
          : fields.includes(qw)
      ))) {
        score = 40;
      }
      return { tag: t, score };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.tag);
    return matches;
  }, [activeGroup, searchQuery]);

  const combinedPrompt = useMemo(
    () => buildCombinedPrompt(selectedIds, topic),
    [selectedIds, topic]
  );

  const openTag = useMemo(
    () => TAGS.find((t) => t.id === openTagId) || null,
    [openTagId]
  );

  const heroShowcaseRef = useRef(null);
  const [headerPillMode, setHeaderPillMode] = useState(false);
  const { scrollY } = useScroll();

  useEffect(() => {
    const syncHeaderMode = () => {
      const el = heroShowcaseRef.current;
      if (!el) return;
      const next = el.getBoundingClientRect().top <= 72;
      setHeaderPillMode((prev) => (prev === next ? prev : next));
    };
    syncHeaderMode();
    window.addEventListener('resize', syncHeaderMode, { passive: true });
    return () => window.removeEventListener('resize', syncHeaderMode);
  }, []);

  useMotionValueEvent(scrollY, 'change', () => {
    const el = heroShowcaseRef.current;
    if (!el) return;
    const next = el.getBoundingClientRect().top <= 72;
    setHeaderPillMode((prev) => (prev === next ? prev : next));
  });

  const syncScrollBounds = () => {
    if (lenisRef.current) lenisRef.current.resize();
  };

  return (
    <LayoutGroup>
      <div className="skip-link-mask">
        <a href="#main" className="skip-link L">
          Skip to catalog
        </a>
      </div>

      <header className="site-header">
        <motion.div
          layout
          variants={HEADER_VARIANTS}
          initial={false}
          animate={headerPillMode ? 'pill' : 'hero'}
          transition={SPRING_HEADER}
          data-variant={headerPillMode ? 'pill' : 'hero'}
          className="header-pill"
        >
          <motion.a
            layout="position"
            variants={WORDMARK_VARIANTS}
            transition={SPRING_HEADER}
            href="#top"
            className="wordmark L"
          >
            <TinyTagsMark size={18} />
            <span>Tiny Tags</span>
          </motion.a>
          <motion.nav
            layout="position"
            transition={SPRING_HEADER}
            className="header-nav"
            aria-label="Primary"
          >
            <InkButton
              as="a"
              href="#bag"
              sm
              aria-label={`Shopping bag, ${selectedIds.length} tags selected`}
            >
              <IconBag size={15} />
              <Odometer value={selectedIds.length} />
            </InkButton>
          </motion.nav>
        </motion.div>
      </header>

      <main id="main">
        {/* Hero — 1 Exclusive 3D Protagonist, Compositor-Only WAAPI SplitText (cost-of-design port) */}
        <section className="hero" id="top" aria-labelledby="hero-heading">
          <div className="hero-fullbleed-grid">
            <div className="hero-copy">
              <HeroSplitSequence
                lines={['SMALL TAGS', 'CLEARER INSTRUCTIONS']}
                subtitle="Twelve reusable prompt tags you can add to your bag, combine, and copy in one click."
              />
            </div>

            <div className="hero-showcase" ref={heroShowcaseRef}>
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

        {/* Filter + Search — SOTA Dual-Layer clip-path Filter Chips (from/to only) */}
        <section
          className="toolbar-section"
          id="catalog"
          aria-label="Filter and search tags"
        >
          <div className="container toolbar-bar">
            <FilterChips
              groups={GROUPS}
              activeGroup={activeGroup}
              onSelect={handleGroupClick}
            />

            <div className="search-wrap" role="search">
              <IconSearch size={16} />
              <input
                type="search"
                className="search-input P"
                aria-label="Search tags"
                placeholder="Search tag or use case..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <AnimatePresence initial={false}>
                {searchQuery && (
                  <motion.div
                    key="search-clear"
                    layout="position"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={SPRING_PANEL}
                    style={{ display: 'inline-flex', alignItems: 'center' }}
                  >
                    <InkButton
                      icon
                      noRoll
                      className="search-clear-btn"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                    >
                      <IconX size={13} />
                    </InkButton>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* Unified Continuous 4x3 Gallery Grid — Zero Section Breaks, Smooth Top-Level Flow */}
        <motion.section
          layout="position"
          transition={SPRING_PANEL}
          className="catalog-grid-section"
          aria-label="Tiny Tags catalog"
        >
          <div className="container">
            <SmoothHeight
              transition={SPRING_PANEL}
              onResizeFrame={syncScrollBounds}
              overflow="visible"
            >
              <div className="cards-grid">
                <AnimatePresence mode="popLayout">
                  {filteredTags.length === 0 ? (
                    <motion.p
                      key="catalog-empty"
                      layout="position"
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -16 }}
                      transition={SPRING_PANEL}
                      className="P"
                      style={{ color: 'var(--content-2)', gridColumn: '1 / -1' }}
                    >
                      No tags matched “{searchQuery}”. Clear your search to see all 12 tags.
                    </motion.p>
                  ) : (
                    filteredTags.map((tag) => {
                      const isSelected = selectedIds.includes(tag.id);
                      const isOpen = openTagId === tag.id;
                      return (
                        <motion.article
                          key={tag.id}
                          ref={(node) => {
                            if (node) cardRefs.current.set(tag.id, node);
                            else cardRefs.current.delete(tag.id);
                          }}
                          layout="position"
                          initial={{ opacity: 0, y: 24 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -24 }}
                          transition={SPRING_PANEL}
                          className={`tag-card${isOpen ? ' tag-card--morphed' : ''}`}
                          aria-hidden={isOpen || undefined}
                        >
                          <div className="tag-card-stage-wrap">
                            <TagStage3D
                              tagId={tag.id}
                              radius={12}
                              className="tag-card-stage"
                              ariaLabel={`Inspect ${tag.tag} 3D sculpture`}
                              onClick={(e) => openModal(tag.id, e.currentTarget)}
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
                                onClick={() => toggleSelected(tag.id)}
                              >
                                {isSelected ? (
                                  <IconCheck size={14} />
                                ) : (
                                  <IconPlus size={14} />
                                )}
                                <span>{isSelected ? 'In bag' : 'Add to bag'}</span>
                              </InkButton>
                              <InkButton
                                icon
                                secondary
                                noRoll
                                onClick={() =>
                                  handleCopy(
                                    tag.prompt,
                                    `Copied ${tag.tag} prompt`,
                                    tag.id
                                  )
                                }
                                aria-label={`Copy ${tag.tag} prompt`}
                              >
                                {copiedId === tag.id ? (
                                  <IconCheck size={15} />
                                ) : (
                                  <IconCopy size={15} />
                                )}
                              </InkButton>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })
                  )}
                </AnimatePresence>
              </div>
            </SmoothHeight>
          </div>
        </motion.section>

        {/* Prompt Builder — Full-Bleed Dark Monochrome Band */}
        <motion.section
          layout="position"
          transition={SPRING_PANEL}
          className="builder-section dark-surface"
          id="bag"
          aria-labelledby="bag-heading"
        >
          <div className="container">
            <motion.div layout="position" transition={SPRING_PANEL} className="builder-panel">
              <div className="builder-head">
                <ScrollSplitText
                  as="h2"
                  id="bag-heading"
                  className="D"
                  text="Your tag bag"
                />
                <ScrollSplitText
                  as="p"
                  className="P builder-sub"
                  delay={0.08}
                  text="Review your selected tags, add your topic, and copy one ready prompt."
                />
              </div>

              <div className="preset-row" aria-label="Quick tag bundles">
                {PRESETS.map((preset) => (
                  <InkButton
                    key={preset.label}
                    light
                    secondary
                    compact
                    className="L"
                    onClick={() => {
                      Sound.select();
                      setSelectedIds(preset.ids);
                      showToast(`Loaded preset: ${preset.label}`);
                    }}
                  >
                    <span>{preset.label}</span>
                  </InkButton>
                ))}
              </div>

              <motion.div layout="position" transition={SPRING_PANEL} className="builder-grid">
                <motion.div layout="position" transition={SPRING_PANEL} className="bag-left">
                  <div className="bag-list-head">
                    <span className="L bag-list-label">
                      Selected · <Odometer value={selectedIds.length} />
                    </span>
                    <AnimatePresence initial={false}>
                      {selectedIds.length > 0 && (
                        <motion.div
                          key="clear-bag"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={MOTION_TRANSITION}
                        >
                          <InkButton
                            light
                            ghost
                            compact
                            className="L"
                            onClick={() => {
                              Sound.deselect();
                              setSelectedIds([]);
                              setTopic('');
                              showToast('Cleared bag');
                            }}
                          >
                            <span>Clear bag</span>
                          </InkButton>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="bag-list" aria-label="Selected tag sequence">
                    <AnimatePresence initial={false}>
                      {selectedIds.length === 0 ? (
                        <motion.div
                          key="empty"
                          className="bag-row-mask"
                          initial={{ height: 0 }}
                          animate={{ height: 'auto' }}
                          exit={{ height: 0 }}
                          transition={MOTION_TRANSITION}
                          onUpdate={syncScrollBounds}
                          onAnimationComplete={syncScrollBounds}
                        >
                          <motion.p
                            className="P pipeline-empty"
                            style={{ willChange: 'transform' }}
                            initial={{ y: '115%' }}
                            animate={{ y: '0%' }}
                            exit={{ y: '-115%' }}
                            transition={MOTION_TRANSITION}
                          >
                            Your bag is empty — add tags above or pick a bundle.
                          </motion.p>
                        </motion.div>
                      ) : (
                        selectedIds.map((id, idx) => {
                          const t = TAGS.find((item) => item.id === id);
                          if (!t) return null;
                          return (
                            <motion.div
                              key={id}
                              className="bag-row-mask"
                              initial={{ height: 0, paddingBottom: 0 }}
                              animate={{ height: 'auto', paddingBottom: 16 }}
                              exit={{ height: 0, paddingBottom: 0 }}
                              transition={MOTION_TRANSITION}
                              onUpdate={syncScrollBounds}
                              onAnimationComplete={syncScrollBounds}
                            >
                              <motion.div
                                className="bag-row"
                                style={{ willChange: 'transform' }}
                                initial={{ y: '115%' }}
                                animate={{ y: '0%' }}
                                exit={{ y: '-115%' }}
                                transition={MOTION_TRANSITION}
                              >
                                <span className="bag-row-num L"><Odometer value={idx + 1} minDigits={2} padZero /></span>
                                <span className="bag-row-name L">{t.tag}</span>
                                <span className="bag-row-meaning L">{t.meaning}</span>
                                <InkButton
                                  light
                                  ghost
                                  icon
                                  compact
                                  aria-label={`Remove ${t.tag}`}
                                  onClick={() => toggleSelected(id)}
                                >
                                  <IconX size={14} />
                                </InkButton>
                              </motion.div>
                            </motion.div>
                          );
                        })
                      )}
                    </AnimatePresence>
                  </div>

                  <motion.div layout="position" transition={SPRING_PANEL} className="bag-topic-wrap">
                    <label className="L bag-list-label" htmlFor="builder-topic">
                      Topic
                    </label>
                    <textarea
                      id="builder-topic"
                      className="topic-input-flat P"
                      placeholder="What are you working on? (e.g., onboarding drop-off on mobile checkout)"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                    />
                  </motion.div>
                </motion.div>

                <motion.div layout="position" transition={SPRING_PANEL} className="builder-output-box">
                  <SmoothHeight
                    transition={SPRING_PANEL}
                    onResizeFrame={syncScrollBounds}
                  >
                    <pre className="builder-output-pre P">
                      {combinedPrompt ||
                        'Your combined multi-step instruction will appear here.'}
                    </pre>
                  </SmoothHeight>
                  <motion.div layout="position" transition={SPRING_PANEL} className="builder-actions builder-actions-single">
                    <InkButton
                      light
                      full
                      className="L pill--stable-copy"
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
                      <span>
                        {copiedId === 'builder'
                          ? 'Copied prompt'
                          : 'Copy prompt'}
                      </span>
                    </InkButton>
                  </motion.div>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </motion.section>
      </main>

      <CurtainFooter
        title="Tiny Tags"
        author="Shifat Masud"
        href="https://shifatmasud-framer.vercel.app/"
        date="December 2026"
      />

      {/* Modal Inspector — React Portal at highest z-index, single-instance morph (zero crossfade) */}
      {openTag &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <motion.div
              className="modal-scrim"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: modalPhase === 'entering' || modalPhase === 'closing-morph' ? 0 : 1 }}
              transition={SPRING_PANEL}
              onClick={closeModal}
            />
            <div
              className={`modal-overlay${modalPhase === 'entering' || modalPhase === 'closing-morph' ? ' modal-overlay--morphing' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-heading"
              onClick={(e) => {
                if (e.target === e.currentTarget) closeModal();
              }}
            >
              <motion.div
                layout
                transition={SPRING_PANEL}
                data-morph={modalPhase === 'entering' || modalPhase === 'closing-morph' ? 'card' : 'modal'}
                className="modal-card"
                style={
                  (modalPhase === 'entering' || modalPhase === 'closing-morph') && cardRect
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
                  transition={SPRING_PANEL}
                  className="modal-stage-wrap"
                >
                  <TagStage3D
                    tagId={openTag.id}
                    radius={null}
                    isModal
                    className="modal-stage"
                    ariaLabel={`Interactive 3D specimen for ${openTag.tag}`}
                  />
                </motion.div>

                <div className="modal-body">
                  <div className="modal-top">
                    <div className="modal-title-group">
                      <motion.h2
                        id="modal-heading"
                        layout="position"
                        transition={SPRING_PANEL}
                        className="D"
                      >
                        {openTag.tag}
                      </motion.h2>
                      <motion.div
                        layout="position"
                        transition={SPRING_PANEL}
                        className={modalPhase === 'entering' || modalPhase === 'closing-morph' ? 'P tag-meaning' : 'P'}
                        style={{ color: 'var(--content-2)' }}
                      >
                        {openTag.meaning}
                      </motion.div>
                    </div>
                    {(modalPhase === 'open' || modalPhase === 'closing-text') && (
                      <div className="modal-close-mask">
                        <motion.div
                          initial={{ scale: 0, rotate: -90, opacity: 0 }}
                          animate={
                            modalPhase === 'closing-text'
                              ? { scale: 0, rotate: 90, opacity: 0 }
                              : { scale: 1, rotate: 0, opacity: 1 }
                          }
                          transition={
                            modalPhase === 'closing-text'
                              ? MOTION_TRANSITION
                              : { ...MOTION_TRANSITION, delay: MOTION_DURATION_S }
                          }
                          onAnimationComplete={() => {
                            if (modalPhaseRef.current === 'closing-text') {
                              handleCloseBtnLeaveDone();
                            }
                          }}
                          style={{ transformOrigin: 'center center', willChange: 'transform, opacity' }}
                        >
                          <InkButton
                            ref={modalCloseBtnRef}
                            ghost
                            icon
                            noRoll
                            onClick={closeModal}
                            aria-label="Close inspector"
                          >
                            <IconX size={16} />
                          </InkButton>
                        </motion.div>
                      </div>
                    )}
                  </div>

                  {(modalPhase === 'open' || modalPhase === 'closing-text') && (
                    <>
                      <ScrollSplitText
                        as="p"
                        className="P"
                        text={openTag.explanation}
                        immediate
                        leaving={modalPhase === 'closing-text'}
                        delay={MOTION_DURATION_S}
                        onLeaveComplete={handleModalTextLeaveDone}
                      />

                      <div className="modal-template-box">
                        <ScrollSplitText
                          as="span"
                          className="L"
                          style={{ color: 'var(--content-2)' }}
                          text="Prompt template"
                          immediate
                          leaving={modalPhase === 'closing-text'}
                          delay={MOTION_DURATION_S + 0.04}
                          onLeaveComplete={handleModalTextLeaveDone}
                        />
                        <ScrollSplitText
                          as="p"
                          className="modal-template-text P"
                          text={openTag.prompt}
                          immediate
                          leaving={modalPhase === 'closing-text'}
                          delay={MOTION_DURATION_S + 0.08}
                          onLeaveComplete={handleModalTextLeaveDone}
                        />
                      </div>
                    </>
                  )}

                  <motion.div
                    layout="position"
                    transition={SPRING_PANEL}
                    className="modal-actions"
                  >
                    <InkButton
                      sm
                      full
                      className="pill--stable-action"
                      aria-pressed={selectedIds.includes(openTag.id)}
                      onClick={() => toggleSelected(openTag.id)}
                    >
                      {selectedIds.includes(openTag.id) ? (
                        <IconCheck size={14} />
                      ) : (
                        <IconPlus size={14} />
                      )}
                      <span>
                        {selectedIds.includes(openTag.id)
                          ? 'In bag'
                          : 'Add to bag'}
                      </span>
                    </InkButton>
                    <InkButton
                      icon
                      secondary
                      noRoll
                      onClick={() =>
                        handleCopy(
                          openTag.prompt,
                          `Copied ${openTag.tag} prompt`,
                          `modal-${openTag.id}`
                        )
                      }
                      aria-label={`Copy ${openTag.tag} prompt`}
                    >
                      {copiedId === `modal-${openTag.id}` ? (
                        <IconCheck size={15} />
                      ) : (
                        <IconCopy size={15} />
                      )}
                    </InkButton>
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </>,
          document.body
        )}

      {/* Physical Frosted Dark Card-Stack Toasts (newest in front, older peek behind, fan out on hover) */}
      <div
        className={`toast-stack ${toasts.length > 0 ? 'toast-stack-active' : ''}`}
        aria-live="polite"
        aria-atomic="false"
        style={{
          height: toastHovered && toasts.length > 1 ? `${SIZE.controlXl + (toasts.length - 1) * SIZE.toastStep}px` : `${SIZE.controlXl}px`
        }}
        onMouseEnter={() => setToastHovered(true)}
        onMouseLeave={() => setToastHovered(false)}
      >
        <AnimatePresence initial={false}>
          {toasts.map((item, idx) => {
            const expandedY = -idx * SIZE.toastStep;
            const stackedY = idx === 0 ? SPACE[0] : idx === 1 ? -SPACE[3] : idx === 2 ? -SPACE[6] : -SPACE[8];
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
                  opacity: toastHovered ? 1 : stackedOpacity
                }}
                exit={{ y: SIZE.controlCompact, scale: 0.90, opacity: 0 }}
                transition={MOTION_TRANSITION}
                onClick={() => dismissToast(item.id)}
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
                    dismissToast(item.id);
                  }}
                >
                  <IconX size={12} />
                </InkButton>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
