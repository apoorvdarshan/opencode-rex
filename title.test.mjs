import { expect, test } from "bun:test"
import { tabTitle } from "./title.js"

test("keeps a title as it is", () => {
  expect(tabTitle("Moving automations into Rex")).toBe("Moving automations into Rex")
})

test("drops markdown marks and line breaks", () => {
  expect(tabTitle("# Fix `init.lua`\n **now** ")).toBe("Fix init.lua now")
})

test("names a session without a title OpenCode", () => {
  for (const raw of [undefined, null, "", "  ", "New session - 2027-01-01T10:00:00.000Z", "Child session - 2027-01-01T10:00:00.000Z"]) {
    expect(tabTitle(raw)).toBe("OpenCode")
  }
})

test("cuts a long title to 60 characters without splitting one", () => {
  expect(tabTitle("a".repeat(60))).toBe("a".repeat(60))
  expect(tabTitle("a".repeat(61))).toBe(`${"a".repeat(59)}…`)
  expect(tabTitle("😀".repeat(61))).toBe(`${"😀".repeat(59)}…`)
})
