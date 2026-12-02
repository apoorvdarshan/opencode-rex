// Replaces OpenCode's built-in notifier (disable it with "-opencode.notifications" in cli.json)
// with banners that say what happened: the session title plus a preview of the reply,
// the error, the permission being asked for, or the question waiting for an answer.
// Uses OpenCode's own attention API, so attention.notifications / attention.sound still apply
// and banners only appear while the terminal pane is not focused.

const SETTLE_MS = 250

function oneLine(input) {
  return String(input ?? "")
    .replace(/```[\s\S]*?```/g, " [code] ")
    .replace(/[`*_#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

function lastAssistantText(context, sessionID) {
  const messages = context.data.session.message.list(sessionID) ?? []
  const message = messages.findLast((item) => item.type === "assistant")
  return message?.content
    ?.filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ")
}

export default {
  id: "rex.notify",
  setup(context) {
    if (typeof context.attention?.notify !== "function") return

    const finished = new Set()
    const asked = new Set()
    const timers = new Set()

    function rootOf(sessionID) {
      if (!sessionID || !context.data.session.get(sessionID)) return undefined
      return context.data.session.root(sessionID)
    }

    // Every TUI on a shared server sees every session; only notify for the session this TUI
    // shows (or its open tabs) so one event doesn't banner from every OpenCode window.
    function owns(sessionID) {
      const rootID = rootOf(sessionID)
      if (!rootID) return false
      const route = context.ui.router.current()
      if (route.type === "session" && rootOf(route.sessionID) === rootID) return true
      const tabs = context.ui.tabs
      return tabs?.enabled?.() === true && tabs.list().some((tab) => tab.sessionID === rootID)
    }

    function title(sessionID) {
      const root = rootOf(sessionID)
      return oneLine(context.data.session.get(root ?? sessionID)?.title) || "OpenCode"
    }

    function notify(sessionID, message, sound) {
      context.attention
        .notify({ title: title(sessionID), message, notification: { when: "blurred" }, sound: { name: sound } })
        .catch(() => {})
    }

    function hasRunningChild(sessionID) {
      return context.data.session
        .family(sessionID)
        .some(
          (child) =>
            child !== sessionID &&
            context.data.session.get(child)?.parentID === sessionID &&
            context.data.session.status(child) === "running",
        )
    }

    function later(fn) {
      const timer = setTimeout(() => {
        timers.delete(timer)
        fn()
      }, SETTLE_MS)
      timers.add(timer)
    }

    const cleanups = [
      context.data.on("session.execution.started", (event) => finished.delete(event.data.sessionID)),
      context.data.on("session.execution.succeeded", (event) => {
        const sessionID = event.data.sessionID
        const session = context.data.session.get(sessionID)
        if (!session || session.parentID || !owns(sessionID) || hasRunningChild(sessionID)) return
        if (finished.has(sessionID)) return
        finished.add(sessionID)
        later(() => {
          if (context.data.session.status(sessionID) === "running") return
          const preview = oneLine(lastAssistantText(context, sessionID))
          notify(sessionID, preview ? `✓ ${preview}` : "✓ Done", "done")
        })
      }),
      context.data.on("session.execution.failed", (event) => {
        const sessionID = event.data.sessionID
        const session = context.data.session.get(sessionID)
        if (!session || session.parentID || !owns(sessionID) || finished.has(sessionID)) return
        finished.add(sessionID)
        const type = event.data.error?.type
        if (type === "provider.free-limit" || type === "provider.go-limit") return
        notify(sessionID, `✗ Failed: ${oneLine(event.data.error?.message) || "unknown error"}`, "error")
      }),
      context.data.on("permission.asked", (event) => {
        const data = event.data
        if (asked.has(data.id) || !owns(data.sessionID)) return
        asked.add(data.id)
        const what =
          oneLine(data.message) ||
          [data.action, ...(data.resources ?? [])].filter(Boolean).map(oneLine).join(" ") ||
          "a tool call"
        notify(data.sessionID, `⚠ Permission needed: ${what}`, "permission")
      }),
      context.data.on("permission.replied", (event) => asked.delete(event.data.requestID)),
      context.data.on("form.created", (event) => {
        const form = event.data.form
        if (asked.has(form.id) || !owns(form.sessionID)) return
        asked.add(form.id)
        notify(form.sessionID, `? ${oneLine(form.title) || "Question needs an answer"}`, "question")
      }),
      context.data.on("form.replied", (event) => asked.delete(event.data.id)),
      context.data.on("form.cancelled", (event) => asked.delete(event.data.id)),
    ]

    return () => {
      for (const cleanup of cleanups) cleanup()
      for (const timer of timers) clearTimeout(timer)
    }
  },
}
