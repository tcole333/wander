// The published walks in plaque order. Their reading pages use the authored beat ids as anchors.
export const storyIds = ['tambora', 'magellan'] as const;

export function articlePath(story?: string, beat?: string): string {
  if (!story) return '/stories/';
  return `/stories/${encodeURIComponent(story)}/${beat ? '#' + encodeURIComponent(beat) : ''}`;
}
