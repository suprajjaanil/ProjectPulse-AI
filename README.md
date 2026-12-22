# ProjectPulse AI

An AI-powered meeting intelligence system that converts meeting recordings and transcripts into structured project updates.

## Overview

ProjectPulse AI helps teams turn meeting discussions into useful project information. Users can upload audio or video recordings, generate transcripts, and analyze the discussion using a locally running AI model.

The system produces structured meeting reports containing:
- Meeting summary
- Key discussion points
- Decisions
- Action items
- Deadlines
- Project progress
- Risks and next steps

It also maintains a Knowledge Repository containing important information extracted from meeting transcripts. Users can search this saved knowledge using natural-language questions.

## Key Features

- **Audio and video transcription:** Converts meeting recordings into text.
- **AI meeting analysis:** Generates structured reports from transcripts.
- **Knowledge Repository:** Stores important decisions, solutions, technologies, problems, and lessons extracted from meetings.
- **AI Knowledge Search:** Allows users to ask questions about information saved in the repository.
- **Project management dashboard:** Create project workspaces and access meetings, AI updates, tasks, and saved knowledge.
- **Local AI processing:** Uses Ollama with the Llama 3.2 model instead of relying on a hosted AI API.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Java, Spring Boot |
| Database | PostgreSQL |
| AI model | Ollama, Llama 3.2 |
| AI integration | LangChain4j |
| Transcription | Python, FastAPI, Faster-Whisper |
| Video processing | FFmpeg |

## Project Structure

```text
ProjectPulse AI/
│
├── backend/
│   └── Spring Boot application
│
├── frontend/
│   └── React + Vite application
│
├── transcription_service/
│   └── Python transcription service
│
└── README.md
```

## Prerequisites

Install the following before running the application:

- Java JDK 21 or compatible version
- Node.js and npm
- Python
- PostgreSQL
- Ollama
- FFmpeg

The Ollama model used by the application is `llama3.2`.

## Running the Project

Start the required services in separate terminals.

### 1. Start PostgreSQL

Ensure that the PostgreSQL service is running and that the `projectpulse_db` database is available.

### 2. Start Ollama

```powershell
ollama serve
```

Ensure the model is available:

```powershell
ollama list
```

If required, download it:

```powershell
ollama pull llama3.2
```

### 3. Start the Spring Boot Backend

Open a VS Code terminal (PowerShell):

```powershell
cd backend
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD=Read-Host "Enter your PostgreSQL password"
.\mvnw.cmd spring-boot:run
```

Use your actual PostgreSQL username if it is not `postgres`. Keep this terminal open. The first Maven run may take a few minutes to download dependencies.

Backend address: `http://localhost:8080`

### 4. Start the Transcription Service

Open a second VS Code terminal:

```powershell
cd transcription_service
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Keep this terminal open. The first Faster-Whisper run may download its model. FFmpeg must also be installed and available on PATH for video transcription.

Transcription service address: `http://127.0.0.1:8000`

### 5. Configure and Start the Frontend

Open a third VS Code terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm.cmd run dev
```

If `.env` already exists, do not overwrite it; check that it contains the three local URLs from `.env.example`.

Open `http://localhost:5173` in Chrome. Keep all three terminals running while presenting.

Open the application in your browser:

`http://localhost:5173`

## Application Workflow

1. Open the ProjectPulse AI dashboard.
2. Upload an audio or video meeting recording.
3. Generate the meeting transcript.
4. Analyze the transcript using the AI service.
5. View the structured meeting report.
6. Save and access extracted information in the Knowledge Repository.
7. Ask questions using AI Knowledge Search.

## Knowledge Repository

The Knowledge Repository stores information extracted from meeting transcripts under categories such as:

- Problems
- Solutions
- Decisions
- Technologies
- Lessons

This makes important meeting information easier to retrieve and reuse.

## Future Enhancements

- Improved task tracking and assignment.
- More detailed project progress monitoring.
- Enhanced search and filtering.
- Support for additional transcription languages.
- Improved report export and sharing.

## Project Goal

The goal of ProjectPulse AI is to reduce the effort required to convert meeting discussions into clear, organized, and accessible project information.