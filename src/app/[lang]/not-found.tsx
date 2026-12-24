import { Container, Cta } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Rich } from "@/components/Rich";
import { getContent } from "@/lib/i18n/site";

export default async function NotFound() {
  const p = (await getContent()).notFound.page;
  return (
    <section className="p-2 sm:p-3">
      <div className="arc-deco rounded-[1.6rem] bg-navy-900 px-6 pb-24 pt-40 text-center text-white sm:rounded-[2rem]">
        <Container>
          <Icon name="halo" size={48} className="mx-auto text-lime-400" />
          <h1 className="mt-6 text-[44px] font-medium sm:text-[60px]">{p.title}</h1>
          <p className="mx-auto mt-4 max-w-lg text-white/70"><Rich text={p.text} /></p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Cta c={p.primary} />
            <Cta c={p.secondary} variant="ghost" />
          </div>
        </Container>
      </div>
    </section>
  );
}
