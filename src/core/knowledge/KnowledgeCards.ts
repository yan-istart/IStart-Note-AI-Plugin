/** Authoritative Markdown card metadata. No AI call, new database or external network. */
export interface CardRelation {
  label: string;
  target: string;
}
export interface CardMetadata {
  id: string;
  group: string;
  summary: string;
  order: number;
  relations: CardRelation[];
}
export interface KnowledgeCard extends CardMetadata {
  path: string;
  title: string;
  domain: string;
}
export interface RelatedCard {
  card: KnowledgeCard;
  label: string;
  direction: "out" | "in";
}
export function parseCardMetadata(fm: Record<string, unknown> | undefined): CardMetadata | undefined {
  if (fm?.knowledge_card !== true || fm.card_version !== 1 || fm.type !== "concept") return undefined;
  const { card_id, card_group, card_summary, card_order, card_relations } = fm;
  if (typeof card_id !== "string" || !card_id.trim() || typeof card_group !== "string" || !card_group.trim() || typeof card_summary !== "string" || !card_summary.trim()) return undefined;
  const relations: CardRelation[] = [];
  if (Array.isArray(card_relations)) {
    for (const raw of card_relations as unknown[]) {
      if (typeof raw !== "string") continue;
      const [label, target, ...extra] = raw.split("|").map(part => part.trim());
      if (extra.length || !label || !target || target === card_id || relations.some(r => r.label === label && r.target === target)) continue;
      relations.push({ label, target });
    }
  }
  return { id: card_id, group: card_group, summary: card_summary, order: typeof card_order === "number" && Number.isFinite(card_order) ? card_order : Number.MAX_SAFE_INTEGER, relations };
}
export function cardCatalog(entries: ReadonlyArray<{ path: string; title: string; domain?: string; card?: CardMetadata }>, domain: string): KnowledgeCard[] {
  const sorted = entries.flatMap(entry => entry.domain === domain && entry.card ? [{ ...entry.card, path: entry.path, title: entry.title, domain }] : [])
    .sort((a,b) => a.order - b.order || a.path.localeCompare(b.path));
  // Duplicate stable IDs are ambiguous: no silent cross-link to the wrong note.
  const counts = new Map<string, number>();
  for (const card of sorted) counts.set(card.id, (counts.get(card.id) ?? 0) + 1);
  return sorted.filter(card => counts.get(card.id) === 1);
}
export function filterCards(cards: KnowledgeCard[], query: string, group: string): KnowledgeCard[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return cards.filter(card => (!group || card.group === group) && terms.every(t => [card.title, card.summary, card.group, card.id].some(value => value.toLowerCase().includes(t))));
}
export function relatedCards(cards: KnowledgeCard[], selected: string): RelatedCard[] {
  const origin = cards.find(card => card.id === selected);
  if (!origin) return [];
  const byId = new Map(cards.map(card => [card.id, card]));
  const result: RelatedCard[] = [];
  for (const relation of origin.relations) {
    const card = byId.get(relation.target);
    if (card) result.push({ card, label: relation.label, direction: "out" });
  }
  for (const card of cards) {
    if (card.id === selected) continue;
    for (const relation of card.relations) if (relation.target === selected) result.push({ card, label: relation.label, direction: "in" });
  }
  return result;
}
