"""Fine-tune DistilRoBERTa for multi-label emotion classification."""
from __future__ import annotations
import argparse, json
from pathlib import Path
import evaluate, numpy as np
from datasets import load_dataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer, DataCollatorWithPadding, Trainer, TrainingArguments

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(); parser.add_argument("--model", default="distilroberta-base"); parser.add_argument("--epochs", type=int, default=3); parser.add_argument("--batch-size", type=int, default=8); parser.add_argument("--output", default=str(ROOT / "models" / "emotion")); args = parser.parse_args()
folder = ROOT / "data" / "processed" / "emotions"; labels = json.loads((folder / "labels.json").read_text())
dataset = load_dataset("json", data_files={split: str(folder / f"{split}.jsonl") for split in ("train", "validation", "test")})
tokenizer = AutoTokenizer.from_pretrained(args.model)
def tokenize(row):
    encoded = tokenizer(row["text"], truncation=True, max_length=512)
    encoded["labels"] = [float(index in row["labels"]) for index in range(len(labels))]
    return encoded
tokenized = dataset.map(tokenize, remove_columns=dataset["train"].column_names)
model = AutoModelForSequenceClassification.from_pretrained(args.model, num_labels=len(labels), problem_type="multi_label_classification")
metric = evaluate.load("f1")
def metrics(prediction):
    logits, targets = prediction; predicted = (1 / (1 + np.exp(-logits)) >= 0.5).astype(int)
    return {"macro_f1": metric.compute(predictions=predicted, references=targets.astype(int), average="macro")["f1"]}
arguments = TrainingArguments(output_dir=args.output, learning_rate=2e-5, per_device_train_batch_size=args.batch_size, per_device_eval_batch_size=args.batch_size, num_train_epochs=args.epochs, eval_strategy="epoch", save_strategy="epoch", load_best_model_at_end=True, metric_for_best_model="macro_f1", report_to="none")
trainer = Trainer(model=model, args=arguments, train_dataset=tokenized["train"], eval_dataset=tokenized["validation"], processing_class=tokenizer, data_collator=DataCollatorWithPadding(tokenizer), compute_metrics=metrics)
trainer.train(); trainer.save_model(args.output); tokenizer.save_pretrained(args.output); Path(args.output, "labels.json").write_text(json.dumps(labels, indent=2)); print(trainer.evaluate(tokenized["test"]))
