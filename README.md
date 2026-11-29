# Presentation Studio AI

Create, edit and present—with AI when you need it.

A browser presentation editor with PowerPoint import, rich text, images, branding, animations and portable exports.

## Start here

**Windows without Python:** [Download the portable app](https://github.com/msherazabc-bot/presentation-studio/releases/latest). Extract the ZIP and open **Presentation Studio AI.exe**. No terminal is needed. Connect your own API key in **AI settings** for local AI drafting and revisions. Cloud sync still requires a hosted service.

- [Easy installation guide](docs/INSTALL.md) — Windows, macOS/Linux, developer setup and troubleshooting.
- [Enable AI and let it draft or revise slides](docs/AI-SETUP.md) — Windows settings, supported providers, backend setup and example prompts.
- [Complete user guide](docs/USER-GUIDE.md) — importing, editing, branding, animation, saving and exporting.
- Alternative Windows source/Python launch: extract the repository ZIP, install Python 3, and double-click `START-STUDIO.cmd`.

## See how it works

### Watch the 47-second demo

[![Watch the Presentation Studio AI demo](docs/images/demo-cover.jpg)](https://github.com/msherazabc-bot/presentation-studio/releases/download/v0.3.3-slide-reordering/Presentation-Studio-AI-Demo.mp4)

**[Watch or download the MP4](https://github.com/msherazabc-bot/presentation-studio/releases/download/v0.3.3-slide-reordering/Presentation-Studio-AI-Demo.mp4)** — create a presentation, edit and format text, add a slide, move it with Alt+Down, and export an offline HTML presentation. Captioned for sound-off viewing; no voiceover. This demonstrates manual editing, not AI generation.

[Video in the repository](docs/videos/Presentation-Studio-AI-Demo.mp4) · [Caption file](docs/videos/Presentation-Studio-AI-Demo.srt)

| 1. Create and arrange | 2. Edit and format | 3. Export and share |
| --- | --- | --- |
| ![Studio editor with slide thumbnails and a compact icon ribbon](docs/images/editor.jpg) | ![Selected title with font, colour, highlight and alignment controls](docs/images/formatting.jpg) | ![Export choices for PDF, PowerPoint, web presentation and editable project](docs/images/export.jpg) |
| Start with **Quick start**, import a PowerPoint, or create from notes. Drag thumbnails to reorder slides. | Select a text box or image to show its tools. Select individual words to change only their formatting. | Choose the **Export presentation** download-arrow icon above the slide. |

Screenshots show the built-in fictional Northstar sample in a narrow window; the layout adapts to your window size.

**[Follow the visual quick tour →](docs/QUICK-TOUR.md)**

## Try the editor locally

The editor can run without an API key or an account. From this repository, with Python 3 installed:

```sh
python -m http.server 5173 --bind 127.0.0.1 --directory public
```

Open http://127.0.0.1:5173/studio/. Browser saves, notes assembly, editing, PowerPoint import and exports work in this mode. Cloud saving and AI require the configured backend; their connection will be unavailable on this static server. Do not expose this development server to the internet.

## Features

- Workspace with browser saves, project backups and resume editing.
- Rich text, selected-word formatting and highlighting, custom fonts, bullets and lists.
- Draggable/resizable text and images; groups, alignment, layers and snapping.
- PowerPoint import with conversion review and an original-layout option. Import into a new presentation or append to the current one with Undo.
- GIFs, text/image entrances, typewriter text, click-to-reveal, flip cards and animated backgrounds.
- Fade/slide transitions with Fast, Normal and Slow speeds.
- HTML, PDF, PowerPoint and editable project exports.
- Optional authenticated cloud storage and server-side AI drafting/revisions.

The editor layout incorporates the properties-panel improvements developed in the companion LMS project. This repository is the standalone editor; it does not include the LMS's course publishing, learner tracking or account data.

## Full application development

Use Node.js 22.13+ and the pnpm version pinned in `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm dev
```

Open http://127.0.0.1:5173/studio/. The local development integration supplies a loopback-only test identity. It is not production authentication. For optional AI, create an ignored `.dev.vars` using the variable names in `.env.example`; keep secrets server-side. AI access also requires the configured account allowance. Editing and notes assembly do not require AI.

```sh
pnpm test
pnpm build
```

The backend targets a Cloudflare Worker/D1 environment and Sites identity. `.openai/hosting.json` contains generic binding names only: configure your own hosting project, database, identity and runtime secrets before production deployment. Publishing source on GitHub does not make cloud services publicly accessible or automatically deploy an application.

## Export and import limits

PowerPoint import is a best-effort editable conversion, not a guarantee of pixel-perfect rendering. Review fonts, shapes, layouts and unsupported content against the original. Presentation effects play in Studio and HTML exports; PDF and PowerPoint exports remain static. Editable backups contain speaker notes and embedded images and should be stored privately.

## Verification

The 29 November 2026 release passes 221 automated tests. Tests cover model validation, import, rich text, animations, transitions, storage and backend access controls. Hosted PowerPoint import, editing, undo/redo, browser persistence, cloud save/reopen, all four export downloads and editable-backup restoration were checked with a synthetic two-slide deck. Both PDF pages were visually inspected. The owner subsequently confirmed the exports worked during manual testing. Live provider calls and customer billing are not part of these checks.

## Source and notices

This repository contains source, synthetic test fixtures and third-party notices. It excludes private presentations, credentials, database state, operational handoffs and the original development Git history. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

No project-wide open-source licence has been selected yet. Public repository visibility alone does not grant an open-source licence; third-party components retain their own licences.
