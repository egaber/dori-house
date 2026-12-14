# House placement plan: preliminary BIM specification

Source: Gever family, single-sheet placement plan dated 13 December 2026, marked **for review**. Four plans: basement, ground, first floor, attic. Units below are **meters**, except where explicitly marked cm. Unknown does not mean zero. No 3D geometry has been generated.

## 1. Scale and reference

All four plans are labelled **1:100**. The sheet says dimensions are in centimeters and prohibits determining missing dimensions by measuring the drawing. This extraction uses printed dimensions and arithmetic, not scaled PDF distances. The 15.00 site width and 7.00 by 3.50 rectangular yard feature are reference dimensions, not floor-registration points.

House datum: **(0,0) at the bottom-left exterior corner of the ground-floor enclosed house**, excluding paving, parking and lot walls. X increases to sheet-right; Y increases to sheet-top, not necessarily geographic north. First-floor and attic coordinates below are **level-local**: origin at the bottom-left exterior corner of the first-floor stepped envelope or attic enclosed rectangle, excluding terraces/parapets. A common dimensioned grid tying them to the ground origin was not found. The basement outline extends beyond the identifiable rooms; its habitable-enclosure origin is unresolved.

## 2. Walls

### Exterior runs

Coordinates follow the gross outer face and lengths include openings. These rows are envelope controls, **not uninterrupted lengths of masonry**. Thicknesses are local plan dimensions, not material specifications.

| Level / face | Start (X,Y) | End (X,Y) | Length | Thickness / qualification |
|---|---:|---:|---:|---|
| Attic bottom | (0,0) | (10.94,0) | 10.94 | 20 cm |
| Attic right | (10.94,0) | (10.94,11.37) | 11.37 | 20 cm |
| Attic top | (10.94,11.37) | (0,11.37) | 10.94 | 20 cm |
| Attic left | (0,11.37) | (0,0) | 11.37 | 20 cm |
| First bottom, projecting wing | (0,0) | (6.94,0) | 6.94 | 22 cm |
| First return at projection | (6.94,0) | (6.94,2.64) | 2.64 | 22 cm at transverse cut |
| First recessed bottom | (6.94,2.64) | (12.39,2.64) | 5.45 | 22 cm |
| First right | (12.39,2.64) | (12.39,16.16) | 13.52 | 22 cm; provisional X adopts bottom chain |
| First top | (12.39,16.16) nominal | (0,16.16) | **12.40 by top chain** | 22 cm; conflicts with bottom chain |
| First left outline | (0,16.16) | (0,0) | 16.16 | 22 cm at room cuts; includes service-balcony edge, not one full-height wall |
| Ground top, yard-facing | (0,16.16) nominal | (11.97,16.16) nominal | 11.97 | 22 cm at rear wall; nominal XY assumes depicted alignment of top and bottom left exterior faces |
| Ground bottom and sides | Incomplete | Incomplete | Unknown by wall | Stepped wall planes; opening dimension strings are projected, not individual wall lengths |
| Basement perimeter | Unknown | Unknown | Unknown by wall | 20 and 25 cm edges at separate cuts; distinguish enclosure, lightwell, stairs and unlabelled perimeter |

Attic checks: lower transverse chain `20+70+340+10+564+70+20 = 1094 cm`; right vertical chain `20+401+20+160+10+506+20 = 1137 cm`. First-floor top and bottom width chains total **1240 and 1239 cm** respectively. The right edge is 1352 cm above a 264 cm setback. The ground top opening chain totals 1197 cm and the composite right-side chain totals 1616 cm.

### Interior wall controls

A pair of X or Y coordinates identifies the **two faces at a dimension line**, not the endpoints along that wall. Unknown perpendicular extents and door interruptions prevent a complete exact segment schedule.

