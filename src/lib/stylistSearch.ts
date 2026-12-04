import type { Product } from '../types';
import { normalizeText, toUsdPrice } from './formatters';

const WORD_GROUPS = [
  ['blusa', 'top', 'corset', 'bustier'],
  ['sueca', 'zueco', 'boston'],
  ['pullover', 'pulover', 'camiseta', 'playera', 'polo'],
  ['abrigo', 'hoodie', 'sudadera', 'sueter'],
  ['shorpeta', 'bermuda', 'short'],
  ['licra', 'legging', 'malla'],
  ['mezclilla', 'jean', 'denim', 'vaquero'],
  ['cartera', 'bolso'],
  ['tacon', 'stiletto', 'plataforma'],
  ['sandalia', 'chancla'],
  ['vestido', 'traje'],
  ['calzado', 'zapato'],
  ['conjunto', 'set'],
  ['reloj', 'reloje'],
];
const STOP_WORDS = new Set(['un','una','unos','unas','el','la','los','las','de','del','y','e','o','con','sin','por','para','en','al','que','tengo','quiero','busco','buscar','necesito','quisiera','tienen','tienes','hay','favor','me','gusta','algo','ropa','prenda','talla','tallas','color','colores','precio','dolar','dolares','usd','mn','hasta','menos','mas','cuesta','cuestan']);
const SIZE_WORDS = new Set(['xs','s','m','l','xl','xxl','xxxl','unica']);
const COLOR_NORMALIZATION: Record<string, string> = {
  negra:'negro', negros:'negro', negras:'negro', blanca:'blanco', blancos:'blanco', blancas:'blanco',
  roja:'rojo', rojos:'rojo', rojas:'rojo', amarilla:'amarillo', amarillas:'amarillo', amarillos:'amarillo',
  rosada:'rosa', rosado:'rosa', rosadas:'rosa', rosados:'rosa', cafes:'cafe', azules:'azul', verdes:'verde', grises:'gris',
};
function stem(word: string): string {
  if (COLOR_NORMALIZATION[word]) return COLOR_NORMALIZATION[word];
  if (word === 'relojes') return 'reloj';
  if (word === 'tacones') return 'tacon';
  if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}
function words(value: string): string[] {
  return normalizeText(value).match(/[a-z0-9]+/g)?.map(stem) || [];
}
function titleAndCategory(p: Product): string[] { return words(`${p.title} ${p.category_id}`); }
function productWords(p: Product): string[] {
  return words([p.sku, p.title, p.brand, p.category_id, p.department, p.fit_note, p.description, ...(p.colors || [])].join(' '));
}
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1]+(a[i-1] === b[j-1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
function matchesTerm(term: string, haystack: string[]): number {
  if (haystack.includes(term)) return 3;
  const group = WORD_GROUPS.find(g => g.includes(term));
  if (group && haystack.some(word => group.includes(word))) return 2;
  if (term.length >= 3 && haystack.some(word => word.startsWith(term))) return 1;
  return 0;
}

export interface StylistSearchResult { products: Product[]; correctedQuery: string | null; total: number }

export function searchStylistProducts(products: Product[], rawQuery: string, rate: number): StylistSearchResult {
  const active = products.filter(p => p.status === 'active');
  const query = normalizeText(rawQuery);
  if (!query) {
    const featured = active.filter(p => p.featured);
    return { products: featured.slice(0, 8), correctedQuery: null, total: featured.length };
  }

  const priceMatch = query.match(/(?:\$\s*|(?:por|hasta|precio|menos de)\s+)(\d+(?:[.,]\d+)?)/);
  const limitPrice = priceMatch ? Number(priceMatch[1].replace(',', '.')) : null;
  const cleanQuery = priceMatch ? query.replace(priceMatch[0], ' ') : query;
  const input = words(cleanQuery).filter(w => !STOP_WORDS.has(w));
  // The vocabulary is built from the real active catalogue and safe synonym terms.
  const vocabulary = new Set(active.flatMap(productWords).concat(WORD_GROUPS.flat()));
  const replacements = new Map<string, string>();
  const terms = input.map(word => {
    if (SIZE_WORDS.has(word) || /^\d+$/.test(word) || vocabulary.has(word) || (word.length >= 3 && [...vocabulary].some(v => v.startsWith(word)))) return word;
    if (word.length < 4) return word;
    const maxDistance = word.length >= 7 ? 2 : 1;
    let best = ''; let bestDistance = maxDistance + 1;
    for (const candidate of vocabulary) {
      if (candidate.length < 4 || Math.abs(candidate.length - word.length) > maxDistance) continue;
      const diff = distance(word, candidate);
      if (diff < bestDistance || (diff === bestDistance && candidate[0] === word[0] && best[0] !== word[0])) { best = candidate; bestDistance = diff; }
    }
    if (best && bestDistance <= maxDistance) { replacements.set(word, best); return best; }
    return word;
  });
  const correctedQuery = replacements.size ? query.replace(/[a-záéíóúñü]+/gi, word => replacements.get(stem(normalizeText(word))) || word) : null;
  if (!terms.length && limitPrice === null) return { products: [], correctedQuery, total: 0 };

  const scored = active.map(p => {
    if (limitPrice !== null && toUsdPrice(p, rate) > limitPrice) return null;
    const pWords = productWords(p);
    const titleWords = words(p.title);
    const categoryWords = titleAndCategory(p);
    let score = 0;
    for (const term of terms) {
      if (SIZE_WORDS.has(term) || /^(3[5-9]|4[0-9])$/.test(term)) {
        const sizes = (p.sizes || []).filter(s => !(p.sold_out_sizes || []).includes(s));
        if (!sizes.some(s => normalizeText(s) === term)) return null;
        score += 5;
        continue;
      }
      // A dress with a bustier or a garment described as a 'top' must not
      // appear as a blouse unless the product itself is a blouse/top.
      if (WORD_GROUPS[0].includes(term)) {
        const isBlouseCategory = words(p.category_id).some(w => WORD_GROUPS[0].includes(w));
        const isBlouseTitle = titleWords.slice(0, 2).some(w => WORD_GROUPS[0].includes(w));
        if (!isBlouseCategory && !isBlouseTitle) return null;
      }
      if (WORD_GROUPS[2].includes(term) && !titleWords.slice(0, 2).some(w => WORD_GROUPS[2].includes(w))) return null;
      // "Vestido largo" describes the dress, not a long tie or sleeve in its notes.
      if ((term === 'largo' || term === 'corto') && terms.includes('vestido') && !matchesTerm(term, categoryWords)) return null;
      const titleScore = matchesTerm(term, titleWords);
      const categoryScore = matchesTerm(term, categoryWords);
      const overallScore = matchesTerm(term, pWords);
      if (!overallScore) return null;
      score += titleScore * 4 + categoryScore * 2 + overallScore;
    }
    return { product: p, score: score + (p.featured ? 0.5 : 0) };
  }).filter((x): x is { product: Product; score: number } => !!x)
    .sort((a, b) => b.score - a.score || (a.product.sort_order || 0) - (b.product.sort_order || 0));
  return { products: scored.map(x => x.product), correctedQuery, total: scored.length };
}
