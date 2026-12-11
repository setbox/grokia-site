import pathlib
import re
import subprocess
import sys
import tempfile
import wave

import numpy as np

TAXA = 32000
SAIDA = pathlib.Path(__file__).resolve().parent.parent / "assets" / "sounds"
NOTAS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ruido = np.random.default_rng(1961)


def hz(nota):
    letra, sustenido, oitava = re.fullmatch(r"([A-G])(#?)(\d)", nota).groups()
    return 440 * 2 ** ((NOTAS[letra] + bool(sustenido) + 12 * (int(oitava) + 1) - 69) / 12)


def tempo(dur):
    return np.arange(int(dur * TAXA)) / TAXA


def fase(f0, f1, dur, vibrato=0.0):
    t = tempo(dur)
    f = f0 * (f1 / f0) ** (t / dur)
    f = f * (1 + vibrato * np.sin(2 * np.pi * 6 * t) * np.clip((t - 0.12) * 6, 0, 1))
    return np.cumsum(f) / TAXA * 2 * np.pi


def adsr(dur, a=0.004, d=0.08, s=0.7, r=0.06):
    t = tempo(dur)
    env = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    return env * np.clip((dur - t) / r, 0, 1)


def sino(f0, f1, dur):
    t = tempo(dur)
    p = fase(f0, f1, dur)
    return np.sin(p + 1.6 * np.exp(-t * 9) * np.sin(3.5 * p)) * np.exp(-t * 3.2 / dur) * adsr(dur, 0.002, 1, 1, 0.05)


def marimba(f0, f1, dur):
    t = tempo(dur)
    p = fase(f0, f1, dur)
    return (np.sin(p) * np.exp(-t * 7) + 0.45 * np.sin(4 * p) * np.exp(-t * 26) + 0.12 * np.sin(10 * p) * np.exp(-t * 60)) * adsr(dur, 0.002, 1, 1, 0.03)


def harpa(f0, f1, dur):
    t = tempo(dur)
    p = fase(f0, f1, dur)
    return sum(np.sin(k * p) / k ** 1.3 * np.exp(-t * (2.5 + 2.2 * k)) for k in range(1, 9)) * adsr(dur, 0.002, 1, 1, 0.05)


def flauta(f0, f1, dur):
    p = fase(f0, f1, dur, 0.008)
    ar = np.convolve(ruido.normal(size=p.size), np.ones(6) / 6, "same") * 0.05
    return (np.sin(p) + 0.28 * np.sin(2 * p) + 0.12 * np.sin(3 * p) + ar) * adsr(dur, 0.025, 0.15, 0.8, 0.08)


def metal(f0, f1, dur):
    t = tempo(dur)
    p = fase(f0, f1, dur, 0.005)
    brilho = 0.5 + 0.35 * np.exp(-t * 6)
    return sum(np.sin(k * p) / k * brilho ** (k - 1) for k in range(1, 12)) * adsr(dur, 0.018, 0.12, 0.7, 0.07)


def onda(f0, f1, dur):
    p = fase(f0, f1, dur)
    return sum(np.sin(k * p) / k for k in (1, 3, 5, 7)) * adsr(dur, 0.003, 0.06, 0.6, 0.03)


def baixo(f0, f1, dur):
    t = tempo(dur)
    p = fase(f0, f1, dur)
    return (np.sin(p) + 0.5 * np.sin(2 * p) + 0.2 * np.sin(3 * p)) * np.exp(-t * 3) * adsr(dur, 0.005, 1, 1, 0.04)


def pio(f0, f1, dur):
    p = fase(f0, f1, dur, 0.015)
    return (np.sin(p) + 0.35 * np.sin(2 * p) + 0.08 * np.sin(3 * p)) * adsr(dur, 0.04, 0.2, 0.85, 0.09)


def bumbo(f0, f1, dur):
    t = tempo(dur)
    return np.sin(2 * np.pi * (f0 * t + (f0 * 1.8) * (1 - np.exp(-t * 30)) / 30)) * np.exp(-t * 14)


def caixa(f0, f1, dur):
    t = tempo(dur)
    return ruido.uniform(-1, 1, t.size) * np.exp(-t * 18) * 0.7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) * 0.5


def prato(f0, f1, dur):
    t = tempo(dur)
    return np.diff(ruido.uniform(-1, 1, t.size + 1)) * np.exp(-t * 4.5 / dur) * 0.5


