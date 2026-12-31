import { expect, test } from "bun:test";
import { loadAlbums } from "../src/modules/albums";
import { loadFeeds } from "../src/modules/feeds";
import { loadJournalFromCMS } from "../src/modules/journal";
import { loadJourneyFromCMS } from "../src/modules/journey";
import { loadNow } from "../src/modules/now";
import { loadStory } from "../src/modules/story";
import { loadWorksFromCMS } from "../src/modules/works";

const DEAD_CMS = "http://127.0.0.1:1";

test("all modular-monolith repositories degrade cleanly when PocketBase is unreachable", async () => {
  const [story, now, feeds, albums, works, journey, journal] = await Promise.all([
    loadStory(DEAD_CMS),
    loadNow(DEAD_CMS),
    loadFeeds(DEAD_CMS),
    loadAlbums("trails", DEAD_CMS),
    loadWorksFromCMS(DEAD_CMS),
    loadJourneyFromCMS(DEAD_CMS),
    loadJournalFromCMS(DEAD_CMS),
  ]);

  expect(story.source).toBe("fallback");
  expect(story.data).toHaveLength(5);
  expect(story.data[0].era).toBe("TK");
  expect(story.data[4].era).toBe("Kuliah");

  expect(now.source).toBe("fallback");
  expect(now.data.headline.length).toBeGreaterThan(10);

  expect(feeds.source).toBe("fallback");
  expect(feeds.data.films.length).toBeGreaterThan(0);
  expect(feeds.data.music.albums.length).toBeGreaterThan(0);
  expect(feeds.data.games.length).toBeGreaterThan(0);

  expect(albums.source).toBe("fallback");
  expect(albums.data).toEqual([]);

  expect(works).toBeNull();
  expect(journey).toBeNull();
  expect(journal).toBeNull();
});
