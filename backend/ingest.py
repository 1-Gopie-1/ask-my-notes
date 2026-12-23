# ingest.py - reads your PDFs, cuts them into small pieces
# and saves the pieces in the "notes box" (ChromaDB)
import os
from pathlib import Path
import chromadb
from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2
from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent
BUNDLED_DOCS_DIR = BASE_DIR / "docs"

# On Vercel the deployed code is read-only; only /tmp can be written to.
# /tmp is wiped between cold starts, so the bundled PDFs are re-indexed on demand.
ON_VERCEL = bool(os.getenv("VERCEL"))
DATA_DIR = Path("/tmp/ask-my-notes") if ON_VERCEL else BASE_DIR
DB_DIR = DATA_DIR / "notes_db"
UPLOAD_DIR = DATA_DIR / "docs" if ON_VERCEL else BUNDLED_DOCS_DIR
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Chroma downloads its embedding model into ~/.cache by default, which is also read-only on Vercel.
embedder = ONNXMiniLM_L6_V2()
if ON_VERCEL:
    embedder.DOWNLOAD_PATH = DATA_DIR / "onnx_models" / embedder.MODEL_NAME

# The notes box, saved in a folder called notes_db
client = chromadb.PersistentClient(path=str(DB_DIR))
collection = client.get_or_create_collection("my_notes", embedding_function=embedder)

def cut_into_pieces(text, size=800, overlap=100):
    pieces = []
    start = 0
    while start < len(text):
        pieces.append(text[start:start + size])
        start = start + size - overlap
    return pieces


def add_pdf(path):
    name = os.path.basename(path)
    reader = PdfReader(path)
    count = 0
    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        for i, piece in enumerate(cut_into_pieces(text)):
            if piece.strip():
                collection.upsert(
                    ids=[f"{name}-page{page_number}-{i}"],
                    documents=[piece],
                    metadatas=[{"source": name, "page": page_number}],
                )
                count = count + 1
    print(f"Added {name}: {count} pieces")
    return count


def add_all_pdfs(folder=BUNDLED_DOCS_DIR):
    for file in sorted(os.listdir(folder)):
        if file.lower().endswith(".pdf"):
            add_pdf(os.path.join(folder, file))


def ensure_indexed():
    """Index the bundled PDFs if the notes box is empty (e.g. after a cold start on Vercel)."""
    if collection.count() == 0 and BUNDLED_DOCS_DIR.is_dir():
        add_all_pdfs()


# This part runs only when you type: python ingest.py
if __name__ == "__main__":
    add_all_pdfs()
    print("Total pieces in the notes box:", collection.count())
