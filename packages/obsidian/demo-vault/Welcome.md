This vault shows a sample project in Arktikum. The project is a new customer portal, planned from first interviews to public launch.

Open **Customer portal.project** in the **Customer portal** folder to see the board.

## Things to try

- Switch between **Gantt** and **Kanban** at the top right.
- Drag a task bar to change its dates, or its edge to change its length.
- Select a task bar to set its progress or mark it as finished.
- Move a card to another Kanban column.
- Open the sidebar to see all tasks, or the unassigned ones on the Kanban board.

## How it works

Every note in the project folder is a task, and every subfolder is a group of tasks. Dates, progress and status are stored in the note's properties, so you can also edit them there:

```yaml
start: 2026-12-16
end: 2026-12-29
progress: 65
category: in-progress
depends:
  - Design database schema
```

The `end` date is the day after the last day of work. A milestone has only a `start` date and `type: milestone`.

After you add or edit a note, go back to the project tab to see the change.
