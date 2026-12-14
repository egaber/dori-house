# Dori House walkthrough

**Double-click [Dori House.html](./Dori%20House.html)** in File Explorer and open it in a current Edge or Chrome with hardware graphics acceleration. It is the entire viewer, including the 3D engine, geometry, photographs, furniture and materials. No installation, server, sign-in or internet connection is needed. If a cloud-storage preview only displays a document or source code, download the HTML and open the local copy in a browser.

The tour starts at eye height (1.62 m) in the ground-floor garden living room. **Plan** reloads the walkthrough with one of five layouts. Click the tiny PDF map to enlarge the original floor drawing, or switch to **Interactive model** for measurements. The ground-floor marker is approximate. The 19 November sheet has no attic drawing.

The options compare ground-floor kitchens, seating and entrances within the December model. The interior stairs, service rooms and other floors are shared, not separate reconstructions. The original drawings show differences beyond the model. The kitchen pairs oyster lacquer, pale quartz, oak and brass.

The new-build interiors keep the white linen sofas, oak floors and black window frames. **The windows are bare throughout**: the model has no curtains or curtain rods.

### Interior doors

The **2.40 m** interior doors have white satin frames and paneled leaves. Walk toward a door to open it; it closes as you move away. The concealed pair at the welcome bench has a fixed, matching panel above the opening. The exterior doors and facade window schedule are unchanged.

On **01**, choose **Viewpoint → Primary suite doors** for the garden-side suite. The white country-style pair has beaded panels, brass handles and a 1.40 m opening. Both leaves swing into the bedroom. **Office glazing** faces the two desks opposite the stairs. The 2.47 m black Belgian-style steel screen has two fixed sidelights and a central hinged glass door.

To work with the office door shut, step inside, clear the threshold and choose **Close office door** or press **E**. Use **Open office door** or **E** to leave. This manual setting overrides proximity opening until you leave the office and landing or choose another viewpoint. **Inside office** looks back at the landing from the desks. The interactive plan shows the swings and fixed glass. These are design choices, not measurements taken from the original PDFs.

### Family corner and primary suite · 01

- **Viewpoint → Family corner** shows two compact upholstered chairs beside the stair guard, a woven laundry basket and a round oak coffee table. The wall-mounted TV has no cabinet below it. The 42 cm table leaves about 91 cm to the screen along the route to the bedrooms. **Family armchairs** shows the seating from the TV side.
- **Garden suite** looks from the double doors toward the upholstered bed. The bed, rug and oak nightstands sit 65 cm closer to the window, leaving 1.27 m from the wardrobe to the bed and 77 cm to the nearest nightstand. The interactive plan shows the swing of each wardrobe panel; the widest is 59 cm.
- **Pink armchair** looks toward the window corner, with a rose linen armchair on tapered oak legs set diagonally beside the cane chair.
- **Ensuite wardrobe** shows the full 3.95 m run of white paneled storage. Walk around the foot of the bed toward the **second pair of black pulls from the right**, or select **Ensuite entrance** and walk forward. The two panels swing into the recess to reveal the existing shower-room passage, then close when you walk away. The interactive plan marks the concealed opening with a dashed line.

These furnishings are shared by all five plans. The original PDF sheets are unchanged.

### The house in the photographed plot

**Surroundings → Real site** is the default. Choose **Viewpoint → Yaakov Dori · south view** to stand inside the front living room and look south across the pool. **Yaakov Dori · first floor** and **Yaakov Dori · terrace** look down the same street from the bedroom and upper terrace. **Real site · street** stands outside on the plot. **South frontage · front house** looks in the opposite direction, back at the house.

In Walk mode the red brick paths, kerbs, road, parked cars, planting and opposite apartment building with projecting balconies are separate 3D objects. Their relative positions change as you walk. The street lights and selected apartment windows come on at night. The street is omitted from the exterior study plinth and cutaway. The house stays in its original metre-scale position inside the 15 m-wide plot. Three sky-masked photo layers put the timber-gabled neighbour and palms on the right, the hedged neighbour on the left and the green gate at the rear. **Study** restores the proposed boundary walls and illustrative context without moving the camera. The selection carries over between plans (`?site=study`).

