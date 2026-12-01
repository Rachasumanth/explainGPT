# Classroom scene requirements
1. One room scene rendered with Three.js: floor, walls, desks, a big smartboard on the front wall, a demo table, window light. Use the imported classroom model from `~/fab-3d models/` (converted to glb); reduce or bake what is too heavy for the web, target under 25 MB total download and 45 fps on an integrated GPU.
2. Teacher character is the imported mechanic girl model, rigged, skinned, with ARKit-style blendshapes on the head for face animation.
3. Smartboard is a canvas texture on a plane, redrawn per slide with animated transitions. Supports bullets, formula text, node/edge diagrams, comparison columns, tables, simple bar/line charts.
4. Demo table has a primary and a secondary equipment slot. Equipment glb loads on demand and can be highlighted, exploded, rotated, and given an effect (see equipment-catalog).
5. Camera director: presets `wide`, `board`, `table`, `teacher_close`, `student_pov`, with eased transitions. The student can orbit a little (clamped) when paused.
6. Clicking equipment raycasts and sends the node name to the lesson engine as a doubt target.
7. Lighting moods follow teacher emotion subtly (warm for welcome, cooler for serious).
