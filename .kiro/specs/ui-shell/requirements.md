# UI shell requirements (Gemini-style layout)

Notation: EARS. The look follows Google's Gemini web app: dark neutral surfaces, soft rounded cards, pill chips, a gradient sparkle brand mark, generous spacing, one blue accent. Default teacher name is "Ms. Nova", set in one constant.

## Layout
- **UI-1** WHEN the app loads on a screen at least 1024 px wide THE SYSTEM SHALL show three columns: a 56 px icon rail on the left, a chat pane (about 38% width, min 380 px) and a stage card holding the 3D view on the right.
- **UI-2** WHEN the screen is narrower than 1024 px THE SYSTEM SHALL stack the stage card above the chat pane and keep every control reachable.
- **UI-3** WHEN the rail is shown THE SYSTEM SHALL offer, top to bottom: brand sparkle, Chats, Lesson library, Equipment, Settings, and at the bottom Layout and the user avatar with initials. The active item SHALL have a filled rounded highlight.
- **UI-4** WHEN the user drags the divider between chat pane and stage THE SYSTEM SHALL resize both, and WHEN the user picks Swap side, Hide stage or Reset layout in the Layout menu THE SYSTEM SHALL apply it and remember it in localStorage.

## Chat pane
- **UI-5** WHEN no conversation is active THE SYSTEM SHALL show a header with the app name, a small telemetry line, an eyebrow label with the sparkle, the heading "Hey! Ready to chat, play, or learn?", a one-line subtitle, and five starter cards with a right arrow: "Dance & celebrate in 3D", "Say hi & tell a fun joke", "Zoom closeup & switch to cozy lights", "Explain the water cycle", "How does a microscope focus?".
- **UI-6** WHEN the student sends a message THE SYSTEM SHALL show it as a right-aligned rounded bubble, and THE SYSTEM SHALL show the teacher reply left-aligned with the sparkle, the teacher name in bold and a timestamp, and no bubble background.
- **UI-7** WHEN a lesson is playing THE SYSTEM SHALL append each beat's narration to the teacher message as its own paragraph as the beat starts.
- **UI-8** WHEN a teacher reply or beat ends THE SYSTEM SHALL show two or three follow-up suggestion chips (arrow icon plus question) in a horizontal scroll row above the transport row, and WHEN a chip is clicked THE SYSTEM SHALL send it as a doubt during a lesson or as a chat message otherwise.
- **UI-9** WHILE a lesson exists THE SYSTEM SHALL show a transport row: Next (skip to next beat), Stop, Mute toggle, CC captions toggle, and on the right "Beat i/n" or "Ready".
- **UI-10** WHEN the composer is shown THE SYSTEM SHALL render a rounded box with a + button (attach image of a diagram, optional, may be disabled), a multi-line input with the placeholder "Chat, ask Ms. Nova to dance or pose, or ask a question", a policy chip ("Auto" with a caret, opening Auto / Fast / Best quality), a mic button with a pulsing ring while listening, and a round send button. Enter sends, Shift+Enter adds a line.
- **UI-11** WHEN the composer is shown THE SYSTEM SHALL show the footer line "Ms. Nova uses AI and can make mistakes." centred under it.
- **UI-12** WHEN the student types while a lesson plays THE SYSTEM SHALL pause the lesson, treat the message as a doubt, and show a "Resume lesson" banner with a Resume button after the answer.
- **UI-13** WHEN the telemetry line is shown THE SYSTEM SHALL list provider, latency, tokens and fallback state in a compact grey monospace line under the app name, for example `groq | 2334ms | 1953 tok | no fallback`.

## Stage card
- **UI-14** WHEN the stage is shown THE SYSTEM SHALL draw it as a rounded card with a header row: a live dot, title pill ("Classroom", plus " · " and the lesson title when a lesson runs), camera tabs Auto, Front, Face, Board, Tools, 360, a shot dropdown (Overview, Two-shot, Hero angle, Face closeup, Board focus, Over-the-shoulder board, Over-the-shoulder tool, Lab bench), and icon buttons Expand, Reframe and Close (Close hides the stage).
- **UI-15** WHEN camera tab Auto is active THE SYSTEM SHALL let the lesson director choose shots, and WHEN any other tab is chosen THE SYSTEM SHALL hold that camera until Auto is chosen again. 360 SHALL orbit slowly around the teacher.
- **UI-16** WHEN interactive equipment with controls is on the table (for example the water cycle diorama) THE SYSTEM SHALL show a pill of control buttons at the top left of the stage (Sun, Rain, Cycle, Reset for the water cycle).
- **UI-17** WHEN captions are on THE SYSTEM SHALL show the current spoken sentence in a subtitle pill at the bottom of the stage.
- **UI-18** WHEN the student clicks a 3D object THE SYSTEM SHALL show a chip with its name in the composer and use it as the doubt target.

