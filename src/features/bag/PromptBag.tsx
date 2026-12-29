import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  PRESETS,
  TAGS,
  buildCombinedPrompt,
  type TagPreset
} from '../../data/tags.js';
import { InkButton } from '../../components/InkButton.jsx';
import { DomRefractSurface } from '../../components/DomRefractSurface.jsx';
import { ScrollSplitText } from '../../components/SplitText.jsx';
import { Odometer } from '../../components/Odometer.jsx';
import { SmoothHeight } from '../../components/SmoothHeight.jsx';
import { IconCheck, IconCopy, IconX } from '../../components/Icons.jsx';
import {
  SPACE,
  MOTION_ENTER_TRANSITION,
  MOTION_EXIT_TRANSITION,
  MOTION_TEXT_BLOCK_STAGGER
} from '../../tokens/designTokens.js';

export interface PromptBagProps {
  selectedIds: readonly string[];
  topic: string;
  isCopied: boolean;
  onTopicChange: (topic: string) => void;
  onToggleSelected: (tagId: string) => void;
  onClearBag: () => void;
  onLoadPreset: (preset: TagPreset) => void;
  onCopyCombined: (combinedPrompt: string) => void;
  onResizeFrame: () => void;
}

export function PromptBag({
  selectedIds,
  topic,
  isCopied,
  onTopicChange,
  onToggleSelected,
  onClearBag,
  onLoadPreset,
  onCopyCombined,
  onResizeFrame
}: PromptBagProps) {
  const combinedPrompt = useMemo(
    () => buildCombinedPrompt(selectedIds, topic),
    [selectedIds, topic]
  );

  return (
    <section
      className="builder-section dark-surface"
      id="bag"
      aria-labelledby="bag-heading"
    >
      <div className="container">
        <DomRefractSurface className="builder-panel-refract">
        <div className="builder-panel">
          <div className="builder-grid">
            <div className="bag-left">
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
                  delay={MOTION_TEXT_BLOCK_STAGGER * 2}
                  text="Review your selected tags, add your topic, and copy one ready prompt."
                />
              </div>

              <div className="bag-list-group">
                <div className="bag-list-head">
                  <span className="L bag-list-label">
                    Selected · <Odometer value={selectedIds.length} />
                  </span>
                  <AnimatePresence initial={false}>
                    {selectedIds.length > 0 && (
                      <motion.div
                        key="clear-bag"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0, transition: MOTION_ENTER_TRANSITION }}
                        exit={{ opacity: 0, y: -8, transition: MOTION_EXIT_TRANSITION }}
                      >
                        <InkButton
                          light
                          ghost
                          compact
                          className="L"
                          onClick={onClearBag}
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
                        animate={{ height: 'auto', transition: MOTION_ENTER_TRANSITION }}
                        exit={{ height: 0, transition: MOTION_EXIT_TRANSITION }}
                        onUpdate={onResizeFrame}
                        onAnimationComplete={onResizeFrame}
                      >
                        <motion.p
                          className="P pipeline-empty"
                          style={{ willChange: 'transform' }}
                          initial={{ y: '115%' }}
                          animate={{ y: '0%', transition: MOTION_ENTER_TRANSITION }}
                          exit={{ y: '-115%', transition: MOTION_EXIT_TRANSITION }}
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
                            animate={{
                              height: 'auto',
                              paddingBottom: SPACE[4],
                              transition: MOTION_ENTER_TRANSITION
                            }}
                            exit={{
                              height: 0,
                              paddingBottom: 0,
                              transition: MOTION_EXIT_TRANSITION
                            }}
                            onUpdate={onResizeFrame}
                            onAnimationComplete={onResizeFrame}
                          >
                            <motion.div
                              className="bag-row"
                              style={{ willChange: 'transform' }}
                              initial={{ y: '115%' }}
                              animate={{ y: '0%', transition: MOTION_ENTER_TRANSITION }}
                              exit={{ y: '-115%', transition: MOTION_EXIT_TRANSITION }}
                            >
                              <span className="bag-row-num L">
                                <Odometer value={idx + 1} minDigits={2} padZero />
                              </span>
                              <span className="bag-row-name L">{t.tag}</span>
                              <span className="bag-row-meaning L">{t.meaning}</span>
                              <InkButton
                                light
                                ghost
                                icon
                                compact
                                aria-label={`Remove ${t.tag}`}
                                onClick={() => onToggleSelected(id)}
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
              </div>

              <div className="bag-topic-wrap">
                <label className="L bag-list-label" htmlFor="builder-topic">
                  Topic
                </label>
                <textarea
                  id="builder-topic"
                  className="topic-input-flat P"
                  placeholder="What are you working on? (e.g., onboarding drop-off on mobile checkout)"
                  value={topic}
                  onChange={(e) => onTopicChange(e.target.value)}
                />
              </div>
            </div>

            <div className="bag-right">
              <div className="preset-row" aria-label="Quick tag bundles">
                {PRESETS.map((preset) => (
                  <InkButton
                    key={preset.label}
                    light
                    secondary
                    compact
                    className="L"
                    onClick={() => onLoadPreset(preset)}
                  >
                    <span>{preset.label}</span>
                  </InkButton>
                ))}
              </div>

              <div className="builder-output-box">
                <SmoothHeight
                  measureKey={combinedPrompt}
                  enterTransition={MOTION_ENTER_TRANSITION}
                  exitTransition={MOTION_EXIT_TRANSITION}
                  onResizeFrame={onResizeFrame}
                >
                  <pre className="builder-output-pre P">
                    {combinedPrompt ||
                      'Your combined multi-step instruction will appear here.'}
                  </pre>
                </SmoothHeight>
                <div className="builder-actions builder-actions-single">
                  <InkButton
                    light
                    full
                    className="L pill--stable-copy"
                    disabled={!combinedPrompt}
                    onClick={() => onCopyCombined(combinedPrompt)}
                  >
                    {isCopied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                    <span>{isCopied ? 'Copied prompt' : 'Copy prompt'}</span>
                  </InkButton>
                </div>
              </div>
            </div>
          </div>
        </div>
        </DomRefractSurface>
      </div>
    </section>
  );
}
