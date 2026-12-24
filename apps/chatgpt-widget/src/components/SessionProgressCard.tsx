// AGPL-3.0-or-later
import { Actions, type FollowUp } from './Actions';
import { isAmount, money } from '../format';
import type { SessionProgress, SessionAsset } from '../types';

type Category = SessionAsset['type'];
const categories = {
    cash: 'Cash', gold: 'Gold', silver: 'Silver', stocks: 'Stocks and funds',
    retirement: 'Retirement', loans: 'Liabilities'
} satisfies Record<Category,string>;

export function SessionProgressCard({ session, send }: {session: SessionProgress; send?: FollowUp}) {
    const totals = {cash:0, gold:0, silver:0, stocks:0, retirement:0, loans:0};
    if (session.balances) Object.assign(totals, session.balances);
    else for (const { type, amount } of session.assets) totals[type] += amount;
    const zeros = session.reviewedCategories?.filter(key=>totals[key] === 0);
    const skipped = session.skippedCategories;
    const finished = !!session.calculationInput;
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
            {!!zeros?.length && <p className="zf-muted">Reviewed at zero · {zeros.map(k=>categories[k]).join(', ')}</p>}
            {!!skipped?.length && <p className="zf-muted">Skipped · {skipped.map(k=>categories[k]).join(', ')}</p>}
            {isAmount(session.runningZakat) &&
                <div className="zf-pair zf-surface p-3">Current estimate <strong>{money(session.runningZakat)}</strong></div>}
            <Actions key={session.revision} send={send} actions={[
                finished ? ['Confirm estimate','I confirm the reviewed balances. Calculate the final estimate using the confirmed session inputs.'] :
                    ['Finish estimate','Review this session for a final estimate and ask me to confirm the balances.'],
                ['Edit session','Ask which balance or method I want to change, remove or skip in this session.']
            ]}/>
            <p className="zf-muted">{session.expiresAt
                ? 'Expires 30 minutes after the last edit · ' + new Date(session.expiresAt).toLocaleString()
                : 'Sessions expire after 30 minutes of inactivity.'}</p>
        </section>
    );
}
