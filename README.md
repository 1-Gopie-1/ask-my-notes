# Ask My Notes

A full-stack **RAG (Retrieval-Augmented Generation)** application that lets you upload PDF notes, index them locally, and ask questions in a chat interface. Answers are generated strictly from your notes and cite the matching source file and page number.

## Tech Stack

- **Frontend:** React, Vite (`frontend/`)
- **Backend:** FastAPI, Uvicorn (`backend/`)
- **Vector Store:** ChromaDB (`backend/notes_db/`)
- **PDF Parsing:** PyPDF (`pypdf`)
- **LLM:** Groq AI (`openai/gpt-oss-120b`)

## Project Structure

```text
ask-my-notes/
├── .gitignore
├── README.md
├── backend/
│   ├── docs/              # Place PDF files here
│   ├── requirements.txt   # Python dependencies
│   ├── ingest.py          # Chunks PDFs (800 chars, 100 overlap) into ChromaDB
│   ├── test_search.py     # CLI search test against ChromaDB
│   └── main.py            # FastAPI server (GET /, POST /ask, POST /upload)
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── App.jsx        # Ledger-styled chat & PDF upload UI
        ├── App.css
        ├── index.css
        └── main.jsx
```

## Setup & Running Locally

### 1. Backend

```bash
cd backend
```

Create and activate a virtual environment (Python 3.11 or 3.12):

- **Windows (Command Prompt):**
  ```cmd
  python -m venv venv
  venv\Scripts\activate
  ```
- **macOS / Linux:**
  ```bash
  python3.12 -m venv venv
  source venv/bin/activate
  ```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` with your Groq API key (from [console.groq.com](https://console.groq.com)):

```env
GROQ_API_KEY=gsk_your_key_here
```

Place one or more text-based PDFs in `backend/docs/` and index them:

```bash
python ingest.py
```

(Optional) Test vector search in the terminal:

```bash
python test_search.py
```

Start the FastAPI server:

```bash
uvicorn main:app --reload
```

The backend runs at `http://localhost:8000` (interactive docs at `http://localhost:8000/docs`).

### 2. Frontend

Open a second terminal in the project root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Use **+ PDF** to upload new PDFs directly from the UI, or ask questions about your indexed notes.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Returns server status and total indexed pieces in ChromaDB |
| `POST` | `/ask` | Accepts `{"question": "..."}` and returns `{"answer": "...", "sources": [...]}` |
| `POST` | `/upload` | Accepts a `.pdf` file upload, saves it to `backend/docs/`, and indexes it |
