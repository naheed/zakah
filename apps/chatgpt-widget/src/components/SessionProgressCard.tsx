// AGPL-3.0-or-later
import { isAmount, money } from '../format';
import type { SessionProgress, SessionAsset } from '../types';

type Category = SessionAsset['type'];
const categories = {
    cash: 'Cash', gold: 'Gold', silver: 'Silver', stocks: 'Stocks and funds',
    retirement: 'Retirement', loans: 'Liabilities'
} satisfies Record<Category,string>;

export function SessionProgressCard({ session }: {session: SessionProgress}) {
    const totals = {cash:0, gold:0, silver:0, stocks:0, retirement:0, loans:0};
    for (const { type, amount } of session.assets) totals[type] += amount;
    const active = (Object.keys(categories) as Category[]).filter(key => totals[key] >= 0.005);
    return (
        <section className="zf-card animate-fade-in">
            <h2>Your balances</h2>
            <p className="zf-muted">{session.methodology} · {active.length} {active.length === 1 ? 'category' : 'categories'} entered</p>
            <dl className="space-y-2 my-3">
                {active.map(key => (
                    <div className="zf-pair" key={key}>
                        <dt>{categories[key]}</dt>
                        <dd>{key === 'loans' && '−'}{money(totals[key])}</dd>
                    </div>
                ))}
            </dl>
            {isAmount(session.runningZakat) &&
                <div className="zf-pair zf-surface p-3">Current estimate <strong>{money(session.runningZakat)}</strong></div>}
            <p className="mt-3 text-sm">Add or correct a balance in chat, or finish whenever you’re ready.</p>
            <p className="zf-muted">Sessions expire after 30 minutes of inactivity.</p>
        </section>
    );
}
