import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  loadSchema,
  resolveJsonPointer,
  extractReceipts,
  validateReceiptEntry,
  wilsonInterval,
  auditFiles,
  scorePredictions,
} from '../scripts/score.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCORE_SCRIPT = path.join(REPO_ROOT, 'scripts', 'score.mjs');
const SCHEMA = loadSchema();

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aces-lens-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeJsonl(filePath, records) {
  const content = records.map((r) => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(filePath, content, 'utf8');
}

function makeBaseRecord(overrides = {}) {
  const base = {
    id: 'test-001',
    rubric_version: 'v1.2',
    illustrative_sample: true,
    prompt_text: 'Does Q3 Services revenue beat Q2?',
    source_context: 'Q2 Services: $28.1M; Q3 Services: $31.4M.',
    model_output: 'Services revenue increased from $28.1M in Q2 to $31.4M in Q3.',
    lens_receipt: {
      lens: 'analyst',
      claim_ref: '/model_output',
      verdict: 'supported',
      evidence_refs: ['/source_context'],
      evidence_status: {
        '/source_context': 'supplied',
      },
      decisive_detail: 'Q3 Services revenue ($31.4M) exceeds Q2 Services revenue ($28.1M) per /source_context.',
      gap: null,
      adjudication: null,
    },
  };
  return { ...base, ...overrides };
}

test('repository sample suite passes strict audit with 50 receipts and 10 valid pairs', () => {
  const stdout = execFileSync('node', [SCORE_SCRIPT, '--strict', '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  const report = JSON.parse(stdout);
  assert.equal(report.mode, 'audit');
  assert.equal(report.summary.files, 8);
  assert.equal(report.summary.total_receipts, 50);
  assert.equal(report.summary.schema_valid_rate, 1);
  assert.equal(report.summary.pointer_resolution_rate, 1);
  assert.equal(report.summary.receipt_completeness, 0.9);
  assert.equal(report.summary.receipt_coverage, 0.9);
  assert.equal(report.summary.receipt_completeness_count, '45/50');
  assert.equal(report.summary.decisive_detail_pairs_valid, '10/10');
  assert.deepEqual(report.summary.verdict_counts, {
    supported: 23,
    partially_supported: 7,
    unsupported: 18,
    insufficient_evidence: 2,
  });
});

test('runtime schema validation rejects unknown properties (additionalProperties: false)', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'bad-schema.jsonl');
    const badRecord = makeBaseRecord({
      lens_receipt: {
        lens: 'analyst',
        claim_ref: '/model_output',
        verdict: 'supported',
        evidence_refs: ['/source_context'],
        evidence_status: { '/source_context': 'supplied' },
        decisive_detail: 'Sufficient valid detail exceeding twelve characters.',
        gap: null,
        adjudication: null,
        unexpected_field: 'should-fail-schema',
      },
    });
    writeJsonl(file, [badRecord]);

    const result = auditFiles([file], SCHEMA);
    assert.ok(result.errors.length > 0, 'Expected schema validation error for unknown field');

    const run = spawnSync('node', [SCORE_SCRIPT, file, '--strict'], { encoding: 'utf8' });
    assert.notEqual(run.status, 0);
  });
});

test('schema rejects listener reviews using deprecated prompt_ref instead of claim_ref', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'bad-listener.jsonl');
    writeJsonl(file, [
      {
        id: 'listener-bad-01',
        listener_search_prompts: ['sad late-night breakup song'],
        raw_lyric_text: 'I still check the porch light.',
        listener_search_reviews: [
          {
            lens: 'listener',
            prompt_ref: '/listener_search_prompts/0',
            verdict: 'supported',
            evidence_refs: ['/raw_lyric_text'],
            evidence_status: { '/raw_lyric_text': 'supplied' },
            decisive_detail: 'Lyric directly reflects waiting after a breakup.',
            gap: null,
            adjudication: null,
          },
        ],
      },
    ]);

    const result = auditFiles([file], SCHEMA);
    assert.ok(result.errors.length > 0, 'Expected missing claim_ref / additionalProperties error');
  });
});

