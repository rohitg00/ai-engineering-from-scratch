// Lesson: Audio Evaluation Metrics (phase 06 / lesson 17)
// Tests for the speaker verification threshold sweep.
// Source: phases/06-speech-and-audio/17-audio-evaluation-metrics/docs/en.md
// Run: npx tsx --test tests/eer.test.ts

import { strict as assert } from "node:assert";
import { test } from "node:test";
import { eerFromScores } from "../main";

test("identical scores", () => {
  assert.deepEqual(eerFromScores([0.7], [0.7]), [0.5, 0.7]);
});

test("repeated tie with unequal counts", () => {
  assert.deepEqual(eerFromScores([-0.2, -0.2], [-0.2]), [0.5, -0.2]);
});

test("separated scores", () => {
  assert.deepEqual(eerFromScores([0.9], [0.1]), [0.0, 0.9]);
});

test("reversed scores", () => {
  assert.deepEqual(eerFromScores([0.1], [0.9]), [1.0, 0.9]);
});

test("overlapping scores", () => {
  assert.deepEqual(eerFromScores([0.2, 0.8], [0.1, 0.7]), [0.5, 0.7]);
});