Choose a **Real site · …** viewpoint for the rear gate, timber neighbour, street, or a view back toward the house. **Site photos · 14** opens all fourteen locally supplied photographs from 7 December 2026 for comparison. Sky-masked layers and resized references are embedded in the standalone file; originals in `גינה` are untouched. No photos are uploaded and no network is needed. The same surroundings appear in clean snapshots and refined photos.

**Accuracy limitation:** the southern streetscape is a visual reconstruction from references, not a survey or a live panorama. Street widths, setbacks, adjacent buildings, planting and vehicles are estimated. The side and rear photographs cannot show unseen surfaces or produce close-range parallax. Exact positioning would require a measured site plan or calibrated scan. The plot photos show existing conditions, not a promise that those boundaries will be retained.

To regenerate the photo assets, including small foliage cutouts from the owner's garden and street trees, run `node tools/prepare-site.mjs` from `viewer` with Playwright Chromium or Chrome available (or set `CHROME_PATH`). This uses only the source photographs and the browser's image encoders; no cloud image service.

Run `npm run test:site` for the focused offline street/gallery/mobile regression checks. Set `DORI_SITE_TRACE=south` for a 16-sample refined photo through the living-room glass, or `DORI_SITE_TRACE=1` to refine the photographed rear boundary. The real-site background uses a sky-only derivative of a supplied photo, not the illustrative meadow horizon; HDR lighting is retained for the modeled house.

**Southern frontage / Google Maps:** the owner identified the supplied street screenshots as the **south side, by the front house**. `Google Maps · South` opens an official, key-free address search for **Yaakov Dori 50, Ra'anana**, inferred from the address and HaMelakhim intersection. Select Street View there; the exact panorama has **not** been verified or registered. In this viewer, choose **South frontage · front house** or **Entrance door**. The first is a model-space viewpoint based on the owner's orientation, not a surveyed geographic camera. Other plan axes are not newly certified as compass bearings.

Google Maps runs in a separate tab and needs internet; the local model still works offline and makes no automatic Google requests. This is **not an embedded Street View or a synchronized 3D overlay**. A registered overlay requires an exact panorama/share link, an appropriately configured Maps JavaScript API project and camera calibration. Google screenshots are not copied, sky-masked, redistributed or used as model textures. See Google's [Street View service and overlay documentation](https://developers.google.com/maps/documentation/javascript/streetview), [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) and [imagery policies](https://developers.google.com/maps/documentation/streetview/policies).

The main **Welcome bench** has a 1.24 m-wide oak seat at 45 cm, shoe drawers, overhead cabinets, white paneled coat storage and slim black pulls. All three bench niches have solid oak-lined backs and concealed lighting, with no windows. On G the paired doors beside the main bench are flush with the full 60 cm-deep closet run. Choose **Concealed room door** and walk forward: the matching panels swing into the recess and close as you walk away. **Entrance door** shows the exterior paneled door and long brass pull; it opens as you approach from either side.

Choose **Viewpoint → Living armchairs** to see the pair in the entrance living room. Switch **Armchairs** between **Upholstered** (sand fabric, piped arms, light cushions and black legs) and **Oak sling** (taupe fabric suspended from a light oak frame). The pairs in both living rooms change together, without moving your camera or changing the lighting. The choice is independent of the stair finish, carries over to all five plans and appears in photos. Upstairs seating is unchanged.

### South house · street side

Choose **Viewpoint → Front living** or open the file with `?wing=south`. The same south layout is available in all five plans. **South entrance** looks along the open path from the front door, past the bench and the back of the sofa.

