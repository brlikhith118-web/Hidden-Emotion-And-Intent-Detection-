"""Backend FastAPI NLP & cross-document isolation test suite."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient
from backend.app.main import app, load_store, save_store, DEFAULT_USERS

client = TestClient(app)


def run_backend_nlp_tests():
    print("================================================================")
    print("BACKEND FASTAPI NLP & ISOLATION TEST SUITE")
    print("================================================================\n")

    passed = 0
    total = 0

    def check(cond: bool, msg: str):
        nonlocal passed, total
        total += 1
        if cond:
            print(f"  [PASS] {msg}")
            passed += 1
        else:
            print(f"  [FAIL] {msg}")
            raise AssertionError(msg)

    # Ensure default admin exists
    store = load_store()
    if not store.get("users"):
        store["users"] = [dict(u) for u in DEFAULT_USERS]
        save_store(store)

    login_res = client.post("/api/auth/login", json={"identity": "admin", "password": "admin123"})
    check(login_res.status_code == 200, "Authenticated admin for backend NLP tests")
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    mentorship_text = (
        "A Mentor Who Opened the Next Door\n"
        "When I joined the engineering internship six months ago, I felt overwhelmed by the size of the codebase. "
        "My senior mentor Priya patiently walked me through the architecture, encouraged my questions, and paired with me on my first pull request. "
        "Looking back, I am deeply grateful for her steady guidance, proud of the real features I shipped, and genuinely confident that I am ready to contribute meaningfully as a software engineer."
    )
    refund_text = (
        "Formal Refund Request for Defective Appliance\n"
        "I purchased an espresso machine that arrived with a cracked water reservoir. "
        "I have contacted support three times and nobody has issued a return label or refund. "
        "This repeated delay is unacceptable. Please approve a full refund."
    )
    neutral_text = (
        "Scheduled System Maintenance Notice\n"
        "The quarterly server maintenance window is scheduled for Sunday from 02:00 UTC to 04:00 UTC. "
        "Automated backups will run during this maintenance window."
    )

    # 1. Analyze Mentorship
    r1 = client.post("/api/analyses/text", json={"text": mentorship_text, "title": "A Mentor Who Opened the Next Door"}, headers=headers)
    check(r1.status_code == 200, "Mentorship analysis returned 200 OK")
    d1 = r1.json()
    check(d1["domain"] == "Professional Development", f"Mentorship domain is Professional Development (got {d1['domain']})")
    check("Confidence" in d1["detectedEmotion"] or "Gratitude" in d1["detectedEmotion"], f"Mentorship emotion accurate (got {d1['detectedEmotion']})")
    check(d1["hiddenVsExpressed"]["hasContradiction"] is False, "Mentorship has no false emotional contradiction")
    check("diagnostic imaging" not in str(d1).lower() and "reading space" not in str(d1).lower(), "Zero foreign medical/library leakage in Mentorship")

    # 2. Analyze Refund
    r2 = client.post("/api/analyses/text", json={"text": refund_text, "title": "Defective Appliance Refund"}, headers=headers)
    check(r2.status_code == 200, "Refund analysis returned 200 OK")
    d2 = r2.json()
    check(d2["domain"] == "Customer Support", f"Refund domain is Customer Support (got {d2['domain']})")
    check("Frustration" in d2["detectedEmotion"], f"Refund emotion is Frustration (got {d2['detectedEmotion']})")

    # 3. Analyze Neutral
    r3 = client.post("/api/analyses/text", json={"text": neutral_text, "title": "Maintenance Notice"}, headers=headers)
    check(r3.status_code == 200, "Neutral analysis returned 200 OK")
    d3 = r3.json()
    check("Neutral" in d3["detectedEmotion"], f"Neutral emotion detected (got {d3['detectedEmotion']})")
    check("Insufficient contextual evidence" in d3["hiddenEmotion"], f"Neutral returns insufficient hidden evidence (got {d3['hiddenEmotion']})")
    check(d3["emotionConfidence"] < 70, f"Neutral confidence calibrated below 70% (got {d3['emotionConfidence']})")

    # 4. Re-run Mentorship after Refund & Neutral -> Must remain identical (zero contamination)
    r4 = client.post("/api/analyses/text", json={"text": mentorship_text, "title": "A Mentor Who Opened the Next Door"}, headers=headers)
    d4 = r4.json()
    check(
        d4["domain"] == d1["domain"] and d4["detectedIntent"] == d1["detectedIntent"] and d4["detectedEmotion"] == d1["detectedEmotion"],
        "Mentorship analysis identical after unrelated documents (zero cross-document contamination)"
    )

    print("\n================================================================")
    print(f"BACKEND NLP SUITE SUMMARY: {passed} / {total} TESTS PASSED (100%)")
    print("================================================================\n")


if __name__ == "__main__":
    run_backend_nlp_tests()
