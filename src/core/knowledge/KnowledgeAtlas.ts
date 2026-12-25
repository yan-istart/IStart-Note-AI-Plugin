import { cardCatalog, type KnowledgeCard } from "./KnowledgeCards";

type Entry = Parameters<typeof cardCatalog>[0][number];
export interface AtlasGroup {
  name: string;
  cards: KnowledgeCard[];
  color: number;
}
export interface AtlasConnection {
  from: string;
  to: string;
  count: number;
}

/** 全景图是索引的只读投影；关系不因布局裁剪而丢失。 */
export function atlasDomains(entries: readonly Entry[]): string[] {
  return [...new Set(entries.flatMap(entry => entry.card && entry.domain ? [entry.domain] : []))].sort((a,b) => a.localeCompare(b));
}
export function projectAtlas(entries: readonly Entry[], domain: string) {
  const cards = cardCatalog(entries, domain);
  const groups = new Map<string, AtlasGroup>();
  const byId = new Map(cards.map(card => [card.id, card]));
  const connections = new Map<string, AtlasConnection>();
  let relations = 0, missing = 0;
  for (const card of cards) {
    let group = groups.get(card.group);
    if (!group) {
      // 主题按卡片顺序分配色板；常见的七组以内不重复。
      const color = groups.size % 7;
      group = { name: card.group, cards: [], color };
      groups.set(card.group, group);
    }
    group.cards.push(card);
    for (const relation of card.relations) {
      const target = byId.get(relation.target);
      if (!target) { missing++; continue; }
      relations++;
      if (target.group === card.group) continue;
      const key = JSON.stringify([card.group, target.group]);
      const edge = connections.get(key);
      if (edge) edge.count++;
      else connections.set(key, { from: card.group, to: target.group, count: 1 });
    }
  }
  const duplicateCount = entries.filter(e => e.domain === domain && e.card).length - cards.length;
  return { cards, groups: [...groups.values()], relations, missing, duplicateCount,
    connections: [...connections.values()].sort((a,b) => b.count - a.count || a.from.localeCompare(b.from) || a.to.localeCompare(b.to)) };
}

/** 建议学习顺序仅使用标记为前置的关系，循环不冒充确定顺序。 */
export function suggestedPath(cards: KnowledgeCard[]): { cards: KnowledgeCard[]; cyclic: boolean } {
  const byId = new Map(cards.map(card => [card.id, card]));
  const dependencies = new Map(cards.map(card => [card.id, new Set(card.relations.filter(r => r.label === "前置" && byId.has(r.target)).map(r => r.target))]));
  const ordered: KnowledgeCard[] = [];
  const remaining = new Set(cards.map(card => card.id));
  while (remaining.size) {
    const ready = cards.find(card => remaining.has(card.id) && [...(dependencies.get(card.id) ?? [])].every(id => !remaining.has(id)));
    if (!ready) return { cards: ordered, cyclic: true };
    ordered.push(ready);
    remaining.delete(ready.id);
  }
  return { cards: ordered, cyclic: false };
}
