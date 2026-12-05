import { Hero } from "../components/hero/Hero";

export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      {/* Task 9: <Credits /> mounts here with id="credits" (the hero links to #credits). */}
    </main>
  );
}
