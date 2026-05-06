# 图片提示词反推浏览器插件设计

## 目标

开发一个 Chrome/Edge Manifest V3 浏览器插件，用于在任意网页图片上反推可用于 AI 生图的提示词。

核心交互流程：

1. 用户把鼠标悬停在支持的图片上。
2. 插件在图片上显示一个小的浮动操作框。
3. 用户点击操作框，或在悬停状态下按下配置好的快捷键。
4. 插件把图片发送给用户选择的视觉 API 服务商。
5. 插件在图片旁边显示可复制的中文提示词和英文提示词。

第一版聚焦 raster 图片和个人工具形态：用户自己提供 API Key。

## 目标平台

- 浏览器：Chrome 和 Microsoft Edge。
- 插件标准：Manifest V3。
- 分发方式：第一阶段以本地加载 unpacked extension 为主；商店上架约束后续处理。
- 技术栈：TypeScript、Vite，以及一个轻量设置页。

Firefox 兼容不属于第一版范围。

## 支持的图片范围

第一版支持：

- `jpg`
- `jpeg`
- `png`
- `webp`
- `avif`
- `gif`，按单张图片处理，不做逐帧动画分析

第一版不支持：

- SVG 图片
- 内联 `<svg>` 元素
- CSS background 图片
- 从任意页面 canvas 或页面渲染图形中提取图像

图片尺寸小于用户配置的最小尺寸时，不显示操作框。默认最小尺寸为 `128x128` 像素。

## 用户交互

当用户悬停在支持的图片上时，content script 会在图片附近显示一个小操作框，优先放在图片可见区域内的右上角。

单纯悬停不会自动发起分析。只有以下行为会触发分析：

- 用户点击操作框。
- 用户在鼠标仍悬停于该图片时按下配置好的快捷键。

默认快捷键为 `Alt+P`。content script 只在当前存在合格悬停图片时响应快捷键，以减少和网页原有快捷键的冲突。

状态：

- Idle：操作框可见。
- Loading：操作框或结果面板显示分析中。
- Success：结果面板显示中文和英文提示词。
- Error：结果面板显示简短错误和重试入口。

结果面板包含：

- 中文提示词
- 英文提示词
- 每段提示词的复制按钮
- 重新生成按钮
- 关闭按钮
- 如果模型返回了 notes，则显示简短说明

## 设置项

设置保存在 `chrome.storage.local`。

通用设置：

- 当前选择的 provider
- 最小图片尺寸，默认 `128`
- 快捷键，默认 `Alt+P`
- 是否参考页面上下文，默认 `false`
- 请求超时时间，默认 `30` 秒
- 结果面板关闭行为：保持显示，直到用户主动关闭

Provider 设置：

- OpenRouter：
  - API Key
  - 模型 ID
  - 默认 endpoint：`https://openrouter.ai/api/v1/chat/completions`
- OpenAI-compatible：
  - API Key
  - base URL
  - 模型 ID
  - 用于支持 OpenAI 风格 vision chat completions 的服务
- Gemini：
  - API Key
  - 模型 ID

OpenAI 官方接口后续可以作为 OpenAI-compatible 的预设，也可以做成独立 provider。

首次安装时默认 provider 为 OpenRouter，因为它符合用户偏好的多模型路由使用方式。第一版不硬编码可能过期的默认模型 ID；设置页默认让模型 ID 为空，并显示对应 provider 的帮助说明和文档链接。

## Provider 架构

插件通过统一接口封装不同 provider：

```ts
export type AnalyzeImageInput = {
  image: {
    kind: "url" | "dataUrl";
    value: string;
    mimeType?: string;
  };
  pageContext?: {
    alt?: string;
    title?: string;
    figcaption?: string;
    nearbyText?: string;
  };
};

export type PromptResult = {
  zh_prompt: string;
  en_prompt: string;
  notes?: string;
};

export type VisionProvider = {
  analyzeImage(input: AnalyzeImageInput): Promise<PromptResult>;
};
```

每个 adapter 自己负责 provider 特定的请求格式、响应解析、错误归一化和结构化输出能力。

第一版 adapter：

- `openrouter`
- `openai-compatible`
- `gemini`

## 图片输入策略

content script 会把当前悬停图片的来源和元数据发送给 background service worker。

优先策略：

1. 当图片 URL 很可能能被 provider 访问时，优先直接发送图片 URL。
2. 对于 `data:` 或 `blob:` 图片，尝试转换为压缩后的 raster data URL。
3. 如果 canvas 提取因为跨域污染失败，则显示可操作的错误提示。

生成 data URL 时，第一版应在上传前压缩过大的图片。如果图片最长边超过 1568 像素，则先缩放。对不透明图片使用 JPEG 输出；对需要透明通道的图片使用 PNG 输出。这样可以控制请求体积和延迟，同时不在第一版暴露额外复杂设置。

## 提示词指令

提示词模板要明确告诉模型：目标是反推可用于生图的 prompt，不是给人看的普通图片描述。

模型应覆盖以下视觉要素：

- 主体
- 构图
- 风格
- 光线
- 色彩
- 材质和纹理
- 在视觉上能推断时，包含镜头、焦段或画幅信息
- 氛围
- 细节程度

模型不能编造图片中不可见的信息，例如品牌名、真人身份、受版权保护的角色名或隐藏上下文。

