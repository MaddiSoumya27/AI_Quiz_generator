"""
AI Service Module
Handles communication with OpenRouter API for MCQ generation.
"""

import os
import json
import re
import httpx
from dotenv import load_dotenv

# Load .env from the backend directory explicitly
_env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env')
load_dotenv(_env_path, override=True)

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"
MODEL = "deepseek/deepseek-chat"

FALLBACK_MODELS = [
    "deepseek/deepseek-chat",
    "mistralai/mistral-7b-instruct",
    "openai/gpt-3.5-turbo",
]

BLOOM_LEVELS = {
    "Simple": ["Remember", "Understand"],
    "Medium": ["Understand", "Apply", "Analyze"],
    "Complex": ["Analyze", "Evaluate", "Create"],
}

# Supported languages for multi-language support
SUPPORTED_LANGUAGES = {
    "english": "English",
    "hindi": "Hindi",
    "telugu": "Telugu",
}


def build_prompt(extracted_text: str, num_questions: int, difficulty: str, topic_focus: str = None, language: str = "english") -> str:
    bloom = ", ".join(BLOOM_LEVELS.get(difficulty, ["Understand", "Apply"]))
    topic_instruction = f"\nFocus especially on this weak topic: {topic_focus}" if topic_focus else ""
    
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")
    lang_instruction = f"\nIMPORTANT: Generate ALL questions, options, and explanations in {lang_name} language only." if language != "english" else ""

    return f"""Generate {num_questions} multiple-choice questions from the following content.

Difficulty: {difficulty} (Bloom's Taxonomy levels: {bloom})
{topic_instruction}
{lang_instruction}

Rules:
- Each question must have exactly 4 options (A, B, C, D)
- Only one correct answer
- Provide explanations: why correct is correct, why each incorrect option is wrong
- Avoid duplicate or trivial questions
- Cover different slides/topics
- Include the slide number reference (e.g. "Slide 3") the question is based on
- Include the Bloom's taxonomy level for each question
- Use semantic understanding: group related content from the same slide together to create context-aware questions

Content:
{extracted_text}

Return ONLY valid JSON array. No markdown, no code fences, no additional text.

Expected format:
[
  {{
    "question": "string",
    "options": ["option1", "option2", "option3", "option4"],
    "correct_answer": "string",
    "slide_ref": "Slide N",
    "bloom_level": "Remember|Understand|Apply|Analyze|Evaluate|Create",
    "explanation": {{
      "correct": "string",
      "incorrect": ["string", "string", "string"]
    }}
  }}
]"""


def build_summary_prompt(extracted_text: str, language: str = "english") -> str:
    """Build prompt for generating summary/notes from PPT content."""
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")
    lang_instruction = f"\nIMPORTANT: Generate the summary in {lang_name} language only." if language != "english" else ""

    return f"""Generate comprehensive study notes and a summary from the following presentation content.

{lang_instruction}

Structure the output as:
1. **Overview**: 2-3 sentence summary of the entire presentation
2. **Key Topics**: Bullet points of main topics covered
3. **Important Concepts**: Detailed explanation of key concepts with examples
4. **Key Takeaways**: 3-5 most important points to remember

Content:
{extracted_text}

Return ONLY valid JSON. No markdown, no code fences, no additional text.

Expected format:
{{
  "overview": "string",
  "key_topics": ["string", "string", ...],
  "important_concepts": [
    {{
      "topic": "string",
      "explanation": "string",
      "example": "string"
    }}
  ],
  "key_takeaways": ["string", "string", "string", ...]
}}"""


def build_weak_topics_summary_prompt(wrong_questions: list, extracted_text: str, language: str = "english") -> str:
    """Build prompt for generating weak-topic summary after quiz."""
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")
    lang_instruction = f"\nIMPORTANT: Generate the summary in {lang_name} language only." if language != "english" else ""
    
    wrong_topics_text = "\n".join([f"- {q.get('question', '')} (Slide: {q.get('slide_ref', 'unknown')})" for q in wrong_questions])

    return f"""The user answered the following questions incorrectly. Generate a focused study summary to help them understand these topics better.

{lang_instruction}

Questions they got wrong:
{wrong_topics_text}

Content for reference:
{extracted_text}

For each topic, provide:
1. A clear explanation of the concept
2. Why the correct answer was right
3. Tips to remember it

Return ONLY valid JSON. No markdown, no code fences, no additional text.

Expected format:
{{
  "weak_areas": [
    {{
      "topic": "string",
      "explanation": "string",
      "why_confusing": "string",
      "tip_to_remember": "string"
    }}
  ],
  "overall_advice": "string"
}}"""


