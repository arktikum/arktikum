<div align="center">

<h1><img src="assets/logo.svg" width="40" height="40" align="absmiddle" alt=""> Arktikum</h1>

### Turn your notes into tasks in one click.

Simple project management, right inside Obsidian.<br>
A Gantt chart and a Kanban board, made from the notes you already have.

**No setup · No new system · No manual**

[Get started](#get-started) · [Plan with an agent](#plan-with-an-agent) · [Report a bug](https://github.com/arktikum/arktikum/issues)

</div>

## Your project is already in your notes

The ideas, the research, the decisions: it's all in Obsidian. So why keep the plan in another app?

Arktikum puts the plan where the thinking is. Every note is a task. Every folder is a group. Open the board, and you see your whole project at a glance.

## Simple on purpose

Most project tools want to run your life. Arktikum just gets your project to the finish line.

<table>
<tr>
<td width="33%" valign="top">

🎯 **Know what matters today**

The critical path shows which tasks can delay your deadline, and which can wait.

</td>
<td width="33%" valign="top">

✋ **Change plans in seconds**

Drag a task, and it's rescheduled. Move a card, and it's done.

</td>
<td width="33%" valign="top">

🔓 **Never get locked in**

Your plan is plain Markdown. It's yours, with or without Arktikum.

</td>
</tr>
</table>

## Your AI agent already knows how to use it

Agents are great with text files, and that's all an Arktikum project is. No server, no API keys, no plugins for your agent. Ask Claude Code or Codex to plan your launch, then open the board and drag things around. You both work on the same notes.

---

## Get started

1. In Obsidian, open **Settings → Community plugins → Browse**, then install and enable **Arktikum**.
2. Right-click a folder and choose **New project**.
3. Give your notes a `start` and an `end` date:

```yaml
---
start: 2027-01-11
end: 2027-01-16
---
```

That's enough to see them on the chart. The `end` date is the day after the last day of work, so the task above runs from January 11 to 15.

<details>
<summary><b>All properties</b></summary>

| Property | What it does |
|---|---|
| `progress` | Percent done, from 0 to 100 |
| `category` | Kanban column: `todo`, `in-progress`, `done` or your own |
| `depends` | List of note names that this task depends on, without `[[ ]]` |
| `type: milestone` | Shows a milestone, which needs only a `start` date |

</details>

### Plan with an agent

Open your vault in your agent and try this:

> Plan a website launch in the `Website` folder. Make one note per task with these properties: `start` and `end` as YYYY-MM-DD, where `end` is the day after the last day of work, `category: todo`, and `depends` as a list of plain note names without brackets.

### Try the demo

Open [`packages/obsidian/demo-vault`](packages/obsidian/demo-vault) as a vault. It has a sample project, but you need to build the plugin first with `pnpm install && pnpm build`.

## Feedback

Found a bug or missing something? [Open an issue](https://github.com/arktikum/arktikum/issues).

## License

[MIT](LICENSE)