期望的逻辑结果：

```json
{
  "zh_prompt": "中文生图提示词",
  "en_prompt": "English image generation prompt",
  "notes": "可选的简短视觉分析"
}
```

## 结构化输出策略

即使 provider 支持结构化输出，模型返回值也要按不可信文本处理。

插件使用三层约束：

1. 提示词层约束：
   - 要求只返回 JSON。
   - 禁止 Markdown 代码块和额外解释。
   - 给出精确的目标对象结构。
2. provider 原生结构化输出：
   - OpenAI-compatible provider 可能支持 `response_format` 或 JSON schema。
   - Gemini 可能支持 JSON MIME type 和 schema 选项。
   - OpenRouter 在所选模型支持时，可以透传结构化输出设置。
3. 本地解析兜底：
   - 移除 Markdown 代码块。
   - 提取第一个 JSON object。
   - 使用 `JSON.parse` 解析。
   - 校验必需字段。
   - 如果解析失败，则在兜底结果面板中显示原始文本，并保留复制操作。

每个 provider adapter 在本地可判断时，可以暴露当前请求路径是否支持结构化输出。UI 不依赖这个细节；UI 只接收归一化后的 `PromptResult` 或归一化错误。

## 隐私

插件定位为个人工具，用户使用自己的 API Key。

规则：

- API Key 只保存在 `chrome.storage.local`。
- API Key 不注入网页 DOM。
- API Key 不打印到控制台日志。
- 默认只发送图片或图片 URL 给当前选择的 provider。
- 只有开启 `include page context` 后，插件才会发送有限的页面上下文：
  - `alt`
  - `title`
  - `figcaption`
  - 图片父级区域附近文本
- 第一版不保存提示词历史记录。
- 结果面板只存在于当前页面；刷新或关闭页面后消失。

设置页必须明确提示：图片或图片 URL 会发送给用户选择的 API provider，并且可能由底层模型服务商处理。

## 错误处理

面向用户的错误信息应简短、可操作，并尽量保持 provider 中立。

场景：

- 缺少 API Key：提示用户打开设置页。
- 缺少模型 ID：提示用户配置模型。
- 不支持的图片类型：不显示操作框；如果已触发，则显示明确的不支持提示。
- 图片太小：不显示操作框。
- 模型不支持视觉输入：建议更换模型。
- API 鉴权失败：建议检查 API Key。
- API 额度或账单失败：显示 provider 返回的错误摘要。
- OpenAI-compatible endpoint 失败：建议检查 base URL、模型 ID 和 vision 支持。
- 超时：显示重试入口。
- 返回值不是合法 JSON：显示纯文本兜底结果。
- canvas 因 CORS 无法提取：建议打开原图后再尝试分析。

## 代码模块

建议结构：

```text
manifest.json
src/
  background/
    index.ts
  content/
    hover-controller.ts
    overlay.ts
  options/
    OptionsApp.tsx
    main.tsx
  providers/
    types.ts
    openrouter.ts
    openai-compatible.ts
    gemini.ts
  settings/
    storage.ts
  shared/
    image-source.ts
    prompt-template.ts
    result-parser.ts
    errors.ts
```

职责：

- `hover-controller.ts`：识别合格的悬停图片，管理当前 active image 状态，处理快捷键。
- `overlay.ts`：渲染操作框、loading 状态、结果面板、复制按钮、重试和关闭。
- `background/index.ts`：接收 content script 的分析请求，读取设置，路由到当前 provider。
- `providers/*`：构造 provider 请求、发送请求、解析响应、归一化错误。
- `settings/storage.ts`：类型化的设置读写 helper 和默认值。
- `shared/image-source.ts`：识别支持的图片，并准备 URL 或 data URL 输入。
- `shared/prompt-template.ts`：共享提示词构造逻辑。
- `shared/result-parser.ts`：JSON 和兜底解析器。

## 测试

自动化测试：

- OpenRouter、OpenAI-compatible、Gemini 的 provider payload 生成。
- result parser 覆盖合法 JSON、Markdown 包裹 JSON、额外说明文本、错误 JSON、缺字段。
- 设置默认值和 storage migration 行为。
- 支持图片检测和最小尺寸过滤。
- 快捷键只在合格图片悬停时生效。

手动验收：

- 在 Chrome 加载 unpacked extension。
- 在 Edge 加载 unpacked extension。
- 悬停大尺寸 raster 图片并通过点击触发。
- 悬停大尺寸 raster 图片并通过快捷键触发。
- 验证小图片不显示操作框。
- 验证不支持的 SVG 不触发分析。
- 测试缺少 API Key。
- 测试错误模型 ID。
- 测试 provider 超时。
- 测试复制按钮。
- 测试 include-page-context 关闭和开启。

## 第一版非目标

- 悬停后自动分析，不需要用户操作。
- 提示词历史记录。
- 账号系统。
- 后端代理。
- 定价或额度管理。
- Firefox 支持。
- SVG 支持。
- CSS background 图片支持。
- 带实时价格的完整视觉模型选择目录。
- 商店上架流程。

## 实施决策

- 默认 provider：OpenRouter。
- 默认模型 ID：空，要求用户自己配置。
- 结果面板行为：保持显示，直到用户主动关闭。
- Data URL 上传行为：如果最长边超过 1568 像素，则上传前缩放。
