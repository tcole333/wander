# Writing a field note

Choose a moment a reader can picture in a particular place. Give the reader a reason
to follow a person, a question or a consequence to another place. The damaged convent
in Meknes, for example, raises a question about which earthquake a witness describes.

Add a `Draft` to an existing group here, or create a group like [tambora.ts](tambora.ts)
and include it in the call to `buildCatalog` in [catalog.ts](../catalog.ts). The order
of that list is the reading order.

- Keep the `id` stable. Use lowercase letters, digits and hyphens, starting with a letter.
  Write the page heading in `title`, its setting in `place` and a short map name in
  `anchor`. For the snow in New England, the map points to Cabot.
- Give the globe a point `at` in degrees, longitude first, and a view width in
  kilometres, `viewKm`. Pick a `kind` from [the event symbols](../../marks/eventSymbols.ts).
- Set `iso` to the day to visit and optionally `end` to the last day, both in the
  proleptic Gregorian calendar. The notebook prints these in Explore’s historical
  calendar. Supply `date` when the evidence supports a less precise caption, such as
  “Summer 1816”. Explain any disagreement in the text.
- Include a numeric `qid` only when the local event index identifies this particular
  event. Check the row in `build/out/ev/events.tsv.gz`. Several episodes can share a
  historical setting and each have its own place and date without a QID.
- Write in the present tense. Use one plain string per paragraph in `paras`.
  Place a link on the words that carry the connection, as in
  `The next year, New England sees [[snow|snow in June]].` The first sentence
  mentioning a page appears on that page as a backlink. Let the sentence stand on
  its own. Distinguish a comparison from a claim of influence in the prose.
- Give each account its `sources`, with a short title, a page or section where
  useful, and a direct HTTPS link. Cite evidence for the connection as well as
  the event.

From `app/`, run `npm test -- src/notebook/catalog.test.ts` and `npm run typecheck`.
Read the entry from both ends of every link and check the globe lands on the right
place and date.
