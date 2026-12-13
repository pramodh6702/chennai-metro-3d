# AGENTS.md

## Stack
- Frontend: Next.js + React + TypeScript
- 3D Engine: Three.js + React Three Fiber
- 3D Helpers: @react-three/drei
- Styling: Tailwind CSS
- State Management: Zustand
- Geographic Data: OpenStreetMap (OSM)
- 3D Assets: Generated city tiles and geographic models
- Build Tools: esbuild
- Fonts: Geist + Noto Sans Tamil
- Testing: Existing project test framework + TypeScript checks

## Business rules
- The application represents the Chennai Metro network in an interactive 3D environment.
- Support all five Chennai Metro lines.
- Preserve accurate station names, route sequences and interchange information.
- Distinguish operational routes from proposed or under-construction routes.
- Metro trains must follow their defined track geometry.
- Train journeys must support station stops, acceleration, cruising and braking.
- A train must stop at the correct platform.
- Support the existing three-car train arrangement.
- Train doors must operate correctly during boarding and departure.
- Passengers must be able to walk through station environments.
- Support ticket purchase and simulated station entry gates.
- Support driver, passenger, aerial and walking camera modes.
- Maintain correct geographic positioning of stations, roads, buildings and landmarks.
- Support day/night and existing weather simulation.
- Do not invent real-world station locations or route information.

## Code rules
- Frontend: reusable React components, strict TypeScript types and responsive UI.
- 3D rendering: use React Three Fiber and Three.js consistently.
- State management: use Zustand and existing application stores.
- Components: separate UI, simulation logic, geographic data and rendering.
- 3D performance: reuse geometries and materials, optimize draw calls and dispose of unused resources.
- Animation: use efficient frame updates and avoid unnecessary React re-renders.
- Geographic data: preserve coordinates and track geometry.
- OSM: maintain correct data processing and attribution.
- City tiles: maintain compatibility between tile generation, encoding, decoding and rendering.
- Generated assets: modify source data and regenerate assets instead of manually changing generated files.
- Avoid unnecessary dependencies and duplicate implementations.
- Follow existing project architecture and naming conventions.

## Security and tests
- Never hardcode API keys, secrets or credentials.
- Validate external geographic data before processing.
- Handle missing or malformed geographic information safely.
- Avoid unsafe dynamic code execution.
- Respect OpenStreetMap ODbL licensing and attribution.
- Preserve third-party asset licenses.
- Test metro route connectivity and station ordering.
- Test train movement, stopping and door operations.
- Test camera transitions and passenger movement.
- Test geographic tile generation and loading.
- Test station, track and landmark positioning.
- Run TypeScript checks, linting and production builds.
- Verify rendering performance and memory usage.
- Fix regressions before completing a task.
- Do not claim tests pass unless they have actually been executed.
