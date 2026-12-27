# PRD: DevReview MCP Server, estado mínimo

## 1. Objetivo

Ter um MCP Server local que compila, conecta via STDIO e expõe **uma** tool mockada, para explorar os conceitos do MCP na interface web do MCP Inspector.

Está pronto quando todos os critérios da seção 7 passarem.

## 2. Contexto

O DevReview é uma ferramenta de code review assistida por IA, em monorepo com npm workspaces. O frontend (`apps/web`) já existe e lê regras, histórico e ADRs do Supabase. O MCP Server (`apps/mcp-server`) dará a agentes de IA acesso a esses mesmos dados, mas hoje `src/index.ts` só tem comentários.

Já está pronto e **não deve ser recriado**:

| Item | Estado |
|---|---|
| `apps/mcp-server/package.json` | Workspace `devreview-mcp`, ESM, scripts `build`, `dev` e `inspector` |
| `apps/mcp-server/tsconfig.json` | `NodeNext`, `strict`, `src/` → `build/` |
| Dependências | Instaladas: `@modelcontextprotocol/sdk` 1.29.0, `zod` 3.25.76, `@supabase/supabase-js` 2.101.0 |
| `build/` e `.env` | Ignorados pelo git |

## 3. Escopo

**Incluído**
- Servidor em `src/index.ts` com transporte STDIO.
- Tool `get_review_rules`, com input validado por Zod e dados mockados no código.
- Script `inspector` com versão fixa.

**Fora do escopo: não implementar**
- Conexão com o Supabase ou leitura do `.env`. O `@supabase/supabase-js` permanece declarado, sem ser importado.
- Outras tools, resources ou prompts.
- Transporte HTTP, autenticação ou deploy.
- Registro do servidor em clientes MCP (`.mcp.json`, Claude Desktop).
- Mudanças em `apps/web` ou `supabase/`.
- Framework de testes, lint ou divisão em vários arquivos.

## 4. Requisitos

### R1. Servidor
- Usar `McpServer` com nome `devreview-mcp` e versão `1.0.0`, iguais aos do `package.json`.
- Conectar com `StdioServerTransport`.
- Se a inicialização falhar, registrar o erro em stderr e sair com código 1.

### R2. Tool `get_review_rules`
- Registrar com `server.registerTool`.
- Input: `category`, opcional, um de `style`, `architecture`, `security`, `performance`.
- Sem `category`, retornar as 4 regras. Com `category`, só as daquela categoria.
- Output: um item `text` com o array de regras em JSON. Cada regra tem `category`, `severity` e `rule`, os mesmos nomes das colunas de `review_rules`, para facilitar a troca futura pelo Supabase.

### R3. MCP Inspector
- Alterar apenas o script `inspector` do `package.json`:

```json
"inspector": "npx -y @modelcontextprotocol/inspector@2.21.0 node build/index.js"
```

## 5. Restrições

- **Nunca escrever em stdout** (`console.log`). No STDIO, ele é o canal do protocolo, e qualquer texto extra corrompe as mensagens. Para logs, usar `console.error`.
- Imports do SDK precisam terminar em `.js`, por causa do ESM com `NodeNext`.
- Não instalar nem atualizar dependências. O `package-lock.json` não deve mudar.
- O Inspector 2.21.0 declara Node `^22.23.4 || ^24.22.1 || >=26.12.1`. No Node 24.11.1 ele funcionou, com aviso `EBADENGINE`. Se falhar ao abrir, atualizar o Node; não voltar para a v1, cujo suporte termina em 01/01/2027.

## 6. Implementação de referência

Compilada e testada com as versões da seção 2. Conteúdo completo de `apps/mcp-server/src/index.ts`:

```ts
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
```

## 7. Critérios de aceite

Executar na raiz do repositório. C2 a C5 dependem de C1 e usam o modo CLI do Inspector, com este prefixo:

```bash
npx -y @modelcontextprotocol/inspector@2.21.0 --cli node apps/mcp-server/build/index.js
```

| # | Verificação | Resultado esperado |
|---|---|---|
| C1 | `npm -w apps/mcp-server run build` | Termina sem erros e gera `build/index.js` |
| C2 | prefixo + `--method tools/list` | Lista só `get_review_rules`, com `category` opcional |
| C3 | prefixo + `--method tools/call --tool-name get_review_rules` | 4 regras |
| C4 | C3 + `--tool-arg category=security` | 1 regra, de segurança |
| C5 | C3 + `--tool-arg category=foo` | `isError: true` com erro de validação. A saída com código diferente de 0 é esperada |
| C6 | `npm -w apps/mcp-server run inspector` | Exibe a URL da interface web, na porta 6274. O processo fica ativo: rodar em segundo plano e encerrar ao final |
| C7 | `git status --short` | Só `src/index.ts` e `package.json` de `apps/mcp-server` alterados pela implementação |

**Validação manual, feita pelo usuário:** abrir a URL completa exibida em C6 (ela inclui um token de acesso), conectar ao servidor, abrir a lista de tools e executar `get_review_rules` com e sem categoria.

## 8. Próxima etapa

Em outro PRD: trocar os mocks por consultas ao Supabase e adicionar as demais tools (histórico e ADRs).
