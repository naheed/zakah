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
import { formatCurrency, parseDay } from "@zakatflow/core";
import { content } from "@/content";
import { getInstitutionDisplayName } from "@/lib/institutionLogos";
import type { AssetAccount } from "@/types/assets";
import { ListRow } from "@/components/ui/list-row";

/** Accounts without a name of their own are saved as "Fidelity Account". The type says more. */
export const getAccountName = ({ name, institution_name, type }: AssetAccount) =>
  name && ![institution_name, `${institution_name} Account`].includes(name) ? name : content.assets.accountTypeLabels[type];

/** One account, on the home page and on Accounts */
export function AccountRow({ account }: { account: AssetAccount }) {
  const institution = getInstitutionDisplayName(account.institution_name);
  const about = [
    getAccountName(account),
    account.statement_date && parseDay(account.statement_date).toLocaleDateString("en-US", { dateStyle: "long" }),
  ].filter(Boolean).join(", ");
  return <ListRow to={`/assets/${account.id}`} title={institution} detail={about} value={formatCurrency(account.balance ?? 0, account.currency)} />;
}
