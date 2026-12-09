import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Zonder naam in de link: maak een eigen link aan, zodat niemand bij iemand anders' gegevens komt. */
export default function ProbeerIndex() {
  redirect(`/probeer/${randomBytes(4).toString("hex")}`);
}
