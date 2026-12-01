# Kasilag Civil Engineering Content

This starter curriculum contains 42 lessons, 42 worked examples, 126 recall cards, 42 practice sets with 169 activities, and 11 field or lab worksheets.

| Course | Lessons |
|---|---:|
| EDA01 Engineering Data Analysis | 6 |
| MECH02 Dynamics of Rigid Bodies | 6 |
| CE03 Fundamentals of Surveying (Lecture) | 6 |
| CE03L Fundamentals of Surveying (Laboratory) | 5 |
| CE04 Mechanics of Deformable Bodies | 7 |
| CE05 Construction Materials & Testing (Lecture) | 6 |
| CE05L Construction Materials & Testing Laboratory | 6 |

## Use it in Kasilag

Copy the folder into the project. In React Native, import the full offline bundle from its local relative path, for example `import content from './content/kasilag-content/content.json'` when the importing file sits one level above `content`. The bundle has no runtime dependencies. Enable JSON module imports in TypeScript if the project configuration requires it.

- **Study** reads the course title and its ordered `lessons`. Show `whatItIs`, `whatItSolves`, and `formulas[].expression` in the lesson. The formulas use plain Unicode text. Reveal `workedExample.steps` in sequence and show each recall card’s `back` after an attempt.
- **Practice** uses each lesson’s `practiceSet`. Start with the guided question and reveal hints or checkpoints where provided. For independent questions, reveal the solution after the learner submits. For `self-check`, compare with the worked answer on reveal and let users mark their own result. For `numeric-fields`, use the field ID, units, expected value, and absolute tolerance. Reject blank and nonfinite numeric inputs before comparing. Keep answer fields out of the visible question UI until review.
- **Diagrams** are supplied for the beam lesson as structured coordinates and alt text. Render `pin-roller-beam` with the app’s SVG renderer. The diagram provides the supports, span and loads in SI units. Show alt text if a renderer is unavailable.
- **Worksheets** provide column names and an empty starting row list. Store completed worksheets and learner-created cards in the app’s user data. Use the bundled stable IDs to associate progress and edits with their original content.

## Files

- `content.json` contains the entire bundle for a single import.
- `catalog.json` indexes the seven separate course files by ID, order and relative path.
- `courses/*.json` holds equivalent per-course content. Keep edits in sync with the bundle if using both layouts.

The sequence is inferred from the seven course titles. Compare it with the actual syllabi for course-specific topics and exam weighting. Field and laboratory worksheets are study aids. Follow the school’s lab manual and assigned standard editions for instrument operation, testing steps, equipment, tolerances and acceptance criteria. The sample numbers are illustrative and the reference links are for further reading.

## Expanded visual edition

The images folder contains 45 PNGs. Each of the 42 worked examples has a visual setup, ranging from physical schematics to charts and measurement summaries. The three beam practice problems have separate diagrams matching their loads and positions. Geometry pictures are schematic and labeled as not to scale.

Open preview.html after extracting the full folder to browse every course, lesson, image, card and solution. It works offline in a browser.

Each set now begins with a setup activity and a familiar calculation based on its worked example, followed by the original transfer and recall questions. There are 169 activities in total. The setup and calculation activities intentionally share a scenario. This count includes conceptual and recall questions.

solutionStages supplies titled revealable blocks for worked examples and many questions. Existing solutionSteps remains available. Explanations vary in length with the task. Some conceptual questions have a short explanation. Most questions use self-check grading; the three beam problems include numeric answer tolerances.

imageAssets.ts provides static require calls for React Native bundling. Use imageAssets[question.image.path as keyof typeof imageAssets] as the Image source. Give the Image an explicit width and height or aspect ratio. Keep images and imageAssets.ts together when copying the folder.

Course titles supplied the initial scope. This remains a core learning pack awaiting alignment with the actual syllabi. Some broad topics share a lesson. The pack does not yet give each topic its own full sequence of multiple worked examples and independent problems. The images accompany worked examples and the related new activities; additional transfer questions may be text-only.
