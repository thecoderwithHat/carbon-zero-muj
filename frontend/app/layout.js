import { Suspense } from 'react';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import Nav from '@/components/Nav';

export const metadata = {
  title: 'MUJ Net-Zero Tracker',
  description: 'Carbon emission tracking for Manipal University Jaipur',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {/* AuthProvider renders only in the browser; this is the fallback until then. */}
        <Suspense fallback={<div className="loading">Loading…</div>}>
          <AuthProvider>
            <Nav />
            {children}
          </AuthProvider>
        </Suspense>
      </body>
    </html>
  );
}