- **South dining ↗** faces both possible locations. Switch between **West window** (beside the glazing) and **By island** (along the west wall between kitchen and sofa). Only the 96 cm round table, four chairs and pendant cluster move. The buttons also appear in the south **Kitchen** panel and the interactive ground-floor plan. Step clear of the new location before switching. Try `?wing=south&southDining=island`.
- **South TV & fire** looks at the west wall from in front of the sofa. The concrete fireplace surround, framed in fluted oak, can be changed independently of the garden TV wall (for example `?wing=south&southTv=stone`).
- **Front kitchen** and **South sink & fridge** show a 1.72 m oak-lined sink recess between two 60 cm tall cabinets on each side, plus the refrigerator tucked beside the WC. The 3.56 × 0.99 m island retains six stools in one row. Island front, end and worktop choices apply to both kitchens; the pull-out stool controls are for the garden island only.
- **South glazing** looks out over the lawn. Walk toward the right-hand panel behind the sofa or the one near the entrance to open it. The south facade stays glazed independently of the garden facade options. **South pool** looks back at the house. The narrow pool is an interpretation of the undimensioned front basin on the placement sheet (approximately 6.50 × 1.80 m in the model), separate from the dimensioned 7.00 × 3.50 m garden pool. The original PDFs and facade register are unchanged.

In **Alternate placement**, choose **Opal floor lamp** for a close look at the softly lit globe suspended in a black ring, with brass-toned fittings and a honed stone base beside the garden windows.

Choose **Sink wall & AC** in **Alternate placement** or **East corner · Living** to see the garden kitchen. A recessed row of handleless oak lift-up fronts runs below the pale upper cabinets, with continuous horizontal grain and lighting underneath. Open oak cubbies by the window hold ceramics and a trailing plant, clear of the hob. The slim white central-air grille lines up with the white grilles above the appliance towers. Kitchen runs under windows stay low.

### Garden island and glazing

Open **Kitchen** in the top bar. The labels with arrows are shortcuts to the relevant viewpoints; the buttons beside them change the design without moving the camera. Choices carry across the five layouts in the URL and appear in photos.

- **Oak bar stools** shows six oak stools tucked into one end of the garden island: two on each long side and two across the short end. The 3.03 × 1.20 m island in **Alternate placement** follows the supplied plan crop. The same six-seat arrangement is adapted to the other garden islands; the separate front island keeps its row of six. Select a number or **All 6**, then drag the slider from 0 to 34 cm or choose **Tuck in** / **Pull out**. **Reset** tucks all six back in. On phones choose **Move stools**. The interactive plan follows the stool positions.
- **Island & wine** shows **Waterfall** (stone down to the floor at the cooking end), **Plain oak** or **Fluted oak**. **Worktop** switches the island and sink counter between milk quartz and white marble with grey veins. The two-zone induction hob is at the opposite end from the stools. The four-zone hob is on the counter beside the sink and gold tap.
- **Island front → Glass display** replaces the oak front with a single lit, glazed display. The wine fridge stays beside it in every design.
- Click **Garden facade ↗** to face the garden from inside, or choose **Garden glazing** in Viewpoint to look in from outside. All floor-level windows now meet the local ceiling (3.16 m above the ground floor); raised windows and entrance doors retain their heights. **Plan openings** keeps the layout's original widths and spacing. **30 cm** and **10 cm** narrow the wall between neighbouring garden windows by widening both equally. The placement plan starts at 54 cm. The north-entry plan has a recessed entrance instead of adjacent panes.
- **Panorama** spans 11.53 m, with a 2.73 m central panel that slides aside on approach. The interactive plan, walking boundaries and daylight reflect the selected facade. These are model options, not structural proposals. The original PDF images and opening register do not change.

### Comparing wall finishes

Click **TV wall ↗** or **Stair wall ↗** in the bottom bar to face that wall. Only the heading moves the camera. Use the buttons below it to compare finishes with the same framing and light.

- **TV wall** (Viewpoint → **TV & fireplace**): **Original** keeps the honed stone and fluted oak. **Natural stone** wraps the full width in irregular warm stones with recessed joints. **Exposed concrete** shows horizontal timber formwork and tie marks. The TV, glass, logs and recessed fire stay in place in all three versions.
- **Stair wall** (Viewpoint → **Oak staircase**): choose **Plaster** or **Exposed concrete** independently. Only the faces along the main indoor stair change, not the oak steps, railings or rooms behind the walls. Try **Stair profile** or **Upper staircase** for other angles.

Both choices carry across all five plans and into saved photos. On narrow screens the buttons read **Stone** and **Concrete**. Defaults are the original garden TV wall, exposed concrete on the south TV wall and plaster on the main stair wall. The URL retains non-default choices (for example `?tvWall=stone&stairWall=concrete`).