def parse_ai_response(response_text: str) -> list:
    json_match = re.search(r'```(?:json)?\s*([\s\S]*?)```', response_text)
    if json_match:
        response_text = json_match.group(1).strip()

    response_text = response_text.strip()

    try:
        data = json.loads(response_text)
        if isinstance(data, list):
            return data
        for key in ("questions", "mcqs", "quiz"):
            if key in data and isinstance(data[key], list):
                return data[key]
        for value in data.values():
            if isinstance(value, list):
                return value
        return [data]
    except json.JSONDecodeError:
        array_match = re.search(r'\[\s*\{.*\}\s*\]', response_text, re.DOTALL)
        if array_match:
            try:
                return json.loads(array_match.group())
            except json.JSONDecodeError:
                pass
        raise ValueError("Failed to parse AI response as JSON")


def parse_json_response(response_text: str) -> dict:
    """Parse a JSON object response (not array)."""
    json_match = re.search(r'```(?:json)?\s*([\s\S]*?)```', response_text)
    if json_match:
        response_text = json_match.group(1).strip()

    response_text = response_text.strip()

    try:
        return json.loads(response_text)
    except json.JSONDecodeError:
        obj_match = re.search(r'\{[\s\S]*\}', response_text)
        if obj_match:
            try:
                return json.loads(obj_match.group())
            except json.JSONDecodeError:
                pass
        raise ValueError("Failed to parse AI response as JSON")


def validate_questions(questions: list) -> list:
    validated = []
    for q in questions:
        if not isinstance(q, dict):
            continue
        if not all(k in q for k in ("question", "options", "correct_answer")):
            continue
        options = q.get("options", [])
        if not isinstance(options, list) or len(options) != 4:
            continue
        if q["correct_answer"] not in options:
            continue

        explanation = q.get("explanation", {})
        if not isinstance(explanation, dict):
            explanation = {"correct": "", "incorrect": ["", "", ""]}
        explanation.setdefault("correct", "")
        if not isinstance(explanation.get("incorrect"), list):
            explanation["incorrect"] = ["", "", ""]
        while len(explanation["incorrect"]) < 3:
            explanation["incorrect"].append("")

        validated.append({
            "question": q["question"],
            "options": options,
            "correct_answer": q["correct_answer"],
            "slide_ref": q.get("slide_ref", ""),
            "bloom_level": q.get("bloom_level", "Understand"),
            "explanation": explanation
        })

    return validated


async def _call_api(prompt: str) -> list:
    if not OPENROUTER_API_KEY:
        raise ValueError(
            "OPENROUTER_API_KEY not set. Add it to backend/.env"
        )

    last_error = None
    for model in [MODEL] + FALLBACK_MODELS:
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    OPENROUTER_API_URL,
                    headers={
                        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                        "Content-Type": "application/json",
                        "HTTP-Referer": "http://localhost:8000",
                        "X-Title": "AI Quiz Generator",
                    },
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": "You are a quiz generator. Always respond with valid JSON only."},
                            {"role": "user", "content": prompt}
                        ],
                        "temperature": 0.7,
                        "max_tokens": 4000,
                    },
                )
                if response.status_code == 401:
                    raise ValueError("Invalid API key.")
                if response.status_code == 429:
                    raise ValueError("Rate limit exceeded. Please try again later.")
                if response.status_code != 200:
                    last_error = f"API status {response.status_code}: {response.text}"
                    continue

                ai_response = response.json()["choices"][0]["message"]["content"]
                questions = parse_ai_response(ai_response)
                validated = validate_questions(questions)
                if not validated:
                    last_error = "AI returned no valid questions"
                    continue
                return validated

        except httpx.TimeoutException:
            last_error = f"Timeout for model {model}"
            continue
        except Exception as e:
            last_error = str(e)
            continue

    raise ValueError(f"Failed to generate questions: {last_error}")


