export const THEME_STORAGE_KEY = 'theme';

// Inlined into <head> so it runs before first paint: use the saved choice,
// otherwise the OS preference. Prevents a light/dark flash on load.
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
