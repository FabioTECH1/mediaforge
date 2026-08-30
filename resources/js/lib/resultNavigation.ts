interface ScrollTarget {
  scrollIntoView: (options?: ScrollIntoViewOptions) => void;
}

export function scrollToResult(target: ScrollTarget | null, prefersReducedMotion: boolean): void {
  target?.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "center",
  });
}
