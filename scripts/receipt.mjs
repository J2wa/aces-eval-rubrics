import { checkReasoning } from './reasoning.mjs';

// Portable ACES Lens validator. Pass the pinned JSON schema explicitly.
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
      if (!/^(0|[1-9]\d*)$/.test(part)) return { ok: false };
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
  if (!record || typeof record !== 'object') return [];
  const recordId = record.task_id || record.track_id || record.id || `${fileLabel}:${lineNumber}`;
  const extracted = [];

  if ('lens_receipt' in record) {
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

export function validateReceiptEntry(entry, schema) {
  const { receipt, record, recordId, sourcePath } = entry;
  const label = `${recordId}${sourcePath}`;
  const errors = validateAgainstSchema(receipt, schema, label);
  const schemaValid = errors.length === 0;
  let allRefsResolved = true;

  // Resolve claim_ref (string or array of strings)
  const claimRefs = Array.isArray(receipt?.claim_ref)
    ? receipt.claim_ref
    : typeof receipt?.claim_ref === 'string'
      ? [receipt.claim_ref]
      : [];

  for (const cr of claimRefs) {
    if (typeof cr === 'string' && cr.trim() !== '' && !resolveRef(record, cr).ok) {
      allRefsResolved = false;
      errors.push(`${label}: unresolved claim_ref "${cr}"`);
    }
  }

  // Non-supported verdicts require non-empty gap
  if (receipt?.verdict && receipt.verdict !== 'supported' && (typeof receipt.gap !== 'string' || receipt.gap.trim() === '')) {
    errors.push(`${label}: non-supported verdict "${receipt.verdict}" requires a non-empty gap`);
  }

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

  const hasEvidence = Array.isArray(receipt?.evidence_refs) && receipt.evidence_refs.length > 0;
  // Matches METHOD.md verbatim: solely observed or supplied evidence (zero unverified and zero inferred)
  const covered = errors.length === 0 && allRefsResolved && hasEvidence && !hasUnverified && !hasInferred;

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

// Workbench and the CLI use this preflight before accepting a Lens batch.
// Leave ordinary datasets alone. Do not infer a missing half of a comparison.
export function checkBatch(records, schema) {
  const errors = [];
  const seen = new Set();
  const pairs = new Map();
  records.forEach((record, i) => {
    if (!record || typeof record !== 'object') return;
    if ('listener_search_reviews' in record && !Array.isArray(record.listener_search_reviews)) {
      errors.push(`Record ${i + 1}: listener_search_reviews must be an array`);
    }
    const entries = extractReceipts(record, 'record', i + 1);
    if (!entries.length) return;
    const id = record.task_id || record.track_id || record.id;
    if (typeof id !== 'string' || !id.trim()) errors.push(`Record ${i + 1}: provide a task_id, track_id or id`);
    if (seen.has(id)) errors.push(`Record ${i + 1}: duplicate ID ${id}`);
    seen.add(id);
    const claims = new Set();
    for (const entry of entries) {
      const result = validateReceiptEntry(entry, schema);
      errors.push(...result.errors);
      if (!result.schemaValid) continue;
      if (checkReasoning(entry, entry.receipt, true) === 'contradiction') {
        errors.push(`${id}: explanation contradicts the annotated action. Request language QA.`);
      }
      const r = entry.receipt;
      const claim = formatClaimKey(r.claim_ref);
      if (claims.has(claim)) errors.push(`${id}: duplicate claim ${claim}`);
      claims.add(claim);
      if (!r.pair_id && !r.pair_role) continue;
      if (!r.pair_id?.trim() || !['anchor', 'contrast'].includes(r.pair_role)) {
        errors.push(`${id}: pair_id and pair_role must be set together`);
        continue;
      }
      if (!pairs.has(r.pair_id)) pairs.set(r.pair_id, []);
      pairs.get(r.pair_id).push(result);
    }
  });
  for (const [id, members] of pairs) {
    if (members.length !== 2 || new Set(members.map(m => m.receipt.pair_role)).size !== 2 ||
        members[0].receipt.lens !== members[1].receipt.lens ||
        members[0].receipt.verdict === members[1].receipt.verdict || !members.every(m => m.covered)) {
      errors.push(`Pair ${id}: require one grounded anchor and one grounded contrast with different verdicts under the same Lens`);
    }
  }
  return errors;
}
