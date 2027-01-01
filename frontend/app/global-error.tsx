"use client";

/** The last resort, when even the root layout failed. It cannot use anything that might be broken too. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", color: "#0a0c1f", background: "#eceefc", padding: "15vh 1.5rem", textAlign: "center" }}>
        <title>CareVoyage</title>
        <h1>This page could not be loaded</h1>
        <p>The problem is on our side. Please try again in a moment.</p>
        <button type="button" onClick={reset} style={{ marginTop: "1rem", padding: "0.8rem 1.5rem", borderRadius: 99, border: 0, background: "#0a0c1f", color: "#fff", font: "inherit" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
