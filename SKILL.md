---
name: gemini-x-code-learning
description: 'Learn, understand, or explain the GeminiX VS Code extension codebase. Use for architecture overviews, tracing a feature or data flow, understanding a module, or onboarding to this project.'
tags:
  - code-learning
  - codebase
  - vscode
  - gemini
---

# GeminiX Codebase Learning

Use this skill to explain how the project works from its current source code. The goal is to help the reader build an accurate mental model, not to change code unless they ask for an implementation.

## Procedure

1. **Establish the current project shape.** Read `package.json` for scripts, dependencies, extension metadata, and configuration. Read `AGENTS.md` for project-specific architecture and model constraints. Treat source and current package configuration as authoritative; README descriptions or version badges may lag.
2. **Start at the feature entry point.** For extension activation and host/webview communication, read `src/extension.ts`. Follow the relevant message type from `webview/main.ts` through the host handler and back rather than inferring behavior from names alone.
3. **Trace one flow at a time.** Identify the initiating event, important data structures in `src/types.ts`, the modules that transform or transport data, and the UI or persistence destination. Confirm each handoff in source.
4. **Use this module map to orient the explanation.**
   - Extension lifecycle, commands, webview bridge, and orchestration: `src/extension.ts`
   - Live API setup, WebSocket protocol/session, and interaction state: `src/liveConfig.ts`, `src/liveProtocol.ts`, `src/liveInteraction.ts`, `src/liveSession.ts`
   - Microphone capture and live transcription: `src/microphoneCapture.ts`, `src/transcribeSession.ts`, `src/transcriptReconciler.ts`
   - Editor context, prompts, attachments, and workspace retrieval: `src/editorContext.ts`, `src/prompts.ts`, `src/attachments.ts`, `src/workspaceContext.ts`
   - Web search and URL fetching: `src/webTools.ts`
   - Preferences, chat validation, and local history: `src/preferences.ts`, `src/chatSchema.ts`, `src/chatHistory.ts`
   - Webview UI, streaming, rendering, markdown, and playback policy: `webview/main.ts`, `webview/streaming.ts`, `webview/renderCoordinator.ts`, `webview/markdownParser.ts`, `webview/playbackPolicy.ts`
   - Contracts and shared data types: `src/types.ts`
5. **Validate explanations against tests.** Find the closest test in `tests/` and use it to confirm edge cases and expected behavior. Available checks include `npm test`, `npm run check`, and `npm run test:ui`; run only the focused, relevant check when practical.
6. **Explain with evidence.** Give a short high-level summary, then describe the requested flow or module in order. Link to the exact files and symbols where possible. Clearly distinguish verified behavior from any inference, and note relevant constraints or failure paths.

## Learning Paths

- **New to the repository:** inspect `package.json`, `AGENTS.md`, `src/extension.ts`, `webview/main.ts`, and `src/types.ts`; then trace a simple user action from the webview to its host handler.
- **Understanding a Live conversation:** follow session start and message handling in `src/extension.ts`, then inspect `src/liveConfig.ts`, `src/liveSession.ts`, and the corresponding webview event handling.
- **Understanding code context:** follow capture in `src/editorContext.ts`, prompt construction in `src/prompts.ts`, and any workspace lookup in `src/workspaceContext.ts`.
- **Understanding attachments or chat history:** follow data validation and transformation through `src/attachments.ts`, `src/chatSchema.ts`, and `src/chatHistory.ts`, along with the relevant message handlers.
- **Understanding a UI rendering behavior:** trace state changes in `webview/main.ts` into `webview/streaming.ts`, `webview/renderCoordinator.ts`, or `webview/markdownParser.ts`, and check the matching tests.

## Guardrails

- Do not describe a proposed or intended behavior as implemented until verified in source.
- Do not expose API keys, secrets, or private workspace content in explanations.
- Follow `AGENTS.md` when discussing supported Gemini models, file/image processing, and user-visible UI behavior.
- If asked to modify code, switch from explanation to implementation: inspect related tests and conventions, make the smallest complete change, and run the relevant checks.

## Dependencies and Network

This skill has no runtime dependencies, does not execute shell commands, and does not make network requests. It only guides reading the current workspace.

When explaining the extension's existing network behavior, describe the purpose as well as the destination:

- Gemini Live and transcription use WebSocket connections to `generativelanguage.googleapis.com`; document/image extraction and transcript reconciliation use its `generateContent` REST API.
- Optional web search and URL analysis in `src/webTools.ts` query public services, including Wikipedia, Stack Exchange, MDN, Hacker News, GitHub, and package registries. URL analysis fetches the HTTP(S) page explicitly provided by the user.
- Audio and image payloads are base64-encoded for transport; this is data encoding, not command execution.
- Timers update the session display and, when explicitly enabled, capture screen frames. They are stopped when the corresponding feature or session ends.

Do not treat these application behaviors as actions performed by the skill itself.
