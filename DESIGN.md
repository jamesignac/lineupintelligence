---
name: LineupIntelligence
description: A restrained workspace for reading NBA lineup performance.
colors:
  interactive: "#174883"
  accent: "#ff814f"
  powder: "#a9d4fa"
  highlight: "#d4e7f7"
  paper: "#eff4fa"
  surface: "#ffffff"
  ink: "#102a49"
  muted: "#425c74"
  line: "#bdcfe0"
  court: "#f6e4c4"
  court-line: "#927755"
  shot-made: "#127358"
  shot-missed: "#c04647"
typography:
  headline:
    fontFamily: "Fugaz One, Impact, sans-serif"
    fontSize: "clamp(38px, 6.25vw, 94px)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Saira Condensed, Arial Narrow, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "0.005em"
  body:
    fontFamily: "Space Grotesk Variable, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Space Grotesk Variable, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
  measurement:
    fontFamily: "Space Grotesk Variable, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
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
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
---

# Design System: LineupIntelligence

## Overview

**Creative North Star: "The Editorial Sports Annual"**

Broadcast Blue draws on 1980s sports broadcasts. Navy type and outlines frame white panels on pale blue paper. Powder blue groups filters. Orange marks the active tool, primary actions and loading progress.

The analysis summary leads with six factor groups: net rating, eFG%, TOV%, rebounding (ORB% and DRB%), free throw rate, and pace with possession volume. Use three columns on a wide workspace and two on narrow/mobile layouts. Group both rebound rates under one label; keep pace and volume descriptive without favorable percentile badges. Secondary offensive/defensive ratings stay in a native expandable section.

Player photos use official 1040×760 NBA archives for the selected season and team, cached by the backend. Missing archives show initials with an explanatory tooltip; never substitute a current-team photo in a historical view. Use the existing quiet rectangular avatar surface: 40×36px in rosters, 24×24px beside names, 208×152px on profiles (156×114px on mobile). Mobile profile headers stack the photo above the name. Profile photos open the matching archived image in a new tab. Preserve the image proportions on profiles and keep names visible beside every photo.

**Key Characteristics:**

- Clear numerical alignment and visible analytical scope.
- Bold navigation and high-contrast controls.
- A geometric court paired with accessible shooting summaries.
- Mobile selection controls that yield space to the results.

## Colors

Use deep blue for links and focus rings. Keep navy text on orange controls and team-tinted cards. Reserve green and red for performance and shot outcomes. The loading screen shares the workspace palette, with an orange ball on a deep blue court.

The court uses its own warm neutral surface and line color. Individual attempts use green pixel rings for makes and red pixel X marks for misses. The legend repeats these shapes. Density mode uses circles sized by attempt count. Color alone does not explain a result.

## Typography

Fugaz One gives the wordmark, page headings and loading screen a slanted sports lettering style. Page titles add offset powder blue and orange shadows. Use Saira Condensed for navigation, section headings, player cards and compact controls. Space Grotesk handles explanatory text, form labels and numbers. The app serves all three families locally.

Page headings scale with the viewport and wrap on phones. All player cards use bold 18px Saira Condensed, including the roster, selected lineup, shot chart, comparison and table cards. Section headings scale together up to 24px and subheadings up to 19px. Use 16px for metric labels and 15px for column headings.

Keep small text free of shadows. Use tabular figures so the digits align across rows. Allow rebounding percentages to stack when the panel is narrow.

## Layout

Desktop uses a fixed 212px navigation rail, a workspace with 36px side padding, and a two-column experimenter: a 255px roster beside flexible analytical results. Scope controls span the workspace. The metric strip precedes the court and shooting details; related units sit below.

At 1250px, the rail narrows and court details stack. At 900px, navigation becomes a top row. At 640px, the workspace becomes one column with 16px outer padding. An already valid selection collapses the roster behind "Edit lineup." Comparison builders and charts also stack. Wide tables scroll inside their own containers, without widening the document.

The spacing rhythm groups controls tightly and separates sections with the larger steps in the frontmatter. Mobile interaction targets reviewed for the build are at least 44px.

## Elevation & Depth

Panels use a single subtle border on white. Shadows are limited to a faint share-button lift, selected segmented controls and the player dialog. The dialog uses a soft downward shadow and a darkened backdrop to establish protected focus. Exact shadow and focus values are recorded in the sidecar.

## Shapes

Controls have gently curved corners; small tags are tighter than panels. Player initials appear in compact rectangular avatars rather than decorative portraits. Circular marks are reserved for status, selection checks and shot locations. The court is crisp vector geometry, with no simulated physical texture.

## Components

- **Buttons and fields** use navy borders, deep blue focus rings and visible disabled states. Mobile controls have larger touch targets.
- **Dropdowns** share the team picker's navy header, three diagonal stripes, alternating rows and offset shadow. Orange and a checkmark identify the current selection. Powder blue highlights the option under the pointer or keyboard focus. Team menus also show franchise badges.
- **Navigation:** navy labels, an orange active button and consistent Lucide strokes. Mobile uses a labeled navigation toggle.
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
