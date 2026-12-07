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

export function resolveJsonPointer(doc, pointer) {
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

export function resolveRef(record, ref) {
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

export function formatClaimKey(claimRef) {
  if (Array.isArray(claimRef)) return JSON.stringify(claimRef);
  return String(claimRef ?? '');
}

export function extractReceipts(record, fileLabel, lineNumber) {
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
        receipt: review,
        sourcePath: `/listener_search_reviews/${idx}`,
      });
    });
  }

  return extracted;
}

function validateAgainstSchema(receipt, schema, label) {
  const errors = [];
  if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) {
    return [`${label}: receipt must be an object`];
  }

  const required = schema.required || [];
  const props = schema.properties || {};
  const allowedKeys = new Set(Object.keys(props));

  for (const reqKey of required) {
    if (!Object.prototype.hasOwnProperty.call(receipt, reqKey)) {
      errors.push(`${label}: missing required schema property "${reqKey}"`);
    }
  }

  if (schema.additionalProperties === false) {
    for (const key of Object.keys(receipt)) {
      if (!allowedKeys.has(key)) {
        errors.push(`${label}: unexpected property "${key}" (additionalProperties: false)`);
      }
    }
  }

  const validLenses = new Set(props.lens?.enum || []);
  const validVerdicts = new Set(props.verdict?.enum || []);
  const validStatuses = new Set(props.evidence_status?.additionalProperties?.enum || []);
  const validPairRoles = new Set(props.pair_role?.enum || [null, 'anchor', 'contrast']);

  if (!validLenses.has(receipt.lens)) {
    errors.push(`${label}: invalid lens "${receipt.lens}"`);
  }

  if (typeof receipt.claim_ref === 'string') {
    if (receipt.claim_ref.trim() === '') {
      errors.push(`${label}: claim_ref must be a non-empty string`);
    }
  } else if (Array.isArray(receipt.claim_ref)) {
    if (receipt.claim_ref.length === 0) {
      errors.push(`${label}: claim_ref array must not be empty`);
    } else {
      receipt.claim_ref.forEach((item, idx) => {
        if (typeof item !== 'string' || item.trim() === '') {
          errors.push(`${label}: claim_ref[${idx}] must be a non-empty string`);
        }
      });
    }
  } else {
    errors.push(`${label}: claim_ref must be a non-empty string or array of strings`);
  }

  if (!validVerdicts.has(receipt.verdict)) {
    errors.push(`${label}: invalid verdict "${receipt.verdict}"`);
  }

  if (!Array.isArray(receipt.evidence_refs)) {
    errors.push(`${label}: evidence_refs must be an array`);
  } else {
    receipt.evidence_refs.forEach((ref, idx) => {
      if (typeof ref !== 'string' || ref.trim() === '') {
        errors.push(`${label}: evidence_refs[${idx}] must be a non-empty string`);
      }
    });
  }

  if (!receipt.evidence_status || typeof receipt.evidence_status !== 'object' || Array.isArray(receipt.evidence_status)) {
    errors.push(`${label}: evidence_status must be an object`);
  } else {
    for (const [k, v] of Object.entries(receipt.evidence_status)) {
      if (!validStatuses.has(v)) {
        errors.push(`${label}: invalid evidence_status "${v}" for "${k}"`);
      }
    }
  }

  if (typeof receipt.decisive_detail !== 'string' || receipt.decisive_detail.trim() === '') {
    errors.push(`${label}: decisive_detail must be a non-empty string`);
  }

  if (receipt.gap !== null && typeof receipt.gap !== 'string') {
    errors.push(`${label}: gap must be string or null`);
  }

  if (Object.prototype.hasOwnProperty.call(receipt, 'required_cues') && receipt.required_cues !== null) {
    if (!Array.isArray(receipt.required_cues)) {
      errors.push(`${label}: required_cues must be an array or null`);
    } else {
      receipt.required_cues.forEach((cue, idx) => {
        if (typeof cue === 'string') {
          if (cue.trim() === '') errors.push(`${label}: required_cues[${idx}] must be non-empty`);
        } else if (Array.isArray(cue) && cue.length > 0) {
          cue.forEach((alias, aIdx) => {
            if (typeof alias !== 'string' || alias.trim() === '') {
              errors.push(`${label}: required_cues[${idx}][${aIdx}] must be non-empty string`);
            }
          });
        } else {
          errors.push(`${label}: required_cues[${idx}] must be a non-empty string or array of strings`);
        }
      });
    }
  }

  for (const strOrNull of ['evidence_note', 'source_digest', 'source_version', 'pair_id']) {
    if (
      Object.prototype.hasOwnProperty.call(receipt, strOrNull) &&
      receipt[strOrNull] !== null &&
      typeof receipt[strOrNull] !== 'string'
    ) {
      errors.push(`${label}: ${strOrNull} must be string or null`);
    }
  }

  if (Object.prototype.hasOwnProperty.call(receipt, 'span_anchors') && receipt.span_anchors !== null) {
    if (!Array.isArray(receipt.span_anchors)) {
      errors.push(`${label}: span_anchors must be an array or null`);
    } else {
      receipt.span_anchors.forEach((anchor, idx) => {
        if (!anchor || typeof anchor !== 'object' || Array.isArray(anchor) || typeof anchor.ref !== 'string' || anchor.ref.trim() === '') {
          errors.push(`${label}: span_anchors[${idx}] must be an object with non-empty "ref"`);
        }
      });
    }
  }

  if (Object.prototype.hasOwnProperty.call(receipt, 'pair_role') && !validPairRoles.has(receipt.pair_role)) {
    errors.push(`${label}: invalid pair_role "${receipt.pair_role}"`);
  }

  if (receipt.adjudication !== null && receipt.adjudication !== undefined) {
    const adj = receipt.adjudication;
    const adjSchema = props.adjudication || {};
    const adjProps = adjSchema.properties || {};
    const validCauses = new Set(adjProps.root_cause?.enum || []);
    if (typeof adj !== 'object' || Array.isArray(adj)) {
      errors.push(`${label}: adjudication must be object or null`);
    } else {
      for (const reqAdj of adjSchema.required || []) {
        if (!Object.prototype.hasOwnProperty.call(adj, reqAdj)) {
          errors.push(`${label}: adjudication missing required property "${reqAdj}"`);
        }
      }
      if (adjSchema.additionalProperties === false) {
        const adjAllowed = new Set(Object.keys(adjProps));
        for (const k of Object.keys(adj)) {
          if (!adjAllowed.has(k)) {
            errors.push(`${label}: unexpected adjudication property "${k}"`);
          }
        }
      }
      if (!validCauses.has(adj.root_cause)) {
        errors.push(`${label}: invalid adjudication.root_cause "${adj.root_cause}"`);
      }
      if (typeof adj.rubric_version !== 'string' || adj.rubric_version.trim() === '') {
        errors.push(`${label}: missing adjudication.rubric_version`);
      }
      if (typeof adj.guideline_change_required !== 'boolean') {
        errors.push(`${label}: adjudication.guideline_change_required must be boolean`);
      }
      if (adj.root_cause === 'rubric_gap' && adj.guideline_change_required !== true) {
        errors.push(`${label}: adjudication.root_cause "rubric_gap" requires guideline_change_required: true per Rubric 04`);
      }
      if (typeof adj.resolution_note !== 'string' || adj.resolution_note.trim() === '') {
        errors.push(`${label}: missing adjudication.resolution_note`);
      }
    }
  }

  return errors;
}

