import assert from "node:assert/strict";
import test from "node:test";

import { scrollToResult } from "../../resources/js/lib/resultNavigation.ts";

test("centers the result with smooth scrolling after processing", () => {
  let receivedOptions;
  const target = {
    scrollIntoView(options) {
      receivedOptions = options;
    },
  };

  scrollToResult(target, false);

  assert.deepEqual(receivedOptions, {
    behavior: "smooth",
    block: "center",
  });
});

test("uses instant scrolling when reduced motion is preferred", () => {
  let receivedOptions;
  const target = {
    scrollIntoView(options) {
      receivedOptions = options;
    },
  };

  scrollToResult(target, true);

  assert.deepEqual(receivedOptions, {
    behavior: "auto",
    block: "center",
  });
});

test("does nothing when the result is not mounted", () => {
  assert.doesNotThrow(() => scrollToResult(null, false));
});
