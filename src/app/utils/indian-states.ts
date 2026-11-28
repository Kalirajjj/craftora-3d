/** States and union territories offered in address forms (checkout and My Account). */
export const INDIAN_STATES: string[] = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal'
];

/** Short names and old spellings → key of the official name. Keep in sync with StateNames.java. */
const ALIASES: Record<string, string> = {
  tn: 'tamilnadu', tamizhnadu: 'tamilnadu', tamilnad: 'tamilnadu',
  py: 'puducherry', pondicherry: 'puducherry', pondy: 'puducherry', puduchery: 'puducherry', puducheri: 'puducherry',
  ka: 'karnataka', kl: 'kerala', ap: 'andhrapradesh', ts: 'telangana', tg: 'telangana', mh: 'maharashtra',
  dl: 'delhi', newdelhi: 'delhi', nctofdelhi: 'delhi', orissa: 'odisha'
};

/** Comparison key: "Tamil Nadu", "tamilnadu", "TN", "T.N." → "tamilnadu". */
export function stateKey(name: string | null | undefined): string {
  const k = (name || '').toLowerCase().replace(/[^a-z]/g, '');
  return ALIASES[k] || k;
}

/** Keys of a comma separated list such as "Tamil Nadu, Puducherry". */
export function stateKeys(list: string | null | undefined): Set<string> {
  return new Set((list || '').split(/[,;\n]/).map(stateKey).filter(Boolean));
}

/** True when the state is in the list, whatever the spelling. Unknown or empty → false. */
export function isStateInList(state: string | null | undefined, list: string | null | undefined): boolean {
  const k = stateKey(state);
  return !!k && stateKeys(list).has(k);
}

/** Official spelling for a typed state ("tn" → "Tamil Nadu"), or the text as typed if unknown. */
export function canonicalState(name: string | null | undefined): string {
  const k = stateKey(name);
  return INDIAN_STATES.find(s => stateKey(s) === k) || (name || '').trim();
}

/** "Tamil Nadu and Puducherry" from "Tamil Nadu, Puducherry". */
export function readableStateList(list: string | null | undefined): string {
  const parts = (list || '').split(/[,;\n]/).map(s => canonicalState(s)).filter(Boolean);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}
