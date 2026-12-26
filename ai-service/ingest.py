from dotenv import load_dotenv
from pathlib import Path
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv(Path(__file__).with_name(".env"), override=False)
from app.retrieval import ingest_documents

if __name__ == "__main__":
    print(f"Indexed {ingest_documents()} knowledge chunks into ChromaDB")
