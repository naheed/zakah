/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Labelled, Part, Section, TextLink } from "@/components/layout/ArticleParts";

const SECTIONS = [
    { id: "intro", title: "The four schools" },
    { id: "hanafi", title: "The Hanafi school" },
    { id: "maliki", title: "The Maliki school" },
    { id: "shafii", title: "The Shafi'i school" },
    { id: "contemporary", title: "Today's assets" },
];

const TEXTS = [
    ["Hanafi", "Al-Hidayah", "Al-Marghinani", "d. 1197 CE"],
    ["Maliki", "Mukhtasar Khalil", "Khalil ibn Ishaq", "d. 1374 CE"],
    ["Shafi'i", "Al-Majmu'", "Al-Nawawi", "d. 1277 CE"],
    ["Hanbali", "Al-Mughni", "Ibn Qudamah", "d. 1223 CE"],
];

export default function Jurisprudence() {
    return (
        <ArticleLayout
            title="The Jurisprudence of Zakat"
            description="How the four Sunni schools (Hanafi, Shafi'i, Maliki, Hanbali) treat Zakat, and how scholars apply it to 401(k)s, crypto and stocks today."
            urlPath="/jurisprudence"
            summary={<p>Why the schools of law reach different amounts from the same wealth. To see what each method does, open the <TextLink href="/methodology">Methodology page</TextLink>.</p>}
            sections={SECTIONS}
        >
            <Section id="intro" title="The four schools">
                <p>Unlike voluntary charity (sadaqah), Zakat is an obligation with a precise threshold (nisab) and a yearly cycle (hawl). Each school has a primary text:</p>
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="The primary text of each school">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-border text-foreground">
                                {["School", "Primary text", "Author", "Era"].map((name) => <th key={name} scope="col" className="py-3 pr-4 font-semibold">{name}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {TEXTS.map(([school, ...cells]) => (
                                <tr key={school} className="border-b border-border">
                                    <th scope="row" className="py-3 pr-4 font-semibold text-foreground">{school}</th>
                                    {cells.map((cell) => <td key={cell} className="py-3 pr-4">{cell}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>

            <Section id="hanafi" title="The Hanafi school">
                <Part title="Debt">
                    <p>&quot;Dayn yamna&apos; wujub al-Zakat&quot;: debt prevents the obligation of Zakat.</p>
                    <p>The school began in the trade center of Kufa and sees Zakat as due on surplus wealth. If you owe money, your ownership is considered defective, because the creditor has a right to it.</p>
                    <p>Applied to today&apos;s mortgages, the classical rule would exempt millionaires. Contemporary scholars (AAOIFI, Mufti Taqi Usmani) therefore deduct only the payments due within the coming lunar year.</p>
                </Part>
                <Part title="Jewelry">
                    <p>Gold and silver jewelry counts, whether or not it is worn. The metal matters, not its form.</p>
                </Part>
            </Section>

            <Section id="maliki" title="The Maliki school">
                <Part title="Two kinds of trader">
                    <p>Only this school treats traders by how often they trade:</p>
                    <Bullets items={[
                        "Mudir (active trader): Buys and sells continuously, such as a shop or a day trader. The goods are valued every year.",
                        "Muhtakir (speculator): Holds goods until their price rises, such as a real estate investor. Zakat is paid only upon sale, for one year, so that nobody has to sell in distress.",
                    ].map((text) => <Labelled key={text} text={text} />)} />
                    <p>ZakatFlow&apos;s Maliki method follows this. Shares and land that you keep for their price to rise count when you sell them. What you trade counts every year, and so does crypto, because we treat it as money.</p>
                </Part>
            </Section>

            <Section id="shafii" title="The Shafi'i school">
                <Part title="Debt">
                    <p>Debt does not prevent Zakat. Zakat is a claim on the wealth itself, not on the person. Just as a mortgage doesn&apos;t prevent prayer, debt doesn&apos;t prevent Zakat.</p>
                </Part>
            </Section>

            <Section id="contemporary" title="Today's assets">
                <Part title="Retirement accounts (401(k), IRA)">
                    <p>You own this money, but taking it out early costs you. The methods differ:</p>
                    <Bullets items={[
                        "Sheikh Joe Bradford: Traditional accounts are exempt under age 59½. On first penalty-free access they are assessed once, net of tax, and at 30% in later years.",
                        "AMJA (fatwa 82475), Al-Qaradawi, Maliki and Hanbali: The amount you could take out today counts, which is the vested balance × (1 - tax rate - 10% penalty).",
                        "Imam Tahir Anwar, Hanafi and Shafi'i: The full vested balance counts.",
                    ].map((text) => <Labelled key={text} text={text} />)} />
                </Part>
                <Part title="Crypto">
                    <Bullets items={[
                        "Payment tokens (BTC, ETH): Treated as currency, and count at their full market value.",
                        "Liquidity pools: Most views count what you could redeem. Sheikh Joe Bradford exempts the locked principal while you hold it. Zakat is due on the yield you receive, or on the gross proceeds when you sell.",
                        "Utility NFTs: Generally exempt if they give access or membership and are not held to resell.",
                    ].map((text) => <Labelled key={text} text={text} />)} />
                </Part>
                <Part title="Long-term investments (the 30% rule)">
                    <p>With ETFs and index funds, it is impractical to work out the cash and receivables inside each company. AAOIFI Shariah Standard No. 35 allows an estimate. Sheikh Joe Bradford uses 30%, from a market survey. We use the same figure for Dr. Al-Qaradawi&apos;s method, which is our reading.</p>
                    <p>The Hanafi method uses 25%, an estimate from Hanafi scholars in the UK. Some Hanafi scholars count the full price when the companies&apos; figures are not known. The Shafi&apos;i and Hanbali methods count the full price, which is our reading. The Maliki method counts shares when they are sold. AMJA counts only the dividends received.</p>
                </Part>
            </Section>
        </ArticleLayout>
    );
}
