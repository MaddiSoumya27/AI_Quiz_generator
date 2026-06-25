"""
FastAPI Backend for AI Quiz Generator
"""

import os
import uuid
from collections import defaultdict
from datetime import datetime
from typing import Optional, List

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ppt_parser import extract_slides_with_metadata
from ai_service import generate_mcqs, generate_retry_questions, generate_summary, generate_weak_topics_summary, SUPPORTED_LANGUAGES

app = FastAPI(title="AI Quiz Generator API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

quiz_store: dict = {}
leaderboard_store: list = []


# ---------- Models ----------

class AnswerItem(BaseModel):
    question_index: int
    selected_answer: str
    time_spent: Optional[int] = 0  # seconds spent on this question


class AnswerSubmission(BaseModel):
    quiz_id: str
    answers: List[AnswerItem]
    player_name: Optional[str] = "Anonymous"


class RetryRequest(BaseModel):
    quiz_id: str


class SummaryRequest(BaseModel):
    quiz_id: str


class WeakTopicsSummaryRequest(BaseModel):
    quiz_id: str
    wrong_questions: List[dict]


# ---------- Helpers ----------

def next_difficulty(current: str, correct: bool) -> str:
    order = ["Simple", "Medium", "Complex"]
    idx = order.index(current) if current in order else 1
    if correct:
        return order[min(idx + 1, 2)]
    return order[max(idx - 1, 0)]


def compute_analytics(questions: list, results: list) -> dict:
    topic_stats = defaultdict(lambda: {"correct": 0, "total": 0})
    bloom_stats = defaultdict(lambda: {"correct": 0, "total": 0})
    total_time = 0
    times = []

    for r in results:
        idx = r["question_index"]
        q = questions[idx] if idx < len(questions) else {}
        slide = q.get("slide_ref", "Unknown")
        bloom = q.get("bloom_level", "Unknown")
        t = r.get("time_spent", 0)

        topic_stats[slide]["total"] += 1
        bloom_stats[bloom]["total"] += 1
        if r["is_correct"]:
            topic_stats[slide]["correct"] += 1
            bloom_stats[bloom]["correct"] += 1
        total_time += t
        times.append(t)

    avg_time = round(total_time / len(times), 1) if times else 0

    weak_topics = [
        slide for slide, s in topic_stats.items()
        if s["total"] > 0 and (s["correct"] / s["total"]) < 0.5
    ]

    return {
        "topic_breakdown": {
            slide: {
                "correct": s["correct"],
                "total": s["total"],
                "accuracy": round(s["correct"] / s["total"] * 100, 1) if s["total"] else 0
            }
            for slide, s in topic_stats.items()
        },
        "bloom_breakdown": {
            bloom: {
                "correct": s["correct"],
                "total": s["total"],
                "accuracy": round(s["correct"] / s["total"] * 100, 1) if s["total"] else 0
            }
            for bloom, s in bloom_stats.items()
        },
        "avg_time_per_question": avg_time,
        "total_time": total_time,
        "weak_topics": weak_topics,
    }


def compute_points(score_pct: float, correct: int, total_time: int) -> dict:
    """Calculate gamification points based on performance."""
    base_points = correct * 10
    accuracy_bonus = int(score_pct * 0.5)
    time_bonus = max(0, 100 - total_time // 10) if total_time > 0 else 100
    total_points = base_points + accuracy_bonus + time_bonus

    badges = []
    if score_pct >= 90:
        badges.append("🏆 Quiz Master")
    if score_pct >= 80:
        badges.append("🌟 Star Performer")
    if score_pct >= 60:
        badges.append("💪 Knowledge Seeker")
    if total_time < 30:
        badges.append("⚡ Speed Demon")
    if correct >= 8:
        badges.append("🎯 Sharpshooter")

    return {
        "base_points": base_points,
        "accuracy_bonus": accuracy_bonus,
        "time_bonus": time_bonus,
        "total_points": total_points,
        "badges": badges,
    }


# ---------- Endpoints ----------

@app.get("/")
async def root():
    return {"status": "ok", "message": "AI Quiz Generator API v2 is running"}


@app.post("/upload")
async def upload_ppt(
    file: UploadFile = File(...),
    num_questions: int = Form(10),
    difficulty: str = Form("Medium"),
    language: str = Form("english")
):
    if not (5 <= num_questions <= 30):
        raise HTTPException(status_code=400, detail="Number of questions must be between 5 and 30.")
    if difficulty not in ["Simple", "Medium", "Complex"]:
        raise HTTPException(status_code=400, detail="Difficulty must be Simple, Medium, or Complex.")
    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail=f"Language must be one of: {', '.join(SUPPORTED_LANGUAGES.keys())}")

    try:
        slide_data = await extract_slides_with_metadata(file)
        questions = await generate_mcqs(
            extracted_text=slide_data["full_text"],
            num_questions=num_questions,
            difficulty=difficulty,
            language=language
        )
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")

    if not questions:
        raise HTTPException(status_code=500, detail="Failed to generate questions.")

    quiz_id = str(uuid.uuid4())[:8]
    quiz_store[quiz_id] = {
        "id": quiz_id,
        "title": file.filename or "Untitled",
        "questions": questions,
        "difficulty": difficulty,
        "slide_count": slide_data["slide_count"],
        "extracted_text": slide_data["full_text"],
        "slides": slide_data["slides"],
        "time_limit": num_questions * 60,
        "language": language,
        "created_at": datetime.now().isoformat()
    }

    client_questions = [
        {
            "question": q["question"],
            "options": q["options"],
            "slide_ref": q.get("slide_ref", ""),
            "bloom_level": q.get("bloom_level", ""),
            "question_index": i
        }
        for i, q in enumerate(questions)
    ]

    return {
        "quiz_id": quiz_id,
        "title": file.filename or "Untitled",
        "questions": client_questions,
        "num_questions": len(questions),
        "difficulty": difficulty,
        "slide_count": slide_data["slide_count"],
        "time_limit": num_questions * 60,
        "language": language,
    }


@app.post("/submit")
async def submit_answers(submission: AnswerSubmission):
    quiz_id = submission.quiz_id
    if quiz_id not in quiz_store:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    quiz_data = quiz_store[quiz_id]
    questions = quiz_data["questions"]
    total_count = len(questions)
    correct_count = 0
    results = []

    # Build answer map
    answer_map = {a.question_index: a for a in submission.answers}

    for i, q in enumerate(questions):
        a = answer_map.get(i)
        selected = a.selected_answer if a else ""
        time_spent = a.time_spent if a else 0
        is_correct = selected == q["correct_answer"]
        if is_correct:
            correct_count += 1

        option_explanations = []
        for j, opt in enumerate(q["options"]):
            if opt == q["correct_answer"]:
                option_explanations.append(q["explanation"]["correct"])
            elif j < len(q["explanation"]["incorrect"]):
                option_explanations.append(q["explanation"]["incorrect"][j])
            else:
                option_explanations.append("")

        results.append({
            "question_index": i,
            "question": q["question"],
            "options": q["options"],
            "selected_answer": selected,
            "correct_answer": q["correct_answer"],
            "is_correct": is_correct,
            "slide_ref": q.get("slide_ref", ""),
            "bloom_level": q.get("bloom_level", ""),
            "time_spent": time_spent,
            "option_explanations": option_explanations,
        })

    score_pct = round(correct_count / total_count * 100, 1) if total_count else 0
    analytics = compute_analytics(questions, results)

    # Determine adaptive next difficulty
    adaptive_difficulty = next_difficulty(quiz_data["difficulty"], score_pct >= 60)

    # Identify wrong questions for retry
    wrong_questions = [
        {"question": q["question"], "slide_ref": q.get("slide_ref", ""), "correct_answer": q["correct_answer"]}
        for r, q in zip(results, questions)
        if not r["is_correct"]
    ]

    # Gamification: calculate points
    total_time_spent = sum(a.time_spent or 0 for a in submission.answers)
    points = compute_points(score_pct, correct_count, total_time_spent)

    # Update leaderboard
    player_name = submission.player_name or "Anonymous"
    leaderboard_store.append({
        "player_name": player_name,
        "quiz_title": quiz_data.get("title", "Untitled"),
        "score": score_pct,
        "correct": correct_count,
        "total": total_count,
        "points": points["total_points"],
        "badges": points["badges"],
        "timestamp": datetime.now().isoformat()
    })

    # Generate shareable link
    share_link = f"{quiz_id}?score={score_pct}&correct={correct_count}&total={total_count}"

    return {
        "quiz_id": quiz_id,
        "score": {
            "correct": correct_count,
            "incorrect": total_count - correct_count,
            "total": total_count,
            "percentage": score_pct,
        },
        "results": results,
        "analytics": analytics,
        "adaptive_difficulty": adaptive_difficulty,
        "can_retry": len(wrong_questions) > 0,
        "wrong_count": len(wrong_questions),
        "wrong_questions": wrong_questions,
        "points": points,
        "share_link": share_link,
        "player_name": player_name,
    }


@app.post("/retry")
async def retry_wrong_questions(request: RetryRequest):
    """Generate new similar questions for wrong answers from last attempt."""
    quiz_id = request.quiz_id
    if quiz_id not in quiz_store:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    quiz_data = quiz_store[quiz_id]
    # Use simpler difficulty for retry
    retry_difficulty = "Simple" if quiz_data["difficulty"] != "Simple" else "Simple"

    # Re-use extracted text
    extracted_text = quiz_data.get("extracted_text", "")
    if not extracted_text:
        raise HTTPException(status_code=400, detail="No content available for retry.")

    try:
        questions = await generate_retry_questions(
            extracted_text=extracted_text,
            wrong_questions=[],
            difficulty=retry_difficulty,
            language=quiz_data.get("language", "english")
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    retry_id = str(uuid.uuid4())[:8]
    quiz_store[retry_id] = {
        "id": retry_id,
        "title": f"Retry - {quiz_data['title']}",
        "questions": questions,
        "difficulty": retry_difficulty,
        "slide_count": quiz_data.get("slide_count", 0),
        "extracted_text": extracted_text,
        "slides": quiz_data.get("slides", []),
        "time_limit": len(questions) * 60,
        "language": quiz_data.get("language", "english"),
        "created_at": datetime.now().isoformat()
    }

    client_questions = [
        {
            "question": q["question"],
            "options": q["options"],
            "slide_ref": q.get("slide_ref", ""),
            "bloom_level": q.get("bloom_level", ""),
            "question_index": i
        }
        for i, q in enumerate(questions)
    ]

    return {
        "quiz_id": retry_id,
        "title": f"Retry - {quiz_data['title']}",
        "questions": client_questions,
        "num_questions": len(questions),
        "difficulty": retry_difficulty,
        "slide_count": quiz_data.get("slide_count", 0),
        "time_limit": len(questions) * 60,
        "language": quiz_data.get("language", "english"),
    }


@app.post("/summary")
async def generate_ppt_summary(request: SummaryRequest):
    """Generate study notes/summary from the PPT content."""
    quiz_id = request.quiz_id
    if quiz_id not in quiz_store:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    quiz_data = quiz_store[quiz_id]
    extracted_text = quiz_data.get("extracted_text", "")
    if not extracted_text:
        raise HTTPException(status_code=400, detail="No content available for summary.")

    try:
        summary = await generate_summary(
            extracted_text=extracted_text,
            language=quiz_data.get("language", "english")
        )
        return {"quiz_id": quiz_id, "summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/weak-topics-summary")
async def generate_weak_topics_summary_endpoint(request: WeakTopicsSummaryRequest):
    """Generate focused summary for weak topics after quiz."""
    quiz_id = request.quiz_id
    if quiz_id not in quiz_store:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    quiz_data = quiz_store[quiz_id]
    extracted_text = quiz_data.get("extracted_text", "")
    if not extracted_text:
        raise HTTPException(status_code=400, detail="No content available for summary.")

    try:
        summary = await generate_weak_topics_summary(
            wrong_questions=request.wrong_questions,
            extracted_text=extracted_text,
            language=quiz_data.get("language", "english")
        )
        return {"quiz_id": quiz_id, "weak_summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/leaderboard")
async def get_leaderboard(limit: int = Query(10, ge=1, le=100)):
    """Get the top players on the leaderboard."""
    sorted_board = sorted(leaderboard_store, key=lambda x: x["points"], reverse=True)
    top = sorted_board[:limit]
    return {
        "leaderboard": [
            {
                "rank": i + 1,
                **entry
            }
            for i, entry in enumerate(top)
        ],
        "total_entries": len(leaderboard_store),
    }


@app.get("/quiz/{quiz_id}")
async def get_quiz(quiz_id: str):
    if quiz_id not in quiz_store:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    quiz_data = quiz_store[quiz_id]
    questions = quiz_data["questions"]

    return {
        "quiz_id": quiz_id,
        "questions": [
            {
                "question": q["question"],
                "options": q["options"],
                "slide_ref": q.get("slide_ref", ""),
                "bloom_level": q.get("bloom_level", ""),
                "question_index": i
            }
            for i, q in enumerate(questions)
        ],
        "num_questions": len(questions),
        "difficulty": quiz_data["difficulty"],
        "time_limit": quiz_data["time_limit"],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)