-- Lets Rex reopen opencode-native tabs on their session after a restart.
-- Rex ships a rule for "opencode" only. Copy this into ~/.config/rex/init.lua, then run: rex config reload
rex.set("resume.trust.opencode-native", {
  command = { "opencode-native", "--session", rex.match.id },
})
