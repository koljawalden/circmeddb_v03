import "./globals.css";

export const metadata = {
  title: "CircMedDB by Achim Kramer Lab",
  description: "Database for circamedian medicine",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1",
  icons: {
    apple: "https://cdn.prod.website-files.com/621e4e0cf1ad2b559b4dc3d8/645b8d2156fbe762197fd61e_aklab-webclip.png", // Apple Touch Icon
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Dynamische Favicons für Light & Dark Mode */}
        <link
          href="https://uploads-ssl.webflow.com/621e4e0cf1ad2b559b4dc3d8/6446a9a08bed1b883664cb5a_achimkramer_sun_icon-11.svg"
          rel="shortcut icon"
          media="(prefers-color-scheme: light)"
        />
        <link
          href="https://uploads-ssl.webflow.com/621e4e0cf1ad2b559b4dc3d8/6446a9a01e6d44e3c2fa3489_achimkramer_sun_icon_white.svg"
          rel="shortcut icon"
          media="(prefers-color-scheme: dark)"
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
