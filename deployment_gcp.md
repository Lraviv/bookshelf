# Deploying Bookshelf to Google Cloud Platform (GCP)

This guide walks you through deploying the Bookshelf application (FastAPI backend + React frontend) to the internet using Google Cloud Platform. 

We will use **Google Cloud Run** for the backend (serverless, highly scalable) and **Firebase Hosting** (or Cloud Storage) for the frontend.

## Prerequisites

1. Create a Google Cloud Account and Project at [console.cloud.google.com](https://console.cloud.google.com/).
2. Enable billing for your project.
3. Install the [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install).
4. Install [Docker](https://docs.docker.com/get-docker/).

Authenticate your CLI:
```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
```

---

## Part 1: Deploying the Backend (FastAPI to Cloud Run)

### 1. Create a Dockerfile
In the `backend/` directory, create a `Dockerfile`:

```dockerfile
# backend/Dockerfile
FROM python:3.12-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Run uvicorn on port 8080 (Cloud Run default)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
```

### 2. Handle the SQLite Database
By default, Cloud Run is stateless. Since we use SQLite (`bookshelf.db`), any data saved will be lost when the container scales down. To fix this, you have two options:

**Option A (Recommended for Production): Migrate to Cloud SQL (PostgreSQL)**
1. Create a PostgreSQL instance in Google Cloud SQL.
2. Update `app/db/database.py` to use the Cloud SQL connection string instead of `sqlite:///./bookshelf.db`.
3. Add `psycopg2-binary` to your `requirements.txt`.

**Option B (Easy): Cloud Run Volume Mounts**
Cloud Run now supports Cloud Storage FUSE and NFS volumes. You can mount a Google Cloud Storage bucket directly to the container to persist the SQLite file.
- When deploying, use the `--add-volume` and `--add-volume-mount` flags.

### 3. Build and Deploy to Cloud Run

Enable required APIs:
```bash
gcloud services enable run.googleapis.com artifactregistry.googleapis.com
```

Deploy directly from source (GCP will build the container for you):
```bash
cd backend
gcloud run deploy bookshelf-api \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080
```

Once deployed, Google will give you a Service URL (e.g., `https://bookshelf-api-abcde-uc.a.run.app`). **Save this URL!**

---

## Part 2: Deploying the Frontend (React to Firebase Hosting)

Firebase Hosting is the easiest, fastest, and cheapest way to deploy a React app on Google's infrastructure.

### 1. Update the API URL
In `frontend/src/api/client.ts`, update your `API_URL` to point to the new Cloud Run backend instead of localhost:

```typescript
// frontend/src/api/client.ts
const API_URL = import.meta.env.VITE_API_URL || 'https://bookshelf-api-abcde-uc.a.run.app';
```

*(Alternatively, create a `.env.production` file in the frontend folder containing `VITE_API_URL=https://bookshelf-api-abcde-uc.a.run.app`)*

### 2. Build the Frontend
Compile the React code for production:
```bash
cd frontend
npm run build
```
This will generate a `dist/` folder containing your static site.

### 3. Deploy to Firebase
Install the Firebase CLI:
```bash
npm install -g firebase-tools
firebase login
```

Initialize Firebase in your frontend directory:
```bash
firebase init hosting
```
- Select your existing Google Cloud project.
- **What do you want to use as your public directory?** Type `dist`
- **Configure as a single-page app (rewrite all urls to /index.html)?** Type `y`
- **Set up automatic builds and deploys with GitHub?** Type `n` (for now)

Deploy the site!
```bash
firebase deploy --only hosting
```

🎉 **Congratulations!** Firebase will give you a public Hosting URL where your live Bookshelf application is now accessible to the world!
