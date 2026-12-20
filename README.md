# XequeMestre

Simulador educativo de xadrez (PRD/Design/RoadMap na pasta acima).

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 241 testes (regras, tutor, bot, puzzles, aulas, XP, sincronização)
npm run build
```

## Onde está cada coisa

| Pasta | O quê |
| --- | --- |
| `src/components/Board.tsx` | Tabuleiro (clique, arrastar com toque, setas, promoção, teclado) |
| `src/engine/` | Stockfish em Web Worker (`public/stockfish/`, build lite single-thread), 5 níveis de bot, análise |
| `src/tutor/tutor.ts` | Classificação dos lances e explicações em português |
| `src/ai/nvidia.ts` | **IA da NVIDIA (opcional)** |
| `src/puzzles/`, `src/data/puzzles.json` | Puzzles do Lichess (`npm run puzzles`) |
| `src/lessons/lessons.ts` | As 5 aulas |
| `src/progress/` | XP, níveis, ofensiva, missões, conquistas (salvo no navegador) |
| `src/cloud/`, `../supabase/migrations/` | Conta e sincronização com Supabase |

## IA da NVIDIA

1. Gere uma chave em https://build.nvidia.com (começa com `nvapi-`).
2. No app: **Perfil → Tutor com IA** → cole a chave → **Testar**.
3. Depois disso aparece o botão **"Explicar com IA"** no tutor durante as partidas.

- O modelo padrão é `meta/llama-3.3-70b-instruct`; dá para trocar no mesmo campo por qualquer modelo de chat do catálogo da NVIDIA.
- Para usar a IA em outro lugar do código: `askNvidia(prompt)` ou `explainMove(fen, lance, melhorLance)` de `src/ai/nvidia.ts`.
- A API da NVIDIA não aceita chamadas diretas do navegador, então o `vite.config.ts` cria um proxy em `/api/nvidia`. **Isso só existe no `npm run dev`/`npm run preview`.** Ao publicar o site, crie uma função serverless em `/api/nvidia/*` que repasse a requisição para `https://integrate.api.nvidia.com/*`.

## Supabase (opcional)

Sem configurar, o app roda em modo convidado (tudo salvo no navegador).

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, rode `../supabase/migrations/001_init.sql` (tabelas + RLS).
3. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. **Perfil → Conta na nuvem** → criar conta / entrar. O XP do convidado é somado uma única vez.

## Puzzles

180 puzzles (30 por tema) da base do Lichess (licença CC0), com rating até ~1200–1400. Para trocar ou atualizar: edite os filtros em `scripts/import_lichess.py` e rode `npm run puzzles` (precisa de `curl`, `zstd` e `python`; lê a base em streaming e para quando completa os temas, sem salvar os 311 MB).

## Licença

O Stockfish é GPLv3 (`public/stockfish/COPYING-GPLv3.txt`). Se publicar o app, o código precisa seguir a GPL.