### Stairs and railings

Open **Stairs** in the top bar. **Front**, **Side** and **Landing** take you to **Oak staircase**, **Stair profile** and **Upper staircase**. The design buttons keep the camera still.

- **Stair type**: **Original** keeps the oak treads and risers over a stepped white underside. **Steel & oak** uses open risers, solid oak treads and black steel supports.
- **Railing**: compare clear **Glass** with an oak handrail and **Iron** with alternating straight rods and tall, round-ended loops. Diamond **Mesh** and **Vertical bars** remain available. All four work with either stair type.
- **Metal finish**: choose **Black** (default), **White** or click the color swatch for a custom shade. This changes the railing or the glass fittings, not the oak or the black stair supports.
- The selection applies to the six indoor flights and their landing guards, including cutaways and photos. The outdoor concrete stair and its round handrail stay as drawn. Choices carry between plans; try `?stairs=steel&railing=glass` or `?railing=iron&railColor=825739`. The default is the original stair with black mesh.

**Stairwell to roof** looks up from G through the open centre of the main stair, past the bedroom and attic landings to the underside of the intact roof. The slab openings, guards and finishes are a design study, not structural details.

**Entrance door** shows the paneled door, brass pull, bronze trim and porch light from outside. Walk toward it to enter. In the two east-corner layouts, the separate exterior basement flight ends earlier to leave a landing at the entrance. Its run is illustrative, not a measured stair design.

In the original placement option, **Garden kitchen** combines satin cabinetry, a graphite fridge and oven stack, an oak-lined coffee niche and an oak island with a seating overhang. **Front kitchen** uses a lacquered island and pale quartz; low cabinets respect the stair above. The basement kitchenette stays low at the lightwell window. The islands and kitchen runs retain their plan positions.

| To… | Use… |
|---|---|
| Walk or strafe | **W A S D**; Shift for faster travel. Up/Down also walk. |
| Look around | Drag the scene, turn with Left/Right, or use **Free look** and release with Esc. |
| See more from the same spot | In **Walk**, use **−** to widen the view and **+** to zoom in. Scroll over the scene, pinch with two fingers, or use the keyboard. Click the percentage or press **0** to restore the viewpoint's original framing. The same controls move the camera toward or away from the orbit centre in Cutaway and Exterior. |
| Walk on a touch screen | Hold the movement pad with one thumb; drag the scene with the other. The file must open in a browser that runs local JavaScript and WebGL 2, not a document preview. |
| Explore a different wing or level | Walk the stairs, use the level selector, or choose a named **Viewpoint**. The two depicted circulation zones are not artificially joined through their dividing walls. |
| Try the built-in bench | Choose **Viewpoint → Welcome bench → Sit on bench**. Look around at seated eye height; choose **Stand up** or start walking to return to the clear aisle. **E** also toggles sitting and standing, including in free look. You can approach and face the seat in any of the three entrance units. |
| Find the open basement stair | Switch to **Basement stair landing** and walk straight down beside the welcome closet. The mesh is on your **right as you descend**, following the open edge around the turn, not the wall. **DN · 5** on the ground-floor plan marks the return. Select **Plan evidence → 0.60 m stair projection** to see where the opening stops. |
| Understand the layout | **Cutaway** removes the ceiling and cuts walls to 0.99 m. **Exterior** shows the stacked house and its plot. Drag to orbit and scroll/pinch to zoom. |
| Check a size | Choose **Measure** (or press **M**) and click two surfaces in 3D. The live tape follows the cursor, shows the floor and height components, snaps to corners and turns green when exactly level or plumb. Esc clears, Backspace removes the last tape. **Dimensions** shows the clear wall-to-wall size and ceiling height of the room you stand in, with furniture sizes (width × depth); in Cutaway it shows the printed dimension chains. **Floor plan → Plan evidence** highlights printed controls and lists facade openings; its **Measure** gives a straight-line plan distance. All are model distances, not surveyed dimensions. |
| Start at a point on the plan | Choose a floor, **Explore → Place me**, then click clear floor. |
| Change the lighting or improve speed | Select **Daylight**, **Golden hour** or **Night** using the sun, sunset and moon buttons. Under **?**, enable **Fast rendering** for a lower-resolution view without the ambient-occlusion pass. |
| Save the current view | Click **Save image** (download icon on small screens) beside **Photo** to download a PNG in one click. The image keeps your framing, measures 1920 pixels on its long edge and contains no controls. |
| Preview or refine a photo | Choose **Photo** to open the studio. Select **Save PNG** for the clean snapshot, or choose **Gallery** or **Fine**, click **Refine lighting**, let the samples accumulate, then save. |

