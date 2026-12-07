#!/usr/bin/env node
/**
 * ACES Lens Method Scorer & Validator
 *
 * Audits JSONL deliverables for Lens Receipt schema compliance, JSON Pointer /
 * stanza-ID resolution, Receipt Coverage, and Decisive Detail Pairs. Also scores
 * candidate human-reviewer or LLM-judge predictions against a gold JSONL file
 * to compute Decisive Detail Accuracy (DDA).
 *
 * Usage:
 *   node scripts/score.mjs                          # audit all samples/*.jsonl
 *   node scripts/score.mjs samples/vlm-*.jsonl      # audit specific file(s)
 *   node scripts/score.mjs --strict                 # exit 1 on any schema/pointer/pair failure
 *   node scripts/score.mjs --json                   # emit JSON summary
 *   node scripts/score.mjs --gold g.jsonl --pred p.jsonl  # score predictions vs gold
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const VALID_LENSES = new Set([
  'analyst',
  'native_ear',
  'operator',
  'listener',
  'clinician',
  'counsel',
  'engineer',
]);
const VALID_VERDICTS = new Set([
  'supported',
  'partially_supported',
  'unsupported',
  'insufficient_evidence',
]);
const VALID_EVIDENCE_STATUS = new Set([
  'observed',
  'supplied',
  'inferred',
  'unverified',
]);
const VALID_ADJUDICATION_CAUSES = new Set([
  'reviewer_error',
  'rubric_gap',
  'source_ambiguity',
]);

function resolveJsonPointer(doc, pointer) {
  if (typeof pointer !== 'string' || !pointer.startsWith('/')) return { ok: false };
  const parts = pointer
    .slice(1)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current = doc;
  for (const part of parts) {
    if (current === null || current === undefined) return { ok: false };
    if (Array.isArray(current)) {
      const idx = Number(part);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) return { ok: false };
      current = current[idx];
    } else if (typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, part)) {
      current = current[part];
    } else {
      return { ok: false };
    }
  }
  return { ok: true, value: current };
}

function resolveRef(record, ref) {
  if (typeof ref !== 'string' || ref.trim() === '') return { ok: false };
  if (ref.startsWith('/')) {
    return resolveJsonPointer(record, ref);
  }
  if (Array.isArray(record.indexed_lyric_moments)) {
    const match = record.indexed_lyric_moments.find((m) => m && m.stanza_id === ref);
    if (match) return { ok: true, value: match };
  }
  return { ok: false };
}

function extractReceipts(record, fileLabel, lineNumber) {
  const recordId = record.task_id || record.track_id || `${fileLabel}:${lineNumber}`;
  const extracted = [];

  if (record.lens_receipt && typeof record.lens_receipt === 'object') {
    extracted.push({
      recordId,
      record,
      receipt: record.lens_receipt,
      sourcePath: '/lens_receipt',
    });
  }

  if (Array.isArray(record.listener_search_reviews)) {
    record.listener_search_reviews.forEach((review, idx) => {
      extracted.push({
        recordId,
        record,
        receipt: {
          lens: review.lens || 'listener',
          claim_ref: review.claim_ref || review.prompt_ref,
          verdict: review.verdict,
          evidence_refs: review.evidence_refs,
          evidence_status: review.evidence_status,
          decisive_detail: review.decisive_detail,
          gap: Object.prototype.hasOwnProperty.call(review, 'gap') ? review.gap : null,
          pair_id: Object.prototype.hasOwnProperty.call(review, 'pair_id') ? review.pair_id : null,
          pair_role: Object.prototype.hasOwnProperty.call(review, 'pair_role')
            ? review.pair_role
            : null,
          adjudication: Object.prototype.hasOwnProperty.call(review, 'adjudication')
            ? review.adjudication
            : null,
        },
        sourcePath: `/listener_search_reviews/${idx}`,
      });
    });
  }

  return extracted;
}

function validateReceiptEntry(entry) {
  const { receipt, record, recordId, sourcePath } = entry;
  const errors = [];
  const label = `${recordId}${sourcePath}`;

  if (!VALID_LENSES.has(receipt.lens)) {
    errors.push(`${label}: invalid lens "${receipt.lens}"`);
  }
  if (typeof receipt.claim_ref !== 'string' || receipt.claim_ref.trim() === '') {
    errors.push(`${label}: missing claim_ref`);
  } else if (!resolveRef(record, receipt.claim_ref).ok) {
    errors.push(`${label}: unresolved claim_ref "${receipt.claim_ref}"`);
  }
  if (!VALID_VERDICTS.has(receipt.verdict)) {
    errors.push(`${label}: invalid verdict "${receipt.verdict}"`);
  }
  if (!Array.isArray(receipt.evidence_refs)) {
    errors.push(`${label}: evidence_refs must be an array`);
  }
  if (!receipt.evidence_status || typeof receipt.evidence_status !== 'object' || Array.isArray(receipt.evidence_status)) {
    errors.push(`${label}: evidence_status must be an object`);
  }
  if (typeof receipt.decisive_detail !== 'string' || receipt.decisive_detail.trim() === '') {
    errors.push(`${label}: decisive_detail must be a non-empty string`);
  }
  if (receipt.gap !== null && typeof receipt.gap !== 'string') {
    errors.push(`${label}: gap must be string or null`);
  }
  if (receipt.verdict && receipt.verdict !== 'supported' && (!receipt.gap || receipt.gap.trim() === '')) {
    errors.push(`${label}: non-supported verdict "${receipt.verdict}" requires a non-empty gap`);
  }
  if (receipt.adjudication !== null && receipt.adjudication !== undefined) {
    const adj = receipt.adjudication;
    if (typeof adj !== 'object' || Array.isArray(adj)) {
      errors.push(`${label}: adjudication must be object or null`);
    } else {
      if (!VALID_ADJUDICATION_CAUSES.has(adj.root_cause)) {
        errors.push(`${label}: invalid adjudication.root_cause "${adj.root_cause}"`);
      }
      if (typeof adj.rubric_version !== 'string' || adj.rubric_version.trim() === '') {
        errors.push(`${label}: missing adjudication.rubric_version`);
      }
      if (typeof adj.guideline_change_required !== 'boolean') {
        errors.push(`${label}: adjudication.guideline_change_required must be boolean`);
      }
      if (typeof adj.resolution_note !== 'string' || adj.resolution_note.trim() === '') {
        errors.push(`${label}: missing adjudication.resolution_note`);
      }
    }
  }

  let allRefsResolved = true;
  let hasUnverified = false;
  let hasInferredOnly = false;
  const statusCounts = { observed: 0, supplied: 0, inferred: 0, unverified: 0 };

  if (Array.isArray(receipt.evidence_refs)) {
    for (const ref of receipt.evidence_refs) {
      if (!resolveRef(record, ref).ok) {
        allRefsResolved = false;
        errors.push(`${label}: unresolved evidence_ref "${ref}"`);
      }
      const st = receipt.evidence_status ? receipt.evidence_status[ref] : undefined;
      if (!VALID_EVIDENCE_STATUS.has(st)) {
        errors.push(`${label}: missing or invalid evidence_status for "${ref}"`);
      } else {
        statusCounts[st] += 1;
        if (st === 'unverified') hasUnverified = true;
      }
    }
    const groundedCount = statusCounts.observed + statusCounts.supplied;
    hasInferredOnly = receipt.evidence_refs.length > 0 && groundedCount === 0 && !hasUnverified;
  } else {
    allRefsResolved = false;
  }

  const schemaValid = errors.length === 0;
  const hasEvidence = Array.isArray(receipt.evidence_refs) && receipt.evidence_refs.length > 0;
  const covered = schemaValid && allRefsResolved && hasEvidence && !hasUnverified && !hasInferredOnly;

  return {
    label,
    recordId,
    receipt,
    schemaValid,
    allRefsResolved,
    covered,
    hasUnverified,
    statusCounts,
    errors,
  };
}

function loadJsonl(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((line) => line.trim() !== '');
  return lines.map((line, index) => {
    try {
      return { lineNumber: index + 1, data: JSON.parse(line) };
    } catch (err) {
      throw new Error(`Invalid JSON in ${filePath}:${index + 1}: ${err.message}`);
    }
  });
}

function auditFiles(filePaths) {
  const fileReports = [];
  const allValidated = [];
  const allErrors = [];
  const totalStatusCounts = { observed: 0, supplied: 0, inferred: 0, unverified: 0 };
  const pairsById = new Map();

  for (const filePath of filePaths) {
    const relPath = path.relative(REPO_ROOT, filePath);
    const rows = loadJsonl(filePath);
    const fileEntries = [];
    for (const row of rows) {
      const extracted = extractReceipts(row.data, relPath, row.lineNumber);
      for (const item of extracted) {
        const result = validateReceiptEntry(item);
        fileEntries.push(result);
        allValidated.push(result);
        allErrors.push(...result.errors);
        for (const key of Object.keys(totalStatusCounts)) {
          totalStatusCounts[key] += result.statusCounts[key];
        }
        if (result.receipt.pair_id) {
          if (!pairsById.has(result.receipt.pair_id)) {
            pairsById.set(result.receipt.pair_id, []);
          }
          pairsById.get(result.receipt.pair_id).push({ file: relPath, ...result });
        }
      }
    }

    const total = fileEntries.length;
    const valid = fileEntries.filter((e) => e.schemaValid).length;
    const resolved = fileEntries.filter((e) => e.allRefsResolved).length;
    const covered = fileEntries.filter((e) => e.covered).length;
    const unverifiedItems = fileEntries.filter((e) => e.hasUnverified).length;
    const adjudicated = fileEntries.filter((e) => e.receipt.adjudication !== null).length;

    fileReports.push({
      file: relPath,
      receipts: total,
      schema_valid: valid,
      pointers_resolved: resolved,
      receipt_coverage: total ? Number((covered / total).toFixed(4)) : 0,
      receipt_coverage_count: `${covered}/${total}`,
      awaiting_verification: unverifiedItems,
      adjudicated,
    });
  }

  const pairReports = [];
  for (const [pairId, items] of pairsById.entries()) {
    const anchor = items.find((i) => i.receipt.pair_role === 'anchor');
    const contrast = items.find((i) => i.receipt.pair_role === 'contrast');
    const pairErrors = [];
    if (!anchor) pairErrors.push(`Pair ${pairId}: missing anchor item`);
    if (!contrast) pairErrors.push(`Pair ${pairId}: missing contrast item`);
    if (anchor && contrast) {
      if (anchor.receipt.verdict === contrast.receipt.verdict) {
        pairErrors.push(`Pair ${pairId}: anchor and contrast share the same verdict "${anchor.receipt.verdict}"`);
      }
      if (!anchor.schemaValid || !contrast.schemaValid) {
        pairErrors.push(`Pair ${pairId}: one or both receipts failed schema validation`);
      }
      if (!anchor.covered || !contrast.covered) {
        pairErrors.push(`Pair ${pairId}: one or both receipts lack observed/supplied Receipt Coverage`);
      }
    }
    allErrors.push(...pairErrors);
    pairReports.push({
      pair_id: pairId,
      lens: anchor?.receipt.lens || contrast?.receipt.lens || 'unknown',
      anchor_verdict: anchor?.receipt.verdict || null,
      contrast_verdict: contrast?.receipt.verdict || null,
      valid: pairErrors.length === 0,
      errors: pairErrors,
    });
  }

  const totalReceipts = allValidated.length;
  const totalValid = allValidated.filter((e) => e.schemaValid).length;
  const totalResolved = allValidated.filter((e) => e.allRefsResolved).length;
  const totalCovered = allValidated.filter((e) => e.covered).length;
  const validPairs = pairReports.filter((p) => p.valid).length;

  return {
    mode: 'audit',
    summary: {
      files: filePaths.length,
      total_receipts: totalReceipts,
      schema_valid_rate: totalReceipts ? Number((totalValid / totalReceipts).toFixed(4)) : 0,
      pointer_resolution_rate: totalReceipts ? Number((totalResolved / totalReceipts).toFixed(4)) : 0,
      receipt_coverage: totalReceipts ? Number((totalCovered / totalReceipts).toFixed(4)) : 0,
      receipt_coverage_count: `${totalCovered}/${totalReceipts}`,
      decisive_detail_pairs_valid: `${validPairs}/${pairReports.length}`,
      evidence_status_counts: totalStatusCounts,
    },
    files: fileReports,
    pairs: pairReports,
    errors: allErrors,
  };
}

function scorePredictions(goldPath, predPath) {
  const goldRows = loadJsonl(goldPath);
  const predRows = loadJsonl(predPath);

  const goldMap = new Map();
  const goldPairs = new Map();
  for (const row of goldRows) {
    for (const entry of extractReceipts(row.data, goldPath, row.lineNumber)) {
      const key = `${entry.recordId}::${entry.receipt.claim_ref}`;
      goldMap.set(key, entry);
      if (entry.receipt.pair_id) {
        if (!goldPairs.has(entry.receipt.pair_id)) goldPairs.set(entry.receipt.pair_id, []);
        goldPairs.get(entry.receipt.pair_id).push({ key, entry });
      }
    }
  }

  const predMap = new Map();
  for (const row of predRows) {
    for (const entry of extractReceipts(row.data, predPath, row.lineNumber)) {
      const key = `${entry.recordId}::${entry.receipt.claim_ref}`;
      predMap.set(key, validateReceiptEntry(entry));
    }
  }

  let verdictMatches = 0;
  let coveredPreds = 0;
  let totalGold = goldMap.size;

  for (const [key, goldEntry] of goldMap.entries()) {
    const pred = predMap.get(key);
    if (!pred) continue;
    if (pred.receipt.verdict === goldEntry.receipt.verdict) verdictMatches += 1;
    if (pred.covered) coveredPreds += 1;
  }

  let ddaPasses = 0;
  const pairResults = [];
  for (const [pairId, members] of goldPairs.entries()) {
    let verdictsOk = members.length === 2;
    let detailOk = members.length === 2;
    for (const { key, entry: goldEntry } of members) {
      const pred = predMap.get(key);
      if (!pred) {
        verdictsOk = false;
        detailOk = false;
        continue;
      }
      if (pred.receipt.verdict !== goldEntry.receipt.verdict) verdictsOk = false;
      const goldRefs = new Set(goldEntry.receipt.evidence_refs || []);
      const predRefs = pred.receipt.evidence_refs || [];
      const refOverlap = predRefs.some((r) => goldRefs.has(r));
      const hasDetail = typeof pred.receipt.decisive_detail === 'string' && pred.receipt.decisive_detail.trim().length >= 12;
      if (!pred.allRefsResolved || !refOverlap || !hasDetail) detailOk = false;
    }
    const passed = verdictsOk && detailOk;
    if (passed) ddaPasses += 1;
    pairResults.push({ pair_id: pairId, verdicts_ok: verdictsOk, detail_ok: detailOk, passed });
  }

  return {
    mode: 'benchmark',
    gold: goldPath,
    pred: predPath,
    summary: {
      total_gold_receipts: totalGold,
      verdict_accuracy: totalGold ? Number((verdictMatches / totalGold).toFixed(4)) : 0,
      receipt_coverage: totalGold ? Number((coveredPreds / totalGold).toFixed(4)) : 0,
      decisive_detail_accuracy: goldPairs.size ? Number((ddaPasses / goldPairs.size).toFixed(4)) : 0,
      dda_count: `${ddaPasses}/${goldPairs.size}`,
    },
    pairs: pairResults,
    errors: [],
  };
}

function formatPct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function printHumanReport(report) {
  if (report.mode === 'benchmark') {
    console.log('\nACES Lens Method — Benchmark Evaluation');
    console.log('=======================================');
    console.log(`Gold: ${report.gold}`);
    console.log(`Pred: ${report.pred}`);
    console.log(`Verdict Accuracy:         ${formatPct(report.summary.verdict_accuracy)}`);
    console.log(`Receipt Coverage:         ${formatPct(report.summary.receipt_coverage)}`);
    console.log(`Decisive Detail Accuracy: ${formatPct(report.summary.decisive_detail_accuracy)} (${report.summary.dda_count})`);
    return;
  }

  console.log('\nACES Lens Method — Sample Audit Report');
  console.log('======================================');
  for (const f of report.files) {
    const note = f.awaiting_verification > 0 ? ` (${f.awaiting_verification} awaiting media verification)` : '';
    const adj = f.adjudicated > 0 ? ` [${f.adjudicated} adjudicated]` : '';
    console.log(
      `- ${f.file}: ${f.receipts} receipts | schema ${f.schema_valid}/${f.receipts} | pointers ${f.pointers_resolved}/${f.receipts} | coverage ${f.receipt_coverage_count}${note}${adj}`
    );
  }

  console.log('\nDecisive Detail Pairs:');
  for (const p of report.pairs) {
    const status = p.valid ? 'PASS' : 'FAIL';
    console.log(`- [${status}] ${p.pair_id} (${p.lens}): ${p.anchor_verdict} vs ${p.contrast_verdict}`);
  }

  const s = report.summary;
  console.log('\nOverall:');
  console.log(`- Total Lens Receipts:      ${s.total_receipts}`);
  console.log(`- Schema Valid Rate:        ${formatPct(s.schema_valid_rate)}`);
  console.log(`- Pointer Resolution Rate:  ${formatPct(s.pointer_resolution_rate)}`);
  console.log(`- Receipt Coverage:         ${formatPct(s.receipt_coverage)} (${s.receipt_coverage_count})`);
  console.log(`- Decisive Detail Pairs:    ${s.decisive_detail_pairs_valid} valid`);
  console.log(
    `- Evidence Status refs:     observed=${s.evidence_status_counts.observed}, supplied=${s.evidence_status_counts.supplied}, inferred=${s.evidence_status_counts.inferred}, unverified=${s.evidence_status_counts.unverified}`
  );

  if (report.errors.length > 0) {
    console.error('\nValidation Errors:');
    for (const err of report.errors) console.error(`  ! ${err}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  let strict = false;
  let asJson = false;
  let goldPath = null;
  let predPath = null;
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--strict') strict = true;
    else if (arg === '--json') asJson = true;
    else if (arg === '--gold') {
      goldPath = args[++i];
    } else if (arg === '--pred') {
      predPath = args[++i];
    } else if (!arg.startsWith('--')) {
      positional.push(arg);
    }
  }

  let report;
  if (goldPath && predPath) {
    report = scorePredictions(path.resolve(goldPath), path.resolve(predPath));
  } else {
    const samplesDir = path.join(REPO_ROOT, 'samples');
    const files =
      positional.length > 0
        ? positional.map((p) => path.resolve(p))
        : fs
            .readdirSync(samplesDir)
            .filter((f) => f.endsWith('.jsonl'))
            .sort()
            .map((f) => path.join(samplesDir, f));
    report = auditFiles(files);
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanReport(report);
  }

  if (strict && report.errors && report.errors.length > 0) {
    process.exit(1);
  }
}

main();
