import Link from 'next/link';
import en from '../../messages/en.json';
// Outside any language (no locale layout): plain English page with its own
// <html>, as the root layout only passes children through.
export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr">
      <body>
        <main className="wrap empty-state" id="main">
          <p className="kicker">Stella Sharm Tours</p>
          <h1>{en.notFound}</h1>
          <Link href="/en" className="button ink">
            {en.home}
          </Link>
        </main>
      </body>
    </html>
  );
}
