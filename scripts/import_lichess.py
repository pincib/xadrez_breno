"""Importa puzzles da base do Lichess (CC0) para src/data/puzzles.json.

Lê o arquivo em streaming (não salva os 311 MB) e para assim que tem PER_THEME puzzles de cada tema.
Uso:  curl -sL https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | python -I scripts/import_lichess.py src/data/puzzles.json

Colunas da base: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
FEN é a posição ANTES do lance do adversário; Moves[0] é esse lance e o resto é a solução.
"""
import csv
import io
import json
import sys

PER_THEME = 30
# ordem = prioridade quando um puzzle tem vários temas; (rating máximo, nº de lances do jogador)
THEMES = {
    "mateIn1": (1200, 1),
    "mateIn2": (1400, 2),  # mate em 2 abaixo de 1200 é raro; 1400 ainda é tranquilo para iniciante
    "fork": (1200, None),
    "pin": (1200, None),
    "skewer": (1300, None),
    "hangingPiece": (1200, None),
}

out_path = sys.argv[1]
picked = {t: [] for t in THEMES}
rows = csv.reader(io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8"))
next(rows)  # cabeçalho
seen = 0

for row in rows:
    seen += 1
    pid, fen, moves, rating, _rd, popularity, plays, themes = row[:8]
    if int(popularity) < 85 or int(plays) < 1000:
        continue
    moves = moves.split()
    tags = set(themes.split())
    for theme, (max_rating, player_moves) in THEMES.items():
        if theme not in tags or len(picked[theme]) >= PER_THEME:
            continue
        if int(rating) > max_rating:
            continue
        solution = moves[1:]
        if player_moves and (len(solution) + 1) // 2 != player_moves:
            continue
        if len(solution) > 5:  # só sequências curtas para iniciante
            continue
        picked[theme].append({
            "id": f"lichess-{pid}",
            "theme": theme,
            "fen": fen,
            "setup": moves[0],
            "solution": solution,
            "accept": [solution[0]],
            "rating": int(rating),
        })
        break  # cada puzzle entra em um tema só
    if all(len(v) >= PER_THEME for v in picked.values()):
        break

result = [p for t in THEMES for p in sorted(picked[t], key=lambda p: p["rating"])]
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(result, f, indent=1, ensure_ascii=False)
    f.write("\n")
print(f"linhas lidas: {seen}", {t: len(v) for t, v in picked.items()})
