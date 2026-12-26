/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useState } from "react";
import { parseDay } from "@zakatflow/core";
import { turnOffLink, type LinkRef } from "@/lib/reportLink";
import { Button } from "@/components/ui/button";

/** Until when the link from an AI assistant opens this report, and a way to stop it earlier. */
export function LinkNotice({ link }: { link: LinkRef }) {
  const [status, setStatus] = useState<"on" | "saving" | "off" | "failed">("on");

  const turnOff = async () => {
    setStatus("saving");
    setStatus(await turnOffLink(link).catch(() => false) ? "off" : "failed");
  };

  return (
    <span role="status">
      {status === "off" ? "The link no longer opens. This report stays here." : (
        <>
          Anyone who has the link can open this report until {parseDay(link.lastDay).toLocaleDateString("en-US", { dateStyle: "long" })}.{" "}
          {status === "failed" && "The link could not be turned off. "}
          <Button variant="link" className="h-auto p-0 text-sm font-normal underline" disabled={status === "saving"} onClick={turnOff}>
            {status === "failed" ? "Try again" : "Turn off the link"}
          </Button>
        </>
      )}
    </span>
  );
}
