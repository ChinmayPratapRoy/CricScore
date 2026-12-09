import { useState } from 'react';

export default function ScorecardView({ match, state }) {
  const hasSecondInnings = state.innings[0].isCompleted || state.innings[1].ballCount > 0;
  const [selectedInn, setSelectedInn] = useState(null);

  const visibleInnNumber =
    selectedInn && (selectedInn === 1 || hasSecondInnings)
      ? selectedInn
      : state.currentInningsNumber;
  const inn = state.innings[visibleInnNumber - 1];

  return (
    <section className="card stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h2 className="card-title">Full Scorecard</h2>
        {hasSecondInnings ? (
          <div className="tabs-row" style={{ minWidth: '240px' }}>
            <button
              type="button"
              className={`tab-btn ${visibleInnNumber === 1 ? 'active' : ''}`}
              onClick={() => setSelectedInn(1)}
            >
              {state.innings[0].battingTeamName}
            </button>
            <button
              type="button"
              className={`tab-btn ${visibleInnNumber === 2 ? 'active' : ''}`}
              onClick={() => setSelectedInn(2)}
            >
              {state.innings[1].battingTeamName}
            </button>
          </div>
        ) : (
          <span className="badge badge-green">{inn.battingTeamName}</span>
        )}
      </div>

      <div className="table-wrap">
        <table className="score-table">
          <thead>
            <tr>
              <th>Batter</th>
              <th>R</th>
              <th>B</th>
              <th>4s</th>
              <th>6s</th>
              <th>SR</th>
            </tr>
          </thead>
          <tbody>
            {inn.battingCard.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No balls bowled yet.
                </td>
              </tr>
            ) : (
              inn.battingCard.map((b) => {
                const isStrike =
                  !b.isOut &&
                  b.playerId === inn.strikerId &&
                  visibleInnNumber === state.currentInningsNumber &&
                  !inn.isCompleted;
                return (
                  <tr key={b.playerId}>
                    <td>
                      <strong>
                        {b.name}
                        {isStrike ? ' ★' : ''}
                      </strong>
                      <span className="dismissal-text">{b.dismissalText}</span>
                    </td>
                    <td className="score-num"><strong>{b.runs}</strong></td>
                    <td className="score-num">{b.balls}</td>
                    <td className="score-num">{b.fours}</td>
                    <td className="score-num">{b.sixes}</td>
                    <td className="score-num">{b.strikeRate}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.92rem' }}>
        <div>
          <strong>Extras:</strong> <span className="score-num">{inn.extras.total}</span>{' '}
          <span className="card-subtitle">
            (Wd {inn.extras.wides}, Nb {inn.extras.noBalls}, B {inn.extras.byes}, Lb {inn.extras.legByes})
          </span>
        </div>
        <div>
          <strong>Total:</strong>{' '}
          <span className="score-num">
            {inn.totalRuns}/{inn.wickets} ({inn.oversText} / {match.settings.oversPerInnings} ov • CRR {inn.runRate})
          </span>
        </div>
        {inn.didNotBat.length > 0 && (
          <div>
            <strong>Did not bat:</strong>{' '}
            <span className="card-subtitle">{inn.didNotBat.map((p) => p.name).join(', ')}</span>
          </div>
        )}
      </div>

      {inn.fallOfWickets.length > 0 && (
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.94rem' }}>Fall of Wickets</h3>
          <p className="card-subtitle" style={{ margin: 0, lineHeight: 1.6 }}>
            {inn.fallOfWickets
              .map((f) => `${f.wicketNumber}-${f.score} (${f.playerName}, ${f.overText} ov)`)
              .join(' • ')}
          </p>
        </div>
      )}

      {inn.partnerships.length > 0 && (
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.94rem' }}>Partnerships</h3>
          <p className="card-subtitle" style={{ margin: 0, lineHeight: 1.6 }}>
            {inn.partnerships
              .map(
                (p) =>
                  `${p.batter1Name} & ${p.batter2Name}: ${p.runs} (${p.balls}${p.isUnbroken ? '*' : ''})`
              )
              .join(' • ')}
          </p>
        </div>
      )}

      <div className="table-wrap">
        <table className="score-table">
          <thead>
            <tr>
              <th>Bowler</th>
              <th>O</th>
              <th>M</th>
              <th>R</th>
              <th>W</th>
              <th>Econ</th>
            </tr>
          </thead>
          <tbody>
            {inn.bowlingCard.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No overs bowled yet.
                </td>
              </tr>
            ) : (
              inn.bowlingCard.map((bw) => (
                <tr key={bw.playerId}>
                  <td><strong>{bw.name}</strong></td>
                  <td className="score-num">{bw.oversText}</td>
                  <td className="score-num">{bw.maidens}</td>
                  <td className="score-num">{bw.runs}</td>
                  <td className="score-num"><strong>{bw.wickets}</strong></td>
                  <td className="score-num">{bw.economy}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
