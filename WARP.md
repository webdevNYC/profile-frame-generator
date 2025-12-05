# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project overview

This is a React + TypeScript single-page app built with Vite. It lets users upload a profile photo, visually position/zoom it within a square canvas, and download a framed image with one of several AI-themed overlays. Styling is handled via Tailwind CSS utility classes.

The app runs entirely in the browser: images are loaded via `URL.createObjectURL`, transformed on an off-screen `<canvas>`, and exported as a JPEG download. No backend or network calls are involved.

## Core commands

All examples assume `npm`. Substitute your preferred package manager if you use something else.

- Install dependencies:
  - `npm install`
- Start dev server with HMR:
  - `npm run dev`
- Type-check + production build:
  - `npm run build` (runs `tsc -b` then `vite build`)
- Lint the codebase:
  - `npm run lint` (ESLint flat config over `*.ts`/`*.tsx` in the repo)
- Preview the production build locally (after `npm run build`):
  - `npm run preview`

### Tests

There is currently no test script or test runner configured (no `test`-related npm scripts or test files). Running a single test is not applicable until a test framework (e.g. Vitest) is added.

## High-level architecture

### Entry point and rendering

- `src/main.tsx` is the entry point used by Vite. It:
  - Imports global styles from `./index.css`.
  - Renders the root `App` component into the `#root` element using React `createRoot` and `StrictMode`.

There is no routing, code-splitting, or additional top-level providers; the entire UI is a single-page experience driven by `App`.

### App component and state model

`src/App.tsx` contains the core UI and behavior. Key concepts:

- **Frame definitions**
  - `FrameId` and `FrameDefinition` model the available overlays.
  - `FRAMES` is a small in-file array defining:
    - `id` (stable identifier)
    - `label` (display text like `#OPENTOWORKINAI`)
    - `description` (short tagline)
    - `bandColor` / `accentColor` (used both in the React overlay and canvas drawing)
  - `currentFrame` is derived from `frameId` via `useMemo` and defaults to the first frame.

- **Upload state (`UploadState`)**
  - Tracks the selected file, its object URL, its validated mime type, and any validation error.
  - `handleFileChange` enforces:
    - MIME type whitelist: only `image/jpeg` and `image/png`.
    - Max file size of 5 MB.
  - On valid upload, creates a new object URL and revokes the old one (if any) to avoid leaks.
  - A `useEffect` on `upload.objectUrl` also revokes the active URL on unmount.

- **Transform state (`TransformState`)**
  - `scale`, `offsetX`, and `offsetY` control how the uploaded image is positioned and zoomed inside the square viewport.
  - `INITIAL_TRANSFORM` centralizes the default transform.
  - `handleZoomChange` updates `scale` from the slider input.
  - Pointer event handlers (`handlePointerDown`/`Move`/`Up`) implement drag-to-pan behavior:
    - A `dragStartRef` records the drag origin and initial offsets.
    - Deltas from the pointer movement are applied to `offsetX`/`offsetY`.

- **Export control**
  - `canExport` is `true` only when an image is selected and there is no upload error.
  - The “Download framed image” button is disabled when `canExport` is false and shows guidance text.

The JSX layout splits the page into a narrow left column (controls) and a wider right column (live preview), using Tailwind utilities for responsive layout and styling.

### Live preview vs. export pipeline

The app maintains two parallel representations of the frame:

1. **On-screen preview (React + CSS transforms)**
   - Within the main preview square, either:
     - A help message is shown if no image is selected, or
     - The uploaded image is rendered as an `<img>` with `transform` style composed from `offsetX`, `offsetY`, and `scale`.
   - The React `FrameOverlay` component is layered on top to visually represent the chosen frame.

2. **Exported image (Canvas 2D API)**
   - `handleDownload` performs the export:
     - Creates a new `Image` instance with `src` set to the object URL and waits for it to load.
     - Builds a 1024×1024 off-screen `<canvas>` and fills a dark background.
     - Computes a `baseScale` to ensure the image fully covers the square, then multiplies by the current `transform.scale` so that the exported crop matches the preview’s zoom level.
     - Translates the context to the center, applies the scale, and draws the image such that it is centered and offset by `offsetX`/`offsetY`.
     - Calls `drawFrameOverlay` to render the frame band, border, and text onto the canvas.
     - Uses `canvas.toBlob` to create a JPEG and triggers a programmatic download with a filename derived from the frame label.

This split allows the UI to remain a React-driven preview while the final output is a high-resolution composite image generated on demand.

### Frame overlay implementations

There are two representations of the frame, kept conceptually in sync via shared `FrameDefinition` data:

- **`FrameOverlay` React component**
  - Renders the visual frame in the browser preview using nested `<div>`s and Tailwind classes.
  - Uses inline styles (e.g., `boxShadow`, conic gradient background, and dynamic gradients based on `frame.id`) to approximate the look of the exported frame.
  - Displays:
    - The uppercase frame label.
    - A short description.
    - A pill-style status badge whose label depends on `frame.id`.

- **`drawFrameOverlay` canvas helper**
  - Accepts a `CanvasRenderingContext2D`, canvas size, and `FrameDefinition`.
  - Draws:
    - A rounded square border using `roundRect`.
    - A bottom band filled with a vertical gradient computed from `bandColor` and `accentColor`.
    - The main label and a sublabel using canvas text APIs, including a loop that truncates the label if it exceeds a max width.
  - `roundRect` encapsulates drawing of a rectangle with per-corner radii to keep border and band shapes consistent.

When modifying frame visuals, consider whether changes should be mirrored in both `FrameOverlay` (for the on-screen preview) and `drawFrameOverlay` (for the exported image) so that what users see matches what they download.

### Styling system

- Tailwind is configured in `tailwind.config.js` with `content` paths that include `index.html` and all files under `src`.
- Tailwind utility classes drive layout, typography, color, and responsive behavior throughout `App.tsx`.
- Global CSS (including Tailwind’s base/components/utilities and any custom tweaks) is pulled in via `src/index.css` (imported only once in `main.tsx`).

If you add new components or files under `src/`, they are already covered by the existing Tailwind content glob.

### Tooling and configuration

- **Vite config (`vite.config.ts`)**
  - Minimal config that enables the React plugin. No custom aliases, env handling, or advanced build options are defined yet.

- **TypeScript configs**
  - `tsconfig.json` is a project reference root pointing to:
    - `tsconfig.app.json` (app sources under `src`), and
    - `tsconfig.node.json` (for Node-oriented files like `vite.config.ts`).
  - Both configs use modern `moduleResolution: "bundler"` and strict linting-related compiler options (`strict`, `noUnusedLocals`, `noUnusedParameters`, etc.).

- **ESLint (`eslint.config.js`)**
  - Uses the flat config API with:
    - `@eslint/js` recommended rules.
    - `typescript-eslint` recommended rules for TypeScript.
    - `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh` tuned for React/Vite setups.
  - Targets all `*.ts` / `*.tsx` files and assumes a browser runtime via `globals.browser`.

There are no project-specific AI/assistant rules (e.g., CLAUDE, Cursor, or Copilot instruction files) beyond this `WARP.md`.
