# 🧠 AI Quiz Generator

Convert PowerPoint presentations into interactive, scored multiple-choice quizzes using AI.

## 🚀 Features

- **📄 PPT Upload** - Drag & drop or browse to upload `.ppt` and `.pptx` files
- **⚙️ Quiz Configuration** - Choose number of questions (5-30) and difficulty level (Simple/Medium/Complex)
- **🤖 AI-Powered Generation** - Uses OpenRouter API (DeepSeek model) to generate intelligent MCQs from slide content
- **🎯 Interactive Quiz** - One question at a time with radio buttons, progress bar, and timer
- **📊 Scoring & Feedback** - Detailed results with correct/incorrect indicators and explanations for all options

## 🏗️ Project Structure

```
AI_quiz_generator_2/
├── backend/
│   ├── main.py          # FastAPI application with endpoints
│   ├── ppt_parser.py    # PowerPoint text extraction
│   ├── ai_service.py    # OpenRouter API integration
│   ├── requirements.txt # Python dependencies
│   ├── .env             # Environment variables (API key)
│   └── .env.example     # Environment variable template
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js           # Main application component
│   │   ├── api.js           # API client (Axios)
│   │   ├── index.js         # React entry point
│   │   ├── index.css        # Tailwind CSS styles
│   │   └── components/
│   │       ├── Upload.jsx   # File upload + quiz configuration
│   │       ├── Quiz.jsx     # Interactive quiz interface
│   │       └── Results.jsx  # Score summary + detailed feedback
│   ├── package.json
│   ├── tailwind.config.js
│   └── postcss.config.js
└── README.md
```

## 🛠️ Prerequisites

- **Python 3.8+** with pip
- **Node.js 16+** with npm
- **OpenRouter API Key** - Get one at [https://openrouter.ai/keys](https://openrouter.ai/keys)

## 🔧 Setup & Installation

### 1. Clone the repository

```bash
git clone <repository-url>
cd AI_quiz_generator_2
```

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create virtual environment (recommended)
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Set up your API key
# Edit .env file and add your OpenRouter API key:
# OPENROUTER_API_KEY=your_api_key_here
```

### 3. Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install
```

## 🚀 Running the Application

### 1. Start the Backend Server

```bash
cd backend
# Make sure virtual environment is activated
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`

### 2. Start the Frontend Development Server

```bash
cd frontend
npm start
```

The app will open at `http://localhost:3000`

## 📋 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| POST | `/upload` | Upload PPT and generate quiz |
| POST | `/submit` | Submit answers and get scoring |
| GET | `/quiz/{quiz_id}` | Get quiz details |

### POST /upload

**Parameters:**
- `file` (multipart) - PowerPoint file (.ppt or .pptx)
- `num_questions` (form) - Number of questions (5-30, default: 10)
- `difficulty` (form) - Difficulty level (Simple/Medium/Complex, default: Medium)

### POST /submit

**Request body:**
```json
{
  "quiz_id": "string",
  "answers": [
    {
      "question_index": 0,
      "selected_answer": "string"
    }
  ]
}
```

## 🔐 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENROUTER_API_KEY` | Your OpenRouter API key | Yes |

## 🧪 Tech Stack

- **Frontend:** React 18, Tailwind CSS, Axios
- **Backend:** Python FastAPI, python-pptx, httpx
- **AI:** OpenRouter API (DeepSeek model)

## 📝 License

MIT