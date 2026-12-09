# Reviewer guide

## Setup

Follow the [README setup](../README.md#local-setup). In `backend/.env`, configure a working AI provider and `NEWS_API_KEY`. Set `ENABLE_DEMO_TOOLS=true` and restart the backend to make **Next moment in Alex’s life** available. Use the app backed by PostgreSQL for this walkthrough.

## Как проверить

1. **Memory across visits.** Send “My dog is called Rex.” Wait for Alex to reply, then open **Memory** and check that the fact was saved. Reload the page or close it and return later. Ask “What’s my dog’s name?” **Expected:** Alex says Rex. The fact remains available after reload.
2. **Mood and its reason.** Send “Great, thanks!” Open **Alex’s mood → Recent mood changes**. **Expected:** The list shows a positive sentiment reason and the actual mood delta, up to +0.10 for these two words. At the upper mood bound, the delta can be smaller. The original record is labelled **Initial mood** when it is in the displayed history.
3. **Story progression.** Click **Next moment in Alex’s life** until Daniel, Sophie, or James advances. Read the new stage description and ask Alex what happened. Then ask for a detail the stage does not provide, such as the interviewer’s name. **Expected:** One stage advances per click. Alex describes the recorded event and should say they do not know the missing detail. Check the answer against the stage description.
4. **News citations.** Read the news panel, then ask Alex about one of the displayed headlines. Open the source chip. **Expected:** A sourced reply displays **Real news**, the article title and outlet. The chip opens the matching article in a new tab. If the feed is unavailable or empty, chat still works and Alex should say the requested news is unknown.
5. **Style adaptation.** Set **Reply length** to **MEDIUM** in Preferences if it is already **SHORT**. Send “Please answer shorter” or “Ответь короче.” Reopen **Preferences**. **Expected:** Current reply length is **SHORT** and the adaptation log shows **Medium → Short**.
6. **Feedback and reset.** Ask for Alex’s thoughts on football. Give the football reply a thumbs-up and open **Preferences**. **Expected:** The football weight goes up by 0.10 unless it is already at the upper bound. The log records the change. Choose **Reset adaptation** and **Confirm reset**. The weights return to 1.00, initiative to 0.60, formality to 0.20, and length to **MEDIUM**. Chat, memories and mood history stay available.
7. **Saved message and retry.** Disable the selected AI key in the backend environment and restart the backend. With a fallback chain, disable the other configured keys too. Send a message. **Expected:** The user message stays in chat and the app shows **Reply failed — your message is saved** with **Retry**. Restore the working key, restart the backend, and click **Retry**. Alex adds a reply to the saved message without duplicating it.

At a 375 px viewport, check that the chat comes first, the composer remains reachable, the sidebar sections expand individually, and the page has no horizontal scrolling. At 1440 px, chat and sidebar should sit side by side.
