# Club and federation logos

One PNG per club, named after the club code in upper case (`CEL.png`), and
`FEDERATION.png` for the federation. They are used in two places:

- **PDF report headers** (printed 44 pt wide): found by file name, see
  `src/lib/reports/logos.ts`.
- **The app header** (32 px, next to the menu): listed in `src/lib/logos.ts`.
  Add a new file there as well; Next.js then serves it resized for the screen.

Store each logo at 184 × 184 px (about 300 dpi in print), with a transparent
background where possible, reduced to a 128-colour palette (a flat logo stays
identical at these sizes, and the file around 15–20 KB). Without a file, the
reports show a placeholder square with the club code and the app shows its icon.
