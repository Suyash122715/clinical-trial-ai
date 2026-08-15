# Clinical Trial AI

A Vite + React demo for clinical trial operations. The app presenting a mock sponsor dashboard with protocol review, patient data quality checks, security monitoring, trial progress tracking, and an AI assistant powered by Anthropic streaming responses.

## What It Does

- Protocol Reader: upload a clinical trial PDF and review extracted protocol details, eligibility criteria, visit schedule, and endpoints.
- Patient Data: inspect mock patient records, PHI redaction status, and data flags.
- Security Monitor: review access logs, high-risk events, and anomaly scoring.
- Data Quality: inspect inconsistencies, validation rules, and completeness checks.
- Trial Progress: track enrollment, site performance, and visit completion.
- AI Assistant: ask questions about the current context on each page.

## Tech Stack

- React 19
- Vite 8
- ESLint 9
- Anthropic Messages API for streamed AI responses

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm

### Install

```bash
npm install
```

### Run Locally

```bash
npm run dev
```

Open the local Vite URL shown in the terminal.

### Build for Production

```bash
npm run build
```

### Preview the Production Build

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

## Environment Notes

The app currently calls the Anthropic Messages API directly from the browser for AI-assisted summaries and chat. If you want the assistant features to work in your environment, make sure your API setup is reachable from the client and that any required authentication or proxy layer is configured.

## Project Structure

- `src/App.jsx` contains the full clinical dashboard UI, mock datasets, upload zones, and AI panels.
- `src/main.jsx` bootstraps the React app.
- `src/index.css` and `src/App.css` provide the base styling from the Vite starter.
- `public/` holds static assets.

## Notes

- The UI is backed by mock protocol, patient, security, and data-quality data.
- File uploads are used to trigger the demo analysis flow, but the current implementation does not persist uploaded files.
- The dashboard is intended as a prototype or demo, not a production clinical system.