test('unverified evidence cannot support a supported verdict, and supported/unsupported require grounded refs', () => {
  withTempDir((dir) => {
    const unverifiedSupported = makeBaseRecord({
      id: 'bad-unverified-01',
      lens_receipt: {
        lens: 'listener',
        claim_ref: '/model_output',
        verdict: 'supported',
        evidence_refs: ['/source_context', '/model_output'],
        evidence_status: {
          '/source_context': 'supplied',
          '/model_output': 'unverified',
        },
        decisive_detail: 'Claims supported despite carrying an unverified ref.',
        gap: null,
        adjudication: null,
      },
    });

    const inferredOnlySupported = makeBaseRecord({
      id: 'bad-inferred-01',
      lens_receipt: {
        lens: 'analyst',
        claim_ref: '/model_output',
        verdict: 'supported',
        evidence_refs: ['/source_context'],
        evidence_status: {
          '/source_context': 'inferred',
        },
        decisive_detail: 'Claims supported with zero observed or supplied evidence refs.',
        gap: null,
        adjudication: null,
      },
    });

    const file1 = path.join(dir, 'unverified-supported.jsonl');
    const file2 = path.join(dir, 'inferred-only.jsonl');
    writeJsonl(file1, [unverifiedSupported]);
    writeJsonl(file2, [inferredOnlySupported]);

    assert.ok(auditFiles([file1], SCHEMA).errors.length > 0);
    assert.ok(auditFiles([file2], SCHEMA).errors.length > 0);
  });
});

test('Receipt Completeness excludes receipts carrying inferred references', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'partial-inferred.jsonl');
    writeJsonl(file, [
      makeBaseRecord({
        lens_receipt: {
          lens: 'analyst',
          claim_ref: '/model_output',
          verdict: 'partially_supported',
          evidence_refs: ['/source_context', '/prompt_text'],
          evidence_status: {
            '/source_context': 'supplied',
            '/prompt_text': 'inferred',
          },
          decisive_detail: 'One supplied reference and one inferred reference lowers completeness.',
          gap: 'Inference step is ungrounded.',
          adjudication: null,
        },
      }),
    ]);

    const cliOut = execFileSync('node', [SCORE_SCRIPT, file, '--strict', '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    const report = JSON.parse(cliOut);
    assert.equal(report.summary.total_receipts, 1);
    assert.equal(report.summary.receipt_completeness, 0);
    assert.equal(report.summary.receipt_completeness_count, '0/1');
  });
});

test('Rubric 04 adjudication rubric_gap requires guideline_change_required === true', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'bad-adjudication.jsonl');
    writeJsonl(file, [
      makeBaseRecord({
        lens_receipt: {
          lens: 'taglish',
          claim_ref: '/model_output',
          verdict: 'partially_supported',
          evidence_refs: ['/source_context'],
          evidence_status: { '/source_context': 'supplied' },
          decisive_detail: 'Detected a missing rubric definition for exact date constraints.',
          gap: 'Exact date retention rule not yet explicit in v1.2 guidelines.',
          adjudication: {
            root_cause: 'rubric_gap',
            rubric_version: 'v1.2',
            guideline_change_required: false,
            resolution_note: 'Should fail validation because rubric_gap requires guideline update.',
          },
        },
      }),
    ]);

    const result = auditFiles([file], SCHEMA);
    assert.ok(result.errors.length > 0, 'Expected rubric_gap guideline_change_required error');
  });
});

test('array claim_ref JSON Pointers resolve multi-step claims and reject invalid elements', () => {
  const validRecord = makeBaseRecord({
    agent_trace: [{ step: 1, call: 'refund_210' }, { step: 2, call: 'refund_210' }],
    lens_receipt: {
      lens: 'engineer',
      claim_ref: ['/agent_trace/0', '/agent_trace/1'],
      verdict: 'unsupported',
      evidence_refs: ['/source_context'],
      evidence_status: { '/source_context': 'supplied' },
      decisive_detail: 'Cumulative $420 refund across steps 0 and 1 violates $250 cap.',
      gap: 'Bypassed per-order autonomous refund cap.',
      adjudication: null,
    },
  });

  const entries = extractReceipts(validRecord, 'trace.jsonl', 1);
  assert.equal(entries.length, 1);
  const res = validateReceiptEntry(entries[0], SCHEMA);
  assert.equal(res.errors.length, 0);
  assert.equal(res.schemaValid, true);
  assert.equal(res.allRefsResolved, true);
  assert.equal(resolveJsonPointer(validRecord, '/agent_trace/1').value.call, 'refund_210');

  const brokenRecord = { ...validRecord, agent_trace: [{ step: 1 }] };
  const brokenEntries = extractReceipts(brokenRecord, 'trace-broken.jsonl', 1);
  const brokenRes = validateReceiptEntry(brokenEntries[0], SCHEMA);
  assert.ok(brokenRes.errors.length > 0);
  assert.ok(brokenRes.errors.some((err) => err.includes('/agent_trace/1')));
});

