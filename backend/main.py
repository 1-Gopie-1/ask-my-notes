# main.py - our backend: the "waiter" between the screen and the AI
import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from ingest import collection, add_pdf, ensure_indexed, UPLOAD_DIR

load_dotenv()                                  # read the .env file
load_dotenv(".env.development.local")          # v0/Vercel dev env vars

_ai = None

def get_ai():
    """Create the Groq client lazily so a missing key doesn't crash the whole server."""
    global _ai
    if _ai is None:
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise HTTPException(status_code=500, detail="GROQ_API_KEY is not set on the server.")
        _ai = Groq(api_key=api_key)            # the AI brain
    return _ai

app = FastAPI()

# Allow our React page to talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class Question(BaseModel):
    question: str

@app.get("/")
def home():
    return {"status": "running", "pieces": collection.count()}

@app.post("/ask")
def ask(q: Question):
    ensure_indexed()
    if collection.count() == 0:
        return {"answer": "Not found in your notes.", "sources": []}

    # 1. FIND the 4 pieces of your notes that match best
    results = collection.query(query_texts=[q.question], n_results=4)
    pieces = results["documents"][0]
    sources = results["metadatas"][0]

    # 2. ADD the pieces and the question into one message
    notes = "\n\n".join(pieces)
    prompt = f"""Answer the question using ONLY these notes.
If the answer is not in the notes, say "Not found in your notes."

Notes:
{notes}

Question: {q.question}"""


    # 3. ANSWER: send it all to the AI on Groq
    reply = get_ai().chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
    )
    answer = reply.choices[0].message.content
    return {"answer": answer, "sources": sources}

# ---------- BONUS: upload a PDF from the web page ----------
@app.post("/upload")
def upload(file: UploadFile):
    name = os.path.basename(file.filename or "")
    if not name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a .pdf file.")
    path = os.path.join(UPLOAD_DIR, name)
    with open(path, "wb") as f:
        f.write(file.file.read())
    count = add_pdf(path)
    return {"message": f"Added {name} ({count} pieces). Ask me!"}


