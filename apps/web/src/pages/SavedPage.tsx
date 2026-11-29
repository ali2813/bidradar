import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, type Opportunity } from '../api.ts';
import { OpportunityCard } from '../components/OpportunityCard.tsx';

export function SavedPage() {
  const [items, setItems] = useState<Opportunity[] | null>(null);

  useEffect(() => {
    api.saved().then((r) => setItems(r.items));
  }, []);

  return (
    <section>
      <div className="page-head">
        <h1>Saved bids</h1>
        <p>The bids you’re tracking. Remove one by clicking Saved.</p>
      </div>
      {!items && <p className="muted">Loading…</p>}
      {items && items.length === 0 && (
        <div className="panel empty">
          <h2>Nothing saved yet</h2>
          <p className="muted">
            Save a bid from <Link to="/opportunities">Opportunities</Link> and it will show up here
            with its deadline.
          </p>
        </div>
      )}
      {items && items.length > 0 && (
        <div className="sheet ledger">
          {items.map((o, i) => (
            <OpportunityCard
              key={o.id}
              opp={o}
              index={i}
              onSavedChange={(saved) => {
                if (!saved) setItems((prev) => prev?.filter((p) => p.id !== o.id) ?? null);
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
