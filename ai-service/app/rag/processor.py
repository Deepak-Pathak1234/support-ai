import io
import re
from typing import List
from pypdf import PdfReader
from docx import Document as DocxDocument
from langchain_text_splitters import RecursiveCharacterTextSplitter


def extract_text_from_bytes(file_bytes: bytes, file_type: str) -> str:
    """Extract raw text from PDF, DOCX, or TXT file bytes."""
    normalized = file_type.lower().lstrip(".")
    if normalized == "pdf":
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(pages)
    if normalized == "docx":
        doc = DocxDocument(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text and p.text.strip()]
        return "\n\n".join(paragraphs)
    if normalized == "txt":
        return file_bytes.decode("utf-8", errors="replace")
    raise ValueError(f"Unsupported file type: {file_type}")


def clean_and_preprocess_text(raw_text: str) -> str:
    """Normalize whitespace, control characters, and line breaks."""
    if not raw_text:
        return ""
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_text(
    text: str,
    chunk_size: int = 800,
    chunk_overlap: int = 150,
) -> List[str]:
    """Split cleaned text into overlapping semantic chunks via LangChain."""
    if not text or not text.strip():
        return []
    safe_chunk_size = max(100, min(chunk_size, 4000))
    safe_overlap = max(0, min(chunk_overlap, safe_chunk_size // 2))

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=safe_chunk_size,
        chunk_overlap=safe_overlap,
        separators=["\n\n", "\n", ". ", "? ", "! ", "; ", " ", ""],
    )
    chunks = splitter.split_text(text)
    return [c.strip() for c in chunks if c.strip()]
