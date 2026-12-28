<div align="center">

[English](README.md) · 简体中文

<h1><img src="assets/logo.svg" width="40" height="40" align="absmiddle" alt=""> Arktikum</h1>

### 一键把笔记变成任务。

在 Obsidian 里轻松管理项目。<br>
甘特图、看板和日历，直接由你已有的笔记生成。

**无需配置 · 无需学习新系统 · 无需说明书**

**[在线演示](https://arktikum.github.io/arktikum/)** · [快速开始](#快速开始) · [让 AI 帮你做计划](#让-ai-帮你做计划) · [反馈问题](https://github.com/arktikum/arktikum/issues)

<img src="assets/gantt.png" width="100%" alt="Obsidian 中的 Arktikum 甘特图：笔记显示为任务，包含日期、进度和依赖关系">

</div>

## 你的项目，早就在笔记里了

想法、调研、决定，全都在 Obsidian 里。那计划为什么要放在另一个应用里？

Arktikum 让计划回到你思考的地方。每篇笔记就是一个任务，每个文件夹就是一个分组。打开项目，全局一目了然。

## 简单，是有意为之

很多项目管理工具想接管你的生活。Arktikum 只想帮你把项目做完。

🎯 **清楚今天什么最重要。** 关键路径会告诉你，哪些任务会拖延截止日期，哪些可以等一等。

✋ **几秒钟调整计划。** 拖动任务，日期随之更新。移动卡片，任务就完成了。

🔓 **永远不被绑定。** 你的计划就是普通的 Markdown 文件。用不用 Arktikum，它都属于你。

🗂️ **支持 Bases。** 任意一个 Base 都能以甘特图打开。

## 你的 AI 助手已经会用了

AI 助手最擅长处理文本文件，而 Arktikum 项目正是一组文本文件。不用服务器，不用 API 密钥，也不用给 AI 助手装插件。让 Claude Code 或 Codex 帮你规划一次产品发布，然后打开项目，随手拖动调整。你们编辑的是同一批笔记。

---

## 快速开始

1. 在 Obsidian 中打开**设置 → 第三方插件 → 浏览**，安装并启用 **Arktikum**。
2. 右键点击任意文件夹，选择 **New project**（新建项目）。这个文件夹就成了你的项目。
3. 就这么简单！你的笔记已经变成甘特图和看板上的任务。拖动任务条设定日期，任务也会出现在日历里。

所有改动都会保存到笔记中，你也可以直接在笔记里编辑：

```yaml
---
start: 2027-01-11
end: 2027-01-15
---
```

`end` 是任务的最后一天，所以上面的任务从 1 月 11 日持续到 1 月 15 日。

<details>
<summary><b>所有属性</b></summary>

| 属性 | 作用 |
|---|---|
| `progress` | 完成百分比，从 0 到 100 |
| `category` | 看板列：`todo`、`in-progress`、`done`，或自定义的列 |
| `tags` | 看板卡片上的彩色标签 |
| `depends` | 此任务所依赖的笔记列表，可以写名称或链接：`"[[设计]]"` |
| `type: milestone` | 显示为里程碑，只需要 `start` 日期 |

</details>

### 使用你自己的属性

Base 的甘特图视图可以读取任意日期属性，在视图选项中选择即可。

- **你的结束日期是最后一天的次日？** 请关闭 **End date is the last day**（结束日期为最后一天）。
- **你在用 [TaskNotes](https://github.com/callumalpass/tasknotes)？** 请选择 `scheduled`、`due` 和 `blockedBy`。依赖关系会以 TaskNotes 的格式保存，已有的依赖也会保留。

### 让 AI 帮你做计划

用你的 AI 助手打开 Obsidian 仓库，试试这段提示词：

> 在 `网站` 文件夹里规划一次网站上线。每个任务建一篇笔记，并设置以下属性：`start` 和 `end`，格式为 YYYY-MM-DD，其中 `end` 是任务的最后一天；`category: todo`；`depends`，值为所依赖笔记的名称列表。

## 反馈

发现了问题，或者缺少什么功能？欢迎[提交 issue](https://github.com/arktikum/arktikum/issues)。

## 许可证

[MIT](LICENSE)
