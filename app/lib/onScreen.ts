// Tracks whether an element is in (or near) the viewport, so animation loops can idle while it isn't.
export function watchOnScreen(el: Element) {
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" });
  io.observe(el);
  return { get visible() { return visible; }, stop: () => io.disconnect() };
}
