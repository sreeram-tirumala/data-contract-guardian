import Plot from './Plot'

export default function ViolinChart({ distributions }) {
  const cols = Object.keys(distributions)
  if (!cols.length) return null

  const COLS_PER_ROW = 3
  const nRows = Math.ceil(cols.length / COLS_PER_ROW)
  const data = []

  const layout = {
    grid: { rows: nRows, columns: COLS_PER_ROW, pattern: 'independent' },
    violinmode: 'overlay',
    height: nRows * 270 + 80,
    showlegend: true,
    legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: nRows === 1 ? -0.2 : -0.08 },
    margin: { l: 44, r: 16, t: 24, b: 56 },
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { size: 11, family: 'inherit' },
  }

  cols.forEach((col, i) => {
    const axKey = i === 0 ? '' : String(i + 1)
    const { reference, incoming } = distributions[col]
    const label = col.replace(/_/g, ' ')

    layout[`xaxis${axKey}`] = {
      title: { text: label, font: { size: 10 } },
      showticklabels: false,
      fixedrange: true,
    }
    layout[`yaxis${axKey}`] = { zeroline: false, fixedrange: true, tickfont: { size: 9 } }

    data.push({
      type: 'violin',
      y: reference,
      name: 'Reference',
      xaxis: `x${axKey}`,
      yaxis: `y${axKey}`,
      side: 'negative',
      line: { color: '#4a90d9', width: 1.5 },
      fillcolor: 'rgba(74,144,217,0.4)',
      box: { visible: true },
      meanline: { visible: true },
      showlegend: i === 0,
      legendgroup: 'reference',
    })

    data.push({
      type: 'violin',
      y: incoming,
      name: 'Incoming Batch',
      xaxis: `x${axKey}`,
      yaxis: `y${axKey}`,
      side: 'positive',
      line: { color: '#e74c3c', width: 1.5 },
      fillcolor: 'rgba(231,76,60,0.4)',
      box: { visible: true },
      meanline: { visible: true },
      showlegend: i === 0,
      legendgroup: 'incoming',
    })
  })

  return (
    <Plot
      data={data}
      layout={layout}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  )
}
