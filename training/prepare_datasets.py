"""Download and normalize GoEmotions and CLINC150 data."""
from __future__ import annotations
import argparse, json
from pathlib import Path
from urllib.request import urlopen
from datasets import Dataset, load_dataset

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "processed"
CLINC_URL = "https://raw.githubusercontent.com/clinc/oos-eval/master/data/data_full.json"

def write_jsonl(dataset: Dataset, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("w", encoding="utf-8") as output:
        for row in dataset:
            output.write(json.dumps(row, ensure_ascii=False) + "\n")

def emotions() -> None:
    dataset = load_dataset("google-research-datasets/go_emotions", "simplified")
    target = OUT / "emotions"
    labels = dataset["train"].features["labels"].feature.names
    (target / "labels.json").parent.mkdir(parents=True, exist_ok=True)
    (target / "labels.json").write_text(json.dumps(labels, indent=2), encoding="utf-8")
    for source, destination in (("train", "train"), ("validation", "validation"), ("test", "test")):
        normalized = dataset[source].map(lambda row: {"text": row["text"], "labels": row["labels"]}, remove_columns=dataset[source].column_names)
        write_jsonl(normalized, target / f"{destination}.jsonl")

def intents() -> None:
    with urlopen(CLINC_URL) as response: raw = json.load(response)
    target = OUT / "intents"; target.mkdir(parents=True, exist_ok=True)
    labels = sorted({label for split in raw.values() for _, label in split})
    label_to_id = {label: index for index, label in enumerate(labels)}
    (target / "labels.json").write_text(json.dumps(labels, indent=2), encoding="utf-8")
    for source, destination in {"train": "train", "val": "validation", "test": "test"}.items():
        write_jsonl(Dataset.from_list([{"text": text, "label": label_to_id[label]} for text, label in raw[source]]), target / f"{destination}.jsonl")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(); parser.add_argument("--task", choices=("emotion", "intent", "all"), default="all"); args = parser.parse_args()
    if args.task in {"emotion", "all"}: emotions()
    if args.task in {"intent", "all"}: intents()
