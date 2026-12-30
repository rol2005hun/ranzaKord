export function shuffleList<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, order: Math.random() }))
    .sort((first, second) => first.order - second.order)
    .map(({ item }) => item);
}
