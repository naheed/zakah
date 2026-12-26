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

import { Link } from "react-router-dom";
import { MessagePage } from "@/components/layout/MessagePage";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <MessagePage title="This page doesn't exist">
      <p className="mt-4 text-muted-foreground">The address may have changed, or it was mistyped.</p>
      <Button asChild className="mt-8"><Link to="/">Go to the home page</Link></Button>
    </MessagePage>
  );
}
