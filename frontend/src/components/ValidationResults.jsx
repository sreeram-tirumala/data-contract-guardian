import SankeyChart from './charts/SankeyChart'
import RadarChart from './charts/RadarChart'
import ViolinChart from './charts/ViolinChart'

function AiNote({ note }) {
  const lines = note.trim().split('\n')
  const elements = []
  let bullets = []

  const flushBullets = () => {
    if (bullets.length === 0) return
    elements.push(
      <ul key={`ul-${elements.length}`} style={{ margin: '4px 0 10px 0', paddingLeft: 20 }}>
        {bullets}
      </ul>
    )
    bullets = []
  }

  lines.forEach((line, i) => {
    const trimmed = line.trim()
    if (!trimmed) return

    if (trimmed.startsWith('- ')) {
      bullets.push(<li key={i} style={{ marginBottom: 3, lineHeight: 1.5 }}>{trimmed.slice(2)}</li>)
    } else {
      flushBullets()
      const m = trimmed.match(/^\*\*(.+?)\*\*:?\s*(.*)$/)
      if (m) {
        elements.push(
          <p key={i} style={{ margin: '10px 0 4px 0', fontWeight: 600 }}>
            {m[1]}{m[2] ? <span style={{ fontWeight: 400 }}>: {m[2]}</span> : ''}
          </p>
        )
      } else {
        elements.push(<p key={i} style={{ margin: '4px 0' }}>{trimmed}</p>)
      }
    }
  })
  flushBullets()

  return <div style={{ fontSize: 13, lineHeight: 1.6 }}>{elements}</div>
}

export default function ValidationResults({ data }) {
  const { result, ai_note, sample, batch_size, distributions } = data
  const sampleCols = sample.length > 0 ? Object.keys(sample[0]) : []
  const hasDrift = Object.keys(result.drift).length >= 3
  const hasDistributions = distributions && Object.keys(distributions).length > 0

  return (
    <>
      {/* Hard gate + drift side by side */}
      <section>
        <p className="section-title">Validation Results</p>
        <div className="results-grid">

          <div className="result-card">
            <h4>Hard Gate — Schema / Type / Range</h4>
            <div className={`verdict ${result.gate_passed ? 'pass' : 'fail'}`}>
              {result.gate_passed ? 'PASS — safe to flow downstream' : 'BLOCKED — contract violations'}
            </div>
            {result.violations.length > 0 && (
              <div className="table-scroll">
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Column</th>
                      <th>Rule</th>
                      <th>Rows failed</th>
                      <th>Example value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.violations.map((v, i) => (
                      <tr key={i}>
                        <td><code>{v.column}</code></td>
                        <td><code>{v.rule}</code></td>
                        <td>{v.rows_failed.toLocaleString()}</td>
                        <td><code>{v.example_value}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="result-card">
            <h4>Distribution Drift — PSI vs Training</h4>
            {Object.keys(result.drift).length === 0 ? (
              <p style={{ fontSize: 12, color: '#888' }}>No drift checks configured in this contract.</p>
            ) : (
              Object.entries(result.drift).map(([col, d]) => (
                <div key={col} className={`drift-row ${d.verdict === 'OK' ? 'ok' : 'warn'}`}>
                  <strong>{col}</strong>
                  <span>PSI = {d.psi}</span>
                  <span className="drift-verdict">{d.verdict}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Sankey — pipeline flow */}
      <section>
        <p className="section-title">Validation Pipeline Flow</p>
        <div className="result-card" style={{ padding: '0.5rem' }}>
          <SankeyChart result={result} batchSize={batch_size} />
        </div>
      </section>

      {/* Radar — PSI per feature */}
      {hasDrift && (
        <section>
          <p className="section-title">PSI Drift Radar</p>
          <div className="result-card" style={{ padding: '0.5rem', maxWidth: 520 }}>
            <RadarChart drift={result.drift} />
          </div>
        </section>
      )}

      {/* Violin — distribution comparison */}
      {hasDistributions && (
        <section>
          <p className="section-title">Feature Distribution Comparison</p>
          <div className="result-card" style={{ padding: '0.5rem' }}>
            <ViolinChart distributions={distributions} />
          </div>
        </section>
      )}

      {/* AI note */}
      {ai_note && (
        <div className="ai-note">
          <h4>AI Review Note</h4>
          <AiNote note={ai_note} />
        </div>
      )}

      {/* Incoming batch sample */}
      {sample.length > 0 && (
        <div className="sample-card">
          <h4>Incoming Batch — Sample</h4>
          <div className="table-scroll">
            <table className="dt">
              <thead>
                <tr>{sampleCols.map(c => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {sample.map((row, i) => (
                  <tr key={i}>
                    {sampleCols.map(c => <td key={c}>{row[c]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