async def _call_api_json(prompt: str) -> dict:
    """Call API and expect a JSON object response (not array)."""
    if not OPENROUTER_API_KEY:
        raise ValueError(
            "OPENROUTER_API_KEY not set. Add it to backend/.env"
        )

    last_error = None
    for model in [MODEL] + FALLBACK_MODELS:
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    OPENROUTER_API_URL,
                    headers={
                        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                        "Content-Type": "application/json",
                        "HTTP-Referer": "http://localhost:8000",
                        "X-Title": "AI Quiz Generator",
                    },
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": "You are a helpful assistant. Always respond with valid JSON only."},
                            {"role": "user", "content": prompt}
                        ],
                        "temperature": 0.5,
                        "max_tokens": 3000,
                    },
                )
                if response.status_code == 401:
                    raise ValueError("Invalid API key.")
                if response.status_code == 429:
                    raise ValueError("Rate limit exceeded. Please try again later.")
                if response.status_code != 200:
                    last_error = f"API status {response.status_code}: {response.text}"
                    continue

                ai_response = response.json()["choices"][0]["message"]["content"]
                data = parse_json_response(ai_response)
                return data

        except httpx.TimeoutException:
            last_error = f"Timeout for model {model}"
            continue
        except Exception as e:
            last_error = str(e)
            continue

    raise ValueError(f"Failed to generate response: {last_error}")


async def generate_mcqs(
    extracted_text: str,
    num_questions: int = 10,
    difficulty: str = "Medium",
    topic_focus: str = None,
    language: str = "english"
) -> list:
    if num_questions < 5 or num_questions > 30:
        raise ValueError("Number of questions must be between 5 and 30.")
    if difficulty not in ["Simple", "Medium", "Complex"]:
        raise ValueError("Difficulty must be one of: Simple, Medium, Complex")
    if language not in SUPPORTED_LANGUAGES:
        raise ValueError(f"Language must be one of: {', '.join(SUPPORTED_LANGUAGES.keys())}")

    prompt = build_prompt(extracted_text, num_questions, difficulty, topic_focus, language)
    validated = await _call_api(prompt)
    return validated[:num_questions]


async def generate_retry_questions(
    extracted_text: str,
    wrong_questions: list,
    difficulty: str = "Simple",
    language: str = "english"
) -> list:
    """Generate similar questions for incorrectly answered ones."""
    topics = []
    for q in wrong_questions:
        topics.append(f"- {q.get('question', '')} (Slide ref: {q.get('slide_ref', 'unknown')})")

    topic_text = "\n".join(topics)
    num = max(len(wrong_questions), 5)
    
    lang_name = SUPPORTED_LANGUAGES.get(language, "English")
    lang_instruction = f"\nIMPORTANT: Generate ALL questions, options, and explanations in {lang_name} language only." if language != "english" else ""

    prompt = f"""Generate {num} new multiple-choice questions similar to the following incorrectly answered questions.
Use {difficulty} difficulty (easier/simpler approach to help the learner understand).
{lang_instruction}

Original questions to create similar ones for:
{topic_text}

Content:
{extracted_text}

Return ONLY valid JSON array. Same format:
[
  {{
    "question": "string",
    "options": ["option1", "option2", "option3", "option4"],
    "correct_answer": "string",
    "slide_ref": "Slide N",
    "bloom_level": "string",
    "explanation": {{
      "correct": "string",
      "incorrect": ["string", "string", "string"]
    }}
  }}
]"""

    validated = await _call_api(prompt)
    return validated[:num]


async def generate_summary(extracted_text: str, language: str = "english") -> dict:
    """Generate study notes/summary from PPT content."""
    prompt = build_summary_prompt(extracted_text, language)
    return await _call_api_json(prompt)


async def generate_weak_topics_summary(wrong_questions: list, extracted_text: str, language: str = "english") -> dict:
    """Generate focused summary for weak topics after quiz."""
    prompt = build_weak_topics_summary_prompt(wrong_questions, extracted_text, language)
    return await _call_api_json(prompt)