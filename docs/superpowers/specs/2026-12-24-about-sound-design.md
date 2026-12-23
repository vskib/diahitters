# Sound effects on the About page

**Why:** make the 3D scenes feel like a real match. Sound effects only, no music.

**Approaches:** effects (picked), a music track (sets a mood but can't match the action, and needs a licence), or both.
The effects are made in code with Web Audio, so there are no files to download or license.

## What it does
- A "Sound on / Sound off" button stays in view through the scenes. It starts off, because browsers block sound until a tap.
- Turning it on at the top of the page replays the opening: whoosh, smash into the diamond, title swoosh.
- Scrolling down the story plays a pass, a set and a spike as the ball is touched. Scrolling up, or jumping far, is silent.
- A low crowd murmur swells on the smash and the spike.
- It goes quiet when the scenes are off screen, the tab is hidden or the page is left.
- There is no button without 3D or with reduced motion, because nothing moves for the sounds to match.

Not included: music, a volume control, remembering the choice, sound in the members section.

## Parts
1. `src/about/cues.js`: which moments were just passed. Tested in `tests/cues.test.js`.
2. `src/about/sound.js`: makes the sounds, and starts and stops them.
3. `src/about/scene.js`: reports each moment through `onCue`.
4. `src/pages/AboutPage.jsx`, `src/components/icons.js`: the button.
