# Claude Code skills

A skill is a folder with a `SKILL.md` file: written instructions (and sometimes
scripts) that Claude Code loads when a task matches the skill's description, or
when you type `/<skill-name>`. Keeping them in the repository means every
session, cloud or local, has the same ones.

These are third-party skills, copied unchanged from their sources. To update
one, copy the folder again from the source and commit it.

| Skill | Use | Source (commit) | License |
|---|---|---|---|
| `react-native-skills` | React Native / Expo performance and patterns | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) (5a37a63) | MIT |
| `react-best-practices` | React performance rules | same | MIT |
| `composition-patterns` | Component composition patterns | same | MIT |
| `web-design-guidelines` | Web UI review against interface guidelines | same | MIT |
| `emil-design-eng` | Emil Kowalski's design-engineering principles | [emilkowalski/skills](https://github.com/emilkowalski/skills) (f2a50de) | MIT |
| `animate-expo` | Animations, gestures and haptics in Expo | same | MIT |
| `mobile-native` | Making mobile UI feel native | same | MIT |
| `impeccable` | Design commands (`/impeccable audit`, `polish`, ...) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (3f28d7b, v0.1.35) | Apache-2.0 |
| `graphify` | Builds a knowledge graph of the code (`/graphify .`) | [safishamsi/graphify](https://github.com/safishamsi/graphify) (9d5aaf1) | MIT |
| `react-native-best-practices` | Reanimated, Gesture Handler, SVG, worklets (by the makers of those libraries) | [software-mansion-labs/skills](https://github.com/software-mansion-labs/skills) (c8b363d) | MIT |
| `gamification-loops` | Streaks, progress, rewards and their ethics | [omer-metin/skills-for-antigravity](https://github.com/omer-metin/skills-for-antigravity) (e8dcf4e) | Apache-2.0 |

Notes:

- `graphify` installs the Python package `graphifyy` the first time it runs and
  writes its output to `graphify-out/` (ignored by git). Only the skill is
  installed, not its always-on hook.
- Looked at and not installed (2026-12-17): Expo's official `expo-animation`
  (the same text as `animate-expo`), dylantarre's `gaming-entertainment`
  (a generic list; suggests loot boxes).
