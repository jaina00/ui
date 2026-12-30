# RealBalance UI guidelines

## Visual foundation

- Authenticated pages use the scoped tokens in `src/app/globals.css`: white content, near-white sidebar (`#FAFAFC`), primary text (`#30313D`), secondary text (`#71717D`), borders (`#E4E4EA`), indigo accent (`#5266D9`), accent text (`#4658C4`), selected navigation (`#EDEFF8`) and subtle surfaces (`#F8F9FB`). Do not hardcode these colours in components. Public and authentication pages keep their existing styling until separately redesigned.
- Use Inter across authenticated pages. Keep page titles near 28–30px and weight 500; section headings 18–20px and weight 500; card headings 14–16px and weight 500; body and navigation text 14px; secondary text 13px; labels 12px; numeric values 28–32px and weight 500. Avoid heavy or pure black headings.
- Use generous, consistent spacing, 1px borders and approximately 12px card radii. Keep elevation minimal. Use small outline icons and subtle surfaces rather than decorative gradients or large coloured icon backgrounds.

## Navigation and application shell

- Use one shared authenticated shell with a persistent desktop sidebar and a mobile slide-out panel. Keep the sidebar near 236px, independently scrollable, and reserve its bottom area for settings, support and account controls.
- Use a white top header with a subtle border and current page context on the left. Breadcrumbs describe route context; they do not create new destinations. Show help and notification controls only when they have meaningful behaviour, or present them as unavailable.
- Show the selected workspace in the shared header for workspace-scoped work. Require an explicit choice, including when the user belongs to one workspace. Include the workspace ID in workspace-scoped query keys and requests; keep personal tax queries independent. On a workspace switch, navigate to Home and disable switching while a workspace-scoped write is pending.
- Keep navigation configuration central. Expand one inline product submenu at a time, indent children with a subtle guide, and highlight the active destination. Product visibility must not depend on HMRC connection or enrolment state.
- Use at least 40px touch targets and visible keyboard focus. A mobile menu must close through its close button, backdrop and Escape key.

## Content and components

- Put actionable information first. Avoid redundant labels and descriptions; reveal secondary or technical details only when needed. Shared components show only information and actions relevant to the current screen.
- Use progressive disclosure and plain English when a workflow does not need specialist terminology. Derive information the system already knows unambiguously; collect personal details only when the current task requires them.
- Reserve summary cards for meaningful metrics, not contextual metadata. Never fabricate unavailable values; display an em dash or a clear empty state.
- Keep cards compact and consistent in padding, alignment and height. Use primary buttons for primary actions and quieter controls for secondary actions. Forms need persistent labels, clear errors and accessible focus states. Tables need clear headings, readable alignment and horizontal containment on narrow screens.
- On form screens, align sections to the same content boundaries and use spacing and typography for hierarchy. Border only functional groups, such as an editable table; avoid wrapping each section in a card or nesting bordered containers without a clear purpose.
- Use semi-bold field labels and table headings/totals, a red asterisk after required labels, and muted regular text for optional labels. Disable submit until the form is valid. Show inline errors after touched fields are blurred while invalid, clear them as fields become valid, and avoid native validation popups. Revalidate before API submission.
- Align adjacent inputs, dropdowns, and buttons at the shared 40px control height, including disabled states. Match their radius and type size, and use shared control components instead of local size overrides.
- Make deadlines and next actions easy to find. Show reporting status from saved HMRC obligations using the same UK calendar-day rules in summary views and detailed lists. Missing periods remain unknown.

## States and accessibility

- Omit routine healthy states and persistent success messages. Show warnings when the user must act, with the recovery action alongside them; do not warn about conditions that recover automatically.
- Apply semantic colours to the actual state and use muted surfaces. Pair colour with text or an icon. Zero overdue items are neutral; amber signals meaningful warning and red signals errors or overdue action. Maintain accessible contrast.
- Use the shared membership role tag for workspace access levels: soft indigo for full access and soft amber for restricted access. Keep the role label visible so colour is never the only cue.
- Use the shared warning surface, border and foreground tokens for non-blocking guidance; place the guidance beside the choice or action it explains.
- Keep saved state distinct from pending edits. In selection workflows, show the selected count, disable review when nothing has changed and persist only after confirmation.
- Preserve an unfinished draft when a user visits a supporting management screen and returns to the workflow.
- Keep technical identifiers out of primary content. Offer them through contextual information controls with copy-to-clipboard where useful. Popovers work with mouse, keyboard and touch. Selectable cards use labelled checkboxes and keep independent controls outside the selectable area.
- Give icon-only controls accessible names. Do not rely on colour or hover alone to convey meaning.

## Language and formatting

- Use British English, sentence case and concise, consistent terminology. Use **Returns** for generic tax reporting in navigation, headings and actions. Use **quarterly update** for HMRC MTD Income Tax requirements and **Submit to HMRC** for submission actions.
- Format human-readable dates as `7 February 2027`.
- Exchange and persist calendar dates as ISO date-only values (`2027-02-07`); avoid timezone conversion when displaying them.
