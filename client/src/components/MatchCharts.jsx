import { useEffect, useRef } from 'react';

export default function MatchCharts({ state }) {
  const manhattanRef = useRef(null);
  const wormRef = useRef(null);

  const inn1 = state.innings[0];
  const inn2 = state.innings[1];
  const maxOvers = Math.max(
    inn1.overSummaries.length,
    inn2.overSummaries.length,
    1
  );
  const labels = Array.from({ length: maxOvers }, (_, i) => `Ov ${i + 1}`);

  useEffect(() => {
    const ChartCls = window.Chart;
    if (!ChartCls) return undefined;

    const styles = getComputedStyle(document.documentElement);
    const textColor = styles.getPropertyValue('--text').trim() || '#0f172a';
    const gridColor = styles.getPropertyValue('--border').trim() || '#cbd5e1';

    const inn1Runs = labels.map((_, idx) => inn1.overSummaries[idx]?.runs ?? null);
    const inn2Runs = labels.map((_, idx) => inn2.overSummaries[idx]?.runs ?? null);

    const inn1Cum = labels.map((_, idx) => inn1.overSummaries[idx]?.cumulativeRuns ?? null);
    const inn2Cum = labels.map((_, idx) => inn2.overSummaries[idx]?.cumulativeRuns ?? null);

    let barChart = null;
    let lineChart = null;

    if (manhattanRef.current) {
      barChart = new ChartCls(manhattanRef.current, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: inn1.battingTeamName,
              data: inn1Runs,
              backgroundColor: 'rgba(21, 128, 61, 0.85)',
              borderRadius: 6,
            },
            ...(inn2.overSummaries.length > 0
              ? [
                  {
                    label: inn2.battingTeamName,
                    data: inn2Runs,
                    backgroundColor: 'rgba(220, 38, 38, 0.85)',
                    borderRadius: 6,
                  },
                ]
              : []),
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: textColor } },
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } },
          },
        },
      });
    }

    if (wormRef.current) {
      lineChart = new ChartCls(wormRef.current, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: inn1.battingTeamName,
              data: inn1Cum,
              borderColor: '#16a34a',
              backgroundColor: 'rgba(22, 163, 74, 0.16)',
              tension: 0.25,
              fill: false,
              borderWidth: 3,
            },
            ...(inn2.overSummaries.length > 0
              ? [
                  {
                    label: inn2.battingTeamName,
                    data: inn2Cum,
                    borderColor: '#dc2626',
                    backgroundColor: 'rgba(220, 38, 38, 0.16)',
                    tension: 0.25,
                    fill: false,
                    borderWidth: 3,
                  },
                ]
              : []),
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: textColor } },
          },
          scales: {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } },
          },
        },
      });
    }

    return () => {
      if (barChart) barChart.destroy();
      if (lineChart) lineChart.destroy();
    };
  }, [inn1, inn2, labels]);

  if (inn1.overSummaries.length === 0 && inn2.overSummaries.length === 0) {
    return (
      <section className="card">
        <h2 className="card-title">Manhattan & Worm Charts</h2>
        <p className="card-subtitle">Charts will appear as soon as balls are bowled.</p>
      </section>
    );
  }

  return (
    <div className="grid-2">
      <section className="card stack">
        <div>
          <h2 className="card-title">Manhattan Chart</h2>
          <p className="card-subtitle">Runs scored per over</p>
        </div>
        <div className="chart-box">
          <canvas ref={manhattanRef} aria-label="Manhattan chart of runs per over" />
        </div>
      </section>

      <section className="card stack">
        <div>
          <h2 className="card-title">Worm Chart</h2>
          <p className="card-subtitle">Cumulative runs comparison</p>
        </div>
        <div className="chart-box">
          <canvas ref={wormRef} aria-label="Worm chart comparing innings runs" />
        </div>
      </section>
    </div>
  );
}
