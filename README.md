<div align="center">

English · [简体中文](README.zh-CN.md)

<h1><img src="assets/logo.svg" width="40" height="40" align="absmiddle" alt=""> Arktikum</h1>

### Turn your notes into tasks in one click.

Simple project management, right inside Obsidian.<br>
Gantt, Kanban and Calendar views, made from the notes you already have.

**No setup · No new system · No manual**

**[Live demo](https://arktikum.github.io/arktikum/)** · [Get started](#get-started) · [Plan with an agent](#plan-with-an-agent) · [Report a bug](https://github.com/arktikum/arktikum/issues)

<img src="assets/gantt.png" width="100%" alt="Arktikum Gantt chart in Obsidian: notes shown as tasks with dates, progress and dependencies">

</div>

## Your project is already in your notes

The ideas, the research, the decisions: it's all in Obsidian. So why keep the plan in another app?

Arktikum puts the plan where the thinking is. Every note is a task. Every folder is a group. Open the board, and you see your whole project at a glance.

## Simple on purpose

Most project tools want to run your life. Arktikum just gets your project to the finish line.

🎯 **Know what matters today.** The critical path shows which tasks can delay your deadline, and which can wait.

✋ **Change plans in seconds.** Drag a task, and it's rescheduled. Move a card, and it's done.

🔓 **Never get locked in.** Your plan is plain Markdown. It's yours, with or without Arktikum.

🗂️ **Works with Bases.** Open any base as a Gantt chart.

## Your AI agent already knows how to use it

Agents are great with text files, and that's all an Arktikum project is. No server, no API keys, no plugins for your agent. Ask Claude Code or Codex to plan your launch, then open the board and drag things around. You both work on the same notes.

---

## Get started

1. In Obsidian, open **Settings → Community plugins → Browse**, then install and enable **Arktikum**.
2. Right-click any folder and choose **New project**. That folder is now your project.
3. That's it! Your notes are already tasks on a Gantt chart and a Kanban board. Drag a bar to set its dates, and the task shows up in the calendar too.

Your changes are saved in the notes, and you can edit them there too:

```yaml
---
start: 2027-01-11
end: 2027-01-15
---
```

The `end` date is the last day of work, so the task above runs from January 11 to 15.

<details>
<summary><b>All properties</b></summary>

| Property | What it does |
|---|---|
| `progress` | Percent done, from 0 to 100 |
| `category` | Kanban column: `todo`, `in-progress`, `done` or your own |
| `tags` | Colored labels on the Kanban card |
| `depends` | List of notes that this task depends on, as names or links: `"[[Design]]"` |
| `type: milestone` | Shows a milestone, which needs only a `start` date |

</details>

### Use your own properties

A Gantt view of a base can read any date properties. Choose them in the view options.

- **Your end date is the day after the last day of work?** Turn off **End date is the last day**.
- **You use [TaskNotes](https://github.com/callumalpass/tasknotes)?** Choose `scheduled`, `due` and `blockedBy`. Arrows are saved in the TaskNotes format, and your existing dependencies are kept.

### Plan with an agent

Open your vault in your agent and try this:

> Plan a website launch in the `Website` folder. Make one note per task with these properties: `start` and `end` as YYYY-MM-DD, where `end` is the last day of work, `category: todo`, and `depends` as a list of note names.

## Feedback

Found a bug or missing something? [Open an issue](https://github.com/arktikum/arktikum/issues).

## License

[MIT](LICENSE)
