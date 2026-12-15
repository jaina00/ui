# RealBalance UI guidelines

## Visual foundation

- Use the theme tokens in `src/app/globals.css`: navy for structure and prominent headings, teal for primary actions and links, and semantic colours for states. Keep colours out of individual components and maintain accessible contrast.
- Use light slate page backgrounds, white cards, consistent typography, spacing and radii. Keep headers and cards compact; use borders, shadows and decoration only when they clarify the interface.
- Reuse shared components and meaningful icons. Keep layouts responsive and keyboard accessible without adding visual complexity or dependencies without a clear user benefit.

## Information and actions

- Put actionable information first. Avoid redundant labels and descriptions; reveal secondary or technical details only when needed.
- Shared components should display only information and actions relevant to the current screen or workflow. Do not display contextual metadata simply because it is available.
- Reserve summary cards for meaningful metrics, not contextual metadata.
- Show only actions supported in the current workflow. Use contextual menus for secondary or infrequent actions, and do not duplicate actions on one screen or expose them solely because a backend operation exists.
- Make deadlines and next actions easy to find. Keep related cards consistent in spacing, alignment and height.
- Show reporting status from saved HMRC obligations. Use the same UK calendar-day status rules in summary views and detailed lists, and show unavailable periods as unknown rather than assuming completion or a missed submission.

## States and colour

- Omit routine healthy states and persistent success messages. Show a warning when the user must act, with its recovery action alongside it; do not warn about conditions the system can recover from automatically.
- Apply semantic colours to the actual state: a zero overdue count is neutral, amber signals a meaningful warning, and red signals an error or overdue action. Pair colour with clear text or an icon.
- Keep saved state distinct from pending edits. In selection workflows, show the selected count, disable review when nothing has changed, and persist only after confirmation.

## Details and accessibility

- Keep technical identifiers out of primary content. Provide them through a contextual information control or detail view, with copy-to-clipboard where useful. Popovers must work with mouse, keyboard and touch.
- Make selectable cards operable through labelled checkboxes. Keep independent controls, such as information buttons, outside the selectable area. Distinguish selected and unselected cards with subtle token-based surfaces and borders.
- Provide visible focus indicators and accessible names for icon-only controls. Do not rely on colour or hover alone to convey meaning.

## Language and formatting

- Use British English, sentence case and consistent, concise terminology.
- Use **Returns** for generic tax reporting in navigation, page headings and actions. Use **quarterly update** for HMRC MTD Income Tax requirements and **Submit to HMRC** for submission actions.
- Write user-facing text plainly. Format human-readable dates as `7 February 2027`.
