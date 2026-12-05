# Ketchup — Peer critique

**Reviewer:** w97li

## Summary

Ketchup helps groups plan gatherings by collecting availability and preferences, ranking possible times, and letting a host confirm the event in one shared workflow. In MP2, the team built a working prototype and tested it with a host and a guest planning a Halloween party, then used their feedback to remove guest account requirements and support whole-day availability.

## Strengths

- **The problem is concrete, and the proposed workflow addresses it directly.** The comparison with group chats, scheduling grids, and invitation tools explains where organizers currently have to move information between services. Collecting responses and carrying them through to a confirmed event gives Ketchup a clearer purpose than simply adding another availability poll.

- **There is meaningful implementation progress.** The slides describe event creation, guest responses, duration-aware ranking, and confirmation, while the video includes an application demo. This gives the team something usable to evaluate in MP3, rather than relying entirely on reactions to mockups.

- **User feedback has already changed the product.** Removing guest accounts addresses the tester's concern that texting was easier, and whole-day availability responds to the host's observation that precise slots are not always necessary. The reflection on synthetic testing was also useful: the team recognized that its AI tester did not provide the same insights as real users.

## Weaknesses and risks

- **The evaluation is too narrow to establish the benefit yet.** One host and one guest from the same party can reveal usability problems, but they do not establish that Ketchup reduces coordination work across different groups. The team acknowledges this, and it is particularly relevant because larger gatherings are part of the intended audience.

- **The ranking rule could hide uncertainty.** The slides say that Maybe responses count toward attendance, with Free responses breaking ties. A slot with many tentative attendees could therefore outrank one with fewer but more certain attendees. The presentation does not establish whether hosts understand that tradeoff or whether it produces plans people actually attend.

- **The product scope is broader than the evidence so far.** The abstract includes activity suggestions, budgets, dietary restrictions, and both web and mobile applications; the demonstrated progress mainly establishes the scheduling workflow. Adding each requested feature could make responding more work, undermining the low-friction guest experience that the first test showed was important.

## Suggestions for MP3

1. **Turn the planned comparison into an observed planning exercise.** Recruit several independent groups, including a larger club or friend group, and compare Ketchup with their usual chat and scheduling tools. Record organizer effort, follow-up messages, guest completion rate, and whether a plan is finalized; separate active planning time from time spent waiting for replies. Report host and guest results separately so convenience for one does not conceal extra work for the other.

2. **Test the ranking with concrete uncertainty cases.** For example, compare a slot with six Maybe responses against one with five Free responses, and ask hosts which they would choose before showing the recommendation. Display Free, Maybe, Busy, and unanswered counts beside each option, then use the test results to decide whether tentative attendance needs a different weight or a host-controlled setting.

3. **Choose one preference feature and test whether it helps reach a decision.** A small activity poll would be a manageable extension: show how its result and availability lead to the final event, while making extra guest questions optional. In the MP3 demo, narrate that complete path and identify which parts are implemented. This would demonstrate the central promise of combining scheduling and preferences without expanding every part of the abstract at once.

---

Materials reviewed: [abstract](https://git.uwaterloo.ca/secapstone/se2028-390/-/blob/main/mini-project2/ketchup/abstract.md), [slides](https://git.uwaterloo.ca/secapstone/se2028-390/-/blob/main/mini-project2/ketchup/slides.pdf), and [presentation video](https://www.youtube.com/watch?v=LZltAXznvd8).
