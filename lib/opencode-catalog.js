"use strict";

const API_FAMILIES = Object.freeze({
  "chat-completions": "chat",
  messages: "anthropic",
  "generate-content": "gemini",
});

function parseOpenCodeCatalog(payload) {
  if (!payload || !Array.isArray(payload.data)) throw new Error("A lista de modelos do OpenCode está inválida.");
  return payload.data.flatMap((item) => {
    if (item?.type !== "chat" || typeof item.id !== "string" || !/^[A-Za-z0-9._:/-]{1,160}$/.test(item.id)) return [];
    const family = Object.keys(API_FAMILIES).find((key) => Object.hasOwn(item.api || {}, key));
    if (!family) return [];
    const free = /(?:^|-)free(?:$|-)/i.test(item.id)
      || item.cost?.text?.input?.price === 0 && item.cost?.text?.output?.price === 0;
    return [{
      id: item.id,
      name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 120) : item.id,
      protocol: API_FAMILIES[family],
      externalAvailable: !free,
    }];
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

module.exports = { parseOpenCodeCatalog };
