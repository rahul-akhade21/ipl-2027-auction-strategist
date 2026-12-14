// Filter helpers shared by Mode A and Mode B.

export const NAT_OPTIONS = [
  { v: '', label: 'Any nationality' },
  { v: 'Indian', label: 'Indian (any)' },
  { v: 'Indian:Capped', label: 'Indian – Capped' },
  { v: 'Indian:Uncapped', label: 'Indian – Uncapped' },
  { v: 'Overseas', label: 'Overseas' },
];

export const emptyFilter = () => ({
  role: '',
  battingOrder: '',
  bowlType: '',
  arm: '',
  phase: '',
  spinType: '',
  variety: '',
  nationality: '',
  capped: '',
});

/** Turn a stored filter into the engine's shape (strip blanks). */
export function toEngineFilter(f) {
  const out = {};
  for (const [k, v] of Object.entries(f)) if (v !== '' && v != null && v !== false) out[k] = v;
  return out;
}

export function describeFilter(f) {
  const parts = [];
  if (f.nationality === 'Overseas') parts.push('Overseas');
  else if (f.nationality === 'Indian') parts.push(f.capped ? `${f.capped} Indian` : 'Indian');
  if (f.bowlType === 'Pace') parts.push([f.arm, f.phase, 'Pace'].filter(Boolean).join(' '));
  if (f.bowlType === 'Spin') parts.push(f.variety || f.spinType || 'Spin');
  if (f.battingOrder) parts.push(f.battingOrder);
  parts.push(f.role || 'Any role');
  return parts.join(' · ');
}
