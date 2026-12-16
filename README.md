# opencode-rex

See which [OpenCode](https://opencode.ai) session finished or failed without checking every [Rex](https://www.superlogical.com) tab. This TUI plugin flags background tabs until you open them and lets Rex send the notifications.

It also helps each tab [reopen its conversation after Rex restarts](#sessions-come-back-after-rex-restarts), [recover after an OpenCode server restart](#tabs-stay-on-their-session-when-opencodes-server-restarts), and [show just the session title](#tab-titles).

## Install

Requires OpenCode 2.2 or later. Recovery after a server restart was tested with OpenCode 2.5.1; on a version that can't do it, that part stays off.

1. Clone the plugin:

   ```sh
   git clone https://github.com/apoorvdarshan/opencode-rex ~/.config/opencode/tui-plugins/opencode-rex
   ```

2. Merge these entries into the `plugins` array in `~/.config/opencode/cli.json`. Keep your other plugins. The second entry disables OpenCode's built-in notifier to avoid duplicate alerts:

   ```json
   {
     "plugins": [
       "./tui-plugins/opencode-rex",
       "-opencode.notifications"
     ]
   }
   ```

   Point `plugins` at the folder, not at the `.mjs` file.

3. For desktop alerts, enable **Rex → Settings → Notifications → Program Activity → Show system notifications**. This setting can show session titles and reply previews in system notifications.

4. Run `opencode` in a new Rex tab. Send a prompt, then switch to another tab before the reply finishes. The original tab should stay flagged until you return. To try a desktop alert, switch to another app instead. Rex uses tab indicators while it's in front.

## What Rex shows

OpenCode reports working and blocked sessions over [OSC 7501](https://www.superlogical.com/rex/docs/build/program-status). The plugin adds the two completion states:

| Event | Rex notification | Tab |
| --- | --- | --- |
| Session finished | `opencode - Done`, the session title, and a plain-text preview of the reply | Flagged until you open it |
| Session failed | An error notification with the session title and "Session failed" | Flagged until you open it |
| Permission requested | `opencode - Waiting for an answer` (sent by OpenCode's own report) | Blocked |
| Question asked | `opencode - Waiting for an answer` (sent by OpenCode's own report) | Blocked |

Reply previews are limited to 250 bytes. Fenced code blocks appear as `[code]`, and an empty preview falls back to “Session done”. Failed sessions show “Session failed” to keep provider error details out of notifications.

The status part runs only inside Rex (when `REX_BLOCK` or `REX_SESSION` is set, or `TERM_PROGRAM` is `rex`). Pass `{ "force": true }` as the plugin's options to run it anyway, or `{ "status": false }` to turn it off.

## Sessions come back after Rex restarts

Rex restores its tabs after an update, a crash or a reboot, and starts a program again when that program has told it how. OpenCode doesn't tell it, so an OpenCode tab comes back as an empty shell.

This plugin tells Rex, with the [Program Resume Protocol](https://www.superlogical.com/rex/docs/build/program-resume) (OSC 7577). It reports `opencode --session <id>` for the session on screen, which is the command Rex's built-in `opencode` resume rule trusts. After a restart, each tab reopens its own session.

- It reports again whenever you switch to another session.
- With no session on screen, such as on the home screen, it removes the report, and that tab comes back as a shell.
- A subagent's view comes back as the conversation it belongs to.
- When you quit OpenCode, Rex drops the report by itself.

Rex decides whether to resume. `rex config check` lists the rule, and the `resume.trust.opencode` setting in Rex's `init.lua` changes or removes it. To see what a restart would run for a pane, call `rex block call -b BLOCK program_resume_records`.

This part works in any terminal that implements the protocol, which is how it finds out: the terminal sets `OSC7577_TOKEN`. OpenCode 2.5 and later remove that token from their environment at startup, before plugins load, so the plugin reads it from the environment its own OpenCode process was started with (`ps -E` on that one process). It never passes the token on, and takes it out of the environment of what OpenCode starts afterwards, as the protocol asks. Pass `{ "resume": false }` as the plugin's options to turn it off.

## Tabs stay on their session when OpenCode's server restarts

When OpenCode's background server restarts (an update, `opencode service restart`) or the connection drops, every open TUI reconnects and reads its session again. If that one read fails because the server is still starting, OpenCode leaves the session for the home screen, where your next prompt starts a new session ([#59542](https://github.com/anomalyco/opencode/issues/59542), [#63359](https://github.com/anomalyco/opencode/issues/63359)). The conversation is intact; the tab has only lost its place.

This plugin puts the tab back. When the session on screen gives way to the home screen around a reconnect, it waits until the server answers for that session and returns to it, usually within a second.

- Leaving a session yourself takes a key press or a click, so that is never undone.
- A key press or a click while it is on its way back calls it off, so it never takes the screen from you while you type.
- It retries about once a second for up to a minute after reconnecting. If the tab keeps dropping back to the home screen, it stops after ten returns.
- This part works in any terminal, not only Rex.

Pass `{ "return": false }` as the plugin's options to turn it off. Once OpenCode recovers by itself, this part has nothing left to do.

## Tab titles

OpenCode hardcodes `OC | ` in front of the session title it sets as the terminal title, which Rex shows on every tab. Turn OpenCode's own title off in `cli.json` and this plugin sets the plain session title instead:

```json
{
  "terminal": { "title": false }
}
```

The plugin shortens titles longer than 60 characters and uses `OpenCode` on the home screen. To keep OpenCode's title, leave that out and pass `{ "title": false }` as the plugin's options.

## Credits

The done/error status is adapted from [opencode-rex-status](https://github.com/martinmiglio/opencode-rex-status) by Martin Miglio (MIT). If you used that plugin, remove it from `cli.json` so the status isn't reported twice.

## License

[MIT](LICENSE)
