import argparse
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv(Path(__file__).with_name(".env"), override=False)

from app.retrieval import EmbeddingCompatibilityError, ingest_documents, inspect_retrieval_status


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest CodeFlow AI knowledge documents into ChromaDB.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Recreate the target ChromaDB collection when intentionally switching embedding providers/dimensions.",
    )
    args = parser.parse_args()
    try:
        chunks = ingest_documents(reset=args.reset)
        status = inspect_retrieval_status()
        print(
            f"Indexed {chunks} knowledge chunks into ChromaDB collection '{status['collection']}' "
            f"using '{status['signature']}' (compatible={status['compatible']})"
        )
    except EmbeddingCompatibilityError as err:
        raise SystemExit(f"Ingestion aborted: {err}")
