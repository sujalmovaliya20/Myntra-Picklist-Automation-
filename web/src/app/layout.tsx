import React from 'react';
import './globals.css';

export const metadata = {
  title: 'Myntra Picklist Automation Hub',
  description: 'Manage your automated printing and validation picklist flows.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
