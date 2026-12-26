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

export default function AccountDeleted() {
  return (
    <MessagePage title="Your account is deleted">
      <p className="mt-4 text-muted-foreground">
        Your account and everything you saved in it are gone. Would you tell us why you left?{" "}
        <a href="mailto:naheed@vora.dev?subject=Why I deleted my ZakatFlow account" className="text-primary underline underline-offset-4 hover:no-underline">Write to naheed@vora.dev</a>
      </p>
      <Button asChild className="mt-8"><Link to="/">Go to the home page</Link></Button>
    </MessagePage>
  );
}
