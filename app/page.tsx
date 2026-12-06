import { Credits } from "../components/credits/Credits";
import { LazyExplore } from "../components/explore/LazyExplore";
import { Hero } from "../components/hero/Hero";
import { LazyStory } from "../components/story/LazyStory";
import { LiveDataProvider } from "../components/live/LiveDataProvider";

export default function Home() {
  return (
    <main className="flex-1">
      {/* One poll of the live APIs for the whole page: the hero, Story, Explore and the credits share it. */}
      <LiveDataProvider>
        <Hero />
        <LazyStory />
        <LazyExplore />
        <Credits />
      </LiveDataProvider>
    </main>
  );
}
