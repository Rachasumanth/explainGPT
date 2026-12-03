# Bugfix: teacher's head stays turned to her right while explaining

Component: `web/src/teacher/controller.ts` (gaze, head turn), `web/src/director/performer.ts` (look target per line).

## Current Behavior (Defect)
1. WHEN a line highlights a board bullet or has `look: board` THE SYSTEM keeps the look target on the board for the whole line. The board is about 135 degrees behind her right shoulder, so the head clamps at its 40 degree limit and stays cranked to her right while her body keeps facing the class.
2. WHEN the look target is the board THE SYSTEM never turns her body: the root yaw stays fixed (measured 8 degrees for a whole lesson) and only the head bone rotates, so the turn happens entirely at the neck.
3. WHEN the camera is on her face (teacher_close, ots_board) THE SYSTEM shows the head turned away from the viewer for long stretches.

Measured in the running app during "Explain the water cycle": head yaw relative to the body changed by +40 degrees toward the board in 5 of 11 samples over 40 s, including a teacher_close shot. Screenshot: the face is in three-quarter profile to her right while she is talking to the student.

## Expected Behavior (Correct)
1. WHEN a line highlights a board bullet THE SYSTEM SHALL make her glance at the board for 0.8 to 1.5 s at the moment of the highlight and then look back at the student (or the camera in close shots).
2. WHEN she needs to look at the board for longer (`look: board` or `point_board`) THE SYSTEM SHALL turn her body toward the board into an open three-quarter stance (about 50 to 70 degrees, chest still partly to the class), split the remaining turn across spine, neck and head, and turn the body back toward the class when the look target returns.
3. WHEN she looks at anything THE SYSTEM SHALL keep head yaw relative to the chest within 25 degrees except during a glance or while the body is turning, and SHALL spread larger turns over spine_03, spine_05, neck_01 and head.
4. WHEN the look target is the student or the camera THE SYSTEM SHALL bring her face within 5 degrees of facing it within 0.6 s.

## Unchanged Behavior (Regression Prevention)
- THE SYSTEM SHALL CONTINUE TO look at the equipment when a line runs an equipment cue.
- THE SYSTEM SHALL CONTINUE TO keep eye saccades, blinks and lip sync.
- THE SYSTEM SHALL CONTINUE TO let body clips play under the head turn without popping.
- THE SYSTEM SHALL CONTINUE TO walk to zones the same way.
