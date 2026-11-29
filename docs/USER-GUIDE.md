# Using Presentation Studio AI

Start at the welcome workspace. Editing and exports work locally without AI. For installation, see [Install Presentation Studio AI](INSTALL.md).

For AI setup and examples, see [Enable AI to draft and revise slides](AI-SETUP.md).

## Create your first presentation

1. Choose **Quick start** for an editable example, or **Create with AI or notes** for your own content.
2. Enter a presentation name and notes. Separate sections with blank lines or `#` headings. Choose a custom deck length from 2 to 20 slides.
3. Choose **Assemble notes** to arrange your supplied words without an AI request. **Draft with AI** is available only with a configured provider and approved account allowance.
4. Review the outline and continue through the style choices into the editor.
5. Change the presentation name at the top whenever needed.

AI output needs your review for accuracy. The creation form explains what is sent to the provider. Supplying images does not automatically send their pixels for analysis; explicit image-description requests are separate.

## Find your way around

| Area | What it does |
| --- | --- |
| Workspace breadcrumb | Return to your presentations. |
| Slide thumbnails | Select the slide you want to edit. |
| Slide canvas | Edit and arrange text, images and other objects. |
| Undo and Redo | Reverse or restore recent editing changes. |
| Slide properties | Content, Layout and Notes tabs for the current slide. |
| Ribbon above the slide | Icon shortcuts for export, import, saving, Design, Outline, AI, presenting, slide count, help and checks. |
| Objects and positioning | Select, add and arrange objects; expand it when needed. |
| Present | Play the presentation and interactive effects. |

On a narrow window, slide properties appear below the canvas. Scroll down to reach them. The compact icon ribbon stays above the slide. Hover over an icon for its name; Export is the download-arrow icon.

## Import PowerPoint

1. Choose **Import PowerPoint** from the welcome screen or Presentation tools.
2. Select a `.pptx` file. The inspection runs on your device.
3. Choose the source slides, then **Inspect selected slides**. Hidden slides are initially unselected.
4. Review conversion warnings and acknowledge that you will compare the result with the original.
5. Choose **New presentation** or **Add to current presentation**.
6. Choose **No template — keep original layout** to retain supported positions, colours, text runs, bullets, pictures and layout artwork. Select a Studio template only if you intend to redesign the content.
7. Inspect every imported slide. Check headings, lists, image placement and fonts against the original. Your original file is unchanged.

Up to 60 slides are supported per presentation. Appending slides respects that total and can be undone. Import is a best-effort conversion: complex effects and unsupported PowerPoint objects may not reproduce exactly. Missing fonts use a fallback. Speaker notes are retained in editable projects.

## Edit text

Double-click text on the canvas to edit it directly, or use **Content** fields in Slide properties. Click within a list to edit its words; press Enter for another item.

Select a text box to show its formatting controls. Adjust size, text colour, bold, italic, underline, alignment and line spacing. For body text, choose **No list**, **Bullets** or **Numbered list**.

To emphasise just a word or phrase, select those characters while editing and apply the formatting or highlight colour. With no character selection, formatting applies to the selected box. A highlight colour is separate from text colour. Alignment and list structure are paragraph-level settings.

Expand **Objects and positioning** to add a text box. Select an added box to duplicate or delete it. Use the title/body fields to change the built-in title and body content.

## Move and arrange objects

Select a text box, image or logo. Use its move handle to drag it, and its resize handle to change its size. This separates moving a box from editing its words.

Select multiple objects with Shift-click or **Select multiple objects**. Group objects to move or resize them together, and ungroup them for individual changes. Use the alignment and distribution controls to line up selected objects or space them evenly. Snapping guides help line up objects while dragging.

Use **Bring to front** or **Send to back** for overlapping text and images. If an object is difficult to select, use the object selector in the properties panel. Locked slide content must be unlocked before editing.

## Images and GIFs

Use **Content > Add an image**. PNG, JPEG and WebP images can be up to 8 MB; GIF uploads up to 1.3 MB. A slide can contain up to 20 images. Select an image to resize, move, copy, remove or reuse it on other slides. You can also paste supported images from the clipboard into the editor.

GIF animation plays in supported presentation views and HTML exports. PDF and PowerPoint output is static. Large embedded images can exceed cloud storage limits even when they are accepted locally.

## Branding and company fonts

Open **Presentation tools > Design** to choose a theme and edit deck branding. Set text, background and accent colours, a brand name, composition and a logo. Save reusable branding through **Saved brand kits**.

Under **Company font**, enter the family name and upload a regular WOFF2, WOFF, TTF or OTF file up to 500 KB. Use a font you have permission to embed. The font travels with editable projects, HTML and cloud saves. PDF preserves its rendered appearance. PowerPoint needs the font installed on the computer opening the file. Remove the company font to return to the normal font selector.

