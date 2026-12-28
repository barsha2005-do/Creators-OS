/* Preferences of this browser, in cookies so the server renders the right look at once. */

export const THEME_COOKIE = "postroom_theme";
export const SIDEBAR_COOKIE = "postroom_sidebar";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const parseTheme = (value: string | undefined): Theme => THEMES.find((theme) => theme === value) ?? "system";

function remember(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export function applyTheme(theme: Theme) {
  remember(THEME_COOKIE, theme);
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export const rememberSidebar = (collapsed: boolean) => remember(SIDEBAR_COOKIE, collapsed ? "collapsed" : "open");
