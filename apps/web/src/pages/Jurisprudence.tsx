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
import { MethodGroups, OurReadings } from "@/components/zakat/MethodGroups";

const SECTIONS = [
    { id: "intro", title: "The four schools" },
    { id: "hanafi", title: "The Hanafi school" },
    { id: "maliki", title: "The Maliki school" },
    { id: "shafii", title: "The Shafi'i school" },
    { id: "hanbali", title: "The Hanbali school" },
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
            summary={<p>Why the schools of law reach different amounts from the same wealth. To see what each method does, with its sources, open the <TextLink href="/methodology">Methodology page</TextLink>. For a ruling on your own situation, ask a qualified scholar.</p>}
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
                    <p>Zakat is due on what you have beyond your needs. What you owe to people lowers it, because they have a right to that part of your wealth.</p>
                    <p>With a mortgage of thirty years, the classical rule could cancel Zakat for someone who has plenty. Mufti Taqi Usmani and other scholars today therefore take off only the payments of the coming lunar year.</p>
                    <p>Money you plan to spend later is not a debt. What is left when the year ends counts (<TextLink href="https://shamela.ws/book/21613/918">Radd al-Muhtar 2/262</TextLink>, in Arabic).</p>
                </Part>
                <Part title="Jewelry">
                    <p>Gold and silver jewelry counts, whether or not you wear it. The metal matters, not its form (<TextLink href="https://sunnah.com/abudawud:1563">Sunan Abu Dawud 1563</TextLink>).</p>
                </Part>
                <Part title="Only gold">
                    <p>Someone whose only wealth is gold uses the gold nisab. With any cash or other wealth, the lower silver nisab applies.</p>
                </Part>
            </Section>

            <Section id="maliki" title="The Maliki school">
                <Part title="Two kinds of trader">
                    <p>Only this school treats traders by how often they trade:</p>
                    <Bullets items={[
                        "Active trader (mudīr): Buys and sells all the time, such as a shop or a day trader. The goods are valued every year.",
                        "Trader who waits (muḥtakir): Keeps goods until their price rises, such as someone who buys land. Zakat is due once, for one year, when they sell.",
                    ].map((text) => <Labelled key={text} text={text} />)} />
                    <p>Egypt&apos;s Dar al-Ifta applies this to <TextLink href="https://www.dar-alifta.org/ar/fatwa/details/12697">property</TextLink>, in Arabic. Shares and land that you keep for their price to rise count when you sell them.</p>
                </Part>
                <Part title="Debt">
                    <p>A debt lowers your Zakat only if your other property, beyond your needs, couldn&apos;t pay it (<TextLink href="https://sunnah.com/malik/17">Al-Muwatta, book 17</TextLink>).</p>
                    <p>The school counts a debt whether it is due now or later. How much of a mortgage to take off is an open question. We take off the next 12 months of payments, which is our reading, until a Maliki scholar answers.</p>
                </Part>
            </Section>

            <Section id="shafii" title="The Shafi'i school">
                <Part title="Debt">
                    <p>Debt doesn&apos;t lower Zakat. Zakat is a right of the poor in the wealth itself, and what you owe to someone else doesn&apos;t change that right.</p>
                </Part>
                <Part title="Long-term shares">
                    <p>Shafi&apos;i councils differ today. Those in <TextLink href="https://www.zakat.com.my/info-zakat/jenis-jenis-zakat/zakat-saham/">Malaysia</TextLink> and <TextLink href="https://www.zakat.sg/types-of-zakat/zakat-on-shares/">Singapore</TextLink> count the full price. <TextLink href="https://www.aliftaa.jo/research-fatwas/3279">Jordan&apos;s</TextLink> counts only your part of what the company has that is Zakatable, and the profits. Our Shafi&apos;i method follows Malaysia and Singapore.</p>
                </Part>
            </Section>

            <Section id="hanbali" title="The Hanbali school">
                <Part title="Debt">
                    <p>As in the Hanafi school, debt lowers Zakat. The school itself doesn&apos;t separate a debt that is due now from a later one. Dr. Abdullah al-Ghufaili, a scholar today, takes off only the payments of the year, and our Hanbali method follows him (<TextLink href="https://saaid.org/twitter/205.htm">summary</TextLink>, in Arabic).</p>
                </Part>
                <Part title="Long-term shares">
                    <p>Hanbali and Saudi scholars today count only your part of what the company has that is Zakatable (<TextLink href="https://islamqa.info/en/answers/69912">IslamQA 69912</TextLink>, quoting Ibn Uthaymin). When its figures aren&apos;t known, <TextLink href="https://iifa-aifi.org/en/32294.html">Resolution 28</TextLink> of the International Islamic Fiqh Academy counts only the dividends. Our Hanbali method uses an estimate instead, which is our reading.</p>
                </Part>
            </Section>

            <Section id="contemporary" title="Today's assets" intro="The classical books don't mention these, so scholars today apply the principles to them.">
                <MethodGroups title="Retirement accounts" rule="retirement" />
                <OurReadings section="assets.retirement" />
                <MethodGroups title="Long-term shares and funds" rule="shares" />
                <OurReadings section="assets.investments" />
                <MethodGroups title="Crypto in a liquidity pool" rule="liquidity-pools" />
                <OurReadings section="assets.crypto" />
                <p>Coins that are used as money, such as Bitcoin, count at their full value with every method.</p>
            </Section>
        </ArticleLayout>
    );
}
