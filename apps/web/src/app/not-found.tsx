import Link from 'next/link';

export default function NotFound() {
  return (
    <section data-testid="not-found">
      <h1>Not found</h1>
      <p>
        That page does not exist. <Link href="/">Back to the catalog</Link>
      </p>
    </section>
  );
}
