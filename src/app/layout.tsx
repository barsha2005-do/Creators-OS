import type { Metadata } from 'next';
import { Providers } from "@/components/Providers";
import { AppLayout } from "@/components/AppLayout";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: 'creators-os',
  description: 'Converted to Next.js',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppLayout>
            {children}
          </AppLayout>
        </Providers>
      </body>
    </html>
  );
}
