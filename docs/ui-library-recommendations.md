# TrainerX UI library recommendations

## Architecture baseline
The current package.json declares Express, PostgreSQL, compression, rate limiting and QR code generation, but no React dependency. Avoid migrating the application merely to adopt React-oriented libraries.

## Prioritized recommendations

| Workflow | Curated library | Adoption decision |
| --- | --- | --- |
| Revenue and membership analytics | Recharts | Consider if a React dashboard is introduced; preserve existing chart implementation otherwise. |
| Success and error notifications | Sonner | Consider for a React interface; retain accessible framework-neutral notifications today. |
| Member search and quick actions | cmdk | Consider for a React command palette. |
| Dashboard counters | NumberFlow | Consider framework-compatible digit transitions, respecting reduced motion. |
| Mobile panels | Vaul | Consider for a React mobile bottom sheet. |
| Accessible dialogs and menus | Base UI | Consider for React primitives; retain native accessible controls today. |
| Large member lists | Virtuoso | Consider only after measuring rendering bottlenecks. |
| Complex transitions | Motion | Use the framework-compatible API only where CSS transitions are insufficient. |

## Implementation order
1. Improve revenue and payment visualization.
2. Provide consistent, accessible success/error feedback.
3. Improve member search and keyboard navigation.
4. Polish dashboard statistics with reduced-motion support.
5. Improve mobile panels and interactions.

## Adoption policy
Check existing code and dependencies before introducing a library. Prefer compatible existing implementations, avoid unnecessary dependency churn, measure performance, and test accessibility and mobile behavior before deployment. These are recommendations, not installed dependencies.
