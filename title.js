// @ts-check
// The tab title for a session, shared by opencode-rex.mjs and init.js.

const MAX = 60

/**
 * @param {string | null | undefined} raw
 * @returns {string}
 */
export function tabTitle(raw) {
  const text = String(raw ?? "")
    .replace(/[`*_#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
  // What OpenCode calls a session until it has a title of its own.
  if (!text || /^(New|Child) session - \d{4}-/.test(text)) return "OpenCode"
  const chars = Array.from(text)
  return chars.length > MAX ? `${chars.slice(0, MAX - 1).join("").trimEnd()}…` : text
}
