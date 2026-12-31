// The theme: "system" follows the device, "light" and "dark" are remembered.
export const MODES = ["system", "light", "dark"] as const;
export type Mode = (typeof MODES)[number];

export const mode = (): Mode => {
  const set = document.documentElement.dataset.theme;
  return set === "light" || set === "dark" ? set : "system";
};
export const next = () => MODES[(MODES.indexOf(mode()) + 1) % MODES.length];

export function setTheme(to: Mode) {
  if (to === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = to;
  try {
    if (to === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", to);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  dispatchEvent(new Event("themechange"));
}
export const onTheme = (run: () => void) => addEventListener("themechange", run);
