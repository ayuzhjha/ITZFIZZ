import Hero from "@/components/Hero";
import MagneticCursor from "@/components/MagneticCursor";

export default function Home() {
  return (
    <>
      <MagneticCursor />
      <main className="relative bg-[#0a0a0a]">
        <Hero />
      </main>
    </>
  );
}
