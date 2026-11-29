# Install Presentation Studio AI

Choose the local editor to start quickly. It supports editing, PowerPoint import, animations and exports without an account or API key. AI and cloud saving need the separate backend setup below.

## Windows portable app without Python

1. Open [GitHub Releases](https://github.com/msherazabc-bot/presentation-studio/releases/latest).
2. Download **Presentation-Studio-Windows.zip** from the release assets, not the source-code ZIP.
3. Right-click the ZIP and choose **Extract All**.
4. Open the extracted `windows-portable` folder and double-click **Presentation Studio AI.exe**.
5. Your default browser opens Studio. Keep the small launcher window open while editing. Use **Stop and close** when finished.

No Python, Node.js, administrator access or terminal is needed by the user. The launcher uses the .NET Framework included with 64-bit Windows 10/11; see [Microsoft's Windows installation information](https://learn.microsoft.com/en-us/dotnet/framework/install/). Keep all extracted folders next to the EXE, including `public`, `desktop`, `server` and `runtime`. This download is unsigned, so Windows or organisation policy may warn about or block it. Do not disable security protections; ask your IT administrator to review it if needed.

This app includes its own local AI helper. Choose **AI settings**, select a provider, enter a model ID and your own key, then test and apply. No separate server setup or terminal is required. See [Enable AI](AI-SETUP.md). Editing works without a key; AI requires internet access and provider allowance. Cloud sync is not included.

Updates are manual: back up projects with Editable project, close the launcher, download the new ZIP and extract it into a fresh folder. There is no installer or background service. Browser saves remain tied to `http://127.0.0.1:5173` and your browser profile. Close another local Studio server if the launcher reports port 5173 is occupied.

## Alternative Windows source setup with Python

1. On the repository page, choose **Code > Download ZIP**. Extract the ZIP completely; do not run from inside the compressed folder.
2. Install Python 3 from [python.org](https://www.python.org/downloads/) if it is not already installed. Enable the installer option to add Python to PATH.
3. Open the extracted folder and double-click **START-STUDIO.cmd**. Keep its terminal window open.
4. Open [Presentation Studio AI locally](http://127.0.0.1:5173/studio/) in a modern browser.
5. Choose **Quick start**, **Create with AI or notes > Assemble notes**, or **Import PowerPoint**.

The launcher serves only the `public` folder on your own computer. It does not install dependencies or send slides to an AI provider. Press Ctrl+C in its terminal to stop it. Run it again to return later, using the same browser and address to see browser-saved projects.

If double-clicking does not work, open a terminal in the extracted repository folder and run:

```powershell
py -3 -m http.server 5173 --bind 127.0.0.1 --directory public
```

If `py` is unavailable but Python is on PATH, replace `py -3` with `python`.

## macOS and Linux

Extract the repository ZIP, open a terminal in that folder, and run with Python 3 installed:

```sh
python3 -m http.server 5173 --bind 127.0.0.1 --directory public
```

Open http://127.0.0.1:5173/studio/. Stop the server with Ctrl+C.

## Optional full development environment

This route is for contributors who need the backend and local database. Install Git, Node.js 22.13 or newer, and the exact package manager version declared in `package.json` (currently pnpm 11.25.0).

```sh
git clone https://github.com/msherazabc-bot/presentation-studio.git
cd presentation-studio
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm dev
```

If Corepack is unavailable, install the pinned package manager with `npm install --global pnpm@11.25.0`, then continue from `pnpm install`. Open http://127.0.0.1:5173/studio/. Keep the server terminal open. Do not run the Python server and development server on the same port at the same time.

Local sign-in uses a loopback-only fictional test identity. It is not a real ChatGPT account and must never be used as production authentication. Local database state lives in `.wrangler/state`; browser projects live separately in the browser.

Run checks from the repository folder:

```sh
pnpm test
pnpm build
```

## Optional AI configuration

For step-by-step provider setup and examples, see [Enable AI](AI-SETUP.md).

Copy `.env.example` to an ignored `.dev.vars` file in the repository root. On Windows PowerShell use `Copy-Item .env.example .dev.vars`; on macOS/Linux use `cp .env.example .dev.vars`.

Choose the provider in `AI_PROVIDER`. Set either `OPENAI_API_KEY` and `OPENAI_MODEL`, or `GROQ_API_KEY` and `GROQ_MODEL`. Verify that your provider account supports the chosen model. Provider availability, quotas and prices are separate from Studio. Leave unused credentials blank.

Free AI additionally requires an approved authenticated user ID. For the loopback development identity only, set `FREE_AI_APPROVED_USERS=["local_seedy"]`. Restart the development server after changing configuration. Never use this fictional identity as a production account. An API key alone does not bypass account allowances or shared limits.

Keep API keys in server runtime secrets. Never put them in `public`, HTML, browser JavaScript, screenshots, issue reports or Git commits. The static Python server cannot provide AI or cloud APIs, even if `.dev.vars` exists.

## Production hosting

The included backend targets Cloudflare Worker/D1 and trusted Sites identity. The generic `.openai/hosting.json` does not provision hosting. Configure your own hosting project, D1 database and migrations, trusted authentication, origin and runtime secrets before deployment. Keep `SUBSCRIPTIONS_ENABLED` and `STRIPE_TEST_ENABLED` false unless you are deliberately testing the documented backend paths; this release is not a finished live billing product.

GitHub stores the source; uploading this repository does not deploy the application. GitHub Pages could serve the static editor only, without the backend features. Do not expose the Python development server or trust client-supplied identity headers on a public server.

## Updating and protecting your work

Export an **Editable project** before updating or clearing browser data. For a Git checkout, stop the server, run `git pull`, and restart. For ZIP installs, extract the new version into a separate folder and run it at the same browser address. Full-development installs should also repeat dependency installation and local migrations after updating. Do not overwrite your private `.dev.vars` with someone else's configuration.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Python or py is not recognized | Install Python 3, enable PATH, and open a fresh terminal. |
| Address already in use | Stop the earlier server, or change 5173 to 5174 in the command and browser address. Different ports have separate browser saves. |
| Directory listing or 404 | Use the repository root as the terminal folder and include `--directory public`; visit `/studio/`. |
| Blank page after updating | Reload the page; check the browser console for an error. Include the error without keys or private slide content when reporting it. |
| AI or cloud unavailable | Expected in static mode. Use the configured backend for these features. |
| Projects appear missing | Use the same browser profile, hostname and port. Restore your editable backup if browser data was cleared. |
| Export is not visible | Expand **Presentation tools** under **Slide properties**. On narrow screens, scroll below the slide. |

Continue with the [user guide](USER-GUIDE.md).

## Build the Windows download from source

For maintainers: on Windows with Node.js, the repository dependencies and the built-in .NET Framework compiler available, run `powershell -File scripts/build-windows.ps1` from the repository root. The script creates `outputs/Presentation-Studio-Windows.zip` and a SHA-256 checksum. It refuses to overwrite an existing staging directory; move earlier output aside before a fresh build. The public editor, local AI helper, pinned official Node.js Windows runtime, guides, notices and launcher are packaged. No AI keys, cloud account data or presentations are bundled.

Run `python tests/windows-launcher-smoke.py` to check the built launcher. Python is a maintainer test dependency only; end users do not need it. The smoke test covers static assets, request restrictions, concurrent loading and port conflicts. The runtime download is verified against its pinned SHA-256 before packaging. The EXE is currently unsigned; code-signing is a separate distribution step.
