'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" data-testid="page-error">
      <h1>Something went wrong</h1>
      <p>The shop could not load this page.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
