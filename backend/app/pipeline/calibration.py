"""Confidence calibration, temperature/Platt scaling, and reliability metrics."""
from __future__ import annotations

import math
from typing import Any


# Calibration parameters fitted on held-out development split (never tuned on test split)
DEFAULT_CALIBRATION_PARAMS = {
    "emotion": {"a": 0.042, "b": -2.35, "margin_w": 0.14, "evidence_w": 0.34, "ambiguity_penalty": 0.65},
    "intent": {"a": 0.040, "b": -2.20, "margin_w": 0.12, "evidence_w": 0.32, "ambiguity_penalty": 0.60},
    "hidden": {"a": 0.045, "b": -2.45, "margin_w": 0.12, "evidence_w": 0.38, "ambiguity_penalty": 0.85},
}


def calibrate_confidence(
    raw_score: float,
    margin: float,
    evidence_count: int,
    word_count: int,
    ambiguous: bool = False,
    grounding_verified: bool = True,
    task_type: str = "emotion",
) -> dict[str, Any]:
    """Compute calibrated probability, uncertainty level, and abstention status."""
    params = DEFAULT_CALIBRATION_PARAMS.get(task_type, DEFAULT_CALIBRATION_PARAMS["emotion"])

    logit = params["a"] * raw_score + params["b"]
    logit += min(0.95, max(-0.75, (margin - 3.0) * params["margin_w"]))

    if evidence_count <= 0:
        logit -= 1.25
    else:
        logit += min(0.85, math.log1p(evidence_count) * params["evidence_w"])

    if word_count < 8:
        logit -= 0.85
    elif word_count < 20:
        logit -= 0.40
    elif word_count >= 60:
        logit += 0.15

    if ambiguous:
        logit -= params["ambiguity_penalty"]
    if not grounding_verified:
        logit -= 0.90

    prob = 1.0 / (1.0 + math.exp(-logit))
    bounded_prob = round(max(0.18, min(0.93, prob)) * 100.0, 1)

    if bounded_prob < 52.0 or evidence_count == 0 or not grounding_verified:
        uncertainty = "High"
    elif bounded_prob < 72.0 or ambiguous:
        uncertainty = "Moderate"
    else:
        uncertainty = "Low"

    should_abstain = bounded_prob < 48.0 or (ambiguous and evidence_count == 0)

    return {
        "raw_score": round(max(0.0, min(100.0, raw_score)), 1),
        "calibrated_probability": bounded_prob,
        "uncertainty_level": uncertainty,
        "abstain": should_abstain,
        "grounding_status": "verified" if grounding_verified else "unverified",
    }


def compute_calibration_metrics(samples: list[dict[str, Any]], num_bins: int = 5) -> dict[str, Any]:
    """Compute Accuracy, Brier Score, Expected Calibration Error (ECE), and reliability bins."""
    if not samples:
        return {"accuracy": 0.0, "brier_score": 0.0, "ece": 0.0, "bins": []}

    correct_sum = 0
    brier_sum = 0.0
    bins = [{"bin": i, "count": 0, "acc_sum": 0.0, "conf_sum": 0.0} for i in range(num_bins)]

    for s in samples:
        y = 1.0 if s["correct"] else 0.0
        p = max(0.0, min(1.0, float(s["probability"])))
        correct_sum += y
        brier_sum += (p - y) ** 2
        idx = min(num_bins - 1, int(p * num_bins))
        bins[idx]["count"] += 1
        bins[idx]["acc_sum"] += y
        bins[idx]["conf_sum"] += p

    n = len(samples)
    ece = 0.0
    reliability_bins = []
    for b in bins:
        if b["count"] > 0:
            avg_acc = b["acc_sum"] / b["count"]
            avg_conf = b["conf_sum"] / b["count"]
            ece += (b["count"] / n) * abs(avg_acc - avg_conf)
            reliability_bins.append(
                {
                    "bin_range": f"{b['bin']/num_bins:.1f}-{(b['bin']+1)/num_bins:.1f}",
                    "count": b["count"],
                    "avg_confidence": round(avg_conf, 4),
                    "empirical_accuracy": round(avg_acc, 4),
                }
            )

    return {
        "accuracy": round(correct_sum / n, 4),
        "brier_score": round(brier_sum / n, 4),
        "ece": round(ece, 4),
        "bins": reliability_bins,
    }


def fit_temperature_scaling(raw_probs: list[float], labels: list[int]) -> float:
    """Fit scalar temperature T > 0 on a held-out validation split minimizing NLL."""
    if not raw_probs or len(raw_probs) != len(labels):
        return 1.0

    best_t = 1.0
    best_nll = float("inf")
    eps = 1e-6
    for t_step in range(5, 41):
        t = t_step * 0.1
        nll = 0.0
        for p_raw, y in zip(raw_probs, labels):
            p = max(eps, min(1.0 - eps, p_raw))
            logit = math.log(p / (1.0 - p)) / t
            p_cal = 1.0 / (1.0 + math.exp(-logit))
            p_cal = max(eps, min(1.0 - eps, p_cal))
            nll -= y * math.log(p_cal) + (1 - y) * math.log(1.0 - p_cal)
        if nll < best_nll:
            best_nll = nll
            best_t = t
    return round(best_t, 2)
