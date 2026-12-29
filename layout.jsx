import './globals.css';
import Link from 'next/link';
export const metadata = { title: 'Record Book' };
export default function Layout({ children }) {
  return (<html lang="en"><body>
    <nav className="flex flex-wrap gap-5 bg-[#27352b] text-white p-4">
      <Link href="/">Account</Link><Link href="/submit">Submit a trophy</Link><Link href="/me">My records</Link><Link href="/admin/members">Members</Link><Link href="/admin/team">Team</Link><Link href="/record-book">Record book</Link><Link href="/report">My report</Link><Link href="/awards">Awards</Link><Link href="/program">Program listing</Link><Link href="/admin/review">Review</Link><Link href="/admin/import">Import</Link>
    </nav>
    <main className="max-w-3xl mx-auto p-4">{children}</main>
  </body></html>);
}
