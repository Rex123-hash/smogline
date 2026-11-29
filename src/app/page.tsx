import { StartScreen } from "@/features/profile/StartScreen";

/** Screen A: the tool itself, no landing page. The one h1 names what the page does. */
export default function StartPage() {
  return (
    <>
      <h1 className="visually-hidden">Smogline: plan tomorrow around the smog</h1>
      <StartScreen />
    </>
  );
}
