# Bugfix design
- Performer: a highlight becomes a timed `glance` cue (board) at the highlight's place in the line, then the base look returns. Only `look: board` / `point_board` keeps the board as the base look.
- Controller: a body-turn layer on top of the clip: a target yaw offset for the root (open stance toward the board), eased; gaze yaw is shared spine 15%, chest 15%, neck 25%, head 45% with per-bone limits, eyes cover the rest.
- Camera operator: ots_board only while the body is turned; a close shot never starts during a board look.
- Test: a pure gaze-allocation function with unit and property tests (per-bone limits, sum equals the wanted turn up to the limits), plus a headless measurement over a full lesson that asserts head-vs-chest yaw stays under 25 degrees outside glances and that face-to-camera error is under 5 degrees in close shots.
