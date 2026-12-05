## Summary

Ketchup is an application that helps groups plan hangouts by bringing availability, preferences, and event confirmation into one place. For MP2 specifically, the team built a working prototype where hosts create events, guests share their availability, and an algorithm suggests suitable times for the host to choose from.

## Strengths

- Clear explanation of what makes Ketchup different: The comparison with existing tools helped me understand why someone would use Ketchup. Bringing the different planning steps together addresses the hassle of switching between group chats, scheduling polls, and invitations.

- A working flow from start to finish: The prototype covers the whole planning process, which gives users something concrete to try and provide feedback on.

- Good use of user feedback: Removing guest account requirements and adding whole-day availability were practical changes based on what testers found inconvenient. I also appreciated the reflection on why synthetic testing was less useful than feedback from real people!

## Weaknesses and risks

- Testing is still quite limited: The feedback from one host and one guest is a useful start but larger groups could run into different problems, especially when people respond late or change their availability. More testing would help show whether Ketchup actually makes coordination easier than the tools people already use.

- The “best” time may depend on more than just attendance: The slides explain that “maybe” counts toward attendance, with ties favoring more “free” responses. That is a clear rule, but a top-ranked time could still rely on uncertain attendance or exclude someone essential. It would be useful to test whether this matches how hosts actually choose a time.

## Suggestions for MP3

1. Make the time rankings easier to understand: Make the existing ranking rule visible beside each option, with a breakdown like “two free,  one maybe, one busy.” Test whether hosts prefer a smaller confirmed group over a larger uncertain one, and consider letting them mark essential attendees. Include cases with no shared free time.

2. Consider adding calendar support: I personally find calendar integration really helpful for keeping track of plans. An “Add to calendar” button or .ics export could be a reasonable first step. It would also be useful to think about how guests get updated if the host changes the time.

3. Use testing to decide where to polish the UI: Ask someone unfamiliar with the app to create an event and submit availability on their phone. Watch where they hesitate, and use that to improve labels, spacing, and how clearly the app shows whether a plan is tentative or confirmed.
