import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CampusFix AI | M.A.M. College of Engineering & Technology (MAMCET) - IT Department',
  description:
    'Official institutional facility problem reporting and resolution management system for M.A.M. College of Engineering & Technology (MAMCET) Department of Information Technology. “Science is about knowing, Engineering is about doing.”',
  icons: {
    icon: '/images/mamcet-logo.png',
    apple: '/images/mamcet-logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth overflow-x-hidden">
      <head>
        <link rel="icon" href="/images/mamcet-logo.png" />
      </head>
      <body className="min-h-full w-full flex flex-col bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
