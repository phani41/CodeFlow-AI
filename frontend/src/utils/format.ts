export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeChangedLines(leftCode: string, rightCode: string): {
  removed: number[];
  added: number[];
} {
  const left = leftCode.split('\n');
  const right = rightCode.split('\n');
  const removed: number[] = [];
  const added: number[] = [];
  const max = Math.max(left.length, right.length);
  for (let i = 0; i < max; i++) {
    if (left[i] !== right[i]) {
      if (i < left.length) removed.push(i + 1);
      if (i < right.length) added.push(i + 1);
    }
  }
  return { removed, added };
}
