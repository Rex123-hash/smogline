"use client";

/** Last-resort error screen. No error details are shown, only a way to try again. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section role="alert">
      <h1>Something went wrong</h1>
      <p>Your plan could not be shown. Nothing was saved or sent anywhere.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