## Drawers and modals
- **UI-19** WHEN Chats is opened THE SYSTEM SHALL show a drawer with New chat, a search field, and the saved threads with title, message count and date. Threads SHALL be renamable inline and deletable. Threads are stored through the sessions API and in localStorage when offline.
- **UI-20** WHEN Lesson library is opened THE SYSTEM SHALL show a modal with a "Showcase lessons" grid grouped by subject (Physics, Chemistry, Biology, Earth science, Astronomy, Electronics, Math) built from the template lessons, and clicking a card SHALL start that lesson.
- **UI-21** WHEN Equipment is opened THE SYSTEM SHALL show a drawer with a search box over the catalog, results with name and family, and for the chosen item Rotate, Explode and Reset buttons and its effect toggles.
- **UI-22** WHEN Settings is opened THE SYSTEM SHALL show a modal with: Voice (local voice or browser voice, voice preview button), Speaking rate slider, Music volume, Effects volume, Mute, Captions, AI routing (Auto, Fast, Best quality) and a read-only status block (backend reachable, provider, voice engine).
- **UI-23** WHEN a beat's slide is shown THE SYSTEM SHALL offer an Expand button that opens the slide in a modal at full resolution.
- **UI-24** WHEN a modal or drawer is open THE SYSTEM SHALL close it on Escape or a backdrop click and return focus to the control that opened it.

## Chat actions
- **UI-25** WHEN the student sends a message that is not a lesson request THE SYSTEM SHALL call `POST /api/chat` and play the returned reply with the returned teacher action through `teacher.perform` (body clip query, face, emotion), a camera shot and a lighting mood when given.
- **UI-26** WHEN the chat reply asks to start a lesson THE SYSTEM SHALL start it with the returned topic.
- **UI-27** WHEN `/api/chat` is unreachable THE SYSTEM SHALL answer starter requests (dance, hi and joke, closeup and cozy lights) from built-in local responses so the starters always work.

## Style
- **UI-28** WHEN any UI element is styled THE SYSTEM SHALL use these tokens: background #131314, rail and pane #1b1c1d, raised surface #1e1f20, hover #282a2c, hairline rgba(255,255,255,0.08), text #e3e3e3, secondary #9aa0a6, accent #a8c7fa, primary button #0b57d0 on dark / text #ffffff, user bubble #2a2b2e, success #6dd58c, warning #fdd663, error #f28b82; brand gradient #4285f4 → #9b72cb → #d96570; radii 24 px cards, 16 px inputs, 999 px pills; font stack "Inter", "Segoe UI", system-ui, sans-serif (self-hosted Inter, OFL).
- **UI-29** WHEN icons are drawn THE SYSTEM SHALL use inline SVG line icons with 1.75 px stroke, never icon fonts or remote images.
- **UI-30** WHEN anything animates THE SYSTEM SHALL use 150 to 250 ms ease-out transitions and SHALL respect `prefers-reduced-motion`.

## Security
- **SEC-201 (CWE-79)** WHEN model text, thread titles or catalog names are rendered THE SYSTEM SHALL insert them with `textContent` or as SVG/canvas text, never `innerHTML`.
- **SEC-202 (CWE-20)** WHEN `/api/chat` returns an action THE SYSTEM SHALL validate it with zod, allow only known emotions, camera shots and lighting moods, and cap `bodyQuery` and `faceQuery` at 60 characters.
- **SEC-203 (CWE-1427)** WHEN the chat prompt is built THE SYSTEM SHALL pass the student's message as data and keep the instruction fixed.
- **SEC-204 (CWE-770)** WHEN `/api/chat` is called THE SYSTEM SHALL apply the same rate limits as `/api/doubt`, under its own scope.
- **SEM-201** WHEN threads are listed THE SYSTEM SHALL list only the caller's own sessions.
