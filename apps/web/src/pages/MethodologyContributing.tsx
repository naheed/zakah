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
import { Bullets, Code, CodeBlock, Facts, Section, TextLink } from "@/components/layout/ArticleParts";
import { DEFAULT_CONFIG } from "@zakatflow/core";

const SECTIONS = [
    { id: "define", title: "1. Define the configuration" },
    { id: "register", title: "2. Register the preset" },
    { id: "verify", title: "3. Verify it" },
    { id: "canonical", title: "4. The \"Super Ahmed\" test profile" },
    { id: "helptext", title: "5. Write the help text" },
    { id: "submit", title: "6. Submit your contribution" },
];

const [define, register, verify, canonical, helptext, submit] = SECTIONS;

export function MethodologyContributing() {
    return (
        <ArticleLayout
            title="Contributing a New Methodology"
            description="How to add a Zakat calculation method to ZakatFlow with a ZMCS configuration."
            urlPath="/methodology/zmcs/contributing"
            summary={<p>How to add a fiqh opinion, a scholar&apos;s view or an organization&apos;s standard to ZakatFlow. Every field is explained in the <TextLink href="/methodology/zmcs">ZMCS specification</TextLink>.</p>}
            sections={SECTIONS}
        >
            <Section {...define}>
                <p>Create a JSON file in <Code>packages/core/src/config/methods/</Code>. Its name is the identifier of the method, such as <Code>my_method.json</Code>.</p>
                <Bullets items={[
                    <>Start from a copy of an existing method, such as <Code>hanafi.json</Code>.</>,
                    <>In <Code>meta</Code>, give it a unique ID, a name, the <Code>zmcs_version</Code> (<Code>{DEFAULT_CONFIG.meta.zmcs_version}</Code>) and the source in <Code>reference</Code>.</>,
                    <>Set the rules in <Code>assets</Code>, <Code>liabilities</Code> and <Code>thresholds</Code>.</>,
                    <>In the <Code>guidance</Code> of each section, give the reason in plain words and its sources. If no source settles a rule or a part of it, say so with <Code>our_reading</Code>. The Methodology page then marks it for readers.</>,
                ]} />
            </Section>

            <Section {...register}>
                <p>Add the identifier to the products that offer the method in <Code>packages/core/src/config/releases.json</Code>. A method that no product lists is tested, but nobody can choose it.</p>
                <p>Then build the core package. No code changes.</p>
            </Section>

            <Section {...verify}>
                <p>Build the core package and run the compliance tests:</p>
                <CodeBlock label="Running the compliance tests">{`npm --workspace=packages/core run build
npm --workspace=apps/web run test -- src/lib/__tests__/zmcs_compliance.test.ts`}</CodeBlock>
                <p>They check that the config is valid, that the test profile owes Zakat, and that the calculator does not crash.</p>
                <p>Then add the expected amounts, from the scholar&apos;s rulings and not from your config, to <Code>packages/core/src/__tests__/methodologyRulebook.ts</Code>. The tests fail until it covers the new method.</p>
                <p>Run <Code>npm run dev</Code> to open the site on your computer. Your method is in the list of methods.</p>
            </Section>

            <Section {...canonical}>
                <p>Every method is tested with the same profile:</p>
                <Facts items={[
                    { label: "Cash", text: "$100,000" },
                    { label: "401(k), vested", text: "$100,000" },
                    { label: "Investments, long-term", text: "$100,000" },
                    { label: "Gold jewelry", text: "$5,000" },
                ]} />
                <p>The Zakat must be more than $0 at the 2.5% rate, so that conflicting rules can&apos;t exempt someone who is clearly wealthy.</p>
            </Section>

            <Section {...helptext}>
                <p>The calculator explains its fields with the texts in <Code>apps/web/src/content/fiqhExplanations.ts</Code>:</p>
                <Bullets items={[
                    <>Text that is true for every method goes in <Code>staticExplanations</Code>.</>,
                    <>Text that depends on the method goes in <Code>getFiqhExplanations(config)</Code>, and reads the rule from the config.</>,
                    <>To link a field of the specification to its text, set <Code>helpText</Code> on the <Code>ZMCSField</Code> in <Code>apps/web/src/content/zmcs-docs.ts</Code>.</>,
                ]} />
                <p>Write &quot;This method...&quot;, not &quot;We...&quot;. Use short sentences with a subject, a verb and an object. Cite scholarly sources where they help.</p>
            </Section>

            <Section {...submit}>
                <Bullets ordered items={[
                    <>Fork the repository and create a branch, such as <Code>feat/add-my-methodology</Code>.</>,
                    <>Commit the config file, the registry update and the proof that it was verified.</>,
                    <>Open a pull request <TextLink href="https://www.github.com/naheed/zakah">on GitHub</TextLink>.</>,
                ]} />
                <p>Scholars and developers review the fiqh, check the tests and merge your contribution.</p>
            </Section>
        </ArticleLayout>
    );
}
