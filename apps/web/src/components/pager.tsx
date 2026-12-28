import { Button } from "./button";

export function Pager({
  page,
  hasMore,
  onChange,
}: {
  page: number;
  hasMore: boolean;
  onChange: (page: number) => void;
}) {
  if (page === 0 && !hasMore) return null;
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-between">
      <Button variant="secondary" disabled={page === 0} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-muted text-sm">Page {page + 1}</span>
      <Button variant="secondary" disabled={!hasMore} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
