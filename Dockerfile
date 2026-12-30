FROM node:22-slim AS screens
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . ./
COPY --from=screens /app/web/dist ./web/dist
RUN python -m compileall -q api engine manage.py
RUN useradd -m app && mkdir -p data/private && chown -R app data/private
USER app
RUN python tools/make_ready_pictures.py
EXPOSE 8000
CMD ["python", "manage.py", "run", "--host", "0.0.0.0"]
