import { Wix_Madefor_Display, Wix_Madefor_Text } from "next/font/google";

const display = Wix_Madefor_Display({
  variable: "--font-display-src",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const text = Wix_Madefor_Text({
  variable: "--font-text-src",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

/** For the <html> element of each root layout. */
export const fontClasses = `${display.variable} ${text.variable} antialiased`;