| Level / cut | Face coordinates or printed dimensions | What the data establishes |
|---|---|---|
| Attic, lower bedroom/lounge | X 4.30 / 4.40 | 10 cm division at this cut |
| Attic, right-hand vertical cut | Y 4.21 / 4.41; 6.01 / 6.11 | 20 and 10 cm divisions bounding the 1.60 washroom band |
| Attic, left-hand vertical string | 20, 355, 10, 160, 20, 113, 439, 20 cm | Mixed room, stair and boundary dimensions; not every change is a partition |
| First, lower bedroom/bath band | X 3.42 / 3.52; 4.74 / 4.84; 6.27 / 6.37; 9.27 / 9.37 | Four 10 cm divisions; successive clear bays 3.20, 1.22, 1.43, 2.90, 2.80 |
| First, top bedroom band | X 4.17 / 4.27; 8.06 / 8.16 | Two 10 cm divisions derived from the 12.40 top-band chain |
| First, right-hand vertical interior cut | Y 6.87 / 7.07; 9.87 / 9.97; 11.34 / 11.44; 12.79 / 12.89 | 20, 10, 10, 10 cm; derived upward from recessed bottom Y 2.64 |
| Ground, enclosed room beside washroom | 3.00 horizontal; 3.15 vertical; nearby thickness dimensions 20 and 25 cm | Local dimensions only; no verified common XY for all faces |
| Basement, top bedroom/washroom band | 10, 336, 10, 129, 10, 310 cm | Three 10 cm divisions and clear bays of 3.36, 1.29 and 3.10; no verified offset from house datum |
| Basement, right-hand rooms | 4.49 clear at lower transverse cut, then 20 cm edge; 3.83 clear depth at upper bedroom cut | Different cuts; do not combine into one rectangular room |

## 3. Vertical levels

| Level | Printed spot level | Difference to next identified level | Structural slab-to-slab | Ceiling height / drops |
|---|---:|---|---|---|
| Basement | -2.95 | 2.96 to ground | Unknown | Unknown |
| Ground | +0.01 | 3.40 to first | Unknown | Unknown |
| First | +3.41 | Unknown to attic | Unknown | Unknown |
| Attic | +0.00 shown twice | Datum unresolved | Unknown | Unknown |

Interpret the first three as apparent finished-floor levels pending datum confirmation. **Neither 2.96 nor 3.40 is a verified structural height.** The attic marks cannot be placed above the first floor on the same datum as printed. No slab thickness, structural offset from FFL, ceiling zone extent/elevation, roof slope, ridge or knee-wall elevation is provided.

## 4. Doors and windows

IDs are assigned for this extraction. Each station corresponds, in sequence, to one ID. Stations are near-jamb distances along the **projected dimension line**: left to right on horizontal edges and bottom to top on vertical edges. W and H are paired plan annotations, not certified clear, frame or rough-opening dimensions. UK is interpreted as underside/sill, provisionally relative to local FFL. Missing UK does **not** establish a zero sill.

| IDs | Level / edge | Near-jamb stations | W x H, in order | Sill, in order | Station reference |
|---|---|---|---|---|---|
| A01-A03 | Attic top | 1.70, 4.84, 7.74 | all 1.50 x 2.10 | Unknown | Level-local X; dimension string starts at inner face X 0.20 |
| A04-A06 | Attic bottom | 1.70, 4.72, 7.74 | all 1.50 x 2.10 | Unknown | Same convention |
| F01-F03 | First top | 0.87, 4.41, 9.14 | 3.00 x 2.40; 3.00 x 2.40; 1.00 x 2.40 | Unknown | Level-local X, top chain |
| F04-F07 | First bottom, stepped | 0.72, 3.82, 7.77, 9.97 | 2.00 x 2.40; remaining three 1.00 x 1.70 | Unknown; 0.70; 0.70; 0.70 | Level-local X, bottom chain |
| F08-F12 | First right | 5.27, 8.78, 10.48, 11.96, 13.46 | 1.00 x 1.70; 1.00 x 1.70; 0.80 x 1.20; 0.80 x 1.20; 1.00 x 1.70 | 0.70; 0.70; 1.20; 1.20; 0.70 | Level-local Y, including 2.64 setback |
| G01-G03 | Ground top, yard-facing | 0.94, 4.48, 8.02 | all 3.00 x 2.80 | Unknown | Left end of yard-facing facade string |
| G04-G06 | Ground bottom, stepped | 0.42, 4.14, 6.56 | 1.70 x 2.80; 1.70 x 2.80; 2.37 x 2.80 | Unknown | Left end of front string; not verified as house X=0 |
| G07-G13 | Ground right, stepped | 0.52, 4.87, 6.10, 8.72, 11.29, 12.55, 15.25 | 2.18 x 2.80; 1.00 x 2.80; 0.80 x 1.60; 1.00 x 1.00; 1.00 x 2.80; 0.60 x 2.80; 0.60 x 2.80 | Unknown; unknown; 1.20; 1.00; unknown; unknown; unknown | Bottom end of right-side string; segments occur at different X positions |
| B01-B03 | Basement top, lightwell side | 0.80, 4.40, 8.90 | all 1.50 x 2.10 | Unknown | Left end of lightwell-facing string, not basement X=0 |
| B04 | Basement right | 0.85 | 1.50 x 1.20 | 0.90 | Bottom end of local 85/150/125/90/580 cm string, not basement Y=0 |

