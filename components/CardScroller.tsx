import type { ReactNode } from "react";

export default function CardScroller({ label, children }: { label: string; children: ReactNode[] }) {
  const hasMore = children.length > 4;
  return (
    <div className="card-scroller" role="region" aria-label={label} tabIndex={hasMore ? 0 : undefined}>
      <div className="card-stack">{children.slice(0, 4)}</div>
      {hasMore && <div className="card-stack card-stack-more">{children.slice(4)}</div>}
    </div>
  );
}
