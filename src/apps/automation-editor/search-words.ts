export const searchKey = (words: string) => words.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function wordFilter(query: string) {
  const terms = searchKey(query.trim()).split(/\s+/).filter(Boolean);
  return (key: string) => terms.every(term => key.includes(term));
}
