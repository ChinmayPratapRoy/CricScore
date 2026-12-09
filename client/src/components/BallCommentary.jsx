import { useState } from 'react';

export default function BallCommentary({ commentary = [] }) {
  const [filterInn, setFilterInn] = useState('all');

  const items = commentary.filter((c) =>
    filterInn === 'all' ? true : c.innings === Number(filterInn)
  );

  return (
    <section className="card stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h2 className="card-title">Ball-by-Ball Commentary</h2>
        <div className="chip-row" style={{ flex: '0 1 auto' }}>
          {['all', '1', '2'].map((f) => (
            <button
              key={f}
              type="button"
              className={`chip-btn chip-btn-sm ${filterInn === f ? 'active' : ''}`}
              onClick={() => setFilterInn(f)}
            >
              {f === 'all' ? 'All' : `Inn ${f}`}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-box">No commentary yet.</div>
      ) : (
        <ul className="commentary-list">
          {items.map((item) => (
            <li
              key={item.id}
              className={`commentary-item ${
                item.isWicket ? 'comm-wicket' : item.isSix ? 'comm-six' : item.isFour ? 'comm-four' : ''
              }`}
            >
              {item.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
