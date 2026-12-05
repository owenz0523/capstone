# Ketchup Peer Critique

## Summary

Ketchup is a group hangout planner that tries to replace the usual combo of a group chat, When2Meet and a poll with a single shared link. For MP2 the team built the complete flow: a host creates an event (sets a duration, date range, and daily hours), then shares the link. Guests mark their availability as Free, Maybe or Busy on whole days or 30-minute slots, no account needed. Ketchup ranks the possible times by total attendance (Maybe counts toward the total, ties broken by more Free responses, and it only shows windows long enough to fit the event). The host picks a time and gets an RSVP summary. Two testers used it to plan a Halloween party. Their feedback led the team to drop the guest account requirement and add whole-day availability.

## Strengths

- Dropping the guest account was the right call. A big reason When2Meet still gets used is that you can fill it out in 30 seconds without signing up for anything. If you're trying to get a group of people to respond to a scheduling poll, any extra friction costs you responses, so removing the signup was important.
- The ranking accounts for event duration. On When2Meet you have to eyeball the grid and mentally check whether a two-hour window actually lines up for everyone. Ketchup filters out times where the event wouldn't fit, so the host doesn't have to do that.
- They laid out their evaluation plan early on the positioning slide: usability sessions and a comparison against group chat plus When2Meet. That's concrete and doable within the term.
- The AI section was honest and specific. They tried Claude's computer-use agent as a synthetic tester, it didn't work like a real user would, and they said so plainly rather than spinning it as a success.

## Weaknesses and Risks

- The competition table says Partiful assumes the date/time is already decided, but Partiful actually has "Find a Time" where the host proposes some time options, guests vote, and once the host picks one the votes become RSVPs. That's pretty close to what Ketchup does, and Partiful is already popular with students.
- Every guest counts equally in the ranking. In practice, sometimes one person has to be there (the birthday person, the one with the car, whoever's hosting). A time slot that works for 7 out of 8 people but not that person is useless.
- The ranking is based only on people who've responded so far. Group plans usually stall because a few people haven't filled it out yet, and the host currently can't see who's missing. They'd still have to go back to the group chat and ask.
- The event creation form takes phone numbers for invites, implying SMS. That's a per-message cost and means you're storing people's phone numbers. Most of the time the planning is already happening in a group chat, so just sharing a link there could be enough.
- The embedded demo clip has no voiceover and only covers event creation. The guest response view, ranked results and host confirmation never appear on screen, even though those are the parts that distinguish Ketchup from existing tools. Narrating the full flow would make the value proposition much clearer.
- The whole product was tested by two people planning one Halloween party. That is not enough to evaluate a scheduling tool meant for groups of varying sizes and contexts. The team acknowledges the sample is thin, but the results section still draws conclusions from it.
- The abstract mentioned activity suggestions, budgeting and dietary preferences, but none of that is in the MP2 build. If the project stays focused on scheduling only, the team will need to argue that scheduling alone is a big enough problem for a capstone, given how many scheduling tools already exist.

## Suggestions for MP3

1. Fix the Partiful comparison. Partiful's "Find a Time" only lets guests pick from options the host already chose. Ketchup has guests enter their real availability and then ranks all the possibilities, which is more useful when the host has no idea what times work. That distinction should be front and center.
2. Add a "required" flag for guests so the ranking only considers times when those people are free. It's a small feature and easy to A/B test with users.
3. Show the host who hasn't responded, add a deadline, and give them a reminder link to send out. Tracking how many people opened the link vs. how many actually submitted would also tell you whether the drop-off is at the form or at getting people to click.
4. Invest in the link itself before adding SMS. An Open Graph preview showing the event name, how many people have responded, and the deadline would go a long way in iMessage, Instagram DMs or Discord.
5. Stick with scheduling depth (required guests, non-responder tracking, better link sharing) instead of branching into general event planning features. That gives the project more substance without blowing up the scope.