**Swing and frame:** exact frame style, material, handing convention and operable/fixed leaf breakdown are unknown for the listed openings. Tall openings are not automatically sliding doors. Some internal and terrace-side door symbols show swing arcs, but no complete verified handedness schedule is available.

**Additional doors:** bedroom and washroom entries, circulation doors, terrace access and the basement stair-side entry appear without complete W/H/sill sets. The basement right-side string shows 0.90 beside the entry, without a paired door height; the adjacent 1.20 height belongs to the window. An 0.80 passage dimension on the first floor does not by itself establish the door-leaf dimension. Exact leaf widths, heights, thresholds, frames and jamb offsets for unscheduled doors remain unknown. The numbered register covers dimension-paired facade openings, **not every door in the house**.

## 5. Structure and stairs

| Element | Plan evidence | BIM status |
|---|---|---|
| Columns and beams | No unambiguous member tags, structural grid, sections, beam depths or reinforcement schedule identified | Locations, sizes, material and load-bearing roles unverified. Dark fills also occur at furniture and stairs. |
| Candidate protected room (mamad) | Ground enclosed room beside washroom, local 3.00 and 3.15 dimensions and thicker surrounding construction | Candidate only. Protected-room designation, reinforced concrete, certified openings and full wall thicknesses not verified. |
| Interior stairs | Flights, landings and openings depicted; attic stair area has a 90 cm transverse dimension and a 113 cm dimension on a perpendicular run | 0.90 is a local plan control, not a universal clear width. 1.13 is not a tread. Riser, going, riser count per flight, headroom and landing elevations unknown. |
| Basement external stair | 1.51 transverse dimension at enclosure; 5.80 longitudinal dimension alongside flight | Not verified as clear width between rails or as total tread run. |
| Exterior works | 7.00 x 3.50 rectangular yard feature, 15.00 site width, 1.26 clear band at basement top between 20 cm boundaries | Feature use/depth, retaining construction, parapet heights and exterior grades unknown. |

## 6. Confirm before modeling

1. Provide a common dimensioned grid or two distinct corresponding points per floor and confirm the house datum. Do not stack the level-local origins by assumption.
2. Resolve the 12.39/12.40 first-floor width conflict. Supply dimensioned terminations for ground-floor steps, basement, internal partitions, shafts and openings, preferably from the dimensioned CAD/BIM source.
3. Confirm absolute attic FFL and meaning of its two +0.00 tags. Supply a section with FFL, structural slab elevations, finish buildup, roof profile, ceilings and soffits.
4. Supply door/window schedules or marked elevations defining opening type, handing/viewing side, frame, threshold/sill datum, leaf sizes and whether W/H describe frame, clear or rough dimensions.
5. Supply structural and protected-room plans plus stair sections for each flight. Do not infer a column grid, load-bearing concrete or a riser count from furniture-plan graphics.