def linha(notas, inst, passo, dur=None, vol=1.0, inicio=0.0):
    return [(inicio + i * passo, n, dur or passo, inst, vol) for i, n in enumerate(notas.split()) if n != "-"]


def acorde(notas, inst, inicio, dur, vol=0.5):
    return [(inicio, n, dur, inst, vol) for n in notas.split()]


SONS = {
    "moeda": (-15, 0.22, linha("G5", sino, 0.07, 0.12) + [(0.07, "D6", 0.45, sino, 1)]),
    "acerto": (-13, 0.3, linha("G4 B4 D5 G5 B5", harpa, 0.065, 0.4) + [(0.325, "D6", 0.55, sino, 0.9), (0.325, "G5", 0.45, flauta, 0.4), (0, "G2", 0.4, baixo, 0.7)]),
    "ponto": (-15, 0.25, linha("D5 G5", harpa, 0.09, 0.35) + [(0.09, "B5", 0.3, sino, 0.35)]),
    "quase": (-16, 0.2, [(0, "E5", 0.12, marimba, 1), (0.11, "F#5", 0.12, marimba, 1), (0.22, "E5>D#5", 0.3, flauta, 0.8)]),
    "erro": (-16, 0.15, [(0, "D#4>D4", 0.13, onda, 0.8), (0.14, "A3>G#3", 0.26, onda, 0.8)]),
    "pergunta": (-15, 0.3, linha("D5 A5 G5", sino, 0.11, 0.4) + [(0.33, "B5", 0.5, sino, 0.8), (0.33, "G4", 0.5, flauta, 0.35), (0, "G2", 0.5, baixo, 0.5)]),
    "letra": (-22, 0.0, [(0, "A4>C5", 0.05, pio, 1)]),
    "relogio": (-18, 0.1, [(0, "G5", 0.09, marimba, 1), (0, "G3", 0.06, marimba, 0.6)]),
    "tempo": (-15, 0.3, linha("D5 A#4 G4", metal, 0.15, 0.18, 0.8) + [(0.45, "D4>C#4", 0.5, metal, 0.8), (0.45, "D2", 0.6, baixo, 0.8)]),
    "botao": (-18, 0.1, [(0, "G4", 0.06, onda, 0.6), (0.05, "D5", 0.12, marimba, 1)]),
    "cursor": (-23, 0.0, [(0, "D5", 0.06, marimba, 1)]),
    "palpite": (-24, 0.0, [(0, "E4", 0.07, marimba, 1), (0.04, "G4", 0.07, marimba, 0.6)]),
    "rival": (-19, 0.2, linha("B4 E5", marimba, 0.09, 0.25)),
    "entrou": (-20, 0.25, [(0, "G4>D5", 0.14, flauta, 0.8), (0.13, "B5", 0.3, sino, 0.6)]),
    "saiu": (-21, 0.25, [(0, "B4>E4", 0.22, flauta, 0.8)]),
    "largada": (-14, 0.2, linha("D4 D4 D4", metal, 0.36, 0.16, 0.8) + linha("C2 C2 C2", bumbo, 0.36, 0.2) + [(1.08, "D5", 0.5, metal, 0.8), (1.08, "F#4", 0.5, metal, 0.5), (1.08, "A4", 0.5, metal, 0.5), (1.08, "C2", 0.3, bumbo, 1), (1.08, "C2", 0.8, prato, 0.35)]),
    "vitoria": (-13, 0.32, linha("G4 G4 G4", metal, 0.11, 0.1, 0.9) + [(0.33, "C5", 0.28, metal, 0.9), (0.33, "E4", 0.28, metal, 0.5), (0.62, "A4", 0.16, metal, 0.9), (0.79, "B4", 0.16, metal, 0.9), (0.96, "D5", 0.22, metal, 0.9), (0.96, "F#4", 0.22, metal, 0.5)] + acorde("G4 B4 D5 G5", metal, 1.2, 0.95, 0.55) + linha("G5 B5 D6 G6", sino, 0.09, 0.5, 0.45, 1.25) + [(0, "G2", 0.3, baixo, 0.8), (0.33, "C3", 0.3, baixo, 0.8), (0.62, "D3", 0.5, baixo, 0.8), (1.2, "G2", 0.9, baixo, 0.9), (0, "C2", 0.2, bumbo, 0.9), (0.33, "C2", 0.2, bumbo, 0.9), (0.22, "C2", 0.15, caixa, 0.4), (0.62, "C2", 0.15, caixa, 0.5), (0.79, "C2", 0.15, caixa, 0.5), (0.96, "C2", 0.15, caixa, 0.5), (1.2, "C2", 0.3, bumbo, 1), (1.2, "C2", 1.1, prato, 0.35)]),
    "derrota": (-16, 0.35, linha("D5 B4 A4", flauta, 0.22, 0.24) + [(0.66, "G4>F#4", 0.75, flauta, 1), (0, "G3", 0.6, harpa, 0.5), (0.66, "E3", 0.8, harpa, 0.6), (0.66, "B3", 0.8, harpa, 0.4)]),
    "nivel": (-14, 0.35, linha("G4 B4 D5 G5 A4 C#5 E5 A5 B4 D#5 F#5 B5", harpa, 0.055, 0.35) + acorde("B4 D#5 F#5 B5", flauta, 0.66, 0.7, 0.4) + [(0.66, "B2", 0.7, baixo, 0.8), (0.7, "F#6", 0.6, sino, 0.5)]),
    "desafio": (-14, 0.35, linha("E4 G4 A#4 C#5", metal, 0.1, 0.11, 0.8) + acorde("E5 G4 C#5", metal, 0.4, 0.6, 0.55) + [(0, "E2", 0.35, baixo, 0.9), (0.4, "E2", 0.7, baixo, 1), (0, "C2", 0.2, bumbo, 0.9), (0.2, "C2", 0.2, bumbo, 0.9), (0.4, "C2", 0.3, bumbo, 1), (0.4, "C2", 0.9, prato, 0.4)]),
    "coruja": (-15, 0.3, [(0, "A4>G4", 0.16, pio, 0.8), (0.22, "B4>G4", 0.5, pio, 1)]),
    "travessura": (-15, 0.25, linha("G5 F#5 F5", marimba, 0.1, 0.15) + [(0.3, "E5>E4", 0.3, pio, 1), (0.62, "B4>A4", 0.12, pio, 0.7), (0.76, "B4>A4", 0.12, pio, 0.7), (0.9, "B4>G4", 0.22, pio, 0.8)]),
}


