# MoonDraftCheck 月稿检（本地原型）

一个使用 MoonBit 编写的中文长短篇稿件结构审计工具。与一般中文文字校对不同，重点检查章节完整性、重复正文、排版和可追溯字数。它不检测 AI、不给作品评分、不预测平台审核结果。

- 输入 UTF-8 TXT，标题使用不缩进的「第1章」「第一百零六章」「第2节」等明确格式，标题可以附章名。
- 正文自然段首行两个全角空格。标题前的说明或前言会作为待人工核对项。
- 输出 JSON 中的具体行号、章节、问题代码和统计，不包含稿件原文；不会修改输入，不访问网络。
- 支持中文和阿拉伯章号、全角数字、章号断档/重复、空章、完整正文/长段落重复、中文双引号检查。
- 序号/引号/重复检测是提醒而非审核。重复场景、特殊排版、跨章引语和另类章名须人工复核。
- 汉字数为 Unicode 统一表意文字近似统计；非空字符统计按 Unicode 码点而非字节，非官方平台字数。

## 快速开始
安装官方 MoonBit 工具链及 Node.js，然后在目录运行：
```
moon test --target js
moon run --target js cmd/main -- examples/problems.txt
```
仅使用虚构测试稿，默认不上传任何内容。命令行第一版从第1章起核对；核心函数支持自定义起始章、最低汉字数和重复段落最短长度。

## 开发说明
- MoonBit 核心负责所有规则与数据统计；JavaScript 仅用于本地读取 UTF-8 文件。
- 本项目原型尚未报名、验收、发布。提交开源仓库前按正式章程核对授权、项目说明、开发记录、测试和许可证。
- 使用 AI 辅助开发；参赛者必须亲自理解并对最终实现负责。

## 参数
```
moon run --target js cmd/main -- examples/problems.txt --start=1 --end=5 --min-han=10 --repeat-min=20
```
`--start` 是预期起始章号，`--end` 是可选预期末章号（提供时会明确列出缺失的章号，包括末章），`--min-han` 是自定义每章最低汉字数，默认 0（关闭）；`--repeat-min` 是重复段落提示的最小非空字符数，默认 20。输入最大 20 MiB。

### 复用
MoonBit 包导出 `audit_json(text, expected_start, min_han, repeat_min)` 与 `audit_range_json(text, start, end, min_han, repeat_min)`；end=0 不设结束章。函数返回 JSON 字符串，问题按扫描次序排列，指定章号范围的缺章提醒在最后。

### 验证
```
moon check --target js
moon build --target js
moon test --target js
node scripts/smoke.mjs
```
本地以 Windows、MoonBit 1.0.0-rc3 JS 后端和 Node.js 24 测试；CI 配置包含检查、构建、测试、端到端测试，但尚未推送执行。当前 module 名称为本地占位名；公开发布前由实际 GitHub/Mooncakes 所有者填写命名空间并选择适用许可证，禁止上传真实私人稿件。

## 许可证
MIT；只针对本独立工具及虚构示例。用户输入的任何私人稿件不属于本项目。
