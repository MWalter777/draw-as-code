import type { Metadata } from 'next';
import '@xyflow/react/dist/style.css';
import './globals.css';
import { Analytics } from '../components/Analytics';
import { adsConfig } from '../ads/config';

const adsense = adsConfig();

export const metadata: Metadata = {
  title: 'draw-as-code',
  description: 'Animated technical diagrams — draw visually or as code, watch data flow, export anywhere.',
  // AdSense checks this tag to verify the site (only when AdSense is the configured network).
  ...(adsense?.provider === 'adsense' ? { other: { 'google-adsense-account': adsense.client } } : {}),
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%236366f1'/><circle cx='9' cy='16' r='4' fill='white'/><circle cx='23' cy='9' r='4' fill='white'/><circle cx='23' cy='23' r='4' fill='white'/><path d='M12 15l8-5M12 17l8 5' stroke='white' stroke-width='2'/></svg>",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