### Night tour

Choose **Night** to turn on warm room lighting, path lanterns, olive-tree uplights, recessed terrace lights, porch lighting and cool pool lights. Try **Facing the garden** from indoors, **Real site · rear gate** for the pool or **Real site · garden panorama** to look back at the house. The selected lighting carries across layouts (`?light=night` or `?light=late`) and into photos. This is a lighting study: the real-site backdrop uses darkened daytime images, not night photographs. The original gallery images are unchanged.

### Rendering a still

The interactive view uses window-shaped fill lights, sun, warm linear LEDs, aimed downlights, contact shading and local room reflections. The optional still renderer traces up to six light bounces, with a finite sun disk, transmitting glass, area lights and geometry-guided denoising. **Proof** (768 px / 16 samples) is for composition, **Gallery** (1600 px / 72) for sharing, and **Fine** (2160 px / 192) for a more resolved image. Higher settings can take several minutes; **Finish early** keeps the displayed pass, and closing the studio returns to walking. If the graphics driver cannot run the refinement, the original snapshot remains available. All processing happens locally. These are rendered design studies, not photographs of a built house.

## What matches the source

The input is the [13 December 2026 placement sheet](./גבר-%20העמדה-%20אופציה%20נוספת-%2013.12.2026.pdf) with its [measurement extraction](./house-plan-extraction.md). Geometry is in metres; X is sheet-right and plan Y is sheet-up, **not verified north**. The basement includes the distinct raw shell, lightwell, external stair and furnished rooms; ground has the stepped facade, two living/kitchen arrangements and yard; first has the projecting wing, bedrooms, baths, study and service balcony; the attic has three bedrooms, lounge and terraces.

- The model uses all **35** dimension-paired facade openings. Widths, heights and known sills follow the register. A missing sill is displayed at floor level for the tall openings, **not** treated as a measured zero. Selected panels are parked open for walking.
- The attic enclosure is **10.94 × 11.37 m**. The first-floor depth is **16.16 m**, with a **6.94 m** projecting wing and **2.64 m** setback. Its width closes at **12.39 m**; the top chain instead reads **12.40 m**. The ground garden facade is **11.97 m**. The enclosed bedroom uses the **3.00 m** and **3.15 m** local controls.
- Basement, ground and first use apparent finished levels **−2.95, +0.01 and +3.41 m**. The attic’s two **+0.00** tags are unresolved. **+6.61 m** is a design assumption, not a recovered elevation. For visualization the clear ceiling heights are **2.72 / 3.16 / 2.96 / 2.80 m**.
- Storeys are provisionally registered by the depicted circulation cores (attic sheet origin shifted 2.64 m in plan Y). Unspecified run terminations, stair turns/steps, door leaves and unlabelled partitions are inferred from the layout. Finishes, furnishings, flat roof, sunlight direction, landscaping and water in the 7.00 × 3.50 m yard feature are illustrative.
- Stair tread edges are anchored to the modeled finished faces, not offset by a free-floating centreline. The dark/dashed runs on the placement sheet guide the plan footprints; the continuation above the basement WC and its soffit are a vertical interpretation. No stair section establishes the exact risers or headroom.
- The owner's clarification controls the garden-side basement return: **the open stair projects 0.60 m from the finished living-room wall, flush with the 0.60 m-deep welcome closet beside it**. The closet blocks the view down from the front doorway; it never crosses the walking path. Five treads serve the return. Two are modeled as turning treads in the existing corner, so the five are not squeezed into 60 cm. The upper flight to the first floor is unchanged.

