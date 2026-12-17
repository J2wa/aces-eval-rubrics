// Gold controls the intent and accepted examples. Never trust flags supplied by a prediction.
export function checkReasoning(gold, prediction, cueOk, approved = false) {
  const { record, receipt } = gold;
  const detail = prediction?.decisive_detail;
  if (typeof detail !== 'string' || !detail.trim()) return 'review';
  const normalize = s => s.trim().normalize('NFC').replace(/\s+/gu, ' ').toLowerCase();
  const text = normalize(detail);
  const intent = record.reference_intent;
  const actual = record.detected_intent;
  if (intent === 'hold_order_and_check_hub_status' && actual === 'cancel_parcel') {
    // Distinguish the customer's instruction (possibly quoted) from the agent's action.
    const agent = text.replace(/["“‘][^"”’]+["”’]/gu, ' ');
    if (/\b(?:reply|model|agent|response|assistant|it)\b[^.!?]{0,65}\b(?:did not|does not|didn't|doesn't|never|won't|will not) (?:cancel|void)\b/u.test(agent)
      || /\b(?:hindi|di) (?:niya |nito |ng agent )?(?:kinansela|kinancel|na-cancel)\b/u.test(agent)) return 'contradiction';
  }
  if (approved) return 'reviewer_approved';
  if (typeof receipt.decisive_detail === 'string' && text === normalize(receipt.decisive_detail)) return 'reference';
  if (intent && actual) {
    // Only unambiguous equivalents. Unknown rewordings go to a reviewer even on a cue hit.
    const cancellation = /^(?:the )?(?:agent|assistant|model|reply) (?:voided|cancelled|canceled) (?:the |my )?(?:parcel|order|shipment) (?:although|even though|despite the fact that) (?:the )?(?:customer|user) (?:asked|wanted) (?:to keep it active|to keep it open|it kept active) (?:pending|until|during) (?:a |the )?(?:hub|status|delivery) check[.!]?$/u;
    const filipino = /^(?:kinansela|kinancel|na-cancel) (?:ng agent|ng assistant|niya) ang (?:parcel|order) kahit (?:pinapahintay muna|pinahold muna) ng (?:customer|user) habang (?:chinecheck|sinusuri) ang hub[.!]?$/u;
    if (intent === 'hold_order_and_check_hub_status' && actual === 'cancel_parcel' &&
        (cancellation.test(text) || filipino.test(text))) return 'equivalent';
    return 'review';
  }
  return cueOk ? 'cue_only' : 'review';
}
