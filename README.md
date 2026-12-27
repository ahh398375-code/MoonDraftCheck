# MoonDraftCheck 月稿检

一个使用 MoonBit 编写的中文长短篇稿件结构审计工具。与一般中文文字校对不同，重点检查章节完整性、重复正文、排版和可追溯字数。它不检测 AI、不给作品评分、不预测平台审核结果。

- 输入 UTF-8 TXT，标题使用不缩进的「第1章」「第一百零六章」「第2节」等明确格式，标题可以附章名。
- 正文自然段首行两个全角空格。标题前的说明或前言会作为待人工核对项。
- 输出 JSON 中的具体行号、章节、问题代码和统计，不包含稿件原文；不会修改输入，不访问网络。
- 支持中文和阿拉伯章号、全角数字、章号断档/重复、空章、完整正文/长段落重复、中文双引号检查。
- 序号/引号/重复检测是提醒而非审核。重复场景、特殊排版、跨章引语和另类章名须人工复核。
- 汉字数为 Unicode 统一表意文字近似统计；非空字符统计按 Unicode 码点而非字节，非官方平台字数。

## 快速开始

- [Git](https://git-scm.com/downloads), [MoonBit toolchain](https://www.moonbitlang.com/download), [Node.js](https://nodejs.org/en/download).
- Required compiler: moonc 1.0.0-rc3 or newer. Tested with moonc v1.0.0-rc3+59b6157b9 (2026-12-22), moon 0.1.20261218 and Node v24.19.0 on Windows. No third-party MoonBit modules are needed.
- After installing, open a new terminal and check the versions:

```sh
moon version --all
node --version
git clone https://github.com/ahh398375-code/MoonDraftCheck.git
cd MoonDraftCheck
moon run --target js cmd/main -- examples/clean.txt
```

Expected first run: JSON report with 2 chapters, 0 findings. The program does not modify the sample or include its text in the report.

安装官方 MoonBit 工具链及 Node.js，然后在目录运行：
```
moon test --target js
moon run --target js cmd/main -- examples/problems.txt
```
仅使用虚构测试稿，默认不上传任何内容。命令行第一版从第1章起核对；核心函数支持自定义起始章、最低汉字数和重复段落最短长度。

## 离线网页工作台（v0.3.0）

在原有 CLI 之上新增面向作者的可视化工具，仍由同一 MoonBit 核心完成所有结构规则。

1. 按上方官方工具链和 Node.js 24 的安装说明，确认 `moon version --all` 与 `node --version`。
2. 在仓库根目录执行：

```sh
node scripts/build-web.mjs
```

3. 在文件管理器双击生成的 `_build/web/index.html`；现代 Chrome / Edge 可通过本地 file:// 直接打开。不需要 Web 服务器、额外前端依赖或网络。
4. 点击「正常示例」或「问题示例」立即体验；也可粘贴稿件、打开 UTF-8 TXT，选择长/短篇格式及起止章号。开始审阅后，查看章节统计、问题分类、精确行号及建议，或导出不含原文的 JSON。

网页上限 2 MiB（UTF-8 字节数），CLI 上限 20 MiB；大型文稿请用 CLI。本工具不会调用远程服务或主动将稿件写入浏览器存储。报告、问题代码和字数口径以共享核心为准，不判断是否由 AI 写作、是否可签约、剧情好坏或错别字。

### 架构

| 位置 | 职责 |
| --- | --- |
| `scan.mbt` | MoonBit 核心：标题、章节、汉字/非空字符、重复正文、段首缩进、双引号、章号范围及完结标记 |
| `cmd/main/main.mbt` | CLI 输入与参数，调用上述 MoonBit 核心 |
| `cmd/web/main.mbt` | MoonBit JS 后端的薄桥接，将同一核心暴露给本地页面 |
| `web/` | 页面模板、样式、输入与结果展示；没有重复实现稿件规则 |
| `scripts/build-web.mjs` | 编译并组合单文件离线网页（生成物仅位于 `_build/web/`） |
| `scan_wbtest.mbt`、`scripts/smoke.mjs`、`scripts/web-smoke.mjs` | 核心回归、真实 CLI 和网页桥接/实际浏览器验收 |

### 复现与验证

```sh
moon check --target js
moon build --target js
moon test --target js
node scripts/smoke.mjs
node scripts/build-web.mjs
node scripts/web-smoke.mjs
moon package --list --frozen
```

若本机已装 Chromium 浏览器，可额外执行（Windows 示例；按实际安装路径调整）：

```powershell
node scripts/web-smoke.mjs --browser "C:\Program Files\Google\Chrome\Application\chrome.exe"
```

| 验证项 | 已实测及边界（2026-12-27，Windows 本地） |
| --- | --- |
| MoonBit 1.0.0-rc3 JS | check/build/20 个单测均通过 |
| CLI 端到端 | 10 组检查通过，原样例哈希不变 |
| 分享核心而非二次实现 | 网页桥接与 CLI 的 3 个完整 JSON 报告逐字段一致 |
| 规模测试 | 400 章、3200 段、153600 汉字、545843 UTF-8 字节；计数准确且无异常提示，一次 Node 运行 502.1 ms。不是通用性能保证，可运行脚本获取所在设备实测值 |
| 真实浏览器 | 本地 Chrome file:// 测试通过：两类样例、分类筛选、原文行选择、参数异常、TXT 读取、错误 UTF-8、大小限制、清空及报告导出；不依赖服务器 |
| 未测试范围 | Safari/Firefox、所有操作系统、极限 20 MiB CLI 的实时性能、真实平台审核；不做未经核实的保证 |
| GitHub CI | 远端 v0.2.0 已通过公开 [CI](https://github.com/ahh398375-code/MoonDraftCheck/actions/runs/52074770789)；本版 CI 源加入网页构建及桥接/规模测试，待实际推送后以 Actions 结果为准 |

[验收演示要点（中文）](docs/验收要点.md) 记录可解释的技术设计、隐私及测试方式，供参赛者本人理解与演示。

## 开发说明
- MoonBit 核心负责所有规则与数据统计；JavaScript 仅用于本地读取 UTF-8 文件。
- 本项目是独立开发的可运行原型；赛事申报、验收与奖励尚未确认。
- 使用 AI 辅助开发；参赛者必须亲自理解并对最终实现负责。

## 参数
```
moon run --target js cmd/main -- examples/problems.txt --start=1 --end=5 --min-han=10 --repeat-min=20
```
`--start` 是预期起始章号，`--end` 是可选预期末章号（提供时会明确列出缺失的章号，包括末章），`--min-han` 是自定义每章最低汉字数，默认 0（关闭）；`--repeat-min` 是重复段落提示的最小非空字符数，默认 20。输入最大 20 MiB。

### Short-story layout and completion markers (0.2.0)

```sh
moon run --target js cmd/main -- examples/short.txt --short=1 --start=1 --end=2
```

Expected: 2 chapters numbered 1 and 2, zero findings, and `end_marker_line: 6`.

- `--short=1` is opt-in: a properly indented lead-in before the first heading is counted in manuscript totals, not chapter totals, and does not receive an unassigned-text warning. Unindented or malformed lead-ins still require review.
- Bare Arabic/fullwidth numeric lines can be section headings only in short mode; a number inside an indented paragraph is body text. Default behavior retains explicit Chinese chapter/section headings. Choose short mode only if standalone numbers are genuinely headings.
- An isolated fullwidth or ASCII parenthesized Chinese completion marker (`（完）`, `（全文完）`) is optional and excluded from body counts. The new JSON field `end_marker_line` is 0 when absent. Repeated markers, markers before any chapter, or nonblank text after a marker are flagged. This is structural validation, not a judgment that the ending is good or the story is finished.
- Audit results use JSON schema `moondraft-audit/v1` with the additive `end_marker_line` field. Exit 0 means a valid report was produced, even when it contains findings; malformed options, invalid UTF-8, missing files and exceeding the input limit are process errors.
- The repository contains only artificial examples, including a deliberately invalid 4-byte UTF-8 fixture used solely to verify input rejection. There is no network lookup, AI classification or real manuscript in the tests.

### 复用
MoonBit 包导出 `audit_json(text, expected_start, min_han, repeat_min)` 与 `audit_range_json(text, start, end, min_han, repeat_min)`；end=0 不设结束章。函数返回 JSON 字符串，问题按扫描次序排列，指定章号范围的缺章提醒在最后。

The new opt-in library function is `audit_short_json(text, start, end, min_han, repeat_min)`. The two existing functions remain available. Source files: `scan.mbt` contains rules and report data; `cmd/main/main.mbt` handles CLI arguments/UTF-8 input; `scan_wbtest.mbt` covers rule paths; `scripts/smoke.mjs` checks the executable and input hashes.

### 验证
```
moon check --target js
moon build --target js
moon test --target js
node scripts/smoke.mjs
```
本地以 Windows、MoonBit 1.0.0-rc3 JS 后端和 Node.js 24 测试；CI 配置包含检查、构建、测试、端到端测试，[2026-12-25 CI #1](https://github.com/ahh398375-code/MoonDraftCheck/actions/runs/51821893714) 已成功（基线版本、8c5cca5）。模块名为 ahh398375-code/moondraftcheck；不提交真实私人稿件。

## 许可证
MIT；只针对本独立工具及虚构示例。用户输入的任何私人稿件不属于本项目。
