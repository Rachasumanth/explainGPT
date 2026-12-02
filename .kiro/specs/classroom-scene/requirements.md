# Classroom scene requirements

Notation: EARS.

- **CS-1** WHEN the app loads THE SYSTEM SHALL render one classroom room with floor, walls, desks, a smartboard on the front wall, a demo table and window light, using the converted classroom model.
- **CS-2** WHEN the scene is built THE SYSTEM SHALL keep total model download under 25 MB and hold at least 45 frames per second on an integrated GPU, and WHEN the frame time stays high THE SYSTEM SHALL lower the render pixel ratio step by step and raise it again only after sustained headroom.
- **CS-3** WHEN the teacher model loads THE SYSTEM SHALL show the skinned character with its head blendshapes available to the face controller.
- **CS-4** WHEN a slide is set THE SYSTEM SHALL redraw the smartboard canvas texture with an animated transition and SHALL support bullets, formula, node and edge diagrams, comparison columns, tables, bar and line charts, and images.
- **CS-5** WHEN equipment is requested for a slot THE SYSTEM SHALL load the glb on demand into the primary or secondary slot of the demo table, and WHEN a slot is reused THE SYSTEM SHALL dispose of the previous item and the materials it cloned.
- **CS-6** WHEN a camera preset is requested (`wide`, `board`, `table`, `teacher_close`, `student_pov`) THE SYSTEM SHALL move to it with an eased transition.
- **CS-7** WHILE a lesson is paused THE SYSTEM SHALL let the student orbit the camera within clamped angles and distance.
- **CS-8** WHEN the student clicks equipment THE SYSTEM SHALL raycast, find the node name, highlight it and pass the name to the lesson engine as a doubt target.
- **CS-9** WHEN the teacher's emotion changes THE SYSTEM SHALL shift lighting subtly, warmer for welcome and cooler for serious.
- **CS-10** WHEN a stage zone is requested THE SYSTEM SHALL resolve it to a position from the single config file, so that no zone coordinates are hard-coded elsewhere.
- **CS-11** IF a model or texture fails to load THEN THE SYSTEM SHALL show the HUD with a visible error and keep the rest of the scene running.
- **CS-12** WHEN the window is resized THE SYSTEM SHALL update the camera aspect and renderer size within one frame.
