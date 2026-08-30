import assert from "node:assert/strict";
import test from "node:test";

import { getLinkValidationMessage } from "../../resources/js/lib/mock.ts";

test("returns no message before the link has been validated", () => {
  assert.equal(getLinkValidationMessage("not a link", false), null);
});

test("returns no message for a supported public video link", () => {
  assert.equal(
    getLinkValidationMessage("https://www.youtube.com/watch?v=abcdefg", true),
    null,
  );
});

test("returns a clear message for malformed and insecure links", () => {
  assert.equal(
    getLinkValidationMessage("not a link", true),
    "That doesn’t look like a valid link.",
  );
  assert.equal(
    getLinkValidationMessage("http://www.youtube.com/watch?v=abcdefg", true),
    "Use a secure HTTPS link.",
  );
});

test("returns the supported platforms for an unsupported link", () => {
  assert.equal(
    getLinkValidationMessage("https://example.com/video", true),
    "Paste a public TikTok, YouTube, Instagram, or X video link.",
  );
});
