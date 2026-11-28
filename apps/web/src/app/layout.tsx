import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Shop',
  description: 'A small sample shop.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="brand" data-testid="nav-home">
            Shop
          </Link>
          <Link href="/cart" data-testid="nav-cart">
            Cart
          </Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
