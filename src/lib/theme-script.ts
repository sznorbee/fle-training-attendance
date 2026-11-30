/** Where the chosen appearance is kept; the sign-in screens (next-themes) use the same key and values. */
export const THEME_STORAGE_KEY = "theme";

/**
 * Runs in <head> before the first paint: applies the stored choice, or the
 * device setting when there is none, so a dark page never flashes white.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(e){}})()`;
