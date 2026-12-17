import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorecard, pilotMetrics } from '../scripts/calibration.mjs';

test('counts complete pairs only, keeps evidence errors and timings separate, drops identities', () => {
  const gold = { verdict: 'unsupported', errorType: 'intent' };
  const row = {
    domain: 'speech',
    pairId: 'a',
    votes: [
      { ...gold, seconds: 8, reviewer: 'private', guided: true },
      { ...gold, seconds: 14, verdict: 'supported' },
    ],
    gold,
    ruling: gold,
  };
  const [s] = scorecard([
    row,
    { ...row, ruling: null },
    { ...row, votes: [], pairId: 'b' },
  ]);
  assert.equal(s.pairs, 1);
  assert.equal(s.illustrative, true);
  assert.equal(s.awaitingLead, 1);
  assert.equal(s.disagreements, 2);
  assert.equal(s.corrections, 1);
  assert.equal(s.errorsByReference.intent, 2);
  assert.equal(s.guidedMedianSec, 8);
  assert.equal(s.baselineMedianSec, 14);
  assert.ok(!JSON.stringify(s).includes('private'));
  assert.equal(scorecard([{ ...row, votes: [] }])[0].disagreementRate, null);
  assert.equal(
    scorecard(
      Array.from({ length: 60 }, (_, i) => ({
        ...row,
        pairId: String(i >> 1),
      })),
    )[0].illustrative,
    false,
  );
});

test('pilot counts deduplicate viewers and submitted qualified requests', () => {
  const view = { event: 'lens_sample_open', service: 'speech', visitor: 'a' };
  const submit = {
    ...view,
    event: 'pilot_request_submitted',
    submission_id: '1',
    volume: 100,
  };
  assert.deepEqual(
    pilotMetrics([
      view,
      view,
      { ...view, visitor: 'b' },
      submit,
      submit,
      { ...submit, submission_id: '2', volume: 0 },
    ]),
    [
      {
        service: 'speech',
        viewers: 2,
        compares: 0,
        evidence: 0,
        qualified: 1,
        requestsPerViewer: 0.5,
      },
    ],
  );
});
