export type TagGroupId = 'understand' | 'diagnose' | 'plan' | 'specify';
export type FilterGroupId = 'all' | TagGroupId;

export interface TagGroup {
  readonly id: FilterGroupId;
  readonly label: string;
  readonly count: number;
  readonly num?: string;
  readonly metaphor?: string;
}

export interface TagItem {
  readonly id: string;
  readonly num: string;
  readonly tag: string;
  readonly meaning: string;
  readonly group: TagGroupId;
  readonly shortSummary: string;
  readonly explanation: string;
  readonly useWhen: string;
  readonly prompt: string;
  readonly builderStep: string;
  readonly keywords: string;
}

export interface TagPreset {
  readonly label: string;
  readonly ids: readonly string[];
}

export const GROUPS: readonly TagGroup[] = [
  { id: 'all', label: 'All', count: 12 },
  { id: 'understand', num: '01', label: 'Understand', count: 6, metaphor: 'First, see the shape of the problem.' },
  { id: 'diagnose', num: '02', label: 'Diagnose & Evaluate', count: 3, metaphor: 'Separate root causes and trade-offs from noise.' },
  { id: 'plan', num: '03', label: 'Plan & Decide', count: 2, metaphor: 'Commit to measurable outcomes and clear choices.' },
  { id: 'specify', num: '04', label: 'Specify & Build', count: 1, metaphor: 'Turn clarity into a buildable specification.' }
];

