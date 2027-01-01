// @ts-check
// opencode-rex in opencode-native, which already reports its status and its resume command to the terminal.
// What is left is the tab title: with "terminal": { "title": false } in cli.json the client sets none, and
// this sets the session's plain title instead of "OC | " and the first 37 characters of it.
// With "banners": true as an option it also sends the banners in banners.js.
// OpenCode's TypeScript TUI ignores plugin.toml and this file, and runs opencode-rex.mjs.

import { define, every, sleep } from "opencode:plugin"
import { banners } from "./banners.js"
import { tabTitle } from "./title.js"

/** @import { Host } from "opencode:plugin" */

/** @param {Host} host */
function title(host) {
  const route = host.route()
  if (route.type === "session") return tabTitle(host.session(route.id)?.info.title)
  return route.type === "plugin" ? route.name : "OpenCode"
}

export default define((setup) => {
  const options = /** @type {{ banners?: boolean } | undefined} */ (setup.options)
  const watch = options?.banners === true ? banners(setup, sleep) : undefined

  // The client sends a title to the terminal only when it changed.
  every(1000, (host) => {
    host.setTitle(title(host))
    watch?.(host)
  })
})