For a PowerPoint imported with its original layout, review how any subsequent brand or design changes affect its preserved artwork.

## Add and remove slides

Use **Add slide** by the thumbnails, or **Change slide count** in Presentation tools. Select a thumbnail before using **Duplicate** or **Delete slide** in the properties panel. The trash button beside the slide list also deletes the selected slide. Undo can restore a recent deletion. The overall presentation limit is 60 slides; the initial notes/AI form accepts 2–20.

## Animations and interactive slides

Select a text box or image and choose **Animate**. Choose an effect, speed and start behaviour, then preview and apply it. Text supports a typewriter effect that reveals letters while retaining formatting.

For click-to-reveal, set Start to **On click — whole object** or, for text, **On click — one bullet or line at a time**. Set Reveal order to control sequencing. In Present mode, click the slide or press Space/Right arrow for the next reveal. Left arrow hides the previous reveal before navigating backwards.

Choose the flip-card layout and **Edit flip cards** to enter front labels and back details for 1–6 cards. In Present mode, click a card to flip it; click again to return to its front. PDF and PowerPoint show both sides together.

The **Layout** tab contains animated backgrounds and slide transitions. Choose a background preset and intensity, or a fade/slide transition with Fast, Normal or Slow speed. Apply to other unlocked slides where the controls offer that option. Background motion is still while editing and runs in Present/HTML. Reduced-motion settings can suppress movement.

## Saving and returning later

Edits save automatically in the current browser. Use the Workspace breadcrumb to return home. **Continue editing** shows the saved slide position and returns you to it.

Browser saves are tied to the browser profile and site address. Private browsing, clearing site data, another computer or a different localhost port may not show the same projects. Keep a downloaded editable backup.

On a configured hosted backend, open **Cloud projects > Save to cloud** for a manual private cloud save. Wait for the saved revision confirmation. **Open copy** creates a separate browser copy; it does not silently replace other work. The current cloud beta supports up to 50 projects, each up to 900 KB. A successful browser save is not automatically a cloud save.

## Export and share

Choose **Export presentation** (the download-arrow icon) in the ribbon above the slide.

| Format | Best use | Included and limitations |
| --- | --- | --- |
| PDF document | Handouts and static sharing | Rasterised slide pages; text is not selectable; no speaker notes or animation. |
| Editable PowerPoint | Continue in PowerPoint | Editable text and pictures; decorative design flattened; fonts/spacing may vary; no animation or speaker notes. |
| Web presentation | Animated offline presenting | Single HTML file with navigation and supported effects; no speaker notes. Open the downloaded file in a browser. |
| Editable project | Backup and future Studio editing | Slides, embedded images, animations, source brief and private speaker notes. Keep it private. |

Run **Check presentation before sharing**, fix relevant findings, and inspect the downloaded output. Do not assume a successful download guarantees every complex imported slide looks identical in another application.

## Restore a backup

Choose **Presentation tools > Open project file**, select the `.studio.json` backup, review the presentations and choose **Restore selected**. Restoration creates new browser copies and keeps existing projects. Cloud backup downloads can be restored through the same entry point.

Backups contain content only. They do not transfer paid access, AI credits, trial eligibility or cloud ownership. AI and cloud operations follow the currently signed-in account's permissions and allowance.

## Present and check quality

Choose **Present** to test navigation, click reveals, flip cards, GIFs and transitions. Use the on-screen navigation or arrow keys; Escape exits presentation mode. Test on the display and browser you will use with your audience.

**Check presentation** flags supported quality issues and offers fixes where available. Review changes and use Undo if needed. Quality checks do not verify your facts or guarantee perfect imported layouts.

## Report a problem

Describe the action, expected result, actual result, browser and whether you used the local or hosted version. Include a minimal synthetic example when possible. Remove private slide content, speaker notes, email addresses and API keys from screenshots and attachments. See [SECURITY.md](../SECURITY.md) for security-related reporting guidance.

### Compact editing ribbon

Select a text box to show size, text colour, highlight, bold, italic, underline, alignment, list and line-spacing controls above the slide. Select words first to format just those words. Select an image for sizing, layering, copying and reuse controls. Buttons have descriptive tooltips and keyboard-accessible labels. The ribbon wraps on narrow windows so controls remain reachable. Undo and redo are in the same ribbon.

### Reorder slides

Drag a slide thumbnail up or down in the left slide list. A purple line marks its new position. Drop to move it; the moved slide remains selected. Drag near the top or bottom of a long list to scroll. You can also focus a thumbnail and press Alt+Up or Alt+Down. Undo restores the previous order.
