# Buddy design v4 (30 Nov 2026)

- mockup/project/*.dc.html: 51 phone screens (390x844) from the claude.ai design canvas "Buddy — to'liq ilova mockupi", 7 pages listed in mockup/project/canvas.json. `/_blob/<id>` image URLs only resolve on claude.ai; the art they point to is in public/ui, public/models and renders/.
- prototype/index.html: classroom lesson prototype (voxel classroom background, Tripo tutors, chalk warped onto the board with matrix3d, IK writing arm, camera push-in). It loads tutors as base64 GLB text files (tutor-<id>.glb.txt), meshopt-compressed copies of public/models/tripo/<id>.glb. Board corners (image px, 941x1672): tl 318,466 · tr 897,409 · br 898,820 · bl 318,812.
- generator/: Python that writes the mockup screens (v3ds.py = tokens + components).
- renders/: frames captured from the prototype, plus the composed world map.
