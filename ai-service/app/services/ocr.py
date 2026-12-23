"""Gets the text out of a PDF or picture. Everything happens inside this service."""

import io
import logging
import shutil
from dataclasses import dataclass, field

import pytesseract
from PIL import Image, ImageOps
from pypdf import PdfReader
from pypdf.errors import PyPdfError

log = logging.getLogger("carevoyage.ai.ocr")
# A scan of 40 megapixels is plenty. Larger pictures are refused as a possible decompression bomb.
Image.MAX_IMAGE_PIXELS = 40_000_000
MAX_TEXT = 200_000
SECONDS_PER_PAGE = 20


@dataclass
class Reading:
    text: str = ""
    pages: int = 1
    # TEXT: text layer of the PDF, OCR: recognised in a picture, NONE: nothing could be read
    source: str = "NONE"
    warnings: list[str] = field(default_factory=list)


def available() -> bool:
    return shutil.which(pytesseract.pytesseract.tesseract_cmd) is not None


def read(data: bytes, max_pages: int, languages: str) -> Reading | None:
    """None for anything that is not a PDF, JPEG or PNG. The content decides, not the name."""
    if data[:5] == b"%PDF-":
        return _pdf(data, max_pages, languages)
    if data[:3] == b"\xff\xd8\xff" or data[:8] == b"\x89PNG\r\n\x1a\n":
        reading = Reading(warnings=[])
        try:
            with Image.open(io.BytesIO(data)) as image:
                reading.text = _recognise(image, languages, reading)
        except (OSError, Image.DecompressionBombError, ValueError):
            reading.warnings.append("The picture could not be opened.")
        return reading
    return None


def _pdf(data: bytes, max_pages: int, languages: str) -> Reading:
    reading = Reading(pages=0)
    try:
        document = PdfReader(io.BytesIO(data))
        if document.is_encrypted and not document.decrypt(""):
            reading.warnings.append("The PDF is protected with a password and could not be read.")
            return reading
        reading.pages = len(document.pages)
        pages = document.pages[:max_pages]
        if reading.pages > max_pages:
            reading.warnings.append(f"Only the first {max_pages} of {reading.pages} pages were read.")
        reading.text = "\n".join(page.extract_text() or "" for page in pages).strip()[:MAX_TEXT]
        if len(reading.text) >= 25:
            reading.source = "TEXT"
            return reading
        # A scanned PDF has a picture on every page and no text layer
        parts = []
        for page in pages:
            for picture in list(page.images)[:3]:
                parts.append(_recognise(picture.image, languages, reading))
                if not available():
                    return reading
        reading.text = "\n".join(p for p in parts if p)[:MAX_TEXT] or reading.text
    except (PyPdfError, OSError, ValueError, KeyError, TypeError, AttributeError, RecursionError, Image.DecompressionBombError) as e:
        log.info("damaged PDF: %s", type(e).__name__)
        reading.warnings.append("The PDF is damaged and could not be read completely.")
    if not reading.text and not reading.warnings:
        reading.warnings.append("The PDF contains no readable text.")
    return reading


def _recognise(image: Image.Image, languages: str, reading: Reading) -> str:
    if not available():
        reading.warnings.append("This is a scan or photo, and text recognition is not installed. Please read it yourself.")
        return ""
    try:
        picture = ImageOps.exif_transpose(image).convert("L")
        text = pytesseract.image_to_string(picture, lang=languages, timeout=SECONDS_PER_PAGE).strip()
    except (RuntimeError, pytesseract.TesseractError) as e:
        log.info("text recognition stopped: %s", type(e).__name__)
        reading.warnings.append("Text recognition did not finish.")
        return ""
    if text:
        reading.source = "OCR"
    else:
        reading.warnings.append("No text was found in the picture.")
    return text
