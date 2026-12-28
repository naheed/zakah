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
import { Bullets, Facts, Section, TextLink } from "@/components/layout/ArticleParts";
import { getMethodName } from "@/components/zakat/MethodPicker";
import { METHODS, METHOD_KINDS } from "@/lib/methods";

export default function About() {
  return (
    <ArticleLayout
      title="About"
      heading="Zakat is worship. It deserves the same care you bring to your salah."
      description={`ZakatFlow is a free Zakat calculator with ${METHODS.length} scholarly methods and open source code.`}
      urlPath="/about"
      summary={<p>ZakatFlow is a free Zakat calculator. You choose the method you follow, and the report shows how your Zakat was worked out.</p>}
    >
      <Section id="who" title="Who made it, and why">
        <p>
          ZakatFlow was made by <TextLink href="https://www.vora.dev">Naheed</TextLink>, who serves on the Board of Trustees at West Valley Muslim Association in Los Gatos, California, where he was Treasurer for four years. Outside of community work, Naheed is a Product Lead at Google.
        </p>
        <p>
          His own 401(k), RSUs, crypto and rental income each needed a different scholarly treatment, and a spreadsheet could no longer hold them. He studied the published rulings and shared an early version with friends. Their answer was clear: many Muslims have the same problem.
        </p>
      </Section>

      <Section id="cost" title="What it costs">
        <p>
          Nothing. There are no ads and no paid version, and your data is not sold. The code is open source under the <TextLink href="https://www.gnu.org/licenses/agpl-3.0">AGPL-3.0</TextLink> license, and anyone can read it <TextLink href="https://www.github.com/naheed/zakah">on GitHub</TextLink>.
        </p>
      </Section>

      <Section id="accuracy" title="How the amounts are worked out">
        <p>There are {METHODS.length} methods. Some follow a modern scholar or an organization, and some a classical school:</p>
        <Facts items={METHOD_KINDS.map(({ title, methods }) => ({ label: title, text: methods.map(getMethodName).join(", ") }))} />
        <p>
          The <TextLink href="/methodology">Methodology page</TextLink> says what each of them does, also for 401(k)s, crypto, stocks and REITs, and where each rule comes from. The rules are kept in an open format, <TextLink href="/methodology/zmcs">ZMCS</TextLink>, so that anyone can check them.
        </p>
      </Section>

      <Section id="privacy" title="Who can read your data">
        <p>
          The calculation happens in your browser. What you save is encrypted there first. The key to a Zakat report stays in the browser that saved it. If you have an account, we keep the key to your accounts and donations, unless you choose in Settings to hold it yourself.
        </p>
        <p>If you link a bank through Plaid, we get your balances and holdings, never your password. The <TextLink href="/privacy">Privacy Policy</TextLink> has the details.</p>
      </Section>

      <Section id="claude" title="Use it in Claude">
        <p>
          Connect ZakatFlow from <TextLink href="https://claude.ai/plugins/id/plugin_01VoPx3G3EB7cL4zMTcpqvmY?via=directory">its page in Claude&apos;s directory</TextLink>, then ask Claude about your Zakat. You don&apos;t need a ZakatFlow account.
        </p>
      </Section>

      <Section id="help" title="How you can help">
        <Bullets items={[
          <>Use it, and tell someone who struggles with Zakat every year. <TextLink href="/share">Share ZakatFlow</TextLink></>,
          <>If a label is confusing, something is missing or an amount looks wrong, <TextLink href="https://github.com/naheed/zakah/issues">tell us on GitHub</TextLink>. A clear description is enough.</>,
          <>If you are a scholar or a student of knowledge, help us check the methods.</>,
          <>If you are a developer, start with the <TextLink href="https://github.com/naheed/zakah/blob/main/CONTRIBUTING.md">contributing guide</TextLink>.</>,
        ]} />
        <p>You can also write to <TextLink href="mailto:naheed@vora.dev">naheed@vora.dev</TextLink>. What changed lately is in <TextLink href="/changelog">What&apos;s new</TextLink>.</p>
      </Section>
    </ArticleLayout>
  );
}
