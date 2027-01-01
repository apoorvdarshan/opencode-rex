# Releasing opencode-rex

Run from the repository root with Node.js 22+, npm (signed in as the package owner), Bun and GitHub CLI.

1. Set `version` in `package.json`, commit and push to `main`. Write the release notes in a file outside the checkout.
2. Check it without publishing. This tests and packs the committed source:

   ```sh
   node scripts/release.mjs X.Y.Z
   ```

3. Publish to npm and GitHub:

   ```sh
   node scripts/release.mjs X.Y.Z --publish @apoorvdarshan/opencode-rex@X.Y.Z ../notes.md
   ```

If a step fails, run the same command again from the same commit with the same notes. Finished steps are checked,
not repeated. Never move a tag or replace a published version.
