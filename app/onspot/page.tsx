import { redirect } from "next/navigation";

// Staat nu als sectie op de softwarepagina.
export default function Page() {
  redirect("/software#locatie");
}
