#!/usr/bin/env node
/**
 * ACES Lens Method Scorer & Validator
 *
 * Audits JSONL deliverables against schemas/lens-receipt.schema.json, checks JSON
 * Pointer / stanza-ID resolution, enforces METHOD.md verdict-grounding rules,
 * measures Receipt Completeness (Structural Coverage), and scores candidate human
 * or LLM-judge predictions on Verdict Accuracy, Verdict-Only Pair Accuracy,
 * Cue-Verified Decisive Detail Accuracy (DDA), and 95% Wilson confidence intervals.
 *
 * Usage:
 *   node scripts/score.mjs                               # audit all samples/*.jsonl
 *   node scripts/score.mjs samples/vlm-*.jsonl           # audit specific file(s)
 *   node scripts/score.mjs --strict                      # exit 1 on any error
 *   node scripts/score.mjs --json                        # emit JSON summary
 *   node scripts/score.mjs --gold g.jsonl --pred p.jsonl # score predictions vs gold
 */

import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_SCHEMA_PATH = path.join(REPO_ROOT, 'schemas', 'lens-receipt.schema.json');

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'because', 'but', 'by', 'for', 'from',
  'has', 'have', 'in', 'into', 'is', 'it', 'its', 'more', 'not', 'of', 'on', 'or',
  'overall', 'seems', 'should', 'that', 'the', 'their', 'them', 'then', 'there',
  'these', 'they', 'this', 'to', 'was', 'well', 'were', 'when', 'where', 'which',
  'while', 'who', 'with', 'without', 'would', 'model', 'output', 'response',
  'summary', 'formatted', 'fluent', 'looks', 'good', 'bad',
]);

export function loadSchema(schemaPath = DEFAULT_SCHEMA_PATH) {
  return JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
}

export { resolveJsonPointer, resolveRef, formatClaimKey, extractReceipts } from './receipt.mjs';
import { checkBatch, extractReceipts, formatClaimKey, resolveRef, validateReceiptEntry as validate } from './receipt.mjs';
import { checkReasoning } from './reasoning.mjs';
export function validateReceiptEntry(entry, schema = loadSchema()) {
  return validate(entry, schema);
}

function tokenizeContent(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9₱$%.\-_\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok));
}

export function evaluateCueMatch(predDetail, goldReceipt) {
  const detail = String(predDetail || '').trim();
  if (detail.length < 12) {
    return { ok: false, mode: 'min_length', matched: [], missing: ['length >= 12'] };
  }
  const lower = detail.toLowerCase();

  if (Array.isArray(goldReceipt?.required_cues) && goldReceipt.required_cues.length > 0) {
    const matched = [];
    const missing = [];
    for (const req of goldReceipt.required_cues) {
      const aliases = Array.isArray(req) ? req : [req];
      const hit = aliases.find((alias) => lower.includes(String(alias).toLowerCase()));
      if (hit) matched.push(hit);
      else missing.push(aliases.join(' | '));
    }
    return { ok: missing.length === 0, mode: 'required_cues', matched, missing };
  }

  const goldTokens = new Set(tokenizeContent(goldReceipt?.decisive_detail || ''));
  const predTokens = new Set(tokenizeContent(detail));
  const overlap = [...goldTokens].filter((t) => predTokens.has(t));
  const minNeeded = Math.min(goldTokens.size, Math.max(2, Math.ceil(goldTokens.size * 0.35)));
  return {
    ok: overlap.length >= minNeeded,
    mode: 'content_overlap',
    matched: overlap,
    missing: overlap.length >= minNeeded ? [] : [`needed >=${minNeeded} gold content tokens, got ${overlap.length}`],
  };
}

export function wilsonInterval(successes, total, z = 1.959963984540054) {
  if (!total) return null;
  const p = successes / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  return {
    low: Number(Math.max(0, center - margin).toFixed(4)),
    high: Number(Math.min(1, center + margin).toFixed(4)),
  };
}

