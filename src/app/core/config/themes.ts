/** The two colors of a theme that TypeScript calculates with. */
export interface Theme {
  label: string;
  /** Its --color-surface-1, which is behind small text. */
  card: string;
  /** Its --color-status-accent, when a company has no color of its own. */
  accent: string;
}

// All colors of a theme are in shared/styles/_themes.scss. themes.spec.ts compares the two
// here with those, and checks that everything can be read.
export const THEMES = {
  midnight: { label: 'Midnight', card: '#101f38', accent: '#5b8def' },
  graphite: { label: 'Graphite', card: '#1a1b1f', accent: '#6c9bf5' },
  nord: { label: 'Nord', card: '#2e3440', accent: '#88c0d0' },
  dracula: { label: 'Dracula', card: '#282a36', accent: '#bd93f9' },
  catppuccin: { label: 'Catppuccin', card: '#1e1e2e', accent: '#89b4fa' },
  light: { label: 'Light', card: '#ffffff', accent: '#2a5cc4' },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];
