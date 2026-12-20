import { Container, CtaButton } from "@/components/ui";
import { Icon } from "@/components/Icon";

export default function NotFound() {
  return (
    <section className="p-2 sm:p-3">
      <div className="arc-deco rounded-[1.6rem] bg-navy-900 px-6 pb-24 pt-40 text-center text-white sm:rounded-[2rem]">
        <Container>
          <Icon name="halo" size={48} className="mx-auto text-lime-400" />
          <h1 className="mt-6 text-[44px] font-medium sm:text-[60px]">We couldn’t find that page.</h1>
          <p className="mx-auto mt-4 max-w-lg text-white/70">It may have moved. Try the search, or head back home.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <CtaButton href="/">Back to Home</CtaButton>
            <CtaButton href="/contact" variant="ghost">Contact Us</CtaButton>
          </div>
        </Container>
      </div>
    </section>
  );
}