export function loadJsonl(filePath) {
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

export function auditFiles(filePaths, schema = loadSchema()) {
  const fileReports = [];
  const allValidated = [];
  const allErrors = [];
  const totalStatusCounts = { observed: 0, supplied: 0, inferred: 0, unverified: 0 };
  const verdictCounts = { supported: 0, partially_supported: 0, unsupported: 0, insufficient_evidence: 0 };
  const pairsById = new Map();

  for (const filePath of filePaths) {
    const relPath = path.relative(REPO_ROOT, filePath);
    const rows = loadJsonl(filePath);
    const fileEntries = [];
    allErrors.push(...checkBatch(rows.map(row => row.data), schema));
    for (const row of rows) {
      const extracted = extractReceipts(row.data, relPath, row.lineNumber);
      for (const item of extracted) {
        const result = validateReceiptEntry(item, schema);
        fileEntries.push(result);
        allValidated.push(result);

        for (const key of Object.keys(totalStatusCounts)) {
          totalStatusCounts[key] += result.statusCounts[key];
        }
        if (Object.prototype.hasOwnProperty.call(verdictCounts, result.receipt?.verdict)) {
          verdictCounts[result.receipt.verdict] += 1;
        }
        if (result.receipt?.pair_id) {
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
    const adjudicated = fileEntries.filter((e) => e.receipt?.adjudication !== null).length;
    const completeness = total ? Number((covered / total).toFixed(4)) : 0;

    fileReports.push({
      file: relPath,
      receipts: total,
      schema_valid: valid,
      pointers_resolved: resolved,
      receipt_completeness: completeness,
      receipt_coverage: completeness,
      receipt_completeness_count: `${covered}/${total}`,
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
    if (items.length !== 2) pairErrors.push(`Pair ${pairId}: expected exactly two members`);
    if (anchor && contrast && anchor.receipt.lens !== contrast.receipt.lens)
      pairErrors.push(`Pair ${pairId}: mixed lenses`);
    if (items.some(i => !i.schemaValid)) pairErrors.push(`Pair ${pairId}: schema invalid`);
    if (!anchor) pairErrors.push(`Pair ${pairId}: missing anchor item`);
    if (!contrast) pairErrors.push(`Pair ${pairId}: missing contrast item`);
    if (anchor && contrast && anchor.schemaValid && contrast.schemaValid) {
      if (items.some(i => !i.covered)) pairErrors.push(`Pair ${pairId}: receipt does not qualify for scoring`);
      if (anchor.receipt.verdict === contrast.receipt.verdict) {
        pairErrors.push(`Pair ${pairId}: anchor and contrast share the same verdict "${anchor.receipt.verdict}"`);
      }
      if (!anchor.schemaValid || !contrast.schemaValid) {
        pairErrors.push(`Pair ${pairId}: one or both receipts failed schema validation`);
      }
      if (!anchor.covered || !contrast.covered) {
        pairErrors.push(`Pair ${pairId}: one or both receipts lack sole observed/supplied Receipt Completeness`);
      }
      const anchorCues = evaluateCueMatch(anchor.receipt.decisive_detail, anchor.receipt);
      const contrastCues = evaluateCueMatch(contrast.receipt.decisive_detail, contrast.receipt);
      if (!anchorCues.ok) pairErrors.push(`Pair ${pairId} anchor fails self-cue check: ${anchorCues.missing.join(', ')}`);
      if (!contrastCues.ok) pairErrors.push(`Pair ${pairId} contrast fails self-cue check: ${contrastCues.missing.join(', ')}`);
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
  const overallCompleteness = totalReceipts ? Number((totalCovered / totalReceipts).toFixed(4)) : 0;

  return {
    mode: 'audit',
    summary: {
      files: filePaths.length,
      total_receipts: totalReceipts,
      schema_valid_rate: totalReceipts ? Number((totalValid / totalReceipts).toFixed(4)) : 0,
      pointer_resolution_rate: totalReceipts ? Number((totalResolved / totalReceipts).toFixed(4)) : 0,
      receipt_completeness: overallCompleteness,
      receipt_coverage: overallCompleteness,
      receipt_completeness_count: `${totalCovered}/${totalReceipts}`,
      receipt_coverage_count: `${totalCovered}/${totalReceipts}`,
      decisive_detail_pairs_valid: `${validPairs}/${pairReports.length}`,
      verdict_counts: verdictCounts,
      evidence_status_counts: totalStatusCounts,
    },
    files: fileReports,
    pairs: pairReports,
    errors: allErrors,
  };
}

export function scorePredictions(goldPath, predPath, schema = loadSchema(), reviews = []) {
  const goldRows = loadJsonl(goldPath);
  const predRows = loadJsonl(predPath);
  const errors = checkBatch(goldRows.map(row => row.data), schema);

  if (errors.length) throw new Error('Invalid reference batch: ' + errors.join(' | '));
  const goldMap = new Map();
  const goldPairs = new Map();
  for (const row of goldRows) {
    for (const entry of extractReceipts(row.data, goldPath, row.lineNumber)) {
      const key = `${entry.recordId}::${formatClaimKey(entry.receipt?.claim_ref)}`;
      if (goldMap.has(key)) throw new Error('Duplicate gold key ' + key);

      goldMap.set(key, entry);
      if (entry.receipt?.pair_id) {
        if (!goldPairs.has(entry.receipt.pair_id)) goldPairs.set(entry.receipt.pair_id, []);
        goldPairs.get(entry.receipt.pair_id).push({ key, entry });
      }
    }
  }

  const predMap = new Map();
  for (const row of predRows) {
    for (const entry of extractReceipts(row.data, predPath, row.lineNumber)) {
      const validated = validateReceiptEntry(entry, schema);
      errors.push(...validated.errors);
      const key = `${entry.recordId}::${formatClaimKey(entry.receipt?.claim_ref)}`;
      if (predMap.has(key)) throw new Error('Duplicate prediction ' + key);
      if (!goldMap.has(key)) errors.push('Unexpected prediction ' + key);
      predMap.set(key, { ...validated, record: entry.record });
    }
  }

  const decisions = new Map();
  const approved = new Set();
  for (const review of reviews) {
    const gold = goldMap.get(review.key);
    const pred = predMap.get(review.key);
    if (!gold || !pred || approved.has(review.key) || !review.reviewer?.trim()
        || review.reference !== gold.receipt.decisive_detail
        || review.detail !== pred.receipt.decisive_detail || review.approved !== true) {
      throw new Error('Invalid, stale or duplicate review for ' + review.key);
    }
    approved.add(review.key);
  }
  let verdictMatches = 0;
  let coveredPreds = 0;
  const totalGold = goldMap.size;

  for (const [key, goldEntry] of goldMap.entries()) {
    const pred = predMap.get(key);
    if (!pred) {
      errors.push(`Missing prediction for gold item ${key}`);
      continue;
    }
    if (!pred.schemaValid || !goldEntry.receipt) continue;
    if (pred.receipt.verdict === goldEntry.receipt.verdict) verdictMatches += 1;
    const cue = evaluateCueMatch(pred.receipt.decisive_detail, goldEntry.receipt);
    const status = checkReasoning(goldEntry, pred.receipt, cue.ok, approved.has(key));
    decisions.set(key, { key, status, requested_action: goldEntry.record.reference_intent,
      reply_action: goldEntry.record.detected_intent, required_cues: goldEntry.receipt.required_cues,
      cue_ok: cue.ok, detail: pred.receipt.decisive_detail, reference: goldEntry.receipt.decisive_detail });
    if (pred.covered) coveredPreds += 1;
  }

  let verdictOnlyPairPasses = 0;
  let ddaPasses = 0;
  let legacyPasses = 0;
  const pairResults = [];
  for (const [pairId, members] of goldPairs.entries()) {
    let verdictsOk = members.length === 2;
    const roles = new Set(members.map(m => m.entry.receipt.pair_role));
    let detailOk = members.length === 2 && roles.has('anchor') && roles.has('contrast')
      && members[0].entry.receipt.verdict !== members[1].entry.receipt.verdict;
    if (!detailOk) errors.push('Invalid gold pair ' + pairId);
    let legacyOk = detailOk;
    const memberDetails = [];
    for (const { key, entry: goldEntry } of members) {
      const pred = predMap.get(key);
      if (!pred || !decisions.has(key)) {
        legacyOk = false;
        verdictsOk = false;
        detailOk = false;
        memberDetails.push({ key, error: 'missing_prediction' });
        continue;
      }
      if (pred.receipt.verdict !== goldEntry.receipt.verdict) verdictsOk = false;
      const goldRefs = new Set(goldEntry.receipt.evidence_refs || []);
      const predRefs = pred.receipt.evidence_refs || [];
      const refOverlap = predRefs.some((r) => goldRefs.has(r));
      const sourceMatches = [...[goldEntry.receipt.claim_ref].flat(), ...predRefs].every(ref => {
        const source = resolveRef(goldEntry.record, ref);
        return source.ok && isDeepStrictEqual(source.value, resolveRef(pred.record, ref).value);
      });
      const cueCheck = evaluateCueMatch(pred.receipt.decisive_detail, goldEntry.receipt);
      if (!pred.allRefsResolved || !refOverlap || !cueCheck.ok) legacyOk = false;
      const reasoning = decisions.get(key).status;
      if (!sourceMatches || !pred.covered || !refOverlap || pred.errors.length || reasoning === 'review' ||
          reasoning === 'contradiction' || pred.receipt.lens !== goldEntry.receipt.lens) detailOk = false;
      memberDetails.push({
        key,
        reasoning,
        source_matches: sourceMatches,
        ref_overlap: refOverlap,
        cue_mode: cueCheck.mode,
        cue_ok: cueCheck.ok,
        missing_cues: cueCheck.missing,
      });
    }
    if (verdictsOk && legacyOk) legacyPasses += 1;
    if (verdictsOk) verdictOnlyPairPasses += 1;
    const passed = verdictsOk && detailOk;
    if (passed) ddaPasses += 1;
    pairResults.push({
      pair_id: pairId,
      verdicts_ok: verdictsOk,
      detail_ok: detailOk,
      passed,
      members: memberDetails,
    });
  }

  const totalPairs = goldPairs.size;
  const verdictAcc = totalGold ? Number((verdictMatches / totalGold).toFixed(4)) : 0;
  const completeness = totalGold ? Number((coveredPreds / totalGold).toFixed(4)) : 0;
  const verdictPairAcc = totalPairs ? Number((verdictOnlyPairPasses / totalPairs).toFixed(4)) : 0;
  const dda = totalPairs ? Number((ddaPasses / totalPairs).toFixed(4)) : 0;

  return {
    mode: 'benchmark',
    reasoning: [...decisions.values()],
    gold: goldPath,
    pred: predPath,
    summary: {
      total_gold_receipts: totalGold,
      scoring_version: '1.3.0',
      cue_only_dda_v1_2: totalPairs ? Number((legacyPasses / totalPairs).toFixed(4)) : 0,
      review_required: [...decisions.values()].filter(d => d.status === 'review').length,
      contradictions: [...decisions.values()].filter(d => d.status === 'contradiction').length,
      reviewer_confirmed: [...decisions.values()].filter(d => d.status === 'reviewer_approved').length,
      verdict_accuracy: verdictAcc,
      verdict_accuracy_ci95: wilsonInterval(verdictMatches, totalGold),
      receipt_completeness: completeness,
      receipt_coverage: completeness,
      verdict_only_pair_accuracy: verdictPairAcc,
      verdict_pair_count: `${verdictOnlyPairPasses}/${totalPairs}`,
      decisive_detail_accuracy: dda,
      decisive_detail_accuracy_ci95: wilsonInterval(ddaPasses, totalPairs),
      dda_count: `${ddaPasses}/${totalPairs}`,
      small_sample_pilot: totalPairs < 30,
    },
    pairs: pairResults,
    errors,
  };
}

function formatPct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatCi(ci) {
  if (!ci) return '';
  return ` [95% Wilson CI: ${formatPct(ci.low)}–${formatPct(ci.high)}]`;
}

function printHumanReport(report) {
  if (report.mode === 'benchmark') {
    const s = report.summary;
    console.log('\nACES Lens Method — Evaluation Report');
    console.log('====================================');
    console.log(`Gold: ${report.gold}`);
    console.log(`Pred: ${report.pred}`);
    console.log(`Verdict Accuracy:             ${formatPct(s.verdict_accuracy)}${formatCi(s.verdict_accuracy_ci95)}`);
    console.log(`Receipt Completeness (Struct): ${formatPct(s.receipt_completeness)}`);
    console.log(`Verdict-Only Pair Accuracy:   ${formatPct(s.verdict_only_pair_accuracy)} (${s.verdict_pair_count})`);
    console.log(`Legacy cue DDA (1.2): ${formatPct(s.cue_only_dda_v1_2)}`);
    console.log(`Review required: ${s.review_required} | Contradictions: ${s.contradictions} | Reviewer-confirmed: ${s.reviewer_confirmed}`);
    console.log(`Guarded DDA (1.3):             ${formatPct(s.decisive_detail_accuracy)} (${s.dda_count})${formatCi(s.decisive_detail_accuracy_ci95)}`);
    if (s.small_sample_pilot) {
      console.log('Note: N < 30 pairs — treat as an illustrative calibration check rather than a statistical benchmark.');
    }
    if (report.errors.length > 0) {
      console.error('\nValidation Errors:');
      for (const err of report.errors) console.error(`  ! ${err}`);
    }
    return;
  }

  console.log('\nACES Lens Method — Sample Audit Report');
  console.log('======================================');
  for (const f of report.files) {
    const note = f.awaiting_verification > 0 ? ` (${f.awaiting_verification} with unverified/partial media checks)` : '';
    const adj = f.adjudicated > 0 ? ` [${f.adjudicated} adjudicated]` : '';
    console.log(
      `- ${f.file}: ${f.receipts} receipts | schema ${f.schema_valid}/${f.receipts} | pointers ${f.pointers_resolved}/${f.receipts} | completeness ${f.receipt_completeness_count}${note}${adj}`
    );
  }

  console.log('\nDecisive Detail Pairs:');
  for (const p of report.pairs) {
    const status = p.valid ? 'PASS' : 'FAIL';
    console.log(`- [${status}] ${p.pair_id} (${p.lens}): ${p.anchor_verdict} vs ${p.contrast_verdict}`);
  }

  const s = report.summary;
  console.log('\nOverall:');
  console.log(`- Total Lens Receipts:               ${s.total_receipts}`);
  console.log(`- Schema Valid Rate:                 ${formatPct(s.schema_valid_rate)}`);
  console.log(`- Pointer Resolution Rate:           ${formatPct(s.pointer_resolution_rate)}`);
  console.log(`- Receipt Completeness (Structural): ${formatPct(s.receipt_completeness)} (${s.receipt_completeness_count})`);
  console.log(`- Decisive Detail Pairs:             ${s.decisive_detail_pairs_valid} valid`);
  console.log(
    `- Verdicts:                          supported=${s.verdict_counts.supported}, partially_supported=${s.verdict_counts.partially_supported}, unsupported=${s.verdict_counts.unsupported}, insufficient_evidence=${s.verdict_counts.insufficient_evidence}`
  );
  console.log(
    `- Evidence Status refs:              observed=${s.evidence_status_counts.observed}, supplied=${s.evidence_status_counts.supplied}, inferred=${s.evidence_status_counts.inferred}, unverified=${s.evidence_status_counts.unverified}`
  );

  if (report.errors.length > 0) {
    console.error('\nValidation Errors:');
    for (const err of report.errors) console.error(`  ! ${err}`);
  }
}

export function main(argv = process.argv.slice(2)) {
  let strict = false;
  let asJson = false;
  let goldPath = null;
  let predPath = null;
  let reviews = [];
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--strict') strict = true;
    else if (arg === '--json') asJson = true;
    else if (arg === '--gold') {
      goldPath = argv[++i];
    } else if (arg === '--pred') {
      predPath = argv[++i];
    } else if (!arg.startsWith('--')) {
      positional.push(arg);
    }
  }

  let report;
  if (goldPath && predPath) {
    report = scorePredictions(path.resolve(goldPath), path.resolve(predPath), loadSchema(), reviews);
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
