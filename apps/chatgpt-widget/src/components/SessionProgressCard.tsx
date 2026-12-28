// AGPL-3.0-or-later
import { Actions, type FollowUp } from './Actions';
import { ChangeSummary } from './ChangeSummary';
import { isAmount, useMoney } from '../format';
import { isMonthly } from '../types';
import type { SessionProgress, SessionAsset } from '../types';

type Category = SessionAsset['type'];
const categories = {
    cash: 'Cash', gold: 'Gold', silver: 'Silver', stocks: 'Stocks and funds',
    retirement: 'Retirement', loans: 'Liabilities'
} satisfies Record<Category,string>;

// Names for amounts that are not counted yet, where a plain reading of the calculate_zakat field would be wrong.
const outsideLabels: Record<string,string> = {
    four_oh_one_k: '401(k)', traditional_ira: 'Traditional IRA', hsa_balance: 'HSA', plan_529_balance: '529 plan',
    pension_equity: 'Pension in shares', pension_shariah: 'Shariah pension', pension_property: 'Property pension', pension_mixed: 'Mixed pension', pension_fixed_income: 'Bond pension',
    reits: 'REITs',
    roth_ira_contributions: 'Roth IRA contributions', roth_ira_earnings: 'Roth IRA earnings',
    gold_grams: 'Gold by weight', silver_grams: 'Silver by weight',
};
const outsideLabel = (field: string) =>
    outsideLabels[field] ?? field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, ' ');

const grams = (weight: number) => `${weight.toLocaleString()} g`;

export function SessionProgressCard({ session, send }: {session: SessionProgress; send?: FollowUp}) {
    const { money } = useMoney();
    const totals = {cash:0, gold:0, silver:0, stocks:0, retirement:0, loans:0};
    if (session.balances) Object.assign(totals, session.balances);
    else for (const { type, amount } of session.assets) totals[type] += amount;
    const zeros = session.reviewedCategories?.filter(key=>totals[key] === 0);
    const skipped = session.skippedCategories;
    const finished = !!session.calculationInput;
    const details = session.details ?? [];
    const uncounted = Object.entries(session.handoff?.amounts ?? {});
    const active = (Object.keys(categories) as Category[]).filter(key => totals[key] >= 0.005);
    const entered = active.length + details.length;
    return (
        <section className="zf-card animate-fade-in">
            <h2>Your balances</h2>
            <p className="zf-muted">{session.methodology} · {entered} {entered === 1 ? 'category' : 'categories'} entered</p>
            <dl className="space-y-2 my-3">
                {active.map(key => (
                    <div className="zf-pair" key={key}>
                        <dt>{categories[key]}</dt>
                        <dd>{key === 'loans' && '−'}{money(totals[key])}</dd>
                    </div>
                ))}
                {details.map(({ field, label, kind, value, unit }) => (
                    <div className="zf-pair" key={field}>
                        <dt>{label}{isMonthly(unit) && ', per month'}</dt>
                        <dd>{kind === 'deduction' && '−'}{unit === 'grams' ? grams(value) : money(value)}</dd>
                    </div>
                ))}
            </dl>
            {!!uncounted.length && <>
                <h3>Not in the subtotal yet</h3>
                <dl className="space-y-2 my-3">
                    {uncounted.map(([field, amount]) => (
                        <div className="zf-pair" key={field}>
                            <dt>{outsideLabel(field)}</dt>
                            <dd>{field.endsWith('_grams') ? grams(amount) : money(amount)}</dd>
                        </div>
                    ))}
                </dl>
                <p className="zf-muted">These may already be part of a balance above.</p>
            </>}
            {!!session.unassessed?.length && <p className="zf-muted">Left out, because this method has no rule for it · {session.unassessed.map(x=>x.label).join(', ')}</p>}
            {!!zeros?.length && <p className="zf-muted">Reviewed at zero · {zeros.map(k=>categories[k]).join(', ')}</p>}
            {!!skipped?.length && <p className="zf-muted">Skipped · {skipped.map(k=>categories[k]).join(', ')}</p>}
            {isAmount(session.runningZakat) &&
                <div className="zf-pair zf-surface p-3">{session.provisional ? 'Provisional subtotal' : 'Current estimate'} <strong>{money(session.runningZakat)}</strong></div>}
            <ChangeSummary change={session.change} now={session.runningZakat}/>
            <Actions key={session.revision} send={send} actions={[
                uncounted.length && !finished ? ['Continue to full estimate','Ask whether the amounts not in the subtotal are already part of my other balances, and for my cash if it is missing. Then calculate the full estimate with everything I confirmed.'] :
                finished ? ['Confirm estimate','I confirm the reviewed balances. Calculate the final estimate using the confirmed session inputs.'] :
                    ['Finish estimate','Review this session for a final estimate and ask me to confirm the balances.'],
                ['Edit session','Ask which balance, detail or method I want to change, reclassify, remove or skip in this session.']
            ]}/>
            <p className="zf-muted">{session.expiresAt
                ? 'Expires 30 minutes after the last edit · ' + new Date(session.expiresAt).toLocaleString()
                : 'Sessions expire after 30 minutes of inactivity.'}</p>
        </section>
    );
}
