## 1. Folder Sequence and Navigation Context

- [x] 1.1 Add a pure helper that derives the current folder's direct video sequence from the library index and captured sort criterion/direction, with next/previous selection and bidirectional wrapping.
- [x] 1.2 Add unit tests for sorting criteria and direction, exclusion of nested-folder videos, both wrap boundaries, and a single-video sequence.
- [x] 1.3 Pass the current folder path, sort criterion, and sort direction with library-origin navigation while keeping direct-video navigation context-free.

## 2. Library-Origin Player Navigation

- [x] 2.1 Add vertical wheel and touch-swipe handling scoped to library-origin playback, with one transition per gesture and protection for interactive player controls.
- [x] 2.2 Replace the active video route on each transition while preserving library-origin state and existing playback behavior, so Back returns to the original library entry.
- [x] 2.3 Show a brief accessible notice when navigation wraps at either end; keep a one-video sequence unchanged without a notice.
- [x] 2.4 Keep direct video URLs and the public shared-player route outside folder navigation.

## 3. Verification

- [x] 3.1 Add player navigation tests for sort changes taking effect on the next library open, route replacement and return behavior, direct URLs, and wrap notices.
- [x] 3.2 Add a regression test confirming vertical gestures in public shared playback do not select or disclose another library video.
- [x] 3.3 Run the relevant Node test suite, lint, typecheck, and production build; fix any regressions.
