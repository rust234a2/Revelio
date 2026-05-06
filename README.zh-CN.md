# Revelio 图片提示词反推插件

语言：[English](README.md) | 中文

Revelio 是一个 Chrome/Edge Manifest V3 浏览器插件，用于从网页图片中反推可用于 AI 生图的提示词。

当你把鼠标悬停在支持的图片上时，插件会显示一个小操作按钮。点击按钮，或在悬停状态下按下配置好的快捷键，就会把图片发送给你选择的视觉 API 服务商，并显示可复制的中文和英文提示词。

## 当前范围

支持的浏览器：

- Chrome
- Microsoft Edge

支持的图片类型：

- `jpg`
- `jpeg`
- `png`
- `webp`
- `avif`
- `gif`

第一版暂不支持：

- SVG
- CSS 背景图
- Firefox
- 提示词历史记录
- 后端代理

## 安装与构建

安装依赖：

```bash
npm install
```

构建插件：

```bash
npm run build
```

构建结果会输出到：

```text
dist/
```

## 在 Chrome 或 Edge 中加载

Chrome：

1. 打开 `chrome://extensions`。
2. 开启 `Developer mode`。
3. 点击 `Load unpacked`。
4. 选择本项目的 `dist` 文件夹。

Edge：

1. 打开 `edge://extensions`。
2. 开启 `Developer mode`。
3. 点击 `Load unpacked`。
4. 选择本项目的 `dist` 文件夹。

加载后，打开插件详情页，点击 `Extension options` 配置 API 设置。

## 配置 Provider

打开插件设置页，选择一个 provider：

- `OpenRouter`
- `OpenAI-compatible`
- `Gemini`

必填字段：

- API Key
- 模型 ID
- provider 需要时填写 endpoint 或 base URL

默认行为：

- 默认 provider 是 OpenRouter。
- 模型 ID 默认为空，需要你自己填写。
- 快捷键默认是 `Alt+P`。
- 最小图片尺寸默认是 `128`。
- 默认不读取图片附近的页面文字。

隐私说明：图片或图片 URL 会发送给当前选择的 API provider，并可能由底层模型服务商处理。API Key 保存在 `chrome.storage.local`。

## 人工测试清单

先运行这些命令：

```bash
npm run test
npm run typecheck
npm run build
```

预期结果：

- 所有测试通过。
- TypeScript 检查通过。
- 构建成功。

然后把 `dist/` 作为 unpacked extension 加载到浏览器中，测试浏览器内行为。

### 设置页

1. 打开插件设置页。
2. 选择 `OpenRouter`。
3. 输入 API Key 和模型 ID。
4. 点击 `Save settings`。
5. 关闭并重新打开设置页。
6. 确认保存的值会重新加载。
7. 切换到 `Gemini` 和 `OpenAI-compatible`。
8. 确认对应 provider 的字段会正确显示和隐藏。

### 悬停按钮

1. 打开一个包含大尺寸 raster 图片的网页，例如 `.jpg`、`.png` 或 `.webp`。
2. 把鼠标悬停在图片上。
3. 确认图片附近出现 `反推` 按钮。
4. 悬停在小于 `128x128` 的小图标或头像上。
5. 确认不会出现按钮。
6. 悬停在 SVG 图片上。
7. 确认不会触发分析按钮。

### 点击分析

1. 悬停在支持的图片上。
2. 点击 `反推`。
3. 确认出现加载状态。
4. 确认结果面板出现，并包含：
   - 中文提示词
   - 英文提示词
   - 复制按钮
   - 重新生成按钮
   - 关闭按钮

### 快捷键

1. 悬停在支持的图片上。
2. 按 `Alt+P`。
3. 确认开始分析。
4. 把鼠标移开，不悬停在任何支持的图片上。
5. 再次按 `Alt+P`。
6. 确认不会触发分析。

### 复制按钮

1. 生成一次结果。
2. 点击 `复制中文`。
3. 粘贴到文本编辑器，确认复制的是中文提示词。
4. 点击 `Copy English`。
5. 粘贴到文本编辑器，确认复制的是英文提示词。

### 重新生成与关闭

1. 生成一次结果。
2. 点击 `重新生成`。
3. 确认会重新发起请求并更新面板。
4. 点击 `关闭`。
5. 确认面板消失。

### 错误场景

有意测试这些场景：

1. 清空 API Key 并保存设置。
2. 尝试分析图片。
3. 确认插件显示缺少 Key 的错误。
4. 输入无效模型 ID。
5. 再次尝试分析。
6. 确认显示 provider 或模型错误。
7. 使用会阻止图片读取、或需要登录才能访问图片的网页。
8. 确认插件显示可理解的失败信息，而不是一直卡住。

### 页面上下文开关

1. 关闭 `Use nearby page text`。
2. 分析一张图片。
3. 开启 `Use nearby page text`。
4. 分析一张带有 `alt`、`title`、caption 或附近文字的图片。
5. 确认两种模式都能返回有效的中文和英文提示词。

## 开发命令

```bash
npm run test
npm run typecheck
npm run build
```

## 已知限制

- Gemini 会先获取普通网页图片 URL，再以内联图片数据发送；部分网站可能阻止这一步。
- OpenAI-compatible provider 的视觉输入和结构化输出支持不完全一致。
- 部分 provider 可能忽略 `response_format`；插件仍会解析返回文本，并在不是合法 JSON 时兜底显示。
- 插件不会保存提示词历史记录。