The sheet is for review and disallows deriving missing construction dimensions by measuring the drawing. This is a spatial design study, **not construction or as-built geometry**.

## Editing and rebuilding

Source is in [`viewer`](./viewer). With Node.js 22.12+ and npm:

```powershell
Set-Location .\viewer
npm ci
npm run dev
npm test
npm run build
npm run test:browser
npm run test:photo
```

`dev` is a local development server; it is **not** required to open the delivery. `build` type-checks and publishes the standalone HTML one directory above `viewer`. The browser smoke test uses Playwright Chromium or locally installed Chrome; set `CHROME_PATH` to an installed Chromium/Edge executable if necessary. Set `DORI_SCREENSHOTS` to an output directory to keep its screenshots.

- [`levels.ts`](./viewer/src/levels.ts): level-local footprints, partitions, opening schedules, views, dimensions and furniture placement.
- [`navigation.ts`](./viewer/src/navigation.ts): shared slab cuts, walking surfaces, stair elevations and collisions.
- [`stairRails.ts`](./viewer/src/stairRails.ts): rail paths, landing guards, posts, brackets, cables, bars, glass panels and iron loops.
- [`architecture.ts`](./viewer/src/architecture.ts), [`interiors.ts`](./viewer/src/interiors.ts), [`bedroom.ts`](./viewer/src/bedroom.ts), [`garden.ts`](./viewer/src/garden.ts): building, furniture, primary suite and landscape rendering.
- [`doors.ts`](./viewer/src/doors.ts): frames, hinged leaves, steel glazing and door motion.
- [`entry.ts`](./viewer/src/entry.ts) and [`kitchen.ts`](./viewer/src/kitchen.ts): recessed seating, fitted storage and the kitchen/appliance assemblies.
- [`seating.ts`](./viewer/src/seating.ts): shaped oak counter stools and the switchable entrance armchairs.
- [`media.ts`](./viewer/src/media.ts): fixed screen and electric fire, original joinery and interchangeable cladding.
- [`model.test.ts`](./viewer/tests/model.test.ts) checks independent source controls and continuous walking; [`browser.mjs`](./viewer/tests/browser.mjs) exercises a **standalone copy offline**, including touch and the plan-only fallback.

## GitHub hosting

The source and original PDFs are stored in the public repository
[`egaber/dori-house`](https://github.com/egaber/dori-house).
The code, assets, original PDFs and floor-plan notes are publicly accessible.

**Open or share the walkthrough:** https://egaber.github.io/dori-house/

GitHub Pages is enabled with **GitHub Actions** as the build source.
To publish an updated version:

1. Push the updated source to `main`.
2. Open **Actions > Deploy walkthrough to GitHub Pages > Run workflow** on `main`.
3. Wait for the deployment to succeed, then open the website link above.

The workflow tests and builds the viewer, then publishes only the standalone
HTML as `index.html`. Original PDFs, source files and extraction notes are not
included in the website artifact. Deployments are manual: rerun the workflow
after pushing changes that should appear on the website.

## Asset credits

The wall finishes use Poly Haven's CC0 [Stone Wall](https://polyhaven.com/a/stone_wall) and [Wood Textured Concrete](https://polyhaven.com/a/wood_textured_concrete). The stone uses colour-graded diffuse, occlusion, normal and depth data. The concrete uses the scan turned horizontally, with board seams and form-tie impressions added. The maps are embedded locally.

The furniture is modeled for this walkthrough. Surface scans and the panorama are public domain under [Poly Haven's CC0 asset license](https://polyhaven.com/license): [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06), [Wood Floor](https://polyhaven.com/a/wood_floor), [Wood Table 001](https://polyhaven.com/a/wood_table_001), [Marble 01](https://polyhaven.com/a/marble_01), [Marble Rock 01](https://polyhaven.com/a/marble_rock_01), [Rough Linen](https://polyhaven.com/a/rough_linen), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), and [Wool Boucle](https://polyhaven.com/a/wool_boucle). Textures are resized or colour-graded for the interior palette. No source-plan imagery is uploaded to an asset service. Runtime software license notices are included in the standalone file.