def mistura(notas):
    total = np.zeros(int((max(i + d for i, _, d, _, _ in notas) + 0.02) * TAXA))
    for inicio, altura, dur, inst, vol in notas:
        de, _, ate = altura.partition(">")
        som = inst(hz(de), hz(ate or de), dur) * vol
        a = int(inicio * TAXA)
        total[a : a + som.size] += som
    return total


def filtra(x, corte):
    n = np.arange(-24, 25)
    h = np.sinc(2 * corte / TAXA * n) * np.hamming(n.size)
    return np.convolve(x, h / h.sum(), "same")


def ecoa(x, quanto):
    if not quanto:
        return x
    atraso, voltas = int(0.112 * TAXA), 5
    saida = np.concatenate([x, np.zeros(atraso * voltas)])
    volta = x
    for i in range(1, voltas + 1):
        volta = filtra(volta, 4200) * (quanto if i == 1 else 0.5)
        saida[atraso * i : atraso * i + volta.size] += volta
    return saida


def nivela(x, alvo):
    janela = min(int(0.08 * TAXA), x.size)
    forca = np.sqrt(np.convolve(x**2, np.ones(janela) / janela, "valid").max())
    x = x * 10 ** (alvo / 20) / forca
    return x * min(1, 0.85 / np.abs(x).max())


def encerra(x):
    vivo = np.nonzero(np.abs(x) > 0.0015)[0]
    x = x[: vivo[-1] + 1].copy()
    cauda = min(int(0.02 * TAXA), x.size // 4)
    x[-cauda:] *= np.linspace(1, 0, cauda)
    return x


def grava(nome, x, pasta):
    origem = pathlib.Path(pasta) / f"{nome}.wav"
    with wave.open(str(origem), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(TAXA)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(origem), "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "64k", str(SAIDA / f"{nome}.mp3")],
        check=True,
    )


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    nomes = sys.argv[1:] or list(SONS)
    with tempfile.TemporaryDirectory() as pasta:
        for nome in nomes:
            alvo, eco, notas = SONS[nome]
            x = filtra(mistura(notas), 9000)
            grava(nome, encerra(nivela(ecoa(x, eco), alvo)), pasta)


if __name__ == "__main__":
    main()
