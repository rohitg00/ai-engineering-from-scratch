// Lesson: Perplexity and Calibration (phase 19 / lesson 73)
// Tests for the shared confidence range check.
// Source: phases/19-capstone-projects/73-perplexity-calibration/docs/en.md
// Run: npx tsx --test tests/calibration.test.ts

import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  brierDecomposition,
  brierScore,
  CalibrationReport,
  expectedCalibrationError,
  reliabilityDiagram,
} from "../main.ts";

test("calibration metrics reject nonfinite confidences", () => {
  for (const metric of [
    expectedCalibrationError, brierScore, brierDecomposition,
    reliabilityDiagram, CalibrationReport.fromPredictions,
  ]) {
    for (const value of [NaN, Infinity, -Infinity]) {
      assert.throws(() => metric([0, value, 1], [0, 1, 1]), /confidences/);
    }
  }
});

test("zero and one are valid confidences", () => {
  assert.deepEqual(expectedCalibrationError([0, 1], [0, 1]), [0, 2]);
});
