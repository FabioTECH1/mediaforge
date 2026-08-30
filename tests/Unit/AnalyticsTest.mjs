import assert from "node:assert/strict";
import test from "node:test";

import {
  createPageViewPayload,
  resolveGoogleAnalyticsMeasurementId,
} from "../../resources/js/lib/analytics.ts";

test("uses the dedicated MediaForge measurement ID in production", () => {
  assert.equal(resolveGoogleAnalyticsMeasurementId(undefined, true), "G-GG1NHQ61KG");
});

test("allows the production measurement ID to be overridden", () => {
  assert.equal(
    resolveGoogleAnalyticsMeasurementId(" G-TEST123 ", true),
    "G-TEST123",
  );
});

test("disables analytics outside production and for invalid IDs", () => {
  assert.equal(resolveGoogleAnalyticsMeasurementId("G-CR15J9CDL9", false), null);
  assert.equal(resolveGoogleAnalyticsMeasurementId("invalid", true), null);
});

test("page views exclude query strings and fragments", () => {
  assert.deepEqual(
    createPageViewPayload(
      "https://mediaforge.fottify.com/tool/img-convert?token=private#result",
      "Image Converter - MediaForge",
    ),
    {
      page_location: "https://mediaforge.fottify.com/tool/img-convert",
      page_path: "/tool/img-convert",
      page_title: "Image Converter - MediaForge",
    },
  );
});
