// Every story, for the Jig page (jig/main.ts) and for the story tests (tests/stories-test.ts).
// The stories are outside app/, so the app does not load them.
export const allStories: Record<string, unknown> = import.meta.glob('../stories/**/*.story.gts', {
  eager: true,
})
