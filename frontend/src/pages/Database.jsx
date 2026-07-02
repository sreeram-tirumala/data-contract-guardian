import { useState, useEffect } from 'react'
import ValidationResults from '../components/ValidationResults.jsx'

const SCENARIOS = [
  {
    id: 'healthy',
    label: 'Healthy batch',
    desc: 'Clean sample from training distribution — passes all checks',
  },
  {
    id: 'income_shock',
    label: 'Recession / income shock',
    desc: 'Income drops 40%, delinquencies spike 3× — trips PSI drift alert',
  },
  {
    id: 'pipeline_bug',
    label: 'Pipeline unit bug',
    desc: 'Utilization stored as % instead of ratio — blocked by range check',
  },
]

export default function Database() {
  const [tables, setTables] = useState(null)
  const [contract, setContract] = useState(null)
  const [selected, setSelected] = useState('healthy')
  const [loading, setLoading] = useState(false)
  const [validationResult, setValidationResult] = useState(null)

  function loadTables() {
    fetch('/api/tables').then(r => r.json()).then(setTables)
  }

  useEffect(() => {
    loadTables()
    fetch('/api/contract').then(r => r.json()).then(setContract)
  }, [])

  async function runCheck() {
    setLoading(true)
    setValidationResult(null)
    const res = await fetch('/api/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: selected }),
    })
    const data = await res.json()
    setValidationResult(data)
    loadTables()
    setLoading(false)
  }

  return (
    <div className="database-layout">
      {/* ── Left filter sidebar ── */}
      <aside className="filter-sidebar">
        <span className="filter-heading">Batch Scenario</span>

        <div className="scenario-list">
          {SCENARIOS.map(s => (
            <label
              key={s.id}
              className={`scenario-option${selected === s.id ? ' selected' : ''}`}
              onClick={() => setSelected(s.id)}
            >
              <input
                type="radio"
                name="scenario"
                value={s.id}
                checked={selected === s.id}
                onChange={() => setSelected(s.id)}
              />
              <div className="scenario-text">
                <span className="scenario-label">{s.label}</span>
                <span className="scenario-desc">{s.desc}</span>
              </div>
            </label>
          ))}
        </div>

        <button className="run-btn" onClick={runCheck} disabled={loading}>
          {loading ? 'Running...' : 'Run Contract Check'}
        </button>
      </aside>

      {/* ── Main content ── */}
      <div className="db-main">

        {/* Warehouse tables */}
        <section>
          <p className="section-title">Warehouse Tables</p>
          <div className="table-cards">
            <TableCard name="reference" table={tables?.reference} />
            <TableCard name="incoming" table={tables?.incoming} />
          </div>
        </section>

        {/* Contract definition */}
        {contract && (
          <section>
            <p className="section-title">Contract Definition</p>
            <div className="contract-card">
              <p className="contract-meta">
                Table: <code>{contract.table}</code>
              </p>
              <div className="table-scroll">
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Column</th>
                      <th>Type</th>
                      <th>Nullable</th>
                      <th>Min</th>
                      <th>Max</th>
                      <th>Drift Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(contract.columns).map(([name, spec]) => (
                      <tr key={name}>
                        <td><code>{name}</code></td>
                        <td>{spec.dtype}</td>
                        <td>{spec.nullable === false ? 'No' : 'Yes'}</td>
                        <td>{spec.min ?? '—'}</td>
                        <td>{spec.max ?? '—'}</td>
                        <td>{spec.drift_check ? 'Yes' : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Validation results — shown only after a run */}
        {validationResult && <ValidationResults data={validationResult} />}
      </div>
    </div>
  )
}

function TableCard({ name, table }) {
  if (!table) {
    return (
      <div className="table-card empty">
        <div className="table-card-header">
          <span className="table-card-name">{name}</span>
        </div>
        <p>No data yet — run a contract check to populate.</p>
      </div>
    )
  }
  return (
    <div className="table-card">
      <div className="table-card-header">
        <span className="table-card-name">{name}</span>
        <span className="badge">{table.rows.toLocaleString()} rows</span>
      </div>
      <div className="table-scroll">
        <table className="dt">
          <thead>
            <tr>{table.columns.map(c => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {table.sample.map((row, i) => (
              <tr key={i}>
                {table.columns.map(c => <td key={c}>{row[c]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
