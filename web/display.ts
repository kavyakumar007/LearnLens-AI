export function place(l: Record<string, any>) {
  return l.page
    ? "Page " + l.page
    : l.slide
      ? "Slide " + l.slide
      : l.start != null
        ? Math.floor(l.start / 60) +
          ":" +
          String(Math.floor(l.start % 60)).padStart(2, "0")
        : "Excerpt";
}

// Preserve the server's one-based passage numbers when grouping sources.
export function passageGroups(body: string, count: number) {
  const cited = new Set(
    Array.from(body.matchAll(/\[(\d+)\]/g), (m) => Number(m[1])),
  );
  const all = Array.from({ length: count }, (_, i) => i);
  const primary = all.filter((i) => cited.has(i + 1));
  if (!primary.length)
    return { primary: all.slice(0, 1), extra: all.slice(1), cited: false };
  return { primary, extra: all.filter((i) => !cited.has(i + 1)), cited: true };
}
