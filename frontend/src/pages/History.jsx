import { useState, useEffect } from 'react'
import Plot from '../components/charts/Plot'

export default function History() {
  const [history, setHistory] = useState(null)

  useEffect(() => {
    fetch('/api/history').then(r => r.json()).then(setHistory)
  }, [])

  if (!history) return <div style={{ padding: '2rem', color: '#888' }}>Loading…</div>

  const { runs } = history

  if (!runs.length) {
    return (
      <div style={{ padding: '2rem' }}>
        <h2 style={{ marginBottom: 8 }}>Validation History</h2>
        <p style={{ color: '#888', fontSize: 13 }}>
          No runs yet — go to the Database page and run a contract check.
        </p>
      </div>
    )
  }

  const runIds = [...new Set(runs.map(r => r.run_id))].sort((a, b) => a - b)
  const features = [...new Set(runs.map(r => r.column_name))].sort()
  const lookup = {}
  const metaByRun = {}
  runs.forEach(r => {
    lookup[`${r.run_id}-${r.column_name}`] = r.psi
    if (!metaByRun[r.run_id]) metaByRun[r.run_id] = { scenario: r.scenario, gate_passed: r.gate_passed, run_at: r.run_at }
  })

  const xLabels = runIds.map(rid => `#${rid} ${metaByRun[rid]?.scenario ?? ''}`)
  const z = features.map(f => runIds.map(rid => lookup[`${rid}-${f}`] ?? 0))
  const maxZ = Math.max(...z.flat(), 0.30)

  const hoverText = z.map((row, fi) =>
    row.map((psi, ri) => `<b>${features[fi].replace(/_/g, ' ')}</b><br>Run: ${xLabels[ri]}<br>PSI: ${psi.toFixed(3)}`)
  )

  return (
    <div style={{ padding: '1.5rem', maxWidth: 1100 }}>
      <h2 style={{ marginBottom: 4 }}>Validation History</h2>
      <p style={{ color: '#888', fontSize: 13, marginBottom: '1.5rem' }}>
        PSI drift scores across all validation runs.
        Green = stable · Yellow = moderate shift · Red = major shift.
        Threshold lines: 0.10 (moderate) · 0.25 (major).
      </p>

      {/* Heatmap */}
      <div className="result-card" style={{ marginBottom: '1.5rem' }}>
        <h4 style={{ marginBottom: 4 }}>Drift Heatmap — Feature × Run</h4>
        <Plot
          data={[{
            type: 'heatmap',
            x: xLabels,
            y: features.map(f => f.replace(/_/g, ' ')),
            z,
            text: hoverText,
            hovertemplate: '%{text}<extra></extra>',
            colorscale: [
              [0,    '#27ae60'],
              [0.10 / maxZ, '#f1c40f'],
              [0.25 / maxZ, '#e67e22'],
              [1,    '#c0392b'],
            ],
            zmin: 0,
            zmax: maxZ,
            showscale: true,
            colorbar: {
              title: { text: 'PSI', side: 'right' },
              thickness: 14,
              tickvals: [0, 0.10, 0.25, maxZ].filter((v, i, a) => a.indexOf(v) === i),
              ticktext: ['0', '0.10', '0.25', maxZ.toFixed(2)],
            },
          }]}
          layout={{
            height: Math.max(280, features.length * 52 + 100),
            margin: { l: 140, r: 100, t: 20, b: 90 },
            xaxis: { title: 'Validation Run', tickangle: -30, tickfont: { size: 10 } },
            yaxis: { tickfont: { size: 10 } },
            paper_bgcolor: 'transparent',
            plot_bgcolor: 'transparent',
            font: { size: 11, family: 'inherit' },
          }}
          config={{ displayModeBar: false, responsive: true }}
          style={{ width: '100%' }}
        />
      </div>

      {/* Run log table */}
      <div className="result-card">
        <h4 style={{ marginBottom: 8 }}>Run Log</h4>
        <div className="table-scroll">
          <table className="dt">
            <thead>
              <tr>
                <th>Run</th>
                <th>Timestamp</th>
                <th>Scenario</th>
                <th>Gate</th>
                {features.map(f => <th key={f}>{f.replace(/_/g, ' ')}</th>)}
              </tr>
            </thead>
            <tbody>
              {runIds.map(rid => {
                const m = metaByRun[rid]
                const ts = m?.run_at ? new Date(m.run_at).toLocaleString() : '—'
                return (
                  <tr key={rid}>
                    <td><strong>#{rid}</strong></td>
                    <td style={{ fontSize: 11, color: '#666' }}>{ts}</td>
                    <td><code>{m?.scenario}</code></td>
                    <td>
                      <span className={`verdict ${m?.gate_passed ? 'pass' : 'fail'}`}
                        style={{ fontSize: 11, padding: '2px 8px' }}>
                        {m?.gate_passed ? 'PASS' : 'BLOCKED'}
                      </span>
                    </td>
                    {features.map(f => {
                      const psi = lookup[`${rid}-${f}`] ?? null
                      const color = psi === null ? '#aaa'
                        : psi < 0.10 ? '#27ae60'
                        : psi < 0.25 ? '#f39c12'
                        : '#c0392b'
                      return (
                        <td key={f} style={{ color, fontWeight: psi !== null && psi >= 0.10 ? 600 : 400 }}>
                          {psi !== null ? psi.toFixed(3) : '—'}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
