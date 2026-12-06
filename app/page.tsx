import { Credits } from "../components/credits/Credits";
import { LazyExplore } from "../components/explore/LazyExplore";
import { Hero } from "../components/hero/Hero";
import { LiveDataProvider } from "../components/live/LiveDataProvider";

export default function Home() {
  return (
    <main className="flex-1">
      {/* One poll of the live APIs for the whole page: the hero, Explore and the credits share it. */}
      <LiveDataProvider>
        <Hero />
        <LazyExplore />
        <Credits />
      </LiveDataProvider>
    </main>
  );
}
