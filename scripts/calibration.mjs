// Portable, aggregate-only reporting. Never include prompts, identities or answer keys in a scorecard.
export function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return (sorted[mid] + sorted[(sorted.length - 1) >> 1]) / 2;
}

export function scorecard(cases) {
  const byDomain = new Map();
  for (const item of cases) {
    if (!byDomain.has(item.domain)) byDomain.set(item.domain, []);
    byDomain.get(item.domain).push(item);
  }
  return [...byDomain].map(([domain, rows]) => {
    const complete = rows.filter((row) => row.votes.length === 2);
    const pairs = new Map();
    const errors = new Map();
    const timings = { guided: [], baseline: [] };
    let disagreements = 0,
      corrections = 0,
      settled = 0,
      open = 0;
    for (const row of complete) {
      const [a, b] = row.votes;
      const disputed = a.verdict !== b.verdict || a.errorType !== b.errorType;
      if (disputed) disagreements++;
      if (!row.ruling) open++;
      else settled++;
      const reference = row.ruling || row.gold;
      for (const vote of row.votes) {
        if (
          vote.verdict !== reference.verdict ||
          vote.errorType !== reference.errorType
        ) {
          errors.set(
            reference.errorType,
            (errors.get(reference.errorType) || 0) + 1,
          );
          if (row.ruling) corrections++;
        }
        timings[vote.guided ? 'guided' : 'baseline'].push(vote.seconds);
      }
      if (row.pairId) pairs.set(row.pairId, (pairs.get(row.pairId) || 0) + 1);
    }
    const count = [...pairs.values()].filter((n) => n === 2).length;
    return {
      domain,
      assigned: rows.length,
      doubleRated: complete.length,
      pairs: count,
      illustrative: count < 30,
      disagreements,
      disagreementRate: complete.length
        ? disagreements / complete.length
        : null,
      awaitingLead: open,
      adjudicated: settled,
      corrections,
      errorsByReference: Object.fromEntries(errors),
      baselineMedianSec: median(timings.baseline),
      guidedMedianSec: median(timings.guided),
    };
  });
}

// Input is an analytics export with opaque visitor IDs. Never forward event payloads.
export function pilotMetrics(events) {
  const services = new Map();
  for (const event of events) {
    if (
      !event ||
      typeof event.service !== 'string' ||
      !event.service.trim() ||
      typeof event.visitor !== 'string' ||
      !event.visitor.trim()
    )
      continue;
    if (!services.has(event.service))
      services.set(event.service, {
        views: new Set(),
        requests: new Map(),
        compares: 0,
        evidence: 0,
      });
    const entry = services.get(event.service);
    if (event.event === 'lens_sample_open') entry.views.add(event.visitor);
    if (event.event === 'lens_compare') entry.compares++;
    if (event.event === 'lens_evidence_open') entry.evidence++;
    if (
      event.event === 'pilot_request_submitted' &&
      event.submission_id &&
      Number(event.volume) > 0
    )
      entry.requests.set(event.submission_id, event.visitor);
  }
  return [...services].map(
    ([service, { views, requests, compares, evidence }]) => {
      const qualified = [...requests.values()].filter((id) =>
        views.has(id),
      ).length;
      return {
        service,
        viewers: views.size,
        compares,
        evidence,
        qualified,
        requestsPerViewer: views.size ? qualified / views.size : null,
      };
    },
  );
}
