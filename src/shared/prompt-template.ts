export type PageContext = {
  alt?: string;
  title?: string;
  figcaption?: string;
  nearbyText?: string;
};

export function buildPromptInstruction(pageContext?: PageContext): string {
  const contextLines = pageContext
    ? [
        pageContext.alt ? `alt: ${pageContext.alt}` : "",
        pageContext.title ? `title: ${pageContext.title}` : "",
        pageContext.figcaption ? `figcaption: ${pageContext.figcaption}` : "",
        pageContext.nearbyText ? `nearby text: ${pageContext.nearbyText}` : ""
      ].filter(Boolean)
    : [];

  const contextBlock =
    contextLines.length > 0
      ? `\nOptional webpage context, use only when it helps and do not invent hidden facts:\n${contextLines.join("\n")}\n`
      : "";

  return `You reverse-engineer prompts for image generation from a provided image.
Return JSON only. Do not wrap the JSON in Markdown. Do not add explanations outside JSON.
The result must have this exact object shape:
{
  "zh_prompt": "Chinese-language image generation prompt",
  "en_prompt": "English image generation prompt",
  "notes": "Optional short visual analysis"
}

Write prompts that can be copied directly into an image generation model.
Include visible subject, composition, style, lighting, color palette, material, texture, camera or framing when inferable, mood, and level of detail.
Do not invent brand names, real person identities, copyrighted character names, locations, or invisible context.
${contextBlock}`;
}
