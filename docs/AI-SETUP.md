# Enable AI to draft and revise presentations

Studio can draft decks and revise slides with your own provider account. The Windows app includes a local AI helper and native settings screen; no separate backend setup or terminal is required. Provider usage may incur charges.

## Windows app setup

1. Download the latest Windows release, extract the complete ZIP and open **Presentation Studio AI.exe**.
2. Click **AI settings** in the launcher or the button in the editor. The settings window opens in Windows, outside the browser.
3. Choose **openai**, **groq**, **anthropic**, or **custom**.
4. Enter a model ID available to your provider account and your own API key. Presets fill in the endpoint and API format.
5. Leave **Remember settings and key** unchecked for session-only use, or check it to save encrypted settings for your Windows account.
6. Choose **Test connection**. This sends a small synthetic request and can use provider credits. A failed test does not change your slides.
7. Choose **Apply settings**, return to Studio, then use **Create with AI or notes > Draft with AI** or select a slide and choose **Refine**. If the browser was already open, return focus to it or reload to refresh connection status.

**Forget key** clears the current configuration and removes any saved encrypted copy. It does not revoke the key at the provider; use the provider dashboard to revoke it if needed. Changing provider clears the old key field to avoid accidentally sending it elsewhere.

Keys do not enter browser storage, slides, exports or the download. Optional saved settings use Windows DPAPI for the current user and are stored outside the installation folder at `%LOCALAPPDATA%\PresentationStudio\ai-settings.bin`. Session-only settings stay in process memory until the launcher closes. Processes running as your Windows user can access your profile, so this is not protection against a compromised account.

## Provider compatibility

| Selection | API format | Base URL |
| --- | --- | --- |
| openai | OpenAI Responses with structured output | `https://api.openai.com/v1` |
| groq | OpenAI-compatible Chat Completions | `https://api.groq.com/openai/v1` |
| anthropic | Anthropic Messages with structured tool output | `https://api.anthropic.com/v1` |
| custom | Choose responses, chat or anthropic | Enter the provider's documented HTTPS base URL. |

The app appends `/responses`, `/chat/completions` or `/messages` to the base URL. Do not include those final paths yourself. Use only an endpoint you trust: it receives the key and the presentation text you submit. Redirects are not followed. Custom URLs must use HTTPS, with no embedded credentials, query parameters or nonstandard port.

For compatible Chat Completions services, **schema** requests strict structured output. If the service does not support that, choose **json** for JSON-object mode or **prompt** for schema instructions without a response-format parameter. Studio validates the returned slides in every mode; unsupported or incomplete results are rejected instead of applied. Model compatibility varies and some services need an adapter.

This is multi-provider support, not a promise that every API key works everywhere. OpenAI-compatible services use bearer authentication; Anthropic uses its Messages protocol. AWS signing, Azure-specific query/header conventions and unrelated APIs are not automatically supported. Use the provider's own model catalogue and documentation. See the [Groq overview](https://console.groq.com/docs/overview), [OpenAI API reference](https://developers.openai.com/api/reference/overview) and [Anthropic Messages reference](https://platform.claude.com/docs/en/api/messages/create).

## Choose an installation

| Version | Editing and export | AI |
| --- | --- | --- |
| Portable Windows EXE | Yes | Built in: enter your provider key in AI settings. |
| Python static server | Yes | No local AI helper; use the Windows app or full source backend. |
| Full Node.js source setup | Yes | Configure server credentials and the local test account below. |
| Configured hosted Studio | Yes | The operator configures the provider and approves accounts. |

Both the portable download and original Python/source installation remain available. Windows own-key AI does not grant any hosted credits or cloud permissions. Your provider's quota applies; the local helper limits concurrent calls and requests per launcher session to reduce accidental repeat spending. Results can be recovered from AI activity while the launcher remains open, for up to 24 hours. Closing it clears in-memory recovery results; saved slides and browser recovery records remain in the browser.

## Set up AI on your own local backend

First follow **Optional full development environment** in [Install](INSTALL.md), including dependency installation and database migrations. Stop the portable/Python server before starting the full backend on the same port.

1. Copy `.env.example` to `.dev.vars` in the repository root. This file is ignored by Git.
2. Open `.dev.vars` in a text editor and configure one provider using the examples below.
3. Add `FREE_AI_APPROVED_USERS=["local_seedy"]` for the fictional loopback development identity only.
4. Keep `SUBSCRIPTIONS_ENABLED=false` and `STRIPE_TEST_ENABLED=false`.
5. Start or restart with `pnpm dev`, open http://127.0.0.1:5173/studio/ and sign in through **Cloud projects** if prompted. Local sign-in supplies the test identity.
6. Check that the account shows **AI connected** and an available allowance before choosing Draft with AI.

Never commit `.dev.vars`, put keys into `public`, or paste them into a presentation. The application makes provider calls from the server. Changing configuration requires a server restart.

### Groq example

