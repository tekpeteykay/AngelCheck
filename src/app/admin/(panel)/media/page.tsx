import { requireAdmin } from "@/lib/admin-auth";
import { listMedia } from "@/lib/db";
import { MediaLibrary } from "../../_components/MediaLibrary";
import { PageTitle, card } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function Media() {
  await requireAdmin();
  const items = await listMedia();
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Photos, GIFs &amp; videos" lead="Upload here, or straight from any picture spot while editing. Every picture on the website can be a photo, an animated GIF or a short looping video." />
      <div className={card}>
        <MediaLibrary initial={items} />
      </div>
    </div>
  );
}
