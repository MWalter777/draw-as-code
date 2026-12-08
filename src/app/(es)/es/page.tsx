import { redirect } from 'next/navigation';

// "/" is handled by src/middleware.ts: guests are redirected to the landing page (/es/home),
// signed-in users see the studio at this address. This page only runs if the middleware
// did not (it never renders anything itself).
export const dynamic = 'force-dynamic';

export default function Page() {
  redirect('/es/home');
}