export function validateReceiptEntry(entry, schema = loadSchema()) {
  const { receipt, record, recordId, sourcePath } = entry;
  const label = `${recordId}${sourcePath}`;
  const errors = validateAgainstSchema(receipt, schema, label);

  // Resolve claim_ref (string or array of strings)
  const claimRefs = Array.isArray(receipt?.claim_ref)
    ? receipt.claim_ref
    : typeof receipt?.claim_ref === 'string'
      ? [receipt.claim_ref]
      : [];

  for (const cr of claimRefs) {
    if (typeof cr === 'string' && cr.trim() !== '' && !resolveRef(record, cr).ok) {
      errors.push(`${label}: unresolved claim_ref "${cr}"`);
    }
  }

  // Non-supported verdicts require non-empty gap
  if (receipt?.verdict && receipt.verdict !== 'supported' && (!receipt.gap || receipt.gap.trim() === '')) {
    errors.push(`${label}: non-supported verdict "${receipt.verdict}" requires a non-empty gap`);
  }

  let allRefsResolved = true;
  let hasUnverified = false;
  let hasInferred = false;
  const statusCounts = { observed: 0, supplied: 0, inferred: 0, unverified: 0 };

  if (Array.isArray(receipt?.evidence_refs)) {
    for (const ref of receipt.evidence_refs) {
      if (!resolveRef(record, ref).ok) {
        allRefsResolved = false;
        errors.push(`${label}: unresolved evidence_ref "${ref}"`);
      }
      const st = receipt.evidence_status ? receipt.evidence_status[ref] : undefined;
      if (!st || !Object.prototype.hasOwnProperty.call(statusCounts, st)) {
        errors.push(`${label}: missing or invalid evidence_status for "${ref}"`);
      } else {
        statusCounts[st] += 1;
        if (st === 'unverified') hasUnverified = true;
        if (st === 'inferred') hasInferred = true;
      }
    }
  } else {
    allRefsResolved = false;
  }

  // Enforce METHOD.md grounding rules
  const groundedCount = statusCounts.observed + statusCounts.supplied;
  if (receipt?.verdict === 'supported' && hasUnverified) {
    errors.push(`${label}: verdict "supported" cannot depend on unverified evidence_status refs (use partially_supported or insufficient_evidence)`);
  }
  if ((receipt?.verdict === 'supported' || receipt?.verdict === 'unsupported') && groundedCount === 0) {
    errors.push(`${label}: verdict "${receipt.verdict}" requires at least one grounded (observed or supplied) evidence_ref`);
  }

  const schemaValid = errors.length === 0;
  const hasEvidence = Array.isArray(receipt?.evidence_refs) && receipt.evidence_refs.length > 0;
  // Matches METHOD.md verbatim: solely observed or supplied evidence (zero unverified and zero inferred)
  const covered = schemaValid && allRefsResolved && hasEvidence && !hasUnverified && !hasInferred;

  return {
    label,
    recordId,
    receipt,
    schemaValid,
    allRefsResolved,
    covered,
    hasUnverified,
    hasInferred,
    statusCounts,
    errors,
  };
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
    for (const row of rows) {
      const extracted = extractReceipts(row.data, relPath, row.lineNumber);
      for (const item of extracted) {
        const result = validateReceiptEntry(item, schema);
        fileEntries.push(result);
        allValidated.push(result);
        allErrors.push(...result.errors);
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

export function scorePredictions(goldPath, predPath, schema = loadSchema()) {
  const goldRows = loadJsonl(goldPath);
  const predRows = loadJsonl(predPath);
  const errors = [];

  const goldMap = new Map();
  const goldPairs = new Map();
  for (const row of goldRows) {
    for (const entry of extractReceipts(row.data, goldPath, row.lineNumber)) {
      const key = `${entry.recordId}::${formatClaimKey(entry.receipt.claim_ref)}`;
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
      const validated = validateReceiptEntry(entry, schema);
      errors.push(...validated.errors);
      const key = `${entry.recordId}::${formatClaimKey(entry.receipt?.claim_ref)}`;
      predMap.set(key, validated);
    }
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
    if (pred.receipt.verdict === goldEntry.receipt.verdict) verdictMatches += 1;
    if (pred.covered) coveredPreds += 1;
  }

  let verdictOnlyPairPasses = 0;
  let ddaPasses = 0;
  const pairResults = [];
  for (const [pairId, members] of goldPairs.entries()) {
    let verdictsOk = members.length === 2;
    let detailOk = members.length === 2;
    const memberDetails = [];
    for (const { key, entry: goldEntry } of members) {
      const pred = predMap.get(key);
      if (!pred) {
        verdictsOk = false;
        detailOk = false;
        memberDetails.push({ key, error: 'missing_prediction' });
        continue;
      }
      if (pred.receipt.verdict !== goldEntry.receipt.verdict) verdictsOk = false;
      const goldRefs = new Set(goldEntry.receipt.evidence_refs || []);
      const predRefs = pred.receipt.evidence_refs || [];
      const refOverlap = predRefs.some((r) => goldRefs.has(r));
      const cueCheck = evaluateCueMatch(pred.receipt.decisive_detail, goldEntry.receipt);
      if (!pred.allRefsResolved || !refOverlap || !cueCheck.ok) {
        detailOk = false;
      }
      memberDetails.push({
        key,
        ref_overlap: refOverlap,
        cue_mode: cueCheck.mode,
        cue_ok: cueCheck.ok,
        missing_cues: cueCheck.missing,
      });
    }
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
    gold: goldPath,
    pred: predPath,
    summary: {
      total_gold_receipts: totalGold,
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
    console.log(`Cue-Verified DDA:             ${formatPct(s.decisive_detail_accuracy)} (${s.dda_count})${formatCi(s.decisive_detail_accuracy_ci95)}`);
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
