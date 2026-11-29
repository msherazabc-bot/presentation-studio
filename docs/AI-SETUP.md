# Enable AI to draft and revise presentations

Studio already has AI drafting and slide revision features. You enable them by connecting the **backend** to a provider and approving the account. There is no API-key box in the slide editor, and the portable Windows launcher does not run an AI backend.

## Choose the right version

| Version | Editing and export | AI |
| --- | --- | --- |
| Portable Windows EXE | Yes, locally | No backend; use a configured hosted Studio or the full source setup. |
| Python static server | Yes, locally | Same limitation as the portable editor. |
| Full Node.js source setup | Yes | Configure server credentials and the local test account below. |
| Configured hosted Studio | Yes | The operator configures the provider; approved users do not need their own key. |

Both download options remain available. If you only want to use an already configured hosted Studio, sign in, open **Cloud projects** and check the AI connection and allowance. Ask that site's operator for AI access if it is not approved.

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
| Draft with AI disabled in EXE/Python mode | Use the full backend or a configured hosted instance. A key file alone does not add a server. |
| Awaiting API connection | Check `AI_PROVIDER`, the corresponding key and model, then restart the backend. |
| Not approved | Check the signed-in account ID and operator approval; local development uses `local_seedy`. |
| Allowance exhausted or HTTP 429 | Review Studio's allowance and the provider's quota/rate limits; wait for the relevant reset. |
| Provider/model error | Confirm key validity, model support and provider account access. Keep provider error details and keys out of public issues. |
| Request failed after disconnect | Check AI activity/recovery options before retrying to avoid duplicate attempts. |

This guide describes configuration and usage; it does not enable billing, provision a hosting account or include any private credentials.
