(function () {
'use strict';
const GROUPS = [
{ id: 'all', label: 'All', count: 12 },
{ id: 'understand', num: '01', label: 'Understand', count: 6, hint: 'IPOS · RE · ELI5 · TL;DR · TOC · WDYM', metaphor: 'First, see the shape of the problem.' },
{ id: 'diagnose', num: '02', label: 'Diagnose & Evaluate', count: 3, hint: 'RCA · MCDA · SOTA', metaphor: 'Next, separate root causes and trade-offs from noise.' },
{ id: 'plan', num: '03', label: 'Plan & Decide', count: 2, hint: 'OKR · ADR', metaphor: 'Then, commit to measurable outcomes and recorded choices.' },
{ id: 'specify', num: '04', label: 'Specify & Build', count: 1, hint: 'PRD', metaphor: 'Finally, turn clarity into a buildable specification.' }
];
const TAGS = [
{
id: 'IPOS',
num: '01',
tag: 'IPOS',
meaning: 'Input → Process → Output → Storage',
group: 'understand',
shortSummary: 'Maps any system into four clean operational stages.',
explanation: 'Breaks any system, workflow, or feature into four clear stages: what enters, what transforms it, what comes out, and what gets persisted.',
useWhen: 'Mapping a new feature, data pipeline, or workflow.',
prompt: 'IPOS: Break down [system, feature, or workflow] into Input, Process, Output, and Storage. Keep each stage to 2–3 concrete bullets and flag any missing handoffs or edge cases.',
builderStep: 'Break down the system into Input, Process, Output, and Storage (IPOS), noting key handoffs.',
keywords: 'system workflow pipeline architecture data stages flow'
},
{
id: 'RE',
num: '02',
tag: 'RE',
meaning: 'Reverse Engineer',
group: 'understand',
shortSummary: 'Works backward from an outcome to reveal its mechanics.',
explanation: 'Works backward from a finished artifact, product, or outcome to uncover the underlying structure, rules, and decisions that produced it.',
useWhen: 'Deconstructing a competitor flow, essay, or pricing model.',
prompt: 'RE: Reverse engineer [product, example, or outcome]. Identify the core building blocks, hidden constraints, and step-by-step mechanics that make it work, then list what can be adapted for [my goal].',
builderStep: 'Reverse engineer (RE) the underlying mechanics, hidden constraints, and reusable building blocks.',
keywords: 'deconstruct analyze backward competitor teardown mechanics'
},
{
id: 'ELI5',
num: '03',
tag: 'ELI5',
meaning: 'Explain Like I’m 5',
group: 'understand',
shortSummary: 'Strips jargon into plain language and one clear analogy.',
explanation: 'Strips away jargon and explains a complex idea using plain words, everyday analogies, and a single intuitive mental model.',
useWhen: 'Learning an unfamiliar concept or briefing non-technical readers.',
prompt: 'ELI5: Explain [complex concept or system] in plain language with one everyday analogy. Avoid jargon; if a technical term is unavoidable, define it in one short sentence.',
builderStep: 'Explain the core concept in plain language with one everyday analogy (ELI5).',
keywords: 'simple plain language analogy beginner teach clarify'
},
{
id: 'TLDR',
num: '04',
tag: 'TL;DR',
meaning: 'Too Long; Didn’t Read',
group: 'understand',
shortSummary: 'Compresses long text into the essential takeaway first.',
explanation: 'Compresses long text, transcripts, or research into the essential takeaway first—saving time without losing the core point.',
useWhen: 'Distilling meeting notes, long threads, or research briefs.',
prompt: 'TL;DR: Summarize [text, thread, or document] in one headline sentence followed by 3 concise bullets covering the main decision, key evidence, and next step.',
builderStep: 'Provide a crisp TL;DR summary: one headline takeaway followed by 3 essential bullets.',
keywords: 'summary summarize brief executive abstract condense short'
},
{
id: 'TOC',
num: '05',
tag: 'TOC',
meaning: 'Table of Contents',
group: 'understand',
shortSummary: 'Outlines sections and hierarchy before drafting prose.',
explanation: 'Generates a structured outline of sections and sub-sections before drafting full prose, so you can align on scope and order first.',
useWhen: 'Structuring a guide, proposal, or documentation.',
prompt: 'TOC: Create a clear Table of Contents for [document, guide, or course] aimed at [audience]. Use 2 levels of hierarchy and include a one-line scope note under each top-level section.',
builderStep: 'Outline a 2-level Table of Contents (TOC) with a one-line scope note per section.',
keywords: 'outline structure sections hierarchy index plan document'
},
{
id: 'WDYM',
num: '06',
tag: 'WDYM',
meaning: 'What Do You Mean?',
group: 'understand',
shortSummary: 'Unpacks vague claims into concrete definitions and questions.',
explanation: 'Prompts the AI to unpack vague phrasing, hidden assumptions, or ambiguous terms into concrete definitions and clarifying questions.',
useWhen: 'Clarifying fuzzy requirements or buzzword-heavy feedback.',
prompt: 'WDYM: Unpack the statement “[vague claim or requirement]”. List 3 possible interpretations, surface the hidden assumptions, and suggest clarifying questions to resolve the ambiguity.',
builderStep: 'Unpack ambiguities and hidden assumptions (WDYM), listing concrete interpretations and clarifying questions.',
keywords: 'clarify ambiguous vague assumptions define unpack meaning'
},
{
id: 'RCA',
num: '07',
tag: 'RCA',
meaning: 'Root Cause Analysis',
group: 'diagnose',
shortSummary: 'Traces symptoms past surface issues to the real cause.',
explanation: 'Traces a symptom or failure back past surface issues to isolate the underlying cause and separate quick patches from durable fixes.',
useWhen: 'Investigating bugs, metric drops, or incident postmortems.',
prompt: 'RCA: Run a Root Cause Analysis on [incident, bug, or metric drop]. Separate symptoms from root causes using 5 Whys, identify the most likely primary cause, and propose immediate vs. permanent fixes.',
builderStep: 'Run a Root Cause Analysis (RCA) separating symptoms from the underlying cause and proposing immediate vs. permanent fixes.',
keywords: 'debug bug failure incident postmortem 5 whys diagnose'
},
{
id: 'MCDA',
num: '08',
tag: 'MCDA',
meaning: 'Multi-Criteria Decision Analysis',
group: 'diagnose',
shortSummary: 'Scores competing options against weighted criteria.',
explanation: 'Evaluates competing options against weighted criteria so trade-offs become explicit and defensible instead of gut-feel.',
useWhen: 'Comparing vendors, tech stacks, or roadmap bets.',
prompt: 'MCDA: Compare [Option A], [Option B], and [Option C] for [goal]. Score each option (1–5) across weighted criteria—[cost, speed, quality, risk]—show weighted totals, and highlight the key trade-off.',
builderStep: 'Evaluate the top options using Multi-Criteria Decision Analysis (MCDA) with weighted criteria and clear trade-offs.',
keywords: 'compare decision matrix trade-offs evaluate options weighted score'
},
{
id: 'SOTA',
num: '09',
tag: 'SOTA',
meaning: 'State of the Art',
group: 'diagnose',
shortSummary: 'Benchmarks current best-in-class methods and baselines.',
explanation: 'Benchmarks the current best-in-class methods, tools, or standards in a domain—and notes when a simpler baseline is still better.',
useWhen: 'Surveying modern approaches before designing or scoping R&D.',
prompt: 'SOTA: Outline the current State of the Art for [problem or domain]. Compare the leading approaches, note what recently became obsolete, and state when a simpler baseline is still the better choice.',
builderStep: 'Benchmark the current State of the Art (SOTA), noting leading approaches and when a simpler baseline suffices.',
keywords: 'benchmark modern best practice frontier research latest'
},
{
id: 'OKR',
num: '10',
tag: 'OKR',
meaning: 'Objectives and Key Results',
group: 'plan',
shortSummary: 'Pairs one clear direction with measurable outcomes.',
explanation: 'Translates an ambitious direction into one qualitative Objective paired with measurable, outcome-based Key Results.',
useWhen: 'Setting quarterly goals or turning wishlists into targets.',
prompt: 'OKR: Draft 1 clear Objective and 3 measurable Key Results for [team or project] over [timeframe]. Focus Key Results on measurable outcomes rather than task checklists, and include baseline-to-target metrics.',
builderStep: 'Define 1 clear Objective and 3 measurable, outcome-based Key Results (OKR).',
keywords: 'goals metrics targets quarterly strategy outcomes planning'
},
{
id: 'ADR',
num: '11',
tag: 'ADR',
meaning: 'Architecture Decision Record',
group: 'plan',
shortSummary: 'Logs a technical choice, its alternatives, and trade-offs.',
explanation: 'Captures a significant technical or design decision in a compact log: context, options considered, decision made, and consequences.',
useWhen: 'Recording why a library, pattern, or architecture was chosen.',
prompt: 'ADR: Write an Architecture Decision Record for [decision]. Include: Context, Options Considered, Decision, and Consequences (both benefits and trade-offs). Keep it concise and scannable.',
builderStep: 'Document the choice as an Architecture Decision Record (ADR): Context, Options Considered, Decision, and Consequences.',
keywords: 'architecture technical decision log trade-offs engineering record'
},
{
id: 'PRD',
num: '12',
tag: 'PRD',
meaning: 'Product Requirements Document',
group: 'specify',
shortSummary: 'Defines user problem, goals, flows, and build criteria.',
explanation: 'Defines what to build and why—covering the user problem, goals, non-goals, core user flows, and acceptance criteria.',
useWhen: 'Scoping a new feature or aligning design and engineering.',
prompt: 'PRD: Draft a lightweight Product Requirements Document for [feature or product] targeting [user persona]. Include Problem Statement, Goals & Non-Goals, Core User Flow, Functional Requirements, and Success Metrics.',
builderStep: 'Specify the build in a lightweight Product Requirements Document (PRD) with goals, non-goals, core flow, and acceptance criteria.',
keywords: 'product spec requirements build feature scope acceptance criteria'
}
];
const ICONS = {
copy: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="40" y="88" width="128" height="128" rx="16"/><path d="M88 88V56a16 16 0 0 1 16-16h96a16 16 0 0 1 16 16v96a16 16 0 0 1-16 16h-32"/></svg>',
check: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="40 144 96 200 224 72"/></svg>',
plus: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="40" y1="128" x2="216" y2="128"/><line x1="128" y1="40" x2="128" y2="216"/></svg>',
x: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="200" y1="56" x2="56" y2="200"/><line x1="200" y1="200" x2="56" y2="56"/></svg>',
speakerOn: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l72-56v192l-72-56z"/><path d="M190.6 105.4a32 32 0 0 1 0 45.2"/><path d="M214.6 81.4a66 66 0 0 1 0 93.2"/></svg>',
speakerOff: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M80 168H32a8 8 0 0 1-8-8V96a8 8 0 0 1 8-8h48l72-56v192l-72-56z"/><line x1="240" y1="104" x2="192" y2="152"/><line x1="240" y1="152" x2="192" y2="104"/></svg>',
expand: '<svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="168 48 208 48 208 88"/><line x1="152" y1="104" x2="208" y2="48"/><polyline points="88 208 48 208 48 168"/><line x1="104" y1="152" x2="48" y2="208"/></svg>'
};
const Sound = window.TinySound = {
ctx: null,
enabled: true,
ensure() {
if (!this.enabled) return null;
if (!this.ctx) {
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return null;
this.ctx = new AC();
}
if (this.ctx.state === 'suspended') {
this.ctx.resume().catch(function () {});
}
return this.ctx;
},
tone(freq, dur, gainPeak, type, delay) {
const ctx = this.ensure();
if (!ctx) return;
const now = ctx.currentTime + (delay || 0);
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = type || 'sine';
osc.frequency.setValueAtTime(freq, now);
gain.gain.setValueAtTime(0.0001, now);
gain.gain.exponentialRampToValueAtTime(gainPeak || 0.04, now + 0.008);
gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + dur + 0.01);
},
tap()     { this.tone(420, 0.048, 0.032, 'sine', 0); },
kinetic() { this.tone(330, 0.06, 0.03, 'triangle', 0); this.tone(495, 0.07, 0.024, 'sine', 0.03); },
select()  { this.tone(520, 0.065, 0.035, 'sine', 0); this.tone(660, 0.08, 0.03, 'sine', 0.04); },
deselect(){ this.tone(440, 0.06, 0.03, 'sine', 0); this.tone(330, 0.07, 0.025, 'sine', 0.035); },
copy()    { this.tone(587.3, 0.07, 0.038, 'sine', 0); this.tone(880, 0.11, 0.032, 'sine', 0.055); },
open()    { this.tone(392, 0.06, 0.03, 'sine', 0); this.tone(523.25, 0.09, 0.028, 'sine', 0.045); },
close()   { this.tone(440, 0.055, 0.026, 'sine', 0); this.tone(349.2, 0.08, 0.024, 'sine', 0.04); }
};
function getHeroModeSvg(groupId, active) {
const ink = active ? '#FFFFFF' : '#000000';
const silver = active ? '#4A4A4A' : '#C4C4C4';
const bgDot = active ? '#161616' : '#FFFFFF';
if (groupId === 'understand') {
return `
<svg class="k-svg" viewBox="0 0 240 150" aria-hidden="true">
<g class="kinetic-layer">
<circle cx="120" cy="75" r="46" fill="none" stroke="${silver}" stroke-width="10"/>
<g class="anim-hero-orbit">
<circle cx="120" cy="29" r="9" fill="${ink}"/>
<circle cx="120" cy="121" r="6" fill="${silver}"/>
</g>
<circle cx="120" cy="75" r="16" fill="${ink}"/>
<circle cx="120" cy="75" r="5" fill="${bgDot}"/>
</g>
</svg>`;
}
if (groupId === 'diagnose') {
return `
<svg class="k-svg" viewBox="0 0 240 150" aria-hidden="true">
<g class="kinetic-layer">
<rect x="44" y="68" width="152" height="14" rx="7" fill="${silver}"/>
<g class="anim-hero-scan">
<rect x="108" y="34" width="24" height="82" rx="12" fill="${ink}"/>
<circle cx="120" cy="75" r="5" fill="${bgDot}"/>
</g>
</g>
</svg>`;
}
if (groupId === 'plan') {
return `
<svg class="k-svg" viewBox="0 0 240 150" aria-hidden="true">
<g class="kinetic-layer">
<circle cx="64" cy="75" r="14" fill="${silver}"/>
<circle cx="176" cy="48" r="12" fill="${silver}"/>
<circle cx="176" cy="102" r="12" fill="${silver}"/>
<g class="anim-hero-pivot">
<rect x="64" y="69" width="112" height="12" rx="6" fill="${ink}"/>
<circle cx="176" cy="75" r="10" fill="${ink}"/>
</g>
<circle cx="64" cy="75" r="6" fill="${ink}"/>
</g>
</svg>`;
}
return `
<svg class="k-svg" viewBox="0 0 240 150" aria-hidden="true">
<g class="kinetic-layer">
<rect x="58" y="42" width="56" height="30" rx="10" fill="${silver}"/>
<rect x="126" y="78" width="56" height="30" rx="10" fill="${silver}"/>
<g class="anim-hero-assemble">
<rect x="126" y="42" width="56" height="30" rx="10" fill="${ink}"/>
<rect x="58" y="78" width="56" height="30" rx="10" fill="${ink}"/>
</g>
</g>
</svg>`;
}
const { mountArtStage, prewarmAllStages } = window.TinyArt;
const state = {
activeGroup: 'all',
searchQuery: '',
selectedTagIds: ['WDYM', 'IPOS'],
topic: '',
openModalTagId: null,
lastFocusedEl: null,
toastTimer: null
};
const el = {
liveAnnouncer: document.getElementById('liveAnnouncer'),
filterDock: document.getElementById('filterDock'),
searchInput: document.getElementById('searchInput'),
searchClearBtn: document.getElementById('searchClearBtn'),
resultsStatus: document.getElementById('resultsStatus'),
resultsCountText: document.getElementById('resultsCountText'),
tagGrid: document.getElementById('tagGrid'),
emptyState: document.getElementById('emptyState'),
resetFiltersBtn: document.getElementById('resetFiltersBtn'),
navBuilderCount: document.getElementById('navBuilderCount'),
navChapterPill: document.getElementById('navChapterPill'),
storyProgressFill: document.getElementById('storyProgressFill'),
soundToggleBtn: document.getElementById('soundToggleBtn'),
soundIconWrap: document.getElementById('soundIconWrap'),
builderChipBank: document.getElementById('builderChipBank'),
builderTopicInput: document.getElementById('builderTopicInput'),
pipelineStrip: document.getElementById('pipelineStrip'),
builderOutput: document.getElementById('builderOutput'),
builderCountLabel: document.getElementById('builderCountLabel'),
builderClearBtn: document.getElementById('builderClearBtn'),
builderCopyBtn: document.getElementById('builderCopyBtn'),
builderCopyIcon: document.getElementById('builderCopyIcon'),
builderCopyLabel: document.getElementById('builderCopyLabel'),
specimenModal: document.getElementById('specimenModal'),
modalSheet: document.getElementById('modalSheet'),
modalCloseBtn: document.getElementById('modalCloseBtn'),
modalGroupLabel: document.getElementById('modalGroupLabel'),
modalStage: document.getElementById('modalStage'),
modalTitle: document.getElementById('modalTitle'),
modalMeaning: document.getElementById('modalMeaning'),
modalExplanation: document.getElementById('modalExplanation'),
modalUseWhen: document.getElementById('modalUseWhen'),
modalPrompt: document.getElementById('modalPrompt'),
modalCopyPromptBtn: document.getElementById('modalCopyPromptBtn'),
modalCopyTagBtn: document.getElementById('modalCopyTagBtn'),
modalToggleBuilderBtn: document.getElementById('modalToggleBuilderBtn'),
toastEl: document.getElementById('toastEl'),
toastText: document.getElementById('toastText')
};
function announce(msg) {
el.liveAnnouncer.textContent = '';
setTimeout(function () {
el.liveAnnouncer.textContent = msg;
}, 30);
}
function showToast(msg) {
el.toastText.textContent = msg;
el.toastEl.classList.add('is-visible');
announce(msg);
clearTimeout(state.toastTimer);
state.toastTimer = setTimeout(function () {
el.toastEl.classList.remove('is-visible');
}, 2100);
}
function copyToClipboard(text, feedbackMsg, btnEl) {
function onSuccess() {
Sound.copy();
showToast(feedbackMsg);
if (btnEl) {
const origHtml = btnEl.dataset.origHtml || btnEl.innerHTML;
btnEl.dataset.origHtml = origHtml;
btnEl.innerHTML = ICONS.check + '<span>Copied</span>';
clearTimeout(btnEl._copyTimer);
btnEl._copyTimer = setTimeout(function () {
btnEl.innerHTML = origHtml;
}, 1400);
}
}
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(onSuccess).catch(function () {
fallbackCopy(text, onSuccess);
});
} else {
fallbackCopy(text, onSuccess);
}
}
function fallbackCopy(text, cb) {
const ta = document.createElement('textarea');
ta.value = text;
ta.setAttribute('readonly', '');
ta.style.position = 'fixed';
ta.style.left = '-9999px';
document.body.appendChild(ta);
ta.select();
try {
document.execCommand('copy');
cb();
} catch (e) {
showToast('Press Ctrl+C to copy');
}
document.body.removeChild(ta);
}
function resolvePrompt(item) {
const topic = state.topic.trim();
if (!topic) return item.prompt;
return item.prompt.replace(/\[[^\]]+\]/, topic);
}
const CHAPTER_PITCH = { understand: 523.25, diagnose: 587.33, plan: 659.25, specify: 783.99 };
function getFilteredTags() {
const q = state.searchQuery.trim().toLowerCase();
return TAGS.filter(function (t) {
const groupMatch = state.activeGroup === 'all' || t.group === state.activeGroup;
if (!groupMatch) return false;
if (!q) return true;
const groupObj = GROUPS.find(function (g) { return g.id === t.group; });
const hay = [
t.tag, t.id, t.meaning, t.shortSummary, t.explanation, t.useWhen, t.keywords,
groupObj ? groupObj.label : ''
].join(' ').toLowerCase();
return hay.indexOf(q) !== -1;
});
}
function getGroupLabel(groupId) {
const g = GROUPS.find(function (item) { return item.id === groupId; });
return g ? g.label : groupId;
}
function renderSoundToggle() {
el.soundIconWrap.innerHTML = Sound.enabled ? ICONS.speakerOn : ICONS.speakerOff;
el.soundToggleBtn.setAttribute('aria-pressed', String(Sound.enabled));
el.soundToggleBtn.setAttribute(
'aria-label',
Sound.enabled ? 'Calm UI sounds enabled. Click to mute.' : 'Calm UI sounds muted. Click to unmute.'
);
}
function renderFilterDock() {
el.filterDock.innerHTML = '';
GROUPS.forEach(function (g) {
const isActive = state.activeGroup === g.id;
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'filter-pill t-label' + (isActive ? ' pill-active' : '');
btn.setAttribute('aria-pressed', String(isActive));
btn.innerHTML = `<span>${g.label}</span><span class="pill-count">${g.count}</span>`;
btn.addEventListener('click', function () {
state.activeGroup = g.id;
Sound.tap();
window.addEventListener('scroll', function () {
if (!el.storyProgressFill) return;
const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
el.storyProgressFill.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
}, { passive: true });
renderAll();
announce('Showing ' + g.label + ' tags');
});
el.filterDock.appendChild(btn);
});
}
let revealObserver = null;
let chapterObserver = null;
function setupScrollytelling() {
if (revealObserver) revealObserver.disconnect();
if (chapterObserver) chapterObserver.disconnect();
if ('IntersectionObserver' in window) {
revealObserver = new IntersectionObserver(function (entries) {
entries.forEach(function (entry) {
if (entry.isIntersecting) {
entry.target.classList.add('is-in');
revealObserver.unobserve(entry.target);
}
});
}, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
document.querySelectorAll('.scroll-slide').forEach(function (node) {
revealObserver.observe(node);
});
chapterObserver = new IntersectionObserver(function (entries) {
entries.forEach(function (entry) {
if (entry.isIntersecting && el.navChapterPill) {
const label = entry.target.getAttribute('data-chapter-label');
if (label) el.navChapterPill.textContent = label;
}
});
}, { threshold: 0.25, rootMargin: '-15% 0px -55% 0px' });
document.querySelectorAll('[data-chapter-label]').forEach(function (ch) {
chapterObserver.observe(ch);
});
} else {
document.querySelectorAll('.scroll-slide').forEach(function (node) {
node.classList.add('is-in');
});
}
}
function createTagCard(item, staggerIdx) {
const isInBuilder = state.selectedTagIds.indexOf(item.id) !== -1;
const card = document.createElement('article');
card.className = 'tag-card scroll-slide' + (isInBuilder ? ' is-selected' : '');
card.style.transitionDelay = ((staggerIdx % 3) * 55) + 'ms';
const stageBtn = document.createElement('button');
stageBtn.type = 'button';
stageBtn.className = 'kinetic-stage';
stageBtn.setAttribute('aria-label', 'Inspect ' + item.tag + ' — ' + item.meaning);
mountArtStage(stageBtn, item.id, function () {
openSpecimenModal(item.id, stageBtn);
});
const body = document.createElement('div');
body.className = 'card-body';
body.innerHTML = `
<div class="card-title-group">
<h3 class="t-headline-card">${item.tag}</h3>
<p class="t-label card-meaning">${item.meaning}</p>
</div>
<p class="t-paragraph card-summary">${item.shortSummary}</p>
`;
const actions = document.createElement('div');
actions.className = 'card-actions';
const copyTagBtn = document.createElement('button');
copyTagBtn.type = 'button';
copyTagBtn.className = 'action-btn t-label';
copyTagBtn.setAttribute('aria-label', 'Copy tag ' + item.tag);
copyTagBtn.innerHTML = ICONS.copy + '<span>Tag</span>';
copyTagBtn.addEventListener('click', function () {
copyToClipboard(item.tag + ':', 'Copied tag “' + item.tag + ':”', copyTagBtn);
});
const copyPromptBtn = document.createElement('button');
copyPromptBtn.type = 'button';
copyPromptBtn.className = 'action-btn is-primary t-label';
copyPromptBtn.setAttribute('aria-label', 'Copy ready-to-run prompt for ' + item.tag);
copyPromptBtn.innerHTML = ICONS.copy + '<span>Prompt</span>';
copyPromptBtn.addEventListener('click', function () {
copyToClipboard(resolvePrompt(item), 'Copied ' + item.tag + ' prompt', copyPromptBtn);
});
const toggleBuilderBtn = document.createElement('button');
toggleBuilderBtn.type = 'button';
toggleBuilderBtn.className = 'action-btn action-btn-icon';
toggleBuilderBtn.setAttribute('aria-pressed', String(isInBuilder));
toggleBuilderBtn.setAttribute(
'aria-label',
isInBuilder ? 'Remove ' + item.tag + ' from prompt builder' : 'Add ' + item.tag + ' to prompt builder'
);
toggleBuilderBtn.title = isInBuilder ? 'Remove from prompt builder' : 'Add to prompt builder';
const seqIdx = state.selectedTagIds.indexOf(item.id);
toggleBuilderBtn.innerHTML = seqIdx !== -1 ? '<span class="t-label" style="font-weight:600;">' + (seqIdx + 1) + '</span>' : ICONS.plus;
toggleBuilderBtn.addEventListener('click', function () {
toggleTagInBuilder(item.id);
});
actions.appendChild(copyTagBtn);
actions.appendChild(copyPromptBtn);
actions.appendChild(toggleBuilderBtn);
card.appendChild(stageBtn);
card.appendChild(body);
card.appendChild(actions);
return card;
}
function renderTagGrid() {
const filtered = getFilteredTags();
el.tagGrid.innerHTML = '';
const total = filtered.length;
const isFiltered = state.activeGroup !== 'all' || state.searchQuery.trim().length > 0;
if (el.resultsStatus) el.resultsStatus.hidden = !isFiltered;
el.resultsCountText.textContent = total + ' of 12 tags';
el.emptyState.hidden = total > 0;
if (!total) return;
const isStoryMode = state.activeGroup === 'all' && !state.searchQuery.trim();
if (isStoryMode) {
el.tagGrid.className = 'chapter-stack';
const chapters = GROUPS.filter(function (g) { return g.id !== 'all'; });
chapters.forEach(function (ch) {
const chapterTags = filtered.filter(function (t) { return t.group === ch.id; });
if (!chapterTags.length) return;
const section = document.createElement('div');
section.className = 'story-chapter';
section.id = 'chapter-' + ch.id;
section.setAttribute('data-chapter-label', ch.num + ' · ' + ch.label);
const head = document.createElement('div');
head.className = 'chapter-head scroll-mask';
head.innerHTML = `
<div class="chapter-title-wrap scroll-slide">
<span class="t-label chapter-kicker">${ch.num}</span>
<h2 class="t-headline-section">${ch.label}</h2>
<p class="t-paragraph chapter-metaphor">${ch.metaphor}</p>
</div>
`;
const grid = document.createElement('div');
grid.className = 'tag-grid';
chapterTags.forEach(function (item, idx) {
grid.appendChild(createTagCard(item, idx));
});
section.appendChild(head);
section.appendChild(grid);
el.tagGrid.appendChild(section);
});
} else {
el.tagGrid.className = 'tag-grid';
filtered.forEach(function (item, idx) {
const card = createTagCard(item, idx);
card.classList.add('is-in');
el.tagGrid.appendChild(card);
});
}
setupScrollytelling();
}
function buildCombinedPrompt() {
if (!state.selectedTagIds.length) return '';
const chosen = state.selectedTagIds
.map(function (id) { return TAGS.find(function (t) { return t.id === id; }); })
.filter(Boolean);
const topicText = state.topic.trim() || '[your topic, system, or decision]';
const tagLine = chosen.map(function (t) { return t.tag; }).join(' + ');
const steps = chosen.map(function (t, i) {
return (i + 1) + '. ' + t.tag + ' — ' + t.builderStep;
}).join('\n');
return 'Apply these tags in order (' + tagLine + ') to: ' + topicText + '\n\n' + steps + '\n\nKeep each section concise, structured, and concrete.';
}
function renderBuilder() {
const count = state.selectedTagIds.length;
el.navBuilderCount.textContent = String(count);
el.builderCountLabel.textContent = count === 1 ? '1 tag selected' : count + ' tags selected';
el.builderChipBank.innerHTML = '';
TAGS.forEach(function (t) {
const active = state.selectedTagIds.indexOf(t.id) !== -1;
const chip = document.createElement('button');
chip.type = 'button';
chip.className = 'builder-chip t-label';
chip.setAttribute('aria-pressed', String(active));
chip.innerHTML = (active ? ICONS.check : ICONS.plus) + '<span>' + t.tag + '</span>';
chip.addEventListener('click', function () {
toggleTagInBuilder(t.id);
});
el.builderChipBank.appendChild(chip);
});
el.pipelineStrip.innerHTML = '';
if (!count) {
const emptyMsg = document.createElement('span');
emptyMsg.className = 't-label';
emptyMsg.style.color = 'var(--ink-on-black-muted)';
emptyMsg.textContent = 'Select one or more tags above to build a chained prompt.';
el.pipelineStrip.appendChild(emptyMsg);
} else {
state.selectedTagIds.forEach(function (id, idx) {
const t = TAGS.find(function (item) { return item.id === id; });
if (!t) return;
const node = document.createElement('span');
node.className = 'pipeline-node t-label';
node.innerHTML = '<span>' + (idx + 1) + '. ' + t.tag + '</span>';
const rm = document.createElement('button');
rm.type = 'button';
rm.className = 'pipeline-remove';
rm.setAttribute('aria-label', 'Remove ' + t.tag + ' from sequence');
rm.innerHTML = ICONS.x;
rm.addEventListener('click', function () {
toggleTagInBuilder(t.id);
});
node.appendChild(rm);
el.pipelineStrip.appendChild(node);
});
}
const combined = buildCombinedPrompt();
if (combined) {
el.builderOutput.textContent = combined;
el.builderCopyBtn.disabled = false;
} else {
el.builderOutput.textContent = 'Pick any combination of tags on the left (or choose a preset above) to compose a ready-to-run prompt.';
el.builderCopyBtn.disabled = true;
}
el.builderCopyIcon.innerHTML = ICONS.copy;
}
function toggleTagInBuilder(tagId) {
const idx = state.selectedTagIds.indexOf(tagId);
if (idx === -1) {
state.selectedTagIds.push(tagId);
const tagObj = TAGS.find(function (t) { return t.id === tagId; });
Sound.tone((tagObj && CHAPTER_PITCH[tagObj.group]) || 523.25, 0.085, 0.036, 'sine', 0);
announce('Added ' + tagId + ' as step ' + state.selectedTagIds.length);
} else {
state.selectedTagIds.splice(idx, 1);
Sound.deselect();
announce('Removed ' + tagId + ' from prompt builder');
}
renderTagGrid();
renderBuilder();
if (state.openModalTagId === tagId) {
syncModalBuilderBtn(tagId);
}
}
function syncModalBuilderBtn(tagId) {
const inBuilder = state.selectedTagIds.indexOf(tagId) !== -1;
el.modalToggleBuilderBtn.textContent = inBuilder ? 'In prompt builder ✓' : 'Add to builder';
el.modalToggleBuilderBtn.setAttribute('aria-pressed', String(inBuilder));
}
function openSpecimenModal(tagId, triggerEl) {
const item = TAGS.find(function (t) { return t.id === tagId; });
if (!item) return;
state.openModalTagId = tagId;
state.lastFocusedEl = triggerEl || document.activeElement;
el.modalGroupLabel.textContent = item.num + ' · ' + getGroupLabel(item.group);
el.modalTitle.textContent = item.tag;
el.modalMeaning.textContent = item.meaning;
el.modalExplanation.textContent = item.explanation;
el.modalUseWhen.textContent = item.useWhen;
el.modalPrompt.textContent = resolvePrompt(item);
mountArtStage(el.modalStage, item.id);
syncModalBuilderBtn(tagId);
el.specimenModal.classList.add('is-open');
el.specimenModal.setAttribute('aria-hidden', 'false');
document.body.style.overflow = 'hidden';
if (lenisInstance) lenisInstance.stop();
Sound.open();
setTimeout(function () {
el.modalCloseBtn.focus();
}, 60);
}
function closeSpecimenModal() {
if (!state.openModalTagId) return;
state.openModalTagId = null;
el.specimenModal.classList.remove('is-open');
el.specimenModal.setAttribute('aria-hidden', 'true');
document.body.style.overflow = '';
if (lenisInstance) lenisInstance.start();
Sound.close();
if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
state.lastFocusedEl.focus();
}
}
function trapModalFocus(e) {
if (!state.openModalTagId || e.key !== 'Tab') return;
const focusable = el.modalSheet.querySelectorAll('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])');
if (!focusable.length) return;
const first = focusable[0];
const last = focusable[focusable.length - 1];
if (e.shiftKey && document.activeElement === first) {
e.preventDefault();
last.focus();
} else if (!e.shiftKey && document.activeElement === last) {
e.preventDefault();
first.focus();
}
}
el.soundToggleBtn.addEventListener('click', function () {
Sound.enabled = !Sound.enabled;
renderSoundToggle();
if (Sound.enabled) Sound.select();
announce(Sound.enabled ? 'Calm UI sounds enabled' : 'Calm UI sounds muted');
});
el.searchInput.addEventListener('input', function () {
state.searchQuery = el.searchInput.value;
el.searchClearBtn.hidden = !state.searchQuery.length;
renderTagGrid();
});
el.searchClearBtn.addEventListener('click', function () {
state.searchQuery = '';
el.searchInput.value = '';
el.searchClearBtn.hidden = true;
Sound.tap();
renderTagGrid();
el.searchInput.focus();
});
el.resetFiltersBtn.addEventListener('click', function () {
state.activeGroup = 'all';
state.searchQuery = '';
el.searchInput.value = '';
el.searchClearBtn.hidden = true;
Sound.tap();
window.addEventListener('scroll', function () {
if (!el.storyProgressFill) return;
const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
el.storyProgressFill.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
}, { passive: true });
renderAll();
});
el.builderTopicInput.addEventListener('input', function () {
state.topic = el.builderTopicInput.value;
renderBuilder();
if (state.openModalTagId) {
const item = TAGS.find(function (t) { return t.id === state.openModalTagId; });
if (item) el.modalPrompt.textContent = resolvePrompt(item);
}
});
el.builderClearBtn.addEventListener('click', function () {
state.selectedTagIds = [];
state.topic = '';
el.builderTopicInput.value = '';
Sound.deselect();
renderTagGrid();
renderBuilder();
announce('Cleared prompt builder');
});
el.builderCopyBtn.addEventListener('click', function () {
const text = buildCombinedPrompt();
if (!text) return;
copyToClipboard(text, 'Copied combined prompt (' + state.selectedTagIds.length + ' tags)', el.builderCopyBtn);
});
document.querySelectorAll('[data-preset]').forEach(function (btn) {
btn.addEventListener('click', function () {
const ids = btn.getAttribute('data-preset').split(',');
state.selectedTagIds = ids.slice();
Sound.select();
renderTagGrid();
renderBuilder();
announce('Loaded preset ' + ids.join(', '));
});
});
el.modalCloseBtn.addEventListener('click', closeSpecimenModal);
el.specimenModal.addEventListener('click', function (e) {
if (e.target === el.specimenModal) closeSpecimenModal();
});
el.modalCopyPromptBtn.addEventListener('click', function () {
const item = TAGS.find(function (t) { return t.id === state.openModalTagId; });
if (item) copyToClipboard(resolvePrompt(item), 'Copied ' + item.tag + ' prompt', el.modalCopyPromptBtn);
});
el.modalCopyTagBtn.addEventListener('click', function () {
const item = TAGS.find(function (t) { return t.id === state.openModalTagId; });
if (item) copyToClipboard(item.tag + ':', 'Copied tag “' + item.tag + ':”', el.modalCopyTagBtn);
});
el.modalToggleBuilderBtn.addEventListener('click', function () {
if (state.openModalTagId) toggleTagInBuilder(state.openModalTagId);
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && state.openModalTagId) {
closeSpecimenModal();
return;
}
trapModalFocus(e);
if (e.key === '/' && !state.openModalTagId && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
e.preventDefault();
el.searchInput.focus();
}
});
function renderAll() {
renderSoundToggle();
renderFilterDock();
renderTagGrid();
renderBuilder();
}
window.addEventListener('scroll', function () {
if (!el.storyProgressFill) return;
const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
const pct = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
el.storyProgressFill.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
}, { passive: true });
let lenisInstance = null;
function initSmoothScroll() {
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced || typeof window.Lenis !== 'function') return;
lenisInstance = new window.Lenis({
duration: 1.05,
easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
smoothWheel: true,
touchMultiplier: 1.4
});
function lenisRaf(time) {
if (lenisInstance) lenisInstance.raf(time);
requestAnimationFrame(lenisRaf);
}
requestAnimationFrame(lenisRaf);
document.querySelectorAll('a[href^="#"]').forEach(function (a) {
a.addEventListener('click', function (e) {
const targetId = a.getAttribute('href');
if (!targetId || targetId === '#') return;
const targetEl = document.querySelector(targetId);
if (targetEl && lenisInstance) {
e.preventDefault();
lenisInstance.scrollTo(targetEl, { offset: -72 });
}
});
});
}
renderAll();
prewarmAllStages();
window.addEventListener('load', initSmoothScroll);
})();
