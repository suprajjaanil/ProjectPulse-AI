import os
import shutil
import tempfile
import subprocess

from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from faster_whisper import WhisperModel


app = FastAPI(title="ProjectPulse Transcription Service")

# Allow the React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "FRONTEND_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# FFmpeg installation path
FFMPEG_PATH = os.getenv("FFMPEG_PATH") or shutil.which("ffmpeg") or "ffmpeg"

# Load Whisper
model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)


@app.get("/")
def home():
    return {
        "message": "ProjectPulse transcription service is running"
    }


def transcribe_audio(audio_path):
    segments, info = model.transcribe(
        audio_path,
        beam_size=5
    )

    transcript = " ".join(
        segment.text.strip() for segment in segments
    )

    return transcript, info.language


# AUDIO TRANSCRIPTION
@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):

    temp_path = None

    try:
        suffix = os.path.splitext(file.filename or "")[1] or ".audio"

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp:
            temp.write(await file.read())
            temp_path = temp.name

        transcript, language = transcribe_audio(temp_path)

        return {
            "transcript": transcript,
            "language": language
        }

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"error": str(e)}
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


# VIDEO TRANSCRIPTION
@app.post("/transcribe-video")
async def transcribe_video(file: UploadFile = File(...)):

    video_path = None
    audio_path = None

    try:
        # Save uploaded video temporarily
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=os.path.splitext(file.filename or "")[1] or ".mp4"
        ) as temp_video:
            temp_video.write(await file.read())
            video_path = temp_video.name

        # Create a temporary WAV audio file
        audio_path = tempfile.mktemp(suffix=".wav")

        # Extract audio from video using FFmpeg
        command = [
            FFMPEG_PATH,
            "-y",
            "-i", video_path,
            "-vn",
            "-acodec", "pcm_s16le",
            "-ar", "16000",
            "-ac", "1",
            audio_path
        ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True
        )

        if result.returncode != 0:
            raise Exception(
                "FFmpeg audio extraction failed: "
                + result.stderr[-1500:]
            )

        # Send extracted audio to Whisper
        transcript, language = transcribe_audio(audio_path)

        return {
            "transcript": transcript,
            "language": language
        }

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"error": str(e)}
        )

    finally:
        for path in [video_path, audio_path]:
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                except Exception:
                    pass