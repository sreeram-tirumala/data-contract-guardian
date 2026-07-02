import Plot from './Plot'

export default function PSIBarChart({ drift }) {
  const entries = Object.entries(drift)
  if (!entries.length) {
    return <p style={{ fontSize: 12, color: '#888', margin: 0 }}>No drift checks configured.</p>
  }

  const features = entries.map(([col]) => col.replace(/_/g, ' '))
  const psis = entries.map(([, d]) => d.psi)
  const maxPsi = Math.max(...psis, 0.30)

  const barColors = psis.map(p =>
    p < 0.10 ? '#27ae60' : p < 0.25 ? '#f39c12' : '#c0392b'
  )

  return (
    <Plot
      data={[
        {
          type: 'bar',
          orientation: 'h',
          x: psis,
          y: features,
          marker: { color: barColors },
          text: psis.map(p => p.toFixed(3)),
          textposition: 'outside',
          cliponaxis: false,
          hovertemplate: '<b>%{y}</b><br>PSI: %{x:.3f}<extra></extra>',
          showlegend: false,
        },
        {
          type: 'scatter',
          mode: 'lines',
          x: [0.10, 0.10],
          y: [-0.5, features.length - 0.5],
          line: { color: '#f39c12', dash: 'dot', width: 1.5 },
          hoverinfo: 'skip',
          showlegend: false,
        },
        {
          type: 'scatter',
          mode: 'lines',
          x: [0.25, 0.25],
          y: [-0.5, features.length - 0.5],
          line: { color: '#c0392b', dash: 'dot', width: 1.5 },
          hoverinfo: 'skip',
          showlegend: false,
        },
      ]}
      layout={{
        height: Math.max(160, features.length * 38 + 56),
        margin: { l: 132, r: 52, t: 8, b: 32 },
        xaxis: {
          range: [0, maxPsi * 1.3],
          title: { text: 'PSI score', font: { size: 10 } },
          zeroline: false,
          gridcolor: 'rgba(0,0,0,0.06)',
          tickfont: { size: 9 },
        },
        yaxis: { fixedrange: true, tickfont: { size: 10 } },
        annotations: [
          {
            x: 0.10, xanchor: 'left',
            y: features.length - 0.5, yanchor: 'top',
            text: 'moderate', font: { size: 8, color: '#f39c12' },
            showarrow: false,
          },
          {
            x: 0.25, xanchor: 'left',
            y: features.length - 0.5, yanchor: 'top',
            text: 'major', font: { size: 8, color: '#c0392b' },
            showarrow: false,
          },
        ],
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        font: { size: 11, family: 'inherit' },
        bargap: 0.38,
      }}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  )
}