export const TAGS: readonly TagItem[] = [
  {
    id: 'IPOS', num: '01', tag: 'IPOS', meaning: 'Input → Process → Output → Storage', group: 'understand',
    shortSummary: 'Maps any system into four clean operational stages.',
    explanation: 'Breaks any system into four stages: what enters, what transforms it, what exits, and what persists.',
    useWhen: 'Mapping a new feature, data pipeline, or workflow.',
    prompt: 'IPOS: Break down [system, feature, or workflow] into Input, Process, Output, and Storage. Keep each stage to 2–3 concrete bullets and flag any missing handoffs or edge cases.',
    builderStep: 'Break down the system into Input, Process, Output, and Storage (IPOS), noting key handoffs.',
    keywords: 'system workflow pipeline architecture data stages flow'
  },
  {
    id: 'RE', num: '02', tag: 'RE', meaning: 'Reverse Engineer', group: 'understand',
    shortSummary: 'Works backward from an outcome to reveal its mechanics.',
    explanation: 'Works backward from a finished artifact to uncover the rules, structure, and decisions behind it.',
    useWhen: 'Deconstructing a competitor flow, essay, or pricing model.',
    prompt: 'RE: Reverse engineer [product, example, or outcome]. Identify the core building blocks, hidden constraints, and step-by-step mechanics that make it work, then list what can be adapted for [my goal].',
    builderStep: 'Reverse engineer (RE) the underlying mechanics, hidden constraints, and reusable building blocks.',
    keywords: 'deconstruct analyze backward competitor teardown mechanics'
  },
  {
    id: 'ELI5', num: '03', tag: 'ELI5', meaning: 'Explain Like I’m 5', group: 'understand',
    shortSummary: 'Strips jargon into plain language and one clear analogy.',
    explanation: 'Strips away jargon and explains a complex idea using plain words and one everyday mental model.',
    useWhen: 'Learning an unfamiliar concept or briefing non-technical readers.',
    prompt: 'ELI5: Explain [complex concept or system] in plain language with one everyday analogy. Avoid jargon; if a technical term is unavoidable, define it in one short sentence.',
    builderStep: 'Explain the core concept in plain language with one everyday analogy (ELI5).',
    keywords: 'simple plain language analogy beginner teach clarify'
  },
  {
    id: 'TLDR', num: '04', tag: 'TL;DR', meaning: 'Too Long; Didn’t Read', group: 'understand',
    shortSummary: 'Compresses long text into the essential takeaway first.',
    explanation: 'Compresses long text or transcripts into the essential takeaway first without losing the core point.',
    useWhen: 'Distilling meeting notes, long threads, or research briefs.',
    prompt: 'TL;DR: Summarize [text, thread, or document] in one headline sentence followed by 3 concise bullets covering the main decision, key evidence, and next step.',
    builderStep: 'Provide a crisp TL;DR summary: one headline takeaway followed by 3 essential bullets.',
    keywords: 'summary summarize brief executive abstract condense short'
  },
  {
    id: 'TOC', num: '05', tag: 'TOC', meaning: 'Table of Contents', group: 'understand',
    shortSummary: 'Outlines sections and hierarchy before drafting prose.',
    explanation: 'Generates a structured outline of sections before drafting prose, so you align on scope and order first.',
    useWhen: 'Structuring a guide, proposal, or documentation.',
    prompt: 'TOC: Create a clear Table of Contents for [document, guide, or course] aimed at [audience]. Use 2 levels of hierarchy and include a one-line scope note under each top-level section.',
    builderStep: 'Outline a 2-level Table of Contents (TOC) with a one-line scope note per section.',
    keywords: 'outline structure sections hierarchy index plan document'
  },
  {
    id: 'WDYM', num: '06', tag: 'WDYM', meaning: 'What Do You Mean?', group: 'understand',
    shortSummary: 'Unpacks vague claims into concrete definitions and questions.',
    explanation: 'Unpacks vague phrasing, hidden assumptions, or ambiguous terms into clear definitions and questions.',
    useWhen: 'Clarifying fuzzy requirements or buzzword-heavy feedback.',
    prompt: 'WDYM: Unpack the statement “[vague claim or requirement]”. List 3 possible interpretations, surface the hidden assumptions, and suggest clarifying questions to resolve the ambiguity.',
    builderStep: 'Unpack ambiguities and hidden assumptions (WDYM), listing concrete interpretations and clarifying questions.',
    keywords: 'clarify ambiguous vague assumptions define unpack meaning'
  },
  {
    id: 'RCA', num: '07', tag: 'RCA', meaning: 'Root Cause Analysis', group: 'diagnose',
    shortSummary: 'Traces symptoms past surface issues to the real cause.',
    explanation: 'Traces a symptom past surface issues to isolate the real cause and separate patches from durable fixes.',
    useWhen: 'Investigating bugs, metric drops, or incident postmortems.',
    prompt: 'RCA: Run a Root Cause Analysis on [incident, bug, or metric drop]. Separate symptoms from root causes using 5 Whys, identify the most likely primary cause, and propose immediate vs. permanent fixes.',
    builderStep: 'Run a Root Cause Analysis (RCA) separating symptoms from the underlying cause and proposing immediate vs. permanent fixes.',
    keywords: 'debug bug failure incident postmortem 5 whys diagnose'
  },
  {
    id: 'MCDA', num: '08', tag: 'MCDA', meaning: 'Multi-Criteria Decision Analysis', group: 'diagnose',
    shortSummary: 'Scores competing options against weighted criteria.',
    explanation: 'Evaluates competing options against weighted criteria so trade-offs become explicit and defensible.',
    useWhen: 'Comparing vendors, tech stacks, or roadmap bets.',
    prompt: 'MCDA: Compare [Option A], [Option B], and [Option C] for [goal]. Score each option (1–5) across weighted criteria—[cost, speed, quality, risk]—show weighted totals, and highlight the key trade-off.',
    builderStep: 'Evaluate the top options using Multi-Criteria Decision Analysis (MCDA) with weighted criteria and clear trade-offs.',
    keywords: 'compare decision matrix trade-offs evaluate options weighted score'
  },
  {
    id: 'SOTA', num: '09', tag: 'SOTA', meaning: 'State of the Art', group: 'diagnose',
    shortSummary: 'Benchmarks current best-in-class methods and baselines.',
    explanation: 'Benchmarks current best-in-class methods and notes when a simpler baseline is still the better choice.',
    useWhen: 'Surveying modern approaches before designing or scoping R&D.',
    prompt: 'SOTA: Outline the current State of the Art for [problem or domain]. Compare the leading approaches, note what recently became obsolete, and state when a simpler baseline is still the better choice.',
    builderStep: 'Benchmark the current State of the Art (SOTA), noting leading approaches and when a simpler baseline suffices.',
    keywords: 'benchmark modern best practice frontier research latest'
  },
  {
    id: 'OKR', num: '10', tag: 'OKR', meaning: 'Objectives and Key Results', group: 'plan',
    shortSummary: 'Pairs one clear direction with measurable outcomes.',
    explanation: 'Translates an ambitious direction into one qualitative Objective paired with measurable Key Results.',
    useWhen: 'Setting quarterly goals or turning wishlists into targets.',
    prompt: 'OKR: Draft 1 clear Objective and 3 measurable Key Results for [team or project] over [timeframe]. Focus Key Results on measurable outcomes rather than task checklists, and include baseline-to-target metrics.',
    builderStep: 'Define 1 clear Objective and 3 measurable, outcome-based Key Results (OKR).',
    keywords: 'goals metrics targets quarterly strategy outcomes planning'
  },
  {
    id: 'ADR', num: '11', tag: 'ADR', meaning: 'Architecture Decision Record', group: 'plan',
    shortSummary: 'Logs a technical choice, its alternatives, and trade-offs.',
    explanation: 'Captures a key technical decision in a compact log: context, options, decision, and consequences.',
    useWhen: 'Recording why a library, pattern, or architecture was chosen.',
    prompt: 'ADR: Write an Architecture Decision Record for [decision]. Include: Context, Options Considered, Decision, and Consequences (both benefits and trade-offs). Keep it concise and scannable.',
    builderStep: 'Document the choice as an Architecture Decision Record (ADR): Context, Options Considered, Decision, and Consequences.',
    keywords: 'architecture technical decision log trade-offs engineering record'
  },
  {
    id: 'PRD', num: '12', tag: 'PRD', meaning: 'Product Requirements Document', group: 'specify',
    shortSummary: 'Defines user problem, goals, flows, and build criteria.',
    explanation: 'Defines what to build and why—covering the problem, goals, non-goals, core flows, and criteria.',
    useWhen: 'Scoping a new feature or aligning design and engineering.',
    prompt: 'PRD: Draft a lightweight Product Requirements Document for [feature or product] targeting [user persona]. Include Problem Statement, Goals & Non-Goals, Core User Flow, Functional Requirements, and Success Metrics.',
    builderStep: 'Specify the build in a lightweight Product Requirements Document (PRD) with goals, non-goals, core flow, and acceptance criteria.',
    keywords: 'product spec requirements build feature scope acceptance criteria'
  }
];

export const PRESETS: readonly TagPreset[] = [
  { label: 'Incident → Decision', ids: ['RCA', 'MCDA', 'ADR'] },
  { label: 'Idea → Spec', ids: ['WDYM', 'IPOS', 'PRD'] },
  { label: 'Research → Brief', ids: ['SOTA', 'ELI5', 'TLDR'] }
];

export const CHAPTER_PITCH: Record<TagGroupId, number> = {
  understand: 523.25,
  diagnose: 587.33,
  plan: 659.25,
  specify: 783.99
};

export function buildCombinedPrompt(selectedIds: readonly string[], topic: string): string {
  const ordered = selectedIds
    .map((id) => TAGS.find((t) => t.id === id))
    .filter((t): t is TagItem => Boolean(t));
  if (!ordered.length) return '';
  const cleanTopic = topic.trim() || '[your problem, feature, or decision]';
  const steps = ordered.map((t, i) => `${i + 1}. ${t.builderStep}`).join('\n');
  return `${ordered.map((t) => t.tag).join(' → ')}\n\nTopic: ${cleanTopic}\n\n${steps}`;
}
