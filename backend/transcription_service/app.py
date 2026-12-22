from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel
import tempfile
import os
import subprocess

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = WhisperModel("base", device="cpu", compute_type="int8")

FFMPEG = r"C:\Users\JV\Downloads\ffmpeg-9.1-essentials_build\ffmpeg-9.1-essentials_build\bin\ffmpeg.exe"


@app.get("/")
def home():
    return {"message": "ProjectPulse transcription service is running"}


@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    suffix = os.path.splitext(file.filename or "audio.wav")[1]

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
        temp.write(await file.read())
        temp_path = temp.name

    try:
        segments, info = model.transcribe(temp_path)
        transcript = " ".join(segment.text.strip() for segment in segments)

        return {"transcript": transcript, "language": info.language}

    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


@app.post("/transcribe-video")
async def transcribe_video(file: UploadFile = File(...)):
    video_path = None
    audio_path = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as video:
            video.write(await file.read())
            video_path = video.name

        audio_path = video_path + ".wav"

        subprocess.run(
            [FFMPEG, "-y", "-i", video_path,
             "-vn", "-ac", "1", "-ar", "16000", audio_path],
            check=True,
            capture_output=True
        )

        segments, info = model.transcribe(audio_path)
        transcript = " ".join(segment.text.strip() for segment in segments)

        return {
            "transcript": transcript,
            "language": info.language
        }

    except Exception as e:
        return {"error": str(e)}

    finally:
        for path in [video_path, audio_path]:
            if path and os.path.exists(path):
                os.remove(path)