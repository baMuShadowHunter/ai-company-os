# Founder workspace UX principles

This document records the interaction rules used when extending the Founder workspace. The aim is a calm, evidence-oriented operating workspace rather than a dense collection of unrelated admin panels.

## Information hierarchy

- Keep the next useful action visible without hiding important context.
- Separate personal planning from company work, approvals and AI execution. They have different ownership and data boundaries.
- Keep schedules chronological. Priority should be a visible signal, not a reason to reorder a 9 AM commitment beneath an unscheduled task or move a 5 PM meeting above the morning agenda.
- Show task priority beside the task, and use priority as a secondary sort key only after due date.
- Use one clear primary action per form; keep cancellation and destructive actions visually secondary.
- Keep approval decisions separate from execution. A CEO approval screen must say exactly what it authorizes and what it does not authorize.

## Priority semantics

Use the same four explicit levels across personal planning and the Founder task list:
- Urgent
- High
- Medium
- Low

Always show the text label. Color is supplementary and must not be the only way to identify priority. Do not use the color palette as an implicit risk or completion signal.

## Calendar and mobile interaction

- Preserve a chronological selected-day agenda.
- Give calendar day buttons full spoken date labels and expose the current date programmatically.
- Keep a visible Today action and previous/next month controls.
- Maintain at least 48 CSS-pixel day targets on narrow screens where the seven-column grid permits it; keep adequate spacing between adjacent controls.
- Keep the month grid and long task tables within their own scroll regions rather than creating page-wide horizontal overflow.
- Keep date entry available through a normal labelled date input, not only through the visual calendar.

## Accessibility baseline

Target WCAG 2.2 AA and use the stronger touch guidance where practical:
- Do not rely on color alone for meaning.
- Maintain at least 4.5:1 contrast for normal text and 3:1 for large text.
- Provide visible keyboard focus and do not obscure the focused control.
- Keep pointer targets at least 24 by 24 CSS pixels under WCAG 2.2 AA; use 44 by 44 where practical and 48 by 48 for primary touch controls where the layout allows.
- Give form controls persistent, programmatic labels and provide clear error and status messages.
- Re-test at 320 CSS-pixel reflow and on mobile viewports.

## CEO decision UX

- Show proposal state and version before presenting a decision action.
- Require a reason for every decision; require actionable findings for changes requested.
- Render decision controls only when the server confirms the authenticated human principal has the explicit permission.
- Show the recorded reviewer principal, timestamp, reason and findings after a decision.
- A stale-version conflict must refresh the proposal rather than optimistically changing its state.
- Explicitly state that approval records a decision only; it does not create tasks or start execution.

## Product-pattern research

- Linear's issue and project priority model uses explicit Urgent, High, Medium and Low levels and supports priority-focused ordering. We use the same readable four-level vocabulary, but preserve calendar chronology and use priority only as a secondary sort for equal-time work. https://linear.app/docs/project-priority
- Linear's My Issues view groups work into a curated focus order, with priority ordering inside groups. This is a useful future pattern for a CEO "Needs attention" queue, not a reason to reorder a fixed daily schedule. https://linear.app/docs/my-issues
- Notion models dates, status, owners and select properties as structured database properties, then offers table, list, board and calendar views with per-view filters and sorts. The Planner currently has a month calendar, selected-day agenda and undated notes; shared multi-view filtering is a future enhancement, not claimed as implemented. https://www.notion.com/help/database-properties https://www.notion.com/help/create-a-database
- Notion Calendar supports choosing which date/status properties and filters are shown. This reinforces keeping date, status and priority as separate properties rather than embedding them in note text. https://www.notion.com/help/use-notion-calendar-with-notion

## Reference standards

- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C WAI, WCAG 2.2 target size guidance: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- Material Design accessibility and touch targets: https://m1.material.io/usability/accessibility.html
