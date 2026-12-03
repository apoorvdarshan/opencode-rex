# opencode-rex

Detailed desktop notification banners, clean tab titles, and sidebar done/error status for [OpenCode](https://opencode.ai) running inside [Rex](https://www.superlogical.com).

Out of the box, OpenCode in Rex shows only a status dot and no banner. Even in terminals where banners work, they only say "Session done". With this setup, each banner says what happened:

| Event | Title | Body |
| --- | --- | --- |
| Session finished | `✅` and the session title | The start of the last reply |
| Session failed | `❌` and the session title | `Failed:` and the error message |
| Permission requested | `⚠️` and the session title | `Permission needed:` and the action and target |
| Question asked | `❓` and the session title | The question |

Banners appear only while the OpenCode pane is unfocused. They follow your `attention.notifications` and `attention.sound` settings. Only the OpenCode window showing a session notifies about it, so two windows on a shared server don't both show a banner.

## Why OpenCode shows no banners in Rex

OpenCode draws its interface with OpenTUI, which picks a notification escape sequence (OSC 9, 777 or 99) based on the terminal it detects. Rex reports itself as `xterm-256color` with `TERM_PROGRAM=rex`, which OpenTUI doesn't recognize, so it picks none and drops every notification. Only the OSC 7501 program status gets through, and Rex shows that as a dot.

## Install

1. Make OpenTUI send notifications in Rex. Add this to `~/.zshrc` (or your shell's equivalent):

   ```sh
   [[ "$TERM_PROGRAM" == "rex" ]] && export OPENTUI_NOTIFICATION_PROTOCOL=osc777
   ```

   OSC 777 sends the title and body separately. If your Rex version doesn't show OSC 777 banners, use `osc9`, which puts everything on one line as `Title: body`.

2. Clone the plugin:

   ```sh
   git clone https://github.com/apoorvdarshan/opencode-rex ~/.config/opencode/tui-plugins/opencode-rex
   ```

3. Add it to `~/.config/opencode/cli.json` and turn off the built-in notifier so you don't get two banners:

   ```json
   {
     "attention": { "notifications": true },
     "plugins": [
       "./tui-plugins/opencode-rex",
       "-opencode.notifications"
     ]
   }
   ```

   Point `plugins` at the folder, not at the `.mjs` file.

4. Restart OpenCode from a new Rex tab so it picks up the variable.

Also make sure **System Settings → Notifications → Rex** allows banners.

## Drop the "OC | " title prefix

OpenCode hardcodes `OC | ` in front of the session title it sets as the terminal title, which Rex shows on every tab. Turn OpenCode's own title off in `cli.json` and this plugin sets the plain session title instead:

```json
{
  "terminal": { "title": false }
}
```

To keep OpenCode's title, leave that out and pass `{ "title": false }` as the plugin's options.

## Sidebar status

OpenCode reports working and blocked sessions to Rex over [OSC 7501](https://www.superlogical.com/rex/docs/build/program-status), but never done or error. This plugin adds both, so a session that finishes in a background tab stays flagged in Rex's sidebar until you come back to it. A done status carries a short preview of the reply; a failure just says "Session failed".

It runs only inside Rex (when `REX_BLOCK` or `REX_SESSION` is set, or `TERM_PROGRAM` is `rex`). Pass `{ "force": true }` as the plugin's options to run it anyway, or `{ "status": false }` to turn it off.

This part is adapted from [opencode-rex-status](https://github.com/martinmiglio/opencode-rex-status) by Martin Miglio (MIT). If you used that plugin, remove it from `cli.json` so the status isn't reported twice.

Requires OpenCode 2.2 or later.

## License

MIT
