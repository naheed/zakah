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
import { useAuth } from "@/hooks/useAuth";

export default function LogoutSuccess() {
  const { signInWithGoogle } = useAuth();
  return (
    <MessagePage title="You're signed out">
      <p className="mt-4 text-muted-foreground">What you saved is encrypted in your account. Sign in to open it again.</p>
      <Button className="mt-8" onClick={() => signInWithGoogle(true)}>Sign in</Button>
      <p className="mt-6"><Link to="/" className="text-primary underline underline-offset-4 hover:no-underline">Go to the home page</Link></p>
    </MessagePage>
  );
}
