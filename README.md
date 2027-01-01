# opencode-rex

Session resume, done/error status and clean tab titles for [OpenCode](https://opencode.ai) running inside [Rex](https://www.superlogical.com). Your OpenCode tabs come back on their own sessions after Rex or your Mac restarts.

It works with both of OpenCode's terminal apps, and each needs something different from it:

| | `opencode-native` (Rust preview) | `opencode` (TypeScript) |
| --- | --- | --- |
| Tabs come back after Rex restarts | Needs the [Rex rule](#3-opencode-native-only-let-rex-reopen-it) | This plugin |
| Done and error status | Built in, [turn it on](#done-and-error-status) | Built in since 2.7, or this plugin |
| Plain tab titles, no `OC \| ` | This plugin | This plugin |
| Banners with the session's name and the reply | This plugin, [turn it on](#banners-that-read-like-messages) | Rex's own, with a reply preview |
| Tab stays on its session when OpenCode's server restarts | Built in | This plugin |

Tested with Rex 1.0.2, `opencode-native` 0.1.0-preview.11 and OpenCode 2.7.0 on macOS.

## Install

### 1. Add the plugin

```sh
opencode plugin add @apoorvdarshan/opencode-rex
```

With the Rust preview, run `opencode-native plugin add` instead. Both apps share the install.

### 2. Set it up in `~/.config/opencode/cli.json`

The command adds the package to `plugins`. Change that entry to the one below, and add the other two settings:

```json
{
  "terminal": { "title": false },
  "experimental": { "terminal-results": true },
  "plugins": [
    { "package": "@apoorvdarshan/opencode-rex", "options": { "status": false } }
  ]
}
```

Then restart OpenCode. To update later, run `opencode plugin update`.

If you installed it by cloning this repository, replace your folder's path in `plugins` with the package name, so it isn't loaded twice. Running it from a clone still works: point `package` at the folder, not at a file in it.

### 3. `opencode-native` only: let Rex reopen it

Rex ships a resume rule for `opencode`, but not for `opencode-native`, so without this its tabs come back as empty shells. Add the rule in [`rex.lua`](rex.lua) to `~/.config/rex/init.lua`:

```lua
rex.set("resume.trust.opencode-native", {
  command = { "opencode-native", "--session", rex.match.id },
})
```

Then load it, which also covers the tabs you have open:

```sh
rex config reload
```

To check a tab, run `rex block call -b BLOCK program_resume_records`. It should say `"trusted":true`.

## Done and error status

OpenCode already tells Rex when a session is working or blocked (waiting for a permission or an answer), over [OSC 7501](https://www.superlogical.com/rex/docs/build/program-status). By default it doesn't say done or error, so a finished session in a background tab looks idle. There are two ways to add both:

- **OpenCode's own**, in `opencode-native` and OpenCode 2.7 or later: set `experimental.terminal-results` to `true`, as above. Keep this plugin's `"status": false` so a result isn't reported twice.
- **This plugin's**, in the TypeScript app: leave out `terminal-results` and `"status": false`. Its notification also has a preview of the reply.

With this plugin's status, Rex handles all of these:

| Event | Rex notification | Tab |
| --- | --- | --- |
| Session finished | `opencode - Done`, the session title, and a plain-text preview of the reply | Flagged until you open it |
| Session failed | An error notification with the session title and "Session failed" | Flagged until you open it |
| Permission requested | `opencode - Waiting for an answer` (sent by OpenCode's own report) | Blocked |
| Question asked | `opencode - Waiting for an answer` (sent by OpenCode's own report) | Blocked |

Turn on **Rex → Settings → Notifications → Program Activity → Show system notifications** to get the notifications. Rex sends them while you're away from Rex; while Rex is in front it shows the tab indicators instead.

To avoid a second notification from OpenCode itself, add `"-opencode.notifications"` to `plugins`.

The status part runs only inside Rex (when `REX_BLOCK` or `REX_SESSION` is set, or `TERM_PROGRAM` is `rex`). Pass `{ "force": true }` as the plugin's options to run it anyway, or `{ "status": false }` to turn it off.

## Banners that read like messages

This part is for `opencode-native`. Rex's own notification says `opencode - Done`. With this on, a banner has the session's name on top and what happened below it:

| Event | Title | Text |
| --- | --- | --- |
| Session finished | Fix calorie header | Header now shows protein and carbs. |
| Question asked | Post the launch video | Which cover should I use? |
| Permission requested | Release notes | Needs permission: shell git push |
| Session failed | Nightly report | Failed: usage limit reached |

Rex adds the name of its session between the two lines, and its own icon. Only the tab that shows the session sends a banner. Requests that are approved automatically send none.

1. In `cli.json`, turn on notifications, turn off OpenCode's own, and set `banners`:

   ```json
   {
     "attention": { "notifications": true, "sound": false },
     "plugins": [
       "-opencode.notifications",
       { "package": "@apoorvdarshan/opencode-rex", "options": { "status": false, "banners": true } }
     ]
   }
   ```

2. OpenCode doesn't know yet that Rex can show banners, so tell it in `~/.zshenv` (or your shell's equivalent), then reopen your tabs:

   ```sh
   [ "$TERM_PROGRAM" = rex ] && export OPENTUI_NOTIFICATION_PROTOCOL=osc777
   ```

3. In **Rex → Settings → Notifications**, keep **Terminal notifications** on, and turn off **Show system notifications** under Program Activity so you don't get two. Tab indicators and sounds are separate and stay on.

## Sessions come back after Rex restarts

`opencode-native` reports its own resume command and only needs the rule above. The rest of this section is about the TypeScript app.

Rex restores its tabs after an update, a crash or a reboot, and starts a program again when that program has told it how. OpenCode's TypeScript app doesn't tell it, so its tab comes back as an empty shell.

This plugin tells Rex, with the [Program Resume Protocol](https://www.superlogical.com/rex/docs/build/program-resume) (OSC 7577). It reports `opencode --session <id>` for the session on screen, which is the command Rex's built-in `opencode` resume rule trusts. After a restart, each tab reopens its own session.

- It reports again whenever you switch to another session.
- With no session on screen, such as on the home screen, it removes the report, and that tab comes back as a shell.
- A subagent's view comes back as the conversation it belongs to.
- When you quit OpenCode, Rex drops the report by itself.

Rex decides whether to resume. `rex config check` lists the rule, and the `resume.trust.opencode` setting in Rex's `init.lua` changes or removes it. To see what a restart would run for a pane, call `rex block call -b BLOCK program_resume_records`.

This part works in any terminal that implements the protocol, which is how it finds out: the terminal sets `OSC7577_TOKEN`. OpenCode 2.5 and later remove that token from their environment at startup, before plugins load, so the plugin reads it from the environment its own OpenCode process was started with (`ps -E` on that one process). It never passes the token on, and takes it out of the environment of what OpenCode starts afterwards, as the protocol asks. Pass `{ "resume": false }` as the plugin's options to turn it off.

## Tabs stay on their session when OpenCode's server restarts

This part is for the TypeScript app. `opencode-native` stayed on its session through repeated server restarts in testing.

When OpenCode's background server restarts (an update, `opencode service restart`) or the connection drops, every open TUI reconnects and reads its session again. If that one read fails because the server is still starting, OpenCode leaves the session for the home screen, where your next prompt starts a new session ([#59542](https://github.com/anomalyco/opencode/issues/59542), [#63359](https://github.com/anomalyco/opencode/issues/63359)). The conversation is intact; the tab has only lost its place.

This plugin puts the tab back. When the session on screen gives way to the home screen around a reconnect, it waits until the server answers for that session and returns to it, usually within a second.

- Leaving a session yourself takes a key press or a click, so that is never undone.
- A key press or a click while it is on its way back calls it off, so it never takes the screen from you while you type.
- It gives up a minute after the reconnect, or when the session no longer exists.
- This part works in any terminal, not only Rex.

Pass `{ "return": false }` as the plugin's options to turn it off. Once OpenCode recovers by itself, this part has nothing left to do.

## Drop the "OC | " title prefix

OpenCode hardcodes `OC | ` in front of the session title it sets as the terminal title, which Rex shows on every tab. `opencode-native` also cuts the title to 37 characters. Turn OpenCode's own title off in `cli.json` and this plugin sets the plain session title instead, up to 60 characters, in both apps:

```json
{
  "terminal": { "title": false }
}
```

To keep OpenCode's title, leave that out and pass `{ "title": false }` as the plugin's options in the TypeScript app.

## Optional: organize your Rex sessions

This isn't part of the plugin, just a layout that works well with it. Automations pile up in the chats you work in, so give them a Rex session of their own:

```text
pinned         chats you always keep open
threads        normal work chats
automations    chats that only run automations
├── my-app automations
├── website automations
└── weekly report
```

Each automation then writes in its own chat, with [banners](#banners-that-read-like-messages) under that chat's name, and you can close your work tabs without touching it. Automations run in OpenCode's background service, so they also keep going while their own tab is closed. You only miss the banners until you open it again.

To set it up, give your agent this prompt:

```text
Organize my OpenCode chats in Rex into three sessions, one tab per chat:
- pinned: chats I always keep open
- threads: normal work chats
- automations: chats that run automations

Save these rules in my global AGENTS.md:
1. Every automation belongs to a chat in the "automations" session, never
   to the chat I'm working in, even if I ask for it there.
2. Use one chat per project, named "<project> automations" and opened in
   that project's folder. Use one chat per topic for everything else.
   Reuse a chat if it exists. Otherwise create it and open it as a tab.
3. Create the automation with that chat's session ID, then confirm it
   belongs there and tell me which chat it is in.
4. When a chat has no automations left and has been quiet for 2 days,
   close its tab. Never delete the chat.

How to do it:
- Open a chat as a tab (use opencode or opencode-native, whichever I use):
  rex window new -s automations --focus=false -c <folder> -- opencode-native --session <id>
- The automation tool always uses the chat it is called from. To create one
  for another chat, use `opencode api POST /api/experimental/automation`
  with that chat's sessionID. An automation can only message a chat in its
  own project folder.

If I already have automations in other chats, list them and ask before
moving them. Check that each copy matches before deleting the original.
```

Change the names and rules to suit you. `pinned` is optional.

## Credits

The done/error status is adapted from [opencode-rex-status](https://github.com/martinmiglio/opencode-rex-status) by Martin Miglio (MIT). If you used that plugin, remove it from `cli.json` so the status isn't reported twice.

The TypeScript part requires OpenCode 2.2 or later. Staying on a session was tested with OpenCode 2.5.1; on a version that can't do it, that part stays off.

## License

MIT
