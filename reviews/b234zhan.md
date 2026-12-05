# Review by b234zhan

**Team reviewed:** ketchup (Ketchup)
**Based on:** MP2 abstract, MP2 slides and MP2 video (https://youtu.be/LZltAXznvd8)

## Summary

Ketchup is a web app that takes a group from "when is everyone free?" to a confirmed event through one link. A host creates an event, guests mark availability (Free, Maybe or Busy) without making an account, Ketchup ranks the best times by attendance, and the host confirms and sees an RSVP summary. The bet is that combining what people currently spread across a group chat, When2Meet, a poll and Partiful into one flow removes enough friction that more gatherings actually happen. In MP2 the team built this as a working end-to-end prototype and tested it with two people planning a Halloween party, then changed the product based on what they said.

## Strengths

- **Problem: clear positioning against real competitors.** Slide 2 states who it's for, the edge, how to reach users and how to prove it, and the competitor table (slide 3) shows exactly which gap each existing tool leaves. It's one of the clearest problem framings I've seen in this course, and it's a problem most students will recognize.
- **Results: a working prototype that covers the full flow.** Create, respond, rank and confirm all exist (slide 4), and the ranking rule is stated precisely (most attendees, Maybe counts, ties favour more Free, event duration respected). The screen-recorded demo (about 2:03–2:43) makes it concrete.
- **Process: user feedback actually changed the product.** One tester found that needing an account made texting seem easier, so guests now respond without one; the other said time slots didn't always fit, so whole-day availability was added (slide 5). Closing the loop like that within one iteration is exactly what the course asks for.
- **Process: an honest AI section.** The team tried synthetic user testing with Claude's computer-use agent, found it gave few real insights compared with real users, and said so (slide 7). Reporting what didn't work is more useful to the class than another "AI saved us time".
- **Presentation video: well organized.** The slides follow the course's required sections in order, the visual design is clean and consistent, and the video fits within five minutes (4:58).

## Weaknesses and suggestions

- **Solution: the main differentiator isn't visible yet.** The abstract's edge is using preferences (dietary needs, budget, activities) to suggest what to do and when. The guest form already has a "What sounds fun?" picker (video, around 2:30), but the ranking uses attendance only and no suggestion appears. Without that, a skeptical user will see the product as When2Meet plus an RSVP list.
  *Suggestion:* either make preferences change the output (for example, suggest a place that fits everyone's budget and dietary needs) and test whether hosts use it, or reposition around being the fastest way to a confirmed time. Right now the pitch promises more than the product shows.
- **Results: two testers can't support the claims yet.** Slide 2 says Ketchup is "best for larger gatherings", but the only test was one host and one guest planning one party. The planned before/after comparison against chat plus When2Meet hasn't happened yet. The team says this itself on the lessons slide, which is the right conclusion.
  *Suggestion:* recruit five or more real groups of five or more people (club socials, study groups) who are planning an actual event. Have some use Ketchup and some use chat plus When2Meet, and measure time to a confirmed plan, number of messages, and how many invited people responded.
- **Solution: Maybe counts as attending.** That can put a time at the top that depends on several uncertain people, without the host noticing. And since guest friction is the main thing Ketchup claims to remove, the guest flow is where drop-off will show up.
  *Suggestion:* show Maybe respondents separately in the ranking, and track how many guests open the link, how many respond, and how long they take. Those are the numbers that prove the core claim.
- **Presentation video: the demo skips the steps that matter most.** The 40-second demo plays without narration and stops before ranking and confirming, which are the two steps that set Ketchup apart from When2Meet. In the slides PDF the demo page is an empty placeholder, so someone reading only the PDF misses it.
  *Suggestion:* narrate a shorter demo that goes straight to "guests responded, here's the ranked list, host confirms". Put a screenshot of the ranked list in the PDF.
- **Process: the abstract hasn't moved since MP1.** Apart from the video link and an AI note, the MP2 abstract is the same text as MP1, so it doesn't reflect the prototype, the testing or the changes.
  *Suggestion:* update the abstract for MP3 with what was built, what testers said, and what you'll measure next.
