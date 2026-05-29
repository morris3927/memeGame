# 迷因猜猜 — 單一映像檔包含後端 + 前端靜態檔
FROM python:3.11-slim

WORKDIR /app

# 系統相依 (用來抓圖的 SSL 憑證等)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl && \
    rm -rf /var/lib/apt/lists/*

# 先裝 Python 套件 (讓 Docker layer cache 起作用)
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# 複製專案
COPY backend/  /app/backend/
COPY frontend/ /app/frontend/
COPY design/   /app/design/

# 題庫資料夾預設為 volume mount point,若使用者沒掛 volume,
# 啟動時會用 SEED (預設空) 建立空 questions.json。
VOLUME ["/app/backend/data"]

EXPOSE 8000

# 健康檢查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD curl -fs http://localhost:8000/api/meta || exit 1

CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
