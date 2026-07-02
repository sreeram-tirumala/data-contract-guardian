import Plot from './Plot'

export default function SankeyChart({ result, batchSize }) {
  const { gate_passed, drift } = result
  const hasReview = Object.values(drift).some(d => d.verdict !== 'OK')

  const nodeLabels = [
    `Incoming Batch<br>${batchSize.toLocaleString()} records`,
    'Hard Gate<br><i>Schema · Range · Type</i>',
    'Drift Analysis<br><i>PSI vs Reference</i>',
    '✓ Approved',
    '⚠ Human Review',
    '✗ Blocked',
  ]
  const nodeColors = [
    '#7f8fa6', '#718093', '#718093',
    '#27ae60', '#f39c12', '#c0392b',
  ]

  const src = [], tgt = [], val = [], col = []
  const link = (s, t, v, c) => { src.push(s); tgt.push(t); val.push(v); col.push(c) }

  link(0, 1, batchSize, 'rgba(127,143,166,0.35)')

  if (!gate_passed) {
    link(1, 5, batchSize, 'rgba(192,57,43,0.35)')
  } else {
    link(1, 2, batchSize, 'rgba(127,143,166,0.35)')
    if (hasReview) {
      link(2, 4, batchSize, 'rgba(243,156,18,0.35)')
    } else {
      link(2, 3, batchSize, 'rgba(39,174,96,0.35)')
    }
  }

  return (
    <Plot
      data={[{
        type: 'sankey',
        orientation: 'h',
        node: {
          label: nodeLabels,
          color: nodeColors,
          pad: 22,
          thickness: 22,
          line: { color: 'white', width: 0.5 },
        },
        link: { source: src, target: tgt, value: val, color: col },
      }]}
      layout={{
        height: 240,
        margin: { l: 8, r: 8, t: 8, b: 8 },
        font: { size: 11, family: 'inherit' },
        paper_bgcolor: 'transparent',
      }}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  )
}
