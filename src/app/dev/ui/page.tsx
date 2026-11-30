// /dev/ui — the Buddy v2 design system on one page: every token and every UI primitive in every state, at phone width
// (dev only; 404 in production builds). Screen agents: build screens ONLY from what is shown here.
import { notFound } from "next/navigation";
import DevUi from "./DevUi";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevUi />;
}
