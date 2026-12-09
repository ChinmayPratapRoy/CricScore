export default function MotmCard({ motm }) {
  if (!motm) return null;

  return (
    <section className="card motm-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <span className="badge badge-amber">Man of the Match</span>
          <h2 className="card-title" style={{ marginTop: '6px', fontSize: '1.35rem' }}>
            {motm.playerName}
          </h2>
          <p className="card-subtitle">
            {motm.teamName} • {motm.summary}
          </p>
        </div>
        <div className="motm-points score-num">
          <span>{motm.points}</span>
          <small>PTS</small>
        </div>
      </div>
    </section>
  );
}
