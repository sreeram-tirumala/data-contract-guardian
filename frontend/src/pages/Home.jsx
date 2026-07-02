import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="home-page">
      <div className="home-hero">
        <h1>Data Contract Guardian</h1>
        <p>
          A validation service that enforces machine-readable data contracts on data
          in motion — catching silent failures when a producer changes their output
          and a downstream consumer breaks without any error.
        </p>
        <Link to="/database" className="home-cta">Open Database</Link>
      </div>

      <div className="home-cards">
        <div className="home-card">
          <span className="card-tag tag-gate">Hard Gate</span>
          <h3>Schema / Type / Range</h3>
          <p>
            Deterministic checks against the declared contract. A violation here
            is unambiguously wrong — the batch is blocked before it flows downstream.
          </p>
        </div>
        <div className="home-card">
          <span className="card-tag tag-drift">Drift Detection</span>
          <h3>Population Stability Index</h3>
          <p>
            Statistical comparison of the incoming batch against the training
            reference. A high PSI flags a distribution shift for human review —
            not an auto-block, because a shift can be a real business change.
          </p>
        </div>
        <div className="home-card">
          <span className="card-tag tag-ai">AI Explanation</span>
          <h3>Plain-English Review Notes</h3>
          <p>
            Claude translates the engine's structured output into a human-readable
            note. It never decides whether data is valid — the contract engine already did.
          </p>
        </div>
      </div>
    </div>
  )
}
