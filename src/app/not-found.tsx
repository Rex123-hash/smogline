import Link from "next/link";

export default function NotFound() {
  return (
    <section>
      <h1>That page isn&apos;t here</h1>
      <p>The plan you are looking for may have moved.</p>
      <Link href="/">Make a plan</Link>
    </section>
  );
}
