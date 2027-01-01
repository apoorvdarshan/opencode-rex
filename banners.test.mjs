import assert from "node:assert/strict"
import test from "node:test"

import { banners, permission, preview, question, reply } from "./banners.js"

const said = (...texts) => ({ type: "assistant", content: texts.map((text) => ({ type: "text", text })) })

function harness({ route = { type: "session", id: "ses_a" } } = {}) {
  const sessions = {
    ses_a: { info: { title: "Fix calorie header" }, status: "idle" },
    ses_b: { info: { title: "Another chat" }, status: "idle" },
    ses_kid: { info: { title: "Child", parentID: "ses_a" }, status: "idle" },
  }
  const state = { route, sessions, members: [], messages: [said("**Header** now shows protein.")] }
  const sent = []
  const waits = []
  const host = {
    route: () => state.route,
    session: (id) => sessions[id],
    family: () => ({ members: state.members }),
    messages: () => state.messages,
    composer: () => state.composer,
    attention: (item) => sent.push(item),
  }
  let handler
  const watch = banners({ onEvent: (_, run) => (handler = run) }, () => new Promise((resolve) => waits.push(resolve)))
  return {
    state,
    sent,
    watch: () => watch(host),
    emit: (type, data) => handler(host, { type, data }),
    async wake() {
      for (const resolve of waits.splice(0)) resolve()
      await new Promise((resolve) => setImmediate(resolve))
    },
  }
}

test("a finished session sends its name and the start of the reply, with no emoji", async () => {
  const h = harness()
  h.emit("session.execution.succeeded", { sessionID: "ses_a" })
  await h.wake()
  assert.deepEqual(h.sent, [{ title: "Fix calorie header", message: "Header now shows protein.", notify: "always" }])
})

test("once you have typed in a tab, it only speaks while you look elsewhere", () => {
  const h = harness()
  h.state.composer = { text: "hi" }
  h.watch()
  h.state.composer = { text: "" }
  h.watch()
  h.emit("session.execution.failed", { sessionID: "ses_a", error: { message: "no" } })
  assert.equal(h.sent[0].notify, "blurred")
})

test("a tab stays quiet about sessions it does not show", async () => {
  const h = harness()
  h.emit("session.execution.succeeded", { sessionID: "ses_b" })
  h.emit("session.execution.failed", { sessionID: "ses_b", error: { message: "no" } })
  h.emit("permission.asked", { id: "p", sessionID: "ses_b", action: "shell", resources: [] })
  await h.wake()
  h.state.route = { type: "home" }
  h.emit("session.execution.succeeded", { sessionID: "ses_a" })
  await h.wake()
  assert.deepEqual(h.sent, [])
})

test("nothing is sent while the session carries on or a subagent still runs", async () => {
  const h = harness()
  h.emit("session.execution.succeeded", { sessionID: "ses_a" })
  h.state.sessions.ses_a.status = "running"
  await h.wake()
  h.state.sessions.ses_a.status = "idle"
  h.state.members = [{ id: "ses_kid", parent: "ses_a", status: "running" }]
  h.emit("session.execution.succeeded", { sessionID: "ses_a" })
  h.emit("session.execution.succeeded", { sessionID: "ses_kid" })
  await h.wake()
  assert.deepEqual(h.sent, [])
})

test("a request that is answered at once sends nothing, an open one is sent under the main session", async () => {
  const h = harness()
  h.emit("permission.asked", { id: "p1", sessionID: "ses_a", action: "shell", resources: ["ls"] })
  h.emit("permission.replied", { requestID: "p1" })
  await h.wake()
  assert.deepEqual(h.sent, [])
  h.emit("permission.asked", { id: "p2", sessionID: "ses_kid", action: "shell", resources: ["git push"] })
  h.emit("form.created", { form: { id: "f", sessionID: "ses_a", title: "Questions", fields: [{ description: "Which cover?" }] } })
  await h.wake()
  assert.deepEqual(h.sent.map((item) => [item.title, item.message]), [
    ["Fix calorie header", "Needs permission: shell git push"],
    ["Fix calorie header", "Which cover?"],
  ])
})

test("a failure says why", () => {
  const h = harness()
  h.emit("session.execution.failed", { sessionID: "ses_a", error: { message: "usage limit reached" } })
  assert.equal(h.sent[0].message, "Failed: usage limit reached")
})

test("previews are plain text", () => {
  assert.equal(preview("## Done\n\n- **One** `a_b` [link](https://x.y)\n- 2 * 3 * 4\n\n```sh\nrm\n```\n| a | b |\n|---|---|\nEnd https://x.y"), "Done One a_b link 2 * 3 * 4 End")
  const long = preview("word ".repeat(80))
  assert.ok(long.length <= 160 && long.endsWith("word…"))
  assert.equal(preview(undefined), "")
})

test("falls back when there is no text", () => {
  assert.equal(reply([]), "Done")
  assert.equal(reply([said("first", "last"), { type: "idle" }]), "last")
  assert.equal(question({ title: "Questions", fields: [{ title: "Cover", hidden: true }, { title: "Color" }] }), "Color")
  assert.equal(question({}), "Has a question for you")
  assert.equal(permission({}), "Needs permission")
})
