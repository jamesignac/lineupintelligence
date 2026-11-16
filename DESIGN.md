---
name: LineupIntelligence
description: A restrained workspace for reading NBA lineup performance.
colors:
  forest: "#245b41"
  forest-soft: "#e9f0e9"
  paper: "#f5f5f0"
  surface: "#ffffff"
  ink: "#202921"
  muted: "#637064"
  line: "#dee3da"
  court: "#faf9f3"
  court-line: "#d1c9b0"
  shot-made: "#286347"
  shot-missed: "#b87342"
typography:
  headline:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  title:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    letterSpacing: "-0.02em"
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  measurement:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.035em"
rounded:
  tag: "4px"
  control: "6px"
  court: "8px"
  panel: "12px"
  dialog: "14px"
spacing:
  compact: "8px"
  control: "12px"
  mobile: "16px"
  group: "20px"
  panel: "24px"
  section: "32px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 14px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 12px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  selected-player:
    backgroundColor: "{colors.forest-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
---

# Design System: LineupIntelligence

## Overview

**Creative North Star: "The Editorial Sports Annual"**

An operating surface for close reading of basketball statistics. Warm paper, precise alignment, compact controls and restrained forest-green selections let the court and measured results carry the visual interest. The interface uses flat surfaces rather than decorative effects.

The analysis summary leads with six factor groups: net rating, eFG%, TOV%, rebounding (ORB% and DRB%), free throw rate, and pace with possession volume. Use three columns on a wide workspace and two on narrow/mobile layouts. Group both rebound rates under one label; keep pace and volume descriptive without favorable percentile badges. Secondary offensive/defensive ratings stay in a native expandable section.

Player photos use official 1040×760 NBA archives for the selected season and team, cached by the backend. Missing archives show initials with an explanatory tooltip; never substitute a current-team photo in a historical view. Use the existing quiet rectangular avatar surface: 40×36px in rosters, 24×24px beside names, 208×152px on profiles (156×114px on mobile). Mobile profile headers stack the photo above the name. Profile photos open the matching archived image in a new tab. Preserve the image proportions on profiles and keep names visible beside every photo.

**Key Characteristics:**

- Clear numerical alignment and visible analytical scope.
- Quiet surfaces with a distinct dark navigation rail.
- A geometric court paired with accessible shooting summaries.
- Mobile selection controls that yield space to the results.

## Colors

Forest is the primary interaction color: selection, focus, links and positive emphasis. Forest-soft marks selected roster rows and comparison choices. Paper surrounds white work panels; ink provides text and the navigation ground; muted supports labels and explanations; line separates groups.

The court uses its own warm neutral surface and line color. Made and missed shots use the two data colors, always accompanied by labels or descriptive summaries. Color alone does not explain a result.

## Typography

Self-hosted DM Sans supplies the entire interface, with weights 400, 500, 600 and 700. Headings use slightly tightened tracking. Tables, sample counts and measurements use tabular numerals.

Page headings step down to 28px at the tablet breakpoint and 25px on mobile. Section headings are 14-18px according to context. Mobile analytical labels, legends and table content use 11-12px; primary measurements reduce to 23px. Longer methodology prose remains limited to a readable measure.

**The Alignment Rule.** Keep numerical columns aligned and preserve their tabular figures; use weight and spacing before adding visual decoration.

## Layout

Desktop uses a fixed 212px navigation rail, a workspace with 36px side padding, and a two-column experimenter: a 255px roster beside flexible analytical results. Scope controls span the workspace. The metric strip precedes the court and shooting details; related units sit below.

At 1250px, the rail narrows and court details stack. At 900px, navigation becomes a top row. At 640px, the workspace becomes one column with 16px outer padding. An already valid selection collapses the roster behind "Edit lineup." Comparison builders and charts also stack. Wide tables scroll inside their own containers, without widening the document.

The spacing rhythm groups controls tightly and separates sections with the larger steps in the frontmatter. Mobile interaction targets reviewed for the build are at least 44px.

## Elevation & Depth

Panels use a single subtle border on white. Shadows are limited to a faint share-button lift, selected segmented controls and the player dialog. The dialog uses a soft downward shadow and a darkened backdrop to establish protected focus. Exact shadow and focus values are recorded in the sidecar.

## Shapes

Controls have gently curved corners; small tags are tighter than panels. Player initials appear in compact rectangular avatars rather than decorative portraits. Circular marks are reserved for status, selection checks and shot locations. The court is crisp vector geometry, with no simulated physical texture.

## Components

- **Buttons and fields:** quiet borders, native input/select behavior, forest focus rings, modest hover changes and visibly disabled states. Mobile controls enlarge their hit areas without introducing a new visual vocabulary.
- **Navigation:** muted text on ink, a slightly lighter selected row and consistent Lucide strokes. Mobile uses a labeled navigation toggle.
- **Roster and chips:** selection and profile inspection are separate actions. Selected names remain actionable; removal has its own accessible button. The roster can collapse on mobile without losing access to editing.
- **Metrics and tables:** measurements pair with explicit labels and small percentile badges. Table headers sort; player names open profiles; unit links return to the experimenter.
- **Shot chart:** density and individual-attempt modes share the same court. A legend explains color, and totals retain attempts without locations. Supporting shooting splits provide the numeric reading.
- **Player dialog:** native modal focus behavior, a clear close action, player identity, boxscore averages and an individual shot chart.
- **States:** loading, errors, empty selections, unobserved units, small samples and partial data coverage use direct explanatory text. Motion is limited to state transitions and the loading indicator; reduced-motion preferences disable it.

## Do's and Don'ts

- **Do** preserve visible scope, sample size and coverage alongside analytical results.
- **Do** use real court geometry, descriptive chart text and consistent icons.
- **Do** retain readable mobile labels and generous interaction targets.
- **Don't** replace the restrained surfaces with gradients, glass, ornamental charts or oversized rounded cards.
- **Don't** use color as the only signal of selection, shot outcome or analytical meaning.
- **Don't** promote page-specific layout into a rule for every future surface.

### Data coverage and chart extent

Shot charts default to individual attempts. Density is an explicit alternative. Every chart states how many located attempts are in view and offers a full-court control for long-range shots. Data & methodology exposes season-level imported/expected game and shot-location counts; partial-coverage notices link directly to those details. These controls reuse the existing compact button, table and note styles.
