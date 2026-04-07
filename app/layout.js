export const metadata = {
  title: "Daily Briefing",
  description: "Global Market Intelligence — top financial & geopolitical stories from WSJ, NYT, and Bloomberg.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
