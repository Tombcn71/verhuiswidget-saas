import { redirect } from "next/navigation";

// De nieuwe homepage staat nu op /.
export default function Nieuw() {
  redirect("/");
}
