FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg tesseract-ocr tesseract-ocr-hin libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home lens && mkdir /data && chown lens /data
COPY server/ server/
ENV DATA_DIR=/data HF_HOME=/data/models PYTHONUNBUFFERED=1
USER lens
CMD ["python","-m","uvicorn","server.main:app","--host","0.0.0.0","--port","8000"]
