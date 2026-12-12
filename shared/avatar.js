/** @param {string} id */
export function pillColor(id) {
  const index = [...id].reduce((total, c) => total + c.charCodeAt(0), 0) % 5;
  return `var(--ot-pill-${index + 1})`;
}

/** @param {string} value */
export function avatarUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      (url.hostname.endsWith('.googleusercontent.com') || url.hostname === 'yt3.ggpht.com')
    )
      return url.href;
  } catch {
    /* Fall back to the initial. */
  }
  return null;
}
