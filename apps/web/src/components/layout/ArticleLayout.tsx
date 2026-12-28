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

import { type ReactNode, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation } from "react-router-dom";
import { CaretDown } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/zakat/Footer";
import { getPrimaryUrl } from "@/lib/domainConfig";
import { cn } from "@/lib/utils";

interface SectionLink { id: string; title: string }

function SectionLinks({ sections, className }: { sections: SectionLink[]; className: string }) {
  return (
    <ol>
      {sections.map(({ id, title }) => (
        <li key={id}>
          <a href={`#${id}`} className={cn("flex items-center", className)}>{title}</a>
        </li>
      ))}
    </ol>
  );
}

interface ArticleLayoutProps {
  title: string;
  /** The heading, where it says more than the title of the window */
  heading?: string;
  description: string;
  urlPath: string;
  /** The most important things, before the sections */
  summary?: ReactNode;
  /** The sections, for the list at the top */
  sections?: SectionLink[];
  /** For pages with tables */
  wide?: boolean;
  children: ReactNode;
}

/** A page to read: a title, a summary, a list of its sections, and the sections. */
export function ArticleLayout({ title, heading = title, description, urlPath, summary, sections, wide, children }: ArticleLayoutProps) {
  const { hash } = useLocation();

  useEffect(() => {
    // The page may still be loading when a link to one of its sections opens it
    const timer = hash && setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView(), 100);
    return () => clearTimeout(timer || undefined);
  }, [hash]);

  return (
    <>
      <Helmet>
        <title>{`${title} | ZakatFlow`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={getPrimaryUrl(urlPath)} />
        <meta property="og:url" content={getPrimaryUrl(urlPath)} />
      </Helmet>

      <div className={cn("mx-auto", sections && "xl:grid xl:justify-center xl:gap-8 xl:grid-cols-[14rem_auto]")}>
        {sections && (
          <nav aria-label="On this page" className="sticky top-16 hidden max-h-[calc(100vh-4rem)] self-start overflow-y-auto pb-6 pt-12 text-sm xl:block">
            <SectionLinks sections={sections} className="py-2 text-muted-foreground hover:text-foreground" />
          </nav>
        )}
        <main className={cn("mx-auto px-6 py-12", wide ? "max-w-4xl" : "max-w-2xl")}>
          <h1 className="text-xl font-semibold text-foreground">{heading}</h1>
          {summary && <div className="mt-4 space-y-4 text-muted-foreground">{summary}</div>}
          {sections && (
            <details className="group mt-8 border-y border-border xl:hidden">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between font-semibold text-foreground">
                On this page
                <CaretDown aria-hidden className="h-4 w-4 text-muted-foreground group-open:rotate-180" />
              </summary>
              <div className="pb-4"><SectionLinks sections={sections} className="min-h-11 text-primary underline underline-offset-4 hover:no-underline" /></div>
            </details>
          )}
          <div className="mt-12 space-y-16">{children}</div>
          <Button asChild className="mt-12">
            <Link to="/?start=1">Start calculating</Link>
          </Button>
        </main>
      </div>
      <Footer />
    </>
  );
}
