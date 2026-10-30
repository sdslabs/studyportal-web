// Keep catalog/navigation colors stable; CSS supplies a muted dark-mode variant.
export function cardBackground(color: string): string {
  const token: Record<string, string> = {
    '#3270e4': 'blue', '#cf4141': 'red', '#20284c': 'slate', '#0d891b': 'green',
  };
  const name = token[color.toLowerCase()];
  return name ? `var(--sp-card-${name}, ${color})` : color;
}
