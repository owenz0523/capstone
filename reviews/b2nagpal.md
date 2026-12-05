# Review by b2nagpal

## Summary

Ketchup is a web app for planning group hangouts through a single shared link. The host sets up an event and sends the link. Guests fill in their availability as Free, Maybe, or Busy, with no sign-up. Ketchup then ranks the possible times, and the host picks one and tracks RSVPs.

## Positive Points

- **Easy to see where Ketchup fits:** The competitor table compares When2Meet, Doodle, Partiful, and group chat side by side, so the gap you're aiming for is obvious at a glance.
- **A prototype that covers the whole flow:** From creating an event to confirming a time, every step works, and it was used to plan a real Halloween party rather than only demoed.
- **The best-times screen shows what the host needs to decide:** It lists who is free for each time, lets the host pick a start time anywhere inside the window that works for the group, and confirms in one click.
- **Guests can say more than yes or no:** Free, Maybe, and Busy, by day or in time ranges, with "Free all day" and "Maybe all day" shortcuts, capture uncertainty that a plain poll misses.

## Weaknesses and Risks

- **What sets Ketchup apart doesn't show up in the product yet:** Guests are asked what sounds fun, but that answer never affects the ranking, which only counts attendance. As it stands, a user could reasonably see it as When2Meet with an RSVP list added. A bigger platform like Partiful could also add scheduling later.
- **The target user isn't consistent:** The abstract talks about small casual hangouts, while your slides and video say Ketchup is best for larger gatherings. These need different things. For a small group, Ketchup has to beat a few text messages on speed, while for a big group it needs fast responses and a way to handle people who must attend.
- **Guests are only identified by a typed name:** With no accounts, two people named Sam can't be told apart, a guest can't come back to edit their answer, and anyone with a forwarded link can answer as anyone. This also seems to conflict with the RSVP summary's "no response" count, since you need to know who each invitee is to know who hasn't answered.
- **"Most attendees first" can pick the wrong time for larger groups:** A time that fits 30 of 40 people might skip the one person who has to be there, like the host or a club exec. I'm also not sure what Ketchup shows when there's no good overlap at all, and I didn't see time zones mentioned, which could matter for students on co-op in different cities.

## Suggestions for MP3

1. **Start the preferences idea small.** Before building suggestions, show the host a summary of what guests entered on the confirm screen (for example, "3 vegetarian, budget under $20") and see whether hosts actually use it to pick a place. If they do, that's the signal to build real suggestions on top of it.
2. **Make responding faster.** You could offer an optional Google Calendar connection that pre-fills when a guest is free (the Calendar API has a free/busy endpoint), keeping it optional so the no-account flow stays. Another option is a tap-or-drag grid like When2Meet, or presets like "evenings" and "weekends." Either way, make the default daily hours fit social events.
3. **Give each invitee their own link.** If you send links by invite list, a unique token per person ties each answer to a guest, lets them edit it later, stops impersonation, and makes the "no response" count real. For open links, you could store an edit token in the browser.
4. **Add must-attend people and show who's missing.** Let the host mark required guests and rank those times first, and show who can't make each time (you already show who's free).
5. **Plan for when nobody overlaps.** If the best time fits fewer than about half the group, show the closest options, let the host run a quick vote between the top two or three times, or suggest a second date instead of just showing a weak top pick.

Overall, I thought your presentation was clean and easy to follow, and the slides matched the course sections well. One thing I'd change is that the screenshots are small at video size, so cropping to the part that matters would help. Good luck with MP3!