Create a key in the [Groq console](https://console.groq.com/keys), following the [official quickstart](https://console.groq.com/docs/quickstart). Put your own key in the private file in place of the placeholder:

```dotenv
AI_PROVIDER=groq
GROQ_API_KEY=YOUR_PRIVATE_GROQ_KEY
GROQ_MODEL=openai/gpt-oss-20b
FREE_AI_APPROVED_USERS=["local_seedy"]
SUBSCRIPTIONS_ENABLED=false
STRIPE_TEST_ENABLED=false
STUDIO_ORIGIN=http://127.0.0.1:5173
```

The repository uses Groq's Chat Completions API for drafting and revisions. Confirm the selected model is available to your account. Provider quotas and pricing may change; this does not promise unlimited free use. Leave optional `GROQ_VISION_MODEL` blank unless you intend to enable explicit image-description requests with a compatible vision model.

### OpenAI alternative

Create an API key using the [OpenAI developer quickstart](https://developers.openai.com/api/docs/quickstart). Choose a model available to your API project that supports the Responses API and structured JSON output. Set:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=YOUR_PRIVATE_OPENAI_KEY
OPENAI_MODEL=YOUR_SUPPORTED_MODEL_ID
FREE_AI_APPROVED_USERS=["local_seedy"]
SUBSCRIPTIONS_ENABLED=false
STRIPE_TEST_ENABLED=false
STUDIO_ORIGIN=http://127.0.0.1:5173
```

Replace both placeholders. Leave the unused provider key blank. Studio's account allowance and the provider's own quota are separate; either can stop a request. Use server-side environment variables or secret storage as described in the [OpenAI API overview](https://developers.openai.com/api/reference/overview).

## Let AI draft a presentation

1. On the welcome screen, choose **Create with AI or notes**.
2. Enter a title, audience and desired length (2–20 slides).
3. Explain the goal in **Your notes**. Supply the facts and examples AI should use. You can attach supporting images and describe them for placement.
4. Choose **Draft with AI**. **Assemble notes** is the non-AI alternative that arranges your supplied words.
5. Review the outline and proposed slides, make corrections and continue into the editor.
6. Inspect facts, images and formatting before saving or sharing.

Example brief:

> Create a six-slide induction deck for new customer support staff. Cover welcoming customers, clarifying the issue, recording the facts, escalating appropriately, confirming resolution and a final checklist. Use plain language and three short points per slide. Use only the process details I provide below; do not invent company policies or statistics.

AI uses the notes you provide; it is not an automatic fact-checking or web-research service. Brand and image settings help guide the draft, but you remain in control of the final layout.

## Let AI improve a slide

1. Select the slide and choose **Refine** in Slide properties.
2. In **What should change?**, explain the change, such as “Shorten each bullet to one sentence and keep all numbers unchanged.”
3. Use **Keep this wording exactly** for important names, figures or claims already on the slide, one phrase per line.
4. Keep **Keep the current layout** checked if you want a text revision without redesigning the layout.
5. Choose **Draft a revision** and compare **Current** with **Proposed**.
6. Choose **Apply revision**, **Adjust request** or **Keep original**. Undo is available after applying.

Revisions target the selected slide. The review highlights changed numbers where detected, but it does not verify their truth. Images, speaker notes and animations are preserved by this revision workflow.

## Hosted accounts and access

A hosted operator stores provider keys as runtime secrets, configures trusted identity and database bindings, and approves the actual authenticated Site user IDs. Configure `STUDIO_ADMIN_USER_ID` for the intended administrator if using the approval-management UI. Never put the local test identity into production approvals or use an email address as a substitute for an authenticated ID.

Users should not share provider keys with each other. Backups cannot grant credits or account access. This release applies account and shared usage limits; failed attempts may count. Check the Cloud projects allowance display rather than repeatedly retrying a rejected request.

## If AI is unavailable

| Message or symptom | Next step |
| --- | --- |
| Draft with AI disabled in Windows app | Open AI settings, enter a model and key, apply, then refocus or reload Studio. |
| Draft with AI disabled in Python mode | Use the Windows app, full backend or a configured hosted instance. |
| Awaiting API connection | Check `AI_PROVIDER`, the corresponding key and model, then restart the backend. |
| Not approved on hosted/source backend | Check the signed-in account ID and operator approval; local development uses `local_seedy`. |
| Allowance exhausted or HTTP 429 | Review Studio's allowance and the provider's quota/rate limits; wait for the relevant reset. |
| Provider/model error | Confirm key validity, model support and provider account access. Keep provider error details and keys out of public issues. |
| Request failed after disconnect | Check AI activity/recovery options before retrying to avoid duplicate attempts. |

This guide describes configuration and usage; it does not enable billing, provision a hosting account or include any private credentials.

## Release verification

Provider adapters and draft/revision workflows passed automated tests with simulated OpenAI, Groq, Anthropic and custom-compatible responses. The live OpenAI check on 29 November 2026 reached the provider but returned HTTP 429; successful live drafting with that account remains unverified. Other providers have not been tested with live credentials.
