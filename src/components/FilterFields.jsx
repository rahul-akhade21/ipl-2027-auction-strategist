import { ROLES, BAT_ORDERS } from '../lib/engine';
import { NAT_OPTIONS } from '../lib/filters';

function Select({ label, value, onChange, options, disabled }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="field mt-1" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.v} value={o.v}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

const opts = (arr, anyLabel) => [{ v: '', label: anyLabel }, ...arr.map((a) => ({ v: a, label: a }))];

export default function FilterFields({ f, set, compact = false }) {
  const up = (patch) => set({ ...f, ...patch });
  const natValue = f.nationality === 'Indian' && f.capped ? `Indian:${f.capped}` : f.nationality;
  const isBatOnly = f.role === 'Batter' || f.role === 'Wicketkeeper-Batter';
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}>
      <Select
        label="Primary role"
        value={f.role}
        options={opts(ROLES, 'Any role')}
        onChange={(role) => up({ role, ...(role === 'Batter' || role === 'Wicketkeeper-Batter' ? { bowlType: '', arm: '', phase: '', spinType: '', variety: '' } : {}), ...(role === 'Bowler' ? { battingOrder: '' } : {}) })}
      />
      <Select
        label="Nationality"
        value={natValue}
        options={NAT_OPTIONS}
        onChange={(v) => {
          const [nationality, capped = ''] = v.split(':');
          up({ nationality, capped });
        }}
      />
      <Select
        label="Batting order"
        value={f.battingOrder}
        disabled={f.role === 'Bowler'}
        options={[{ v: '', label: 'Any position' }, ...BAT_ORDERS.map((o) => ({ v: o, label: o === 'Top Order' ? 'Top Order (1–3)' : o === 'Middle Order' ? 'Middle Order (4–5)' : 'Finisher (6–7)' }))]}
        onChange={(battingOrder) => up({ battingOrder })}
      />
      <Select
        label="Bowling style"
        value={f.bowlType}
        disabled={isBatOnly}
        options={opts(['Pace', 'Spin'], 'Any / none')}
        onChange={(bowlType) => up({ bowlType, arm: '', phase: '', spinType: '', variety: '' })}
      />
      {f.bowlType === 'Pace' && (
        <>
          <Select label="Arm" value={f.arm} options={opts(['Left-arm', 'Right-arm'], 'Either arm')} onChange={(arm) => up({ arm })} />
          <Select label="Phase specialist" value={f.phase} options={opts(['Powerplay', 'Middle overs', 'Death'], 'Any phase')} onChange={(phase) => up({ phase })} />
        </>
      )}
      {f.bowlType === 'Spin' && (
        <>
          <Select
            label="Spin type"
            value={f.spinType}
            options={opts(['Wrist-spin', 'Finger-spin'], 'Wrist or finger')}
            onChange={(spinType) => up({ spinType, variety: '' })}
          />
          <Select
            label="Variety"
            value={f.variety}
            options={opts(
              f.spinType === 'Wrist-spin' ? ['Leg-break', 'Left-arm wrist-spin'] : f.spinType === 'Finger-spin' ? ['Off-break', 'Left-arm orthodox'] : ['Leg-break', 'Off-break', 'Left-arm orthodox', 'Left-arm wrist-spin'],
              'Any variety',
            )}
            onChange={(variety) => up({ variety })}
          />
        </>
      )}
    </div>
  );
}
