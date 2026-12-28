import type { FilterGroupId, TagItem } from '../../data/tags.js';

export function filterTags(
  tags: readonly TagItem[],
  activeGroup: FilterGroupId,
  searchQuery: string
): TagItem[] {
  const raw = searchQuery.trim().toLowerCase();
  const norm = raw.replace(/[^a-z0-9\s]/g, '');
  if (!raw) {
    return tags.filter((t) => activeGroup === 'all' || t.group === activeGroup);
  }
  const queryWords = norm.split(/\s+/).filter(Boolean);
  return tags
    .map((t) => {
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
      } else if (
        queryWords.length > 0 &&
        queryWords.every((qw) =>
          qw.length <= 2 ? tokens.some((tok) => tok.startsWith(qw)) : fields.includes(qw)
        )
      ) {
        score = 40;
      }
      return { tag: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.tag);
}
