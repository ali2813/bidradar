/** Always rendered, even on one page, so the list's size and position are never a guess. */
export function Pager({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  return (
    <nav className="pager" aria-label="Pagination">
      <button type="button" className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Show previous page
      </button>
      <span className="pager-pos">
        Page {page} of {pages}
      </span>
      <button
        type="button"
        className="btn"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Show next page
      </button>
    </nav>
  );
}

/** Focus the page's search box on "/", unless the user is already typing somewhere. */
export function focusSearchOnSlash(input: () => HTMLInputElement | null) {
  return (e: KeyboardEvent) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const el = input();
    if (!el) return;
    e.preventDefault();
    el.focus();
    el.select();
  };
}
