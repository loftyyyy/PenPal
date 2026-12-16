"""Signed authorization letter uploaded for an assessment."""

from __future__ import annotations

import asyncio
import hashlib
import unicodedata
import uuid
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.errors import AppError, ForbiddenError
from app.db.base import utcnow
from app.db.enums import AssessmentStatus
from app.db.models import Assessment, User
from app.services import audit
from app.services.evidence import _looks_valid as looks_valid
from app.services.storage import UnsafePathError, resolve_data_path, write_data_file

# A signed letter or a scan of one: PDF or image. No plain text.
ALLOWED_TYPES: dict[str, set[str]] = {
    ".pdf": {"application/pdf"},
    ".png": {"image/png"},
    ".jpg": {"image/jpeg", "image/jpg"},
    ".jpeg": {"image/jpeg", "image/jpg"},
}
MEDIA_TYPES: dict[str, str] = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}
MAX_NAME_LENGTH = 255


def _invalid(message: str) -> AppError:
    return AppError(422, "invalid_authorization_document", message)


def clean_filename(filename: str, extension: str) -> str:
    """The original file name, reduced to a safe display name."""
    name = Path(filename.replace("\\", "/")).name
    name = "".join(ch for ch in name if unicodedata.category(ch)[0] != "C").strip()
    if not name or name in {".", ".."}:
        name = f"authorization-letter{extension}"
    if len(name) > MAX_NAME_LENGTH:
        stem = Path(name).stem[: MAX_NAME_LENGTH - len(extension)]
        name = f"{stem}{extension}"
    return name


async def upload_document(
    db: AsyncSession,
    assessment: Assessment,
    *,
    filename: str,
    content_type: str | None,
    data: bytes,
    user: User,
    settings: Settings,
) -> Assessment:
    if assessment.status == AssessmentStatus.ARCHIVED:
        raise ForbiddenError("Archived assessments cannot be modified")
    if not data:
        raise _invalid("Uploaded file is empty")
    if len(data) > settings.max_upload_bytes:
        raise AppError(
            413,
            "file_too_large",
            f"Uploaded file is larger than {settings.max_upload_bytes} bytes",
        )
    extension = Path(filename).suffix.lower()
    allowed = ALLOWED_TYPES.get(extension)
    if allowed is None:
        raise _invalid("The authorization document must be a .pdf, .png, .jpg or .jpeg file")
    media_type = (content_type or "").split(";", 1)[0].strip().lower()
    if media_type not in allowed:
        raise _invalid(
            f"Content type {media_type or 'unknown'} does not match the file extension"
        )
    if not looks_valid(extension, data):
        raise _invalid("File content does not match the declared extension")

    relative_path = f"authorization/{assessment.id}/{uuid.uuid4().hex}{extension}"
    await asyncio.to_thread(write_data_file, settings, relative_path, data)

    display_name = clean_filename(filename, extension)
    sha256 = hashlib.sha256(data).hexdigest()
    previous_sha256 = assessment.authorization_file_sha256
    now = utcnow()

    assessment.authorization_file_path = relative_path
    assessment.authorization_file_name = display_name
    assessment.authorization_file_sha256 = sha256
    assessment.authorization_file_size = len(data)
    assessment.authorization_file_uploaded_at = now
    assessment.authorization_reference = display_name

    # Uploading the signed letter is the confirmation: the uploader attests to it.
    # A replacement re-confirms with the new letter, user and time.
    assessment.authorization_confirmed = True
    assessment.authorization_confirmed_by = user.id
    assessment.authorization_confirmed_at = now
    if assessment.status == AssessmentStatus.DRAFT:
        assessment.status = AssessmentStatus.READY

    details = {
        "filename": display_name,
        "sha256": sha256,
        "size": len(data),
        "replaced_sha256": previous_sha256,
    }
    await audit.record(
        db,
        "assessment.authorization_document_uploaded",
        user_id=user.id,
        assessment_id=assessment.id,
        entity_type="assessment",
        entity_id=assessment.id,
        details=details,
    )
    await audit.record(
        db,
        "assessment.authorization_confirmed",
        user_id=user.id,
        assessment_id=assessment.id,
        entity_type="assessment",
        entity_id=assessment.id,
        details={
            "note": "Confirmed by uploading the signed authorization letter",
            "reference": display_name,
            "sha256": sha256,
        },
    )
    await db.commit()
    await db.refresh(assessment)
    return assessment


def document_path(settings: Settings, assessment: Assessment) -> tuple[Path, str, str]:
    """Stored path, media type and download name of the assessment's document."""
    if not assessment.authorization_file_path:
        raise AppError(
            404, "not_found", "No authorization document has been uploaded"
        )
    try:
        path = resolve_data_path(settings, assessment.authorization_file_path)
    except UnsafePathError as exc:
        raise AppError(404, "not_found", "Authorization document was not found") from exc
    if not path.is_file():
        raise AppError(404, "not_found", "Authorization document was not found")
    extension = path.suffix.lower()
    media_type = MEDIA_TYPES.get(extension, "application/octet-stream")
    name = assessment.authorization_file_name or f"authorization-letter{extension}"
    return path, media_type, name
