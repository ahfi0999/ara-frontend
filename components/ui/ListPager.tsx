import { Pagination } from '@mantine/core';

/**
 * "1–10 of 48 batches" with Previous · 1 2 3 · Next. Renders nothing when
 * the list is empty. Page numbers start at 1.
 */
export default function ListPager({
  page,
  pageSize,
  total,
  onChange,
  label,
  labelOne,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  /** Plural noun, e.g. "batches". */
  label: string;
  /** Singular noun, e.g. "batch". */
  labelOne: string;
}) {
  if (total <= 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  return (
    <div className="ui-pager">
      <span className="ui-pager-info">
        {from === to ? to : `${from}–${to}`} of {total} {total === 1 ? labelOne : label}
      </span>
      {/* Shown even with one page, as in the design. */}
      {(
        <Pagination
          value={current}
          onChange={onChange}
          total={pages}
          siblings={1}
          boundaries={1}
          getControlProps={(control) =>
            control === 'previous'
              ? { 'aria-label': 'Previous page' }
              : control === 'next'
                ? { 'aria-label': 'Next page' }
                : {}
          }
        />
      )}
    </div>
  );
}

/** The slice of items for the current page. */
export function pageSlice<T>(items: T[], page: number, pageSize: number): T[] {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  return items.slice((current - 1) * pageSize, current * pageSize);
}
