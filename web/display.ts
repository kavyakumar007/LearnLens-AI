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
