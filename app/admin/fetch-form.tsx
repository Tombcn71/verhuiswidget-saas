"use client";

import { useActionState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchProspectsAction, type FetchState } from "./actions";

const initial: FetchState = { status: "idle" };

export function FetchForm() {
  const [state, action, pending] = useActionState(fetchProspectsAction, initial);
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" disabled={pending}>
        <MapPin /> {pending ? "Zoeken…" : "Haal 10 kleine verhuizers"}
      </Button>
      {state.message && (
        <p className={state.status === "error" ? "text-sm text-destructive" : "text-sm text-emerald-600"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
