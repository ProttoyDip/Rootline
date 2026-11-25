# Component references (21st.dev Magic MCP)

Pulled on 2026-11-26 with the 21st.dev catalog search (metadata and previews only; no paid code was retrieved). We borrow structure and behaviour only. Every component is rebuilt with DESIGN.md tokens. No third-party style is pasted in.

| Need | Reference | What we borrow | What we leave |
|---|---|---|---|
| Timeline | [Timeline by kuratlielia](https://21st.dev/@kuratlielia/components/timeline) | Events grouped by day; a connector that draws in when a new item is added (our root-line growth); expandable rows for the rule and source behind a deadline. | Insert animations on every row, the deploy-log styling. Only the root line moves. |
| Queue table | [Data Table by arihantcodes](https://21st.dev/@arihantcodes_1f7b8c4d/components/data-table) | Keyboard row navigation (our J/K), quick-filter pills (our factor filters: detention, under 7 days, missing evidence), sortable score column. | Animated row reordering, checkbox multi-select (decisions are one case at a time and audited). |
| Bottom sheet | [Adaptive Sheet by adit-firdaus](https://21st.dev/@adit-firdaus/components/sheet) | Bottom sheet on phones that becomes a centred dialog on desktop; grabber; footer slot for the primary action. Used for every mobile confirmation. | Drag-to-dismiss on the emergency confirmation (an accidental swipe must not cancel an alert). |
| Stepper | [Stepper by ebnsina](https://21st.dev/@ebnsina/components/stepper) | Vertical stepper with done, current, upcoming and error states, each with a word, and going back to a finished step. Used by the Family Safety Plan (6 steps) and Filing Pre-flight. | Numbered circles as the only status signal. Ours add an icon and a word. |
| Empty state | [Empty State by wensity](https://21st.dev/@wensity/components/empty-state) | Icon, one-line title, one sentence, one action. Matches DESIGN.md "empty states invite action". | Secondary action buttons; a single verb is enough. |
| Segmented control | [Segmented Control by klyv-ui](https://21st.dev/@klyv-ui/components/segmented-control) | An accessible `radiogroup` with roving arrow-key focus. Used for cash / card / bank in Remittance Saver and Today / This week in the queue. | The sliding-thumb spring animation. A 150 ms colour change is enough. |
