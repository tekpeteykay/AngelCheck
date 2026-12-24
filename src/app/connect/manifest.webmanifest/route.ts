// The app's name, icon and start page. Its scope is /connect only, so no website page counts as part of the app.
export const dynamic = "force-static";

export function GET() {
  const shot = (n: string, label: string) => ({ src: `/connect-app/${n}.jpg`, sizes: "780x1688", type: "image/jpeg", form_factor: "narrow", label });
  const icon = (n: string, sizes: string, purpose = "any") => ({ src: `/connect-app/${n}.png`, sizes, type: "image/png", purpose });
  return Response.json(
    {
      id: "/connect",
      name: "AngelCheck Connect",
      short_name: "AngelCheck",
      description: "Book visits, follow them as they happen and stay in touch with your AngelCheck visitor.",
      start_url: "/connect",
      scope: "/connect",
      display: "standalone",
      orientation: "portrait",
      background_color: "#081540",
      theme_color: "#e9eee6",
      lang: "en-GB",
      categories: ["lifestyle", "health"],
      icons: [icon("icon-192", "192x192"), icon("icon-512", "512x512"), icon("maskable-512", "512x512", "maskable")],
      shortcuts: [
        { name: "Book a visit", url: "/connect/book", icons: [icon("icon-192", "192x192")] },
        { name: "My visits", url: "/connect/visits", icons: [icon("icon-192", "192x192")] },
        { name: "Messages", url: "/connect/messages", icons: [icon("icon-192", "192x192")] },
      ],
      screenshots: [shot("screen-home", "Everything at a glance"), shot("screen-visit", "Follow a visit as it happens"), shot("screen-book", "Book in a minute")],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
