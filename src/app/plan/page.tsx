import Link from "next/link";
import { z } from "zod";
import { PlanView } from "@/features/plan/PlanView";

/** The plan URL carries only place and day (validated here); the household stays in the browser. */
const paramsSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().trim().min(1).max(120),
  day: z.enum(["today", "tomorrow"]).catch("today"),
  view: z.enum(["community", "household"]).catch("household"),
});

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const parsed = paramsSchema.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <section className="page-empty">
        <h1>Smogline</h1>
        <p>Choose a place on the start page to see a plan.</p>
        <Link href="/">Choose a place</Link>
      </section>
    );
  }
  const { lat, lon, name, day, view } = parsed.data;
  return <PlanView lat={lat} lon={lon} name={name} day={day} community={view === "community"} />;
}
