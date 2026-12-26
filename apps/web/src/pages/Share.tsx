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

import { Helmet } from "react-helmet-async";
import { Footer } from "@/components/zakat/Footer";
import { ReferralWidget } from "@/components/zakat/ReferralWidget";

/** Everything about sharing ZakatFlow, so that no other page has to carry it. */
export default function Share() {
  return (
    <>
      <Helmet><title>Share | ZakatFlow</title></Helmet>
      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-xl font-semibold text-foreground">Share ZakatFlow</h1>
        <p className="mb-8 mt-4 text-muted-foreground">If it helped you, send it to your family and friends.</p>
        <ReferralWidget />
      </main>
      <Footer />
    </>
  );
}
