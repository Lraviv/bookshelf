FROM python:3.12-slim

WORKDIR /app

# Install Node.js for cloudscraper to solve Cloudflare JS challenges
RUN apt-get update && apt-get install -y nodejs && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Run uvicorn on the port provided by Cloud Run (defaults to 8080)
CMD sh -c "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}"
