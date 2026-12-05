# Review by a47moham

## Summary
This project is a planning app for social gatherings that puts availability, preferences, and invites in one place. Hosts invite guests, collect their availability, dietary restrictions, budgets, and activity preferences, and the app suggests times and activities. Once the host confirms, it creates a shared event page with details and RSVPs.

## Strengths
- Solves a real problem. Most people have been in a group chat where a hangout falls apart because nobody can agree on a time or place.
- There is clear value. Combining availability and preferences into one platform is a real improvement over switching between multiple apps.
- User-focused evaluation. Testing with real event planners and comparing against their current workflow is the right way to judge an app like this.

## Weaknesses and risks
- There is a lot of competition. Competitors like Partiful already cover a lot of the problem the platform is trying to solve. Being an all in one platform may not be enough of an edge unless the app is noticeably faster or easier than what people already use.
- More work for guests. Guests have to fill in availability, dietary restrictions, budget, and preferences. If guests don't respond, the app can't make good suggestions, and the host ends up having to text the group chat.
- The suggestion feature isn't explained. This seems like the main technical part of the project, but it isn't clear how suggestions will be made. Will it be rule-based or make use of an LLM, for example?
- Vague evaluation. The evaluation has no concrete metrics, and "quality/quantity of gatherings" would be hard to measure in a short testing period.

## Suggestions for MP3
1. Make the guest flow as fast as possible. Let guests respond through a link with no account, keep the form short, and track how many invited guests actually complete it.
2. Use concrete metrics in user testing. For example, measure how long it takes to finalise an event compared to a group chat. That gives clearer results than general feedback on how intuitive the app feels.