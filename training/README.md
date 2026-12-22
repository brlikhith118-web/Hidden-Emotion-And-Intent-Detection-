# Reproducible training

Install Python 3.11+, then run from the repository root:

```cmd
py -3.11 -m venv .venv
.venv\Scripts\activate
pip install -r training\requirements.txt
python training\prepare_datasets.py --task all
python training\train_emotion.py --epochs 3
python training\train_intent.py --epochs 3
```

The pipeline downloads GoEmotions for multi-label emotion classification and CLINC150 for intent classification. It retains official train, validation, and test splits, chooses checkpoints using validation macro-F1, reports held-out test metrics, and saves models under `models/`.

These public datasets are short texts. They do not train reliable document-level hidden-emotion predictions. Add a separate reviewed long-document dataset with domain, intent, emotion, hidden-emotion, and evidence-span labels before making that claim.
