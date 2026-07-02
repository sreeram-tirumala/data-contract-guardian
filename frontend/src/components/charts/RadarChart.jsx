import Plot from './Plot'

export default function RadarChart({ drift }) {
  const entries = Object.entries(drift)
  if (entries.length < 3) return null

  const labels = entries.map(([col]) => col.replace(/_/g, ' '))
  const psis = entries.map(([, d]) => d.psi)
  const maxPsi = Math.max(...psis, 0.30)
  const radialMax = Math.ceil(maxPsi * 10) / 10 + 0.05

  const theta = [...labels, labels[0]]
  const r = [...psis, psis[0]]
  const thresholdRing = (level) => [...Array(labels.length + 1).fill(level)]

  return (
    <Plot
      data={[
        {
          type: 'scatterpolar',
          r: thresholdRing(0.10),
          theta,
          mode: 'lines',
          line: { color: '#f39c12', dash: 'dot', width: 1.5 },
          name: 'Moderate (PSI 0.10)',
          hoverinfo: 'skip',
        },
        {
          type: 'scatterpolar',
          r: thresholdRing(0.25),
          theta,
          mode: 'lines',
          line: { color: '#c0392b', dash: 'dot', width: 1.5 },
          name: 'Major (PSI 0.25)',
          hoverinfo: 'skip',
        },
        {
          type: 'scatterpolar',
          r,
          theta,
          fill: 'toself',
          fillcolor: 'rgba(74,144,217,0.22)',
          line: { color: '#4a90d9', width: 2 },
          name: 'PSI Score',
          hovertemplate: '<b>%{theta}</b><br>PSI: %{r:.3f}<extra></extra>',
        },
      ]}
      layout={{
        polar: {
          radialaxis: {
            visible: true,
            range: [0, radialMax],
            tickfont: { size: 9 },
            gridcolor: 'rgba(0,0,0,0.10)',
          },
          angularaxis: { tickfont: { size: 10 } },
          bgcolor: 'transparent',
        },
        showlegend: true,
        legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.18 },
        height: 360,
        margin: { l: 60, r: 60, t: 30, b: 70 },
        paper_bgcolor: 'transparent',
        font: { size: 11, family: 'inherit' },
      }}
      config={{ displayModeBar: false, responsive: true }}
      style={{ width: '100%' }}
    />
  )
}
