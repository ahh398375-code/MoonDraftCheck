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
