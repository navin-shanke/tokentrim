# TokenTrim retrospective

## 1. What was the hardest bug, and how did I find it?

The hardest bug for me to pin down was a button that sometimes worked. I could click Cost Report and end up on Review Workload. If I clicked Share & Export next, the screen barely changed. Later in the same session, both buttons would work. The first thing I questioned was why the header repeated the steps already on the page. I asked for a closer look at what happened after each click.

The important difference was whether I had confirmed the workload. Both buttons led to Review until confirmation. Editing a job cleared that confirmation, so I could make the problem reappear just by changing the request count. The app was protecting the calculation, but the header offered actions I could not take.

I kept the confirmation rule and removed the competing links. Now there is one progress row, with Results and Share locked until the numbers are ready. The most useful check was to finish an audit, go back, change one value and try to open the old result. The browser tests now check that sequence on phone and desktop, including whether the previous share link is still available.

## 2. Which decision did I reverse, and what changed my mind?

I wanted new models and price changes to feed straight into recommendations. I had a simple question in mind. If a provider cuts its rates tonight, why should someone using TokenTrim tomorrow get yesterday’s answer?

The price comparison changed my mind. For DeepSeek V4 Pro, one source showed $0.66 per million input tokens and $1.98 per million output tokens. The interactive rate in our catalog was twice that. The cheaper pair matched an off-peak window. Using it for a support bot that has to reply immediately would make a plan look affordable on terms the user could not meet.

I decided to keep discovery separate from the estimate people save. Visitors can browse recent OpenRouter listings. The calculator uses a dated catalog with reviewed rates, limits and task ratings. That leaves a real weakness. A genuine price cut can take time to reach the calculator.

I accepted that delay for this release. If I automate price updates later, I want to match the exact model, host and billing conditions first. A saved report should still explain the figures its reader saw on the day it was created.

## 3. How did the intake prompt evolve?

The first version gave the language model too much freedom when it named a model. One input that failed the intake validation check was `"modelId": "gpt-4-turbo"`. That value is recorded in the early test notes in [PROMPTS.md](./PROMPTS.md). I don’t have the original sentence that produced it. A short reconstruction of the problem is “We use GPT-4 for 40,000 support chats a month.”

The distinction I had missed was between a broad family name and an exact model ID. For a broad description the prompt can suggest a catalog entry and let the user check it. If someone explicitly names a model the catalog does not contain, quietly substituting another model would change the starting bill.

The revised prompt builds its list of valid IDs from the pricing catalog. It also asks for separate jobs and marks assumptions for review. The server checks the result before it reaches the calculator. In a repeatable offline check, the same support job failed validation with `gpt-4-turbo` and passed with `gpt-4o`. That comparison checks the validator. It doesn’t establish which model a particular customer actually used, so the user still confirms the choice.

## 4. How did I use AI coding tools, and where did I catch a mistake?

I used Antigravity with Gemini for implementation and debugging. I also used ChatGPT and Codex to review the assignment, compare the code with the requirements, prepare changes and run independent checks. AI helped draft this retrospective too. Inside TokenTrim itself, Gemini turns a description into editable fields. I wanted the financial arithmetic to be something I could explain with a calculator.

I caught a navigation issue after the agent had reported that it had checked the screens. The same steps still appeared in more than one place on the version I tried. I asked for the actual clicks to be checked, including what happened before I confirmed a workload. I also learned to check which version I was looking at. A local fix could pass while the public site still had the previous header.

A separate review caught a mistake in the written handoff. The agent had counted five retrospective answers, but the first one described features I had cut instead of the hardest bug. I went back to the five questions in the brief.

That experience changed what I asked for during verification. For the price engine, I wanted examples where the recommended model cost more, because a savings-only display could hide an increase. For email, a successful server response was only part of the check. I received the message in Gmail and shared it for comparison against the public report. Both showed $834.56 a month and $10,014.72 a year.

## 5. How do I rate myself?

- **Discipline — 10/10.** I worked on TokenTrim every day from 15 to 20 December and deployed the tested build on the 20th, leaving 21 December for a final review before the submission deadline.
- **Code quality — 9/10.** I separated `src/app/page.tsx` into four dedicated panel components (`DescribePanel`, `ReviewPanel`, `ResultsPanel`, `SharePanel`), four custom hooks (`useWorkload`, `useNavigation`, `useDemo`, `useReport`), shared formatting/workload utilities, and strict Zod boundaries, backed by 81 automated tests across 12 files and 19,440 pricing scenarios. Keeping the reviewed local pricing catalog aligned with live OpenRouter feeds still takes manual verification, which keeps me from claiming a 10.
- **Design sense — 9/10.** I noticed that two apparently different actions led to the same screen and pushed for a simpler path, though I should have checked the narrow percentage fields earlier on a phone.
- **Problem-solving — 9/10.** I kept asking what happened after a click, a reload or a changed assumption, and the answers led to repeatable tests for failures that a single successful demonstration had missed.
- **Product thinking — 9/10.** I questioned whether the cheapest recommendation would actually help someone who already cached most of their input, and I still need more evidence from paying teams about what would make them switch.
