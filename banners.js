// @ts-check
// Banners for opencode-native that read like a message: the session's name, then the reply, the question,
// what needs permission, or what failed. Rex draws them, and a click opens the tab they came from.
// Every open tab hears the events of every session, so a tab speaks only for the session it shows.

import { tabTitle } from "./title.js"

/** @import { Host, Setup, V2Event } from "opencode:plugin" */

const PREVIEW = 160
// How long a request has to stay open. One that is approved by itself is gone before this.
const REQUEST_MS = 700
// Lets the last of the reply arrive, and a session that carries on by itself start again.
const DONE_MS = 500

/**
 * Markdown as the plain start of a message, cut at a word.
 * @param {unknown} raw
 * @param {number} [max]
 * @returns {string}
 */
export function preview(raw, max = PREVIEW) {
  const text = String(raw ?? "")
    .replace(/```[\s\S]*?(```|$)/g, "\n")
    .replace(/^\s*\|.*$/gm, "")
    .replace(/^\s*([-*_]\s*){3,}$/gm, "")
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/(^|[^\w*])\*(?!\s)([^*\n]*[^*\s])\*(?![\w*])/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
  const chars = Array.from(text)
  if (chars.length <= max) return text
  const cut = chars.slice(0, max - 1).join("")
  const space = cut.lastIndexOf(" ")
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "")}…`
}

/** @param {any} form */
export function question(form) {
  const field = form?.fields?.find((/** @type {any} */ item) => !item.hidden)
  return preview(field?.description) || preview(field?.title) || preview(form?.title) || "Has a question for you"
}

/** @param {any} request */
export function permission(request) {
  const what = preview(request?.message) || preview([request?.action, ...(request?.resources ?? [])].filter(Boolean).join(" "))
  return what ? `Needs permission: ${what}` : "Needs permission"
}

/** @param {any[]} messages */
export function reply(messages) {
  const last = messages.findLast((message) => message.type === "assistant")
  const text = last?.content?.findLast((/** @type {any} */ part) => part.type === "text" && part.text.trim())
  return preview(text?.text) || "Done"
}

/**
 * @param {Setup} setup
 * @param {(ms: number) => Promise<void>} sleep
 * @returns {(host: Host) => void} Call it about once a second.
 */
export function banners(setup, sleep) {
  // The client drops a "blurred" banner until the terminal first reports focus, which a tab restored in the
  // background and never opened has not done. Text in the prompt means it has been.
  let used = false

  /** @type {Set<string>} */
  const open = new Set()

  /** @param {Host} host @param {string} id */
  function root(host, id) {
    for (let hops = 0; hops < 20; hops++) {
      const parent = host.session(id)?.info.parentID
      if (!parent) break
      id = parent
    }
    return id
  }

  // The session on screen when `id` belongs to it, a subagent's included.
  /** @param {Host} host @param {string} id */
  function shown(host, id) {
    const route = host.route()
    if (route.type !== "session") return undefined
    const top = root(host, route.id)
    return root(host, id) === top ? top : undefined
  }

  /** @param {Host} host @param {string} id @param {string} message */
  function send(host, id, message) {
    host.attention({ title: tabTitle(host.session(id)?.info.title), message, notify: used ? "blurred" : "always" })
  }

  /** @param {Host} host @param {string} request @param {string} session @param {string} message */
  async function ask(host, request, session, message) {
    if (open.has(request) || !shown(host, session)) return
    open.add(request)
    await sleep(REQUEST_MS)
    const top = shown(host, session)
    if (open.has(request) && top) send(host, top, message)
  }

  setup.onEvent(
    [
      "form.created",
      "form.replied",
      "form.cancelled",
      "permission.asked",
      "permission.replied",
      "session.execution.succeeded",
      "session.execution.failed",
    ],
    async (host, /** @type {V2Event} */ event) => {
      switch (event.type) {
        case "form.created":
          return ask(host, event.data.form.id, event.data.form.sessionID, question(event.data.form))
        case "permission.asked":
          return ask(host, event.data.id, event.data.sessionID, permission(event.data))
        case "form.replied":
        case "form.cancelled":
          open.delete(event.data.id)
          return
        case "permission.replied":
          open.delete(event.data.requestID)
          return
        case "session.execution.failed": {
          // A subagent's failure goes back to the session that started it.
          const id = event.data.sessionID
          if (shown(host, id) === id) send(host, id, `Failed: ${preview(event.data.error.message) || "unknown error"}`)
          return
        }
        case "session.execution.succeeded": {
          const id = event.data.sessionID
          if (shown(host, id) !== id) return
          await sleep(DONE_MS)
          if (shown(host, id) !== id || host.session(id)?.status === "running") return
          // A running subagent wakes its parent again, which is not done until then.
          if (host.family(id).members.some((member) => member.parent === id && member.status === "running")) return
          send(host, id, reply(host.messages(id)))
        }
      }
    },
  )

  return (host) => {
    used ||= Boolean(host.composer()?.text)
  }
}
