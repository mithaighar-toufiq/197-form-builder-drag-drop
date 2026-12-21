# #197 Form Builder Drag-Drop - Advanced

**FormForge** - a drag-and-drop form builder in plain HTML, CSS, and JavaScript. Open `index.html` directly in a browser (file:// works). No server, no CDN, no external assets, fonts, images, or APIs. The logo and palette icons are inline SVG.

Built by MITHAIGHAR TOUFIQ

## Honesty note - demo builder

This is a **demo form builder**. Forms and submissions are stored only in this browser (localStorage). Nothing is published and no submission is sent anywhere. The generated standalone HTML snippet is a file you copy and host yourself; you must point its form action at your own server endpoint to receive real submissions. The seeded sample form has sample submissions labelled SAMPLE. A banner at the top of the page and the footer repeat this.

## Features

- Seeded sample form (Event Registration, 6 fields) with 2 labelled sample submissions
- Field palette with 8 types: text, email, number, long text (textarea), dropdown (select), single choice (radio), checkboxes, and date
- Drag fields from the palette onto the canvas (HTML5 drag and drop, drop position respected), with click-to-add as a fallback for touch and keyboard users
- Reorder fields by dragging them on the canvas, or with Up/Down buttons; duplicate and delete fields from the canvas toolbar
- Field settings panel: edit label, placeholder (text-like fields), options one per line (choice fields), and the required rule; empty labels and empty option lists are flagged
- Form title, description, and submit-button text editing
- Live preview that renders the real form as you build; submitting the preview runs full validation (required fields, email format, numeric input, valid date, choices must come from the option list) with inline per-field errors and entered values preserved
- Valid preview submissions are stored and listed under Submissions (form must be saved first; the builder tells you if it is not)
- Submissions viewer: per-form list with search, sample labelling, per-submission delete, clear all, and JSON export with answers keyed by field label
- Export form schema as JSON (view, copy, or download) and import a schema back as a new form (validated, new IDs, no submissions)
- Generate a standalone HTML snippet: a complete self-contained page with inline CSS, proper input types, required attributes, fieldset/legend for choice groups, unique snake_case field names derived from labels, and all labels HTML-escaped
- Form list with search, sorting (newest, title, most fields, most submissions), duplicate (without submissions), and delete with confirmation
- All user text is HTML-escaped before rendering (XSS-safe), including inside the generated snippet; localStorage access is guarded with try/catch
- Responsive layout: three-column builder on desktop, stacked palette/canvas/settings/preview on phone

## How to use

1. Open `index.html` in any modern browser.
2. In My Forms, open the sample form in the builder, or press + New form.
3. Drag or click field types to add them, click a field to edit its settings, drag to reorder.
4. Press Save form, then submit the live preview to test validation and store a submission.
5. Use Export schema JSON or Generate HTML snippet to take the form elsewhere.

## Files

- `index.html` - page structure
- `style.css` - slate and orange builder theme
- `script.js` - all logic, drag-drop, validation, snippet generation, and localStorage persistence

## Limits

- Single browser only: forms and submissions do not sync or publish; the HTML snippet needs your own hosting and endpoint.
- No conditional logic, file uploads, multi-page forms, or payment fields.
- Checkbox-group required validation is enforced in the preview; in the generated snippet, required is applied to radio groups and single inputs (browsers have no native "at least one checkbox" rule).
- Clearing browser site data removes everything; use the JSON exports as backups.
