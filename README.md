# Labelwake

Labelwake is an **offline label-sheet layout planner** for shops, classrooms, libraries and home offices. Mark peeled slots on a partly used adhesive sheet, enter the next batch, and print only the unused positions. Set exact margins and printer offsets instead of wasting a sheet to trial and error.

![Labelwake, showing 12 pantry labels laid out around 9 peeled positions on a 30-slot sheet.](docs/demo.jpg)

## Quick start

1. Open [Labelwake.html](dist/Labelwake.html) on GitHub, click **Download raw file**, then open the saved file in your browser. There is no account, server or install.
2. The sample puts **12 labels on a 30-slot sheet with 9 slots already peeled**. Jasmine Rice lands in slot **4**, the first unused spot. Click slot 4 to mark it peeled and watch the text move to slot **6**. Amber hatched slots are skipped, lavender slots are ready, and pale slots are empty. **Start blank** clears the text and peeled marks without changing the sheet geometry.
3. Select a generic preset or enter your measured stock in **Sheet geometry**. Mark the peeled slots. Paste one label per line; use `TITLE | Second line` to add smaller text. If the batch does not fit, **Save remaining text** preserves the unplaced labels in input order.
4. In **Printer alignment**, print the proof on **plain paper** first. Select the same physical paper size, use **100% / Actual size**, and turn off browser headers and footers. Measure between the end ticks, then compare the proof with the label sheet. Once the ruler measures correctly, nudge left/right or up/down for the printer's placement: if the print sits 1.5 mm right, enter **−1.5 mm** horizontal shift. Print the production sheet or **Save SVG** for a print workflow that preserves physical dimensions.

Not all printers or stock support refeeding partly used sheets. Follow their instructions; test plain paper first. The two presets are generic starting measurements, not promises of fit for a particular brand. Switching preset or changing the row/column count clears peeled marks. Geometry is in millimetres and files are laid out one physical sheet at a time.

## Pause and resume a sheet

Choose **Save project** in **Sheet project** to download a `Labelwake-sheet.labelwake.json` file. It keeps the full label batch, even rows that do not fit, along with the exact stock measurements, printer offsets, and peeled slots. This is an editable project, not print artwork.

To pick up later, open the HTML and choose **Open project**. An invalid or newer project file leaves your work untouched, and Labelwake asks before replacing a sheet you've changed. The JSON contains label text in plain text; share it only if you want the recipient to see those labels. Opening and saving happen entirely on your device.

## What goes to the printer?

- **Print labels / Save SVG** includes placed text only, without sticker outlines, page furniture, slot numbers or proof marks. The SVG includes physical width and height, but import software and printer drivers can still rescale it.
- **Print alignment proof** includes the outlines and a labelled 100 mm ruler (50 mm on paper narrower than 120 mm), never the label text.
- Invalid geometry, printing that would extend off the page, and text below the app's minimum print size disable label printing. Labels that do not fit on the current sheet are reported separately; you can still print the placed batch.
- Nothing is saved automatically. There are no external libraries, requests, uploads or telemetry in the built app. Reload starts the sample unless you open a saved project.

## Build and verification

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Install Poppler (`pdfinfo` and `pdftotext`) for printer-output verification; `NO_POPPLER=1` skips PDF inspection but still produces the four PDF fixtures during testing. To run against a downloaded release, set `LABELWAKE_HTML` to that file. The optional `CHROMIUM_PATH` override points Playwright to an existing Chromium executable.

16 Node tests cover bounds, row-major allocation (700 independently computed layouts), overflow, duplicate text, label escaping, readability and calibrations. Offline Chromium tests also restore a downloaded project, compare the exact resulting SVG, verify replacement confirmation and reject invalid files. The browser suite covers keyboard navigation, paper presets, printable/downloaded content, an exact-size Letter PDF, three exact-size A4 PDFs, 20 viewport widths and six axe scans. No network requests or browser errors. Physical printer feed/registration, physical phones, Firefox and Safari were not tested.

> Have a half-used sheet of labels? Labelwake fills the slots you still have, then prints just the text. One offline HTML file, no uploads.
