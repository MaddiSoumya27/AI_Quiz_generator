"""
PPT Parser Module
Extracts text content from PowerPoint (.ppt/.pptx) files.
"""

import os
import tempfile
from pptx import Presentation
from fastapi import UploadFile


def _extract_slide_content(slide):
    slide_content = []
    for shape in slide.shapes:
        if hasattr(shape, "text") and shape.text.strip():
            slide_content.append(shape.text.strip())
        if shape.has_table:
            for row in shape.table.rows:
                row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_text:
                    slide_content.append(" | ".join(row_text))
    return slide_content


async def _read_and_save(file: UploadFile) -> tuple:
    filename = file.filename.lower() if file.filename else ""
    if not filename.endswith(('.ppt', '.pptx')):
        raise ValueError("Invalid file format. Only .ppt and .pptx files are accepted.")
    content = await file.read()
    if not content:
        raise ValueError("Uploaded file is empty.")
    suffix = '.pptx' if filename.endswith('.pptx') else '.ppt'
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(content)
        return tmp.name


async def extract_text_from_pptx(file: UploadFile) -> str:
    """Extract all text from a PowerPoint file."""
    tmp_path = await _read_and_save(file)
    try:
        prs = Presentation(tmp_path)
        slides_text = []
        for i, slide in enumerate(prs.slides, 1):
            slide_content = _extract_slide_content(slide)
            if slide_content:
                slides_text.append(f"--- Slide {i} ---\n" + "\n".join(slide_content))
        if not slides_text:
            raise ValueError("No text content found in the PowerPoint file.")
        return "\n\n".join(slides_text)
    except Exception as e:
        if "Package not found" in str(e) or "file doesn't exist" in str(e).lower():
            raise ValueError("Could not parse the file. Ensure it is a valid PowerPoint file.")
        raise ValueError(f"Error parsing PowerPoint file: {str(e)}")
    finally:
        try:
            os.unlink(tmp_path)
        except:
            pass


async def extract_slides_with_metadata(file: UploadFile) -> dict:
    """
    Extract text per slide with metadata.
    Returns: { "full_text": str, "slide_count": int, "slides": [{"slide_num": int, "text": str}] }
    """
    tmp_path = await _read_and_save(file)
    try:
        prs = Presentation(tmp_path)
        slides = []
        all_text_parts = []

        for i, slide in enumerate(prs.slides, 1):
            slide_content = _extract_slide_content(slide)
            if slide_content:
                text = "\n".join(slide_content)
                slides.append({"slide_num": i, "text": text})
                all_text_parts.append(f"--- Slide {i} ---\n{text}")

        if not slides:
            raise ValueError("No text content found in the PowerPoint file.")

        return {
            "full_text": "\n\n".join(all_text_parts),
            "slide_count": len(prs.slides),
            "slides": slides
        }
    except Exception as e:
        if "Package not found" in str(e) or "file doesn't exist" in str(e).lower():
            raise ValueError("Could not parse the file. Ensure it is a valid PowerPoint file.")
        raise ValueError(f"Error parsing PowerPoint file: {str(e)}")
    finally:
        try:
            os.unlink(tmp_path)
        except:
            pass
