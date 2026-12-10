"use client";

import { useEffect, useRef } from "react";
import { useOrganizationList } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";

/** Zet de zojuist aangemaakte organisatie actief en gaat door naar het dashboard. */
export function Activeer({ organizationId }: { organizationId: string }) {
  const { isLoaded, setActive } = useOrganizationList();
  const done = useRef(false);

  useEffect(() => {
    if (!isLoaded || done.current) return;
    done.current = true;
    void setActive({ organization: organizationId }).then(() => window.location.assign("/dashboard"));
  }, [isLoaded, setActive, organizationId]);

  return (
    <p className="flex items-center gap-2 text-sm font-medium">
      <Loader2 className="size-4 animate-spin" /> Je dashboard wordt klaargezet…
    </p>
  );
}