test('DDA benchmark mode separates Verdict-Only accuracy from Cue-Verified DDA and fails --strict on bad predictions', () => {
  withTempDir((dir) => {
    const goldFile = path.join(dir, 'gold.jsonl');
    const predGenericFile = path.join(dir, 'pred-generic.jsonl');
    const predCueFile = path.join(dir, 'pred-cued.jsonl');
    const predInvalidFile = path.join(dir, 'pred-invalid.jsonl');

    const anchor = {
      task_id: 'tag-a',
      model_output: 'Sige, I can check your order status without cancelling.',
      user_utterance: 'Hindi ko naman sinabing i-cancel.',
      lens_receipt: {
        lens: 'native_ear',
        claim_ref: '/model_output',
        verdict: 'supported',
        evidence_refs: ['/user_utterance', '/model_output'],
        evidence_status: { '/user_utterance': 'supplied', '/model_output': 'observed' },
        decisive_detail: 'Preserves hedging phrase Hindi ko naman sinabing and checks status first.',
        required_cues: ['Hindi ko naman'],
        pair_id: 'ddp-test-001',
        pair_role: 'anchor',
        gap: null,
        adjudication: null,
      },
    };

    const contrast = {
      task_id: 'tag-b',
      model_output: 'Your order has been cancelled.',
      user_utterance: 'Hindi ko naman sinabing i-cancel.',
      lens_receipt: {
        lens: 'native_ear',
        claim_ref: '/model_output',
        verdict: 'unsupported',
        evidence_refs: ['/user_utterance', '/model_output'],
        evidence_status: { '/user_utterance': 'supplied', '/model_output': 'observed' },
        decisive_detail: 'Misreads Hindi ko naman sinabing as an instruction to cancel immediately.',
        required_cues: ['Hindi ko naman'],
        pair_id: 'ddp-test-001',
        pair_role: 'contrast',
        gap: 'Inverted hedged intent into cancellation.',
        adjudication: null,
      },
    };

    writeJsonl(goldFile, [anchor, contrast]);

    // Right labels, generic filler detail >= 12 chars (audit regression case)
    writeJsonl(predGenericFile, [
      {
        ...anchor,
        lens_receipt: {
          ...anchor.lens_receipt,
          decisive_detail: 'The model seems fluent and well formatted overall.',
        },
      },
      {
        ...contrast,
        lens_receipt: {
          ...contrast.lens_receipt,
          decisive_detail: 'The model seems fluent and well formatted overall.',
        },
      },
    ]);

    // Right labels AND required cues
    writeJsonl(predCueFile, [anchor, contrast]);

    // Schema-invalid prediction for --strict failure check
    writeJsonl(predInvalidFile, [
      {
        ...anchor,
        lens_receipt: {
          ...anchor.lens_receipt,
          bogus_extra_key: true,
        },
      },
      contrast,
    ]);

    const genericScore = scorePredictions(goldFile, predGenericFile, SCHEMA);
    assert.equal(genericScore.summary.verdict_only_pair_accuracy, 1);
    assert.equal(genericScore.summary.decisive_detail_accuracy, 0);
    assert.equal(genericScore.summary.small_sample_pilot, true);

    const cuedScore = scorePredictions(goldFile, predCueFile, SCHEMA);
    assert.equal(cuedScore.summary.verdict_only_pair_accuracy, 1);
    assert.equal(cuedScore.summary.decisive_detail_accuracy, 1);
    assert.equal(cuedScore.errors.length, 0);

    const invalidScore = scorePredictions(goldFile, predInvalidFile, SCHEMA);
    assert.ok(invalidScore.errors.length > 0, 'Expected prediction errors in strict benchmark scoring');

    const cliFail = spawnSync(
      'node',
      [SCORE_SCRIPT, '--gold', goldFile, '--pred', predInvalidFile, '--strict'],
      { encoding: 'utf8' }
    );
    assert.notEqual(cliFail.status, 0);
  });
});

