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
      <PageTitle title="Images" lead="Upload photos here, or straight from any image field while editing. Use “Choose image” in the editor to put one on the website." />
      <div className={card}>
        <MediaLibrary initial={items} />
      </div>
    </div>
  );
}
