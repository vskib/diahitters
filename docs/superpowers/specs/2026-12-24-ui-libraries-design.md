# UI libraries: free pieces, same look

**Why:** the site should feel smoother and more polished without looking like a different site.

**Decided by the user:** free pieces only, from all four libraries (Transitions.dev, affectUI, Libraries.dev, HorizonX), and keep the current look.

## What changes

| Library         | Where                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Transitions.dev | Pop-ups and menus open and close smoothly; copy icons turn into a check; form errors shake; a drawn check on the registration confirmation |
| affectUI        | The gold highlight glides in `Segmented`; a sheen on loading placeholders                                                                  |
| HorizonX        | Elastic Mesh, as a net, on a new "page not found" page, loaded only there                                                                  |

## Limits

- Colors, layout, the home photo and the About page's 3D ball stay as they are.
- No paid pieces.
- React stays on 18. affectUI relies on React 19 for its styles, so its two ideas are ported into the site's own components.
- Everything is still under `prefers-reduced-motion: reduce`.
- Registration, payment and database code is not touched.

## Approaches

1. **Port small pieces into the shared components (chosen).** Every page gains them, nothing is rewritten.
2. Swap buttons, forms and cards for the libraries' own: loses the look and puts registration and payments at risk.
3. Install the full shadcn setup: adds TypeScript and React 19 for a handful of effects.

## Builder's calls

- Unknown addresses used to jump to the home page. They now show the "page not found" page with a link home.
- Pop-ups closed by a finished save close at once, as before. X, Escape and Cancel animate.
- The mesh is only on that page, not on the many small "nothing here yet" cards.

## Second round: a less generic look

Approved by the user after seeing a side-by-side of three font pairings.

- **Archivo** (Fontshare, SIL OFL) replaces Barlow and Inter everywhere. Headings use a trimmed file: 68% width, one heavy italic weight. Uncut Sans was passed over because it has no ₱.
- Removed: the all-caps labels above headings, the repeated logo in the home banner, arrows on text links (they stay on buttons), and the "Photo coming soon" boxes.
- Removed: the Border Beam glow from the first round, so nothing from Libraries.dev is left.
- The "teams confirmed" bar is a proper meter for screen readers, after HeroUI's Meter.
- The desktop menu sits on the right, next to Admin.
- Not used: Uiverse, Uilora, Forge UI and ThreeUI, which would add decoration. "Design Stack" could not be identified as a library.
