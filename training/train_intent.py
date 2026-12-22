"""Fine-tune DistilBERT for CLINC150 intent classification."""
from __future__ import annotations
import argparse, json
from pathlib import Path
import evaluate, numpy as np
from datasets import load_dataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer, DataCollatorWithPadding, Trainer, TrainingArguments

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(); parser.add_argument("--model", default="distilbert-base-uncased"); parser.add_argument("--epochs", type=int, default=3); parser.add_argument("--batch-size", type=int, default=16); parser.add_argument("--output", default=str(ROOT / "models" / "intent")); args = parser.parse_args()
folder = ROOT / "data" / "processed" / "intents"; labels = json.loads((folder / "labels.json").read_text())
dataset = load_dataset("json", data_files={split: str(folder / f"{split}.jsonl") for split in ("train", "validation", "test")})
tokenizer = AutoTokenizer.from_pretrained(args.model)
tokenized = dataset.map(lambda row: tokenizer(row["text"], truncation=True, max_length=256), batched=True, remove_columns=["text"])
model = AutoModelForSequenceClassification.from_pretrained(args.model, num_labels=len(labels), id2label=dict(enumerate(labels)), label2id={label: index for index, label in enumerate(labels)})
accuracy, f1 = evaluate.load("accuracy"), evaluate.load("f1")
def metrics(prediction):
    logits, targets = prediction; predicted = np.argmax(logits, axis=-1)
    return {"accuracy": accuracy.compute(predictions=predicted, references=targets)["accuracy"], "macro_f1": f1.compute(predictions=predicted, references=targets, average="macro")["f1"]}
arguments = TrainingArguments(output_dir=args.output, learning_rate=2e-5, per_device_train_batch_size=args.batch_size, per_device_eval_batch_size=args.batch_size, num_train_epochs=args.epochs, eval_strategy="epoch", save_strategy="epoch", load_best_model_at_end=True, metric_for_best_model="macro_f1", report_to="none")
trainer = Trainer(model=model, args=arguments, train_dataset=tokenized["train"], eval_dataset=tokenized["validation"], processing_class=tokenizer, data_collator=DataCollatorWithPadding(tokenizer), compute_metrics=metrics)
trainer.train(); trainer.save_model(args.output); tokenizer.save_pretrained(args.output); Path(args.output, "labels.json").write_text(json.dumps(labels, indent=2)); print(trainer.evaluate(tokenized["test"]))