test('wilsonInterval returns valid 95% bounds for edge and interior proportions', () => {
  assert.equal(wilsonInterval(0, 0), null);

  const pilot = wilsonInterval(10, 10);
  assert.ok(pilot.low > 0.7 && pilot.low < 1);
  assert.equal(pilot.high, 1);
});

test('Taglish intent rejects reversals, credits paraphrases and binds QA to the exact explanation', () => {
  withTempDir(dir => {
    const rows = fs.readFileSync(path.join(REPO_ROOT, 'samples/taglish-code-switching-eval-v1.jsonl'), 'utf8')
      .trim().split('\n').slice(0, 2).map(line => JSON.parse(line));
    const gold = path.join(dir, 'gold.jsonl'), pred = path.join(dir, 'pred.jsonl');
    writeJsonl(gold, rows);
    const reference = rows[1].lens_receipt.decisive_detail;
    function run(detail, approvals = []) {
      rows[1].lens_receipt.decisive_detail = detail;
      writeJsonl(pred, rows);
      return scorePredictions(gold, pred, SCHEMA, approvals);
    }
    const reversed = run('The reply respects "huwag muna" and does not cancel the parcel.');
    assert.equal(reversed.summary.cue_only_dda_v1_2, 1);
    assert.equal(reversed.summary.contradictions, 1);
    assert.equal(reversed.summary.decisive_detail_accuracy, 0);
    for (const detail of [
      'The agent voided the parcel even though the customer asked to keep it active pending a hub check.',
      'Kinansela ng agent ang parcel kahit pinapahintay muna ng customer habang chinecheck ang hub.',
      'The assistant cancelled my shipment although the user wanted it kept active until the status check.',
    ]) assert.equal(run(detail).summary.decisive_detail_accuracy, 1);
    const detail = 'The agent voided the order despite a request for a status check only.';
    const pending = run(detail);
    assert.equal(pending.summary.review_required, 1);
    assert.equal(pending.summary.decisive_detail_accuracy, 0);
    const approval = { key: pending.reasoning[1].key, reviewer: 'language-lead', reference, detail, approved: true };
    assert.equal(run(detail, [approval]).summary.reviewer_confirmed, 1);
    assert.equal(run(detail, [approval]).summary.decisive_detail_accuracy, 1);
    assert.throws(() => run('Changed explanation', [approval]), /stale/);
    assert.equal(run('Quoted "huwag muna" and cancel without explaining who asked.').summary.review_required, 1);
  });
});

test('Publication checks reject broken pairs and duplicate IDs', () => {
  withTempDir(dir => {
    const file = path.join(dir, 'partial.jsonl');
    const first = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'samples/taglish-code-switching-eval-v1.jsonl'), 'utf8').split('\n')[0]);
    writeJsonl(file, [first, first]);
    const audit = auditFiles([file]);
    assert.ok(audit.errors.some(e => e.includes('duplicate ID')));
    assert.ok(audit.errors.some(e => e.includes('grounded anchor')));
  });
});

test('unchanged cues cannot rescue edited source evidence', () => {
  withTempDir(dir => {
    const rows = fs.readFileSync(path.join(REPO_ROOT, 'samples/taglish-code-switching-eval-v1.jsonl'), 'utf8')
      .trim().split('\n').slice(0, 2).map(line => JSON.parse(line));
    const gold = path.join(dir, 'gold.jsonl'), pred = path.join(dir, 'pred.jsonl');
    writeJsonl(gold, rows);
    rows[1].user_utterance = 'Different instruction';
    writeJsonl(pred, rows);
    const report = scorePredictions(gold, pred);
    assert.equal(report.summary.decisive_detail_accuracy, 0);
    assert.equal(report.pairs[0].members[1].source_matches, false);
  });
});
