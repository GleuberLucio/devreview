#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const MOCK_RULES = [
  { category: "security", severity: "error", rule: "Nunca expor chaves de API ou tokens em código-fonte" },
  { category: "architecture", severity: "error", rule: "Separar lógica de negócio da camada de apresentação" },
  { category: "performance", severity: "warning", rule: "Evitar renderizações desnecessárias em componentes React" },
  { category: "style", severity: "warning", rule: "Usar nomenclatura camelCase para variáveis e funções" },
];

const server = new McpServer({ name: "devreview-mcp", version: "1.0.0" });

server.registerTool(
  "get_review_rules",
  {
    title: "Listar regras de review",
    description: "Lista as regras de code review do time. Dados mockados.",
    inputSchema: {
      category: z
        .enum(["style", "architecture", "security", "performance"])
        .optional()
        .describe("Filtra por categoria. Omita para listar todas."),
    },
  },
  async ({ category }) => {
    const rules = category ? MOCK_RULES.filter((r) => r.category === category) : MOCK_RULES;
    return { content: [{ type: "text", text: JSON.stringify(rules, null, 2) }] };
  }
);

async function main() {
  await server.connect(new StdioServerTransport());
  console.error("devreview-mcp rodando em stdio");
}

main().catch((error) => {
  console.error("Falha ao iniciar o devreview-mcp:", error);
  process.exit(1);
});
