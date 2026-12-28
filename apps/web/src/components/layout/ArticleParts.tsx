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

import type { ReactNode } from "react";

/** A section that a link can open */
export function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-6">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {intro && <p>{intro}</p>}
      {children}
    </section>
  );
}

/** A part of a section */
export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  );
}

/** Names with what each one means */
export function Facts({ items }: { items: { label: string; text: ReactNode }[] }) {
  return (
    <dl className="space-y-4">
      {items.map(({ label, text }) => (
        <div key={label}>
          <dt className="font-semibold text-foreground">{label}</dt>
          <dd className="text-muted-foreground">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Bullets({ items, ordered }: { items: ReactNode[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List className={ordered ? "list-decimal space-y-2 pl-6" : "list-disc space-y-2 pl-6"}>
      {items.map((item, index) => <li key={index}>{item}</li>)}
    </List>
  );
}

/** A link inside a text */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  const isExternal = href.startsWith("http");
  return (
    <a
      href={href}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="text-primary underline underline-offset-4 hover:no-underline"
    >
      {children}
    </a>
  );
}

/** "Name: what it means", as the legal texts write it */
export function Labelled({ text }: { text: string }) {
  const [label, ...rest] = text.split(": ");
  if (rest.length === 0 || label.length > 60) return <>{text}</>;
  return <><span className="font-semibold text-foreground">{label}:</span> {rest.join(": ")}</>;
}

/** Code, a file name or a field, inside a text */
export function Code({ children }: { children: ReactNode }) {
  return <code className="break-words rounded-sm bg-muted px-1 font-mono text-sm text-foreground">{children}</code>;
}

export function CodeBlock({ children, label }: { children: string; label: string }) {
  return (
    <pre tabIndex={0} aria-label={label} role="region" className="overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm text-foreground">{children}</pre>
  );
}
