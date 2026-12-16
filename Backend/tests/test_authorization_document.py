"""Uploading and downloading an assessment's signed authorization document."""

from __future__ import annotations

from app.core.config import get_settings
from app.db.models import Assessment
from app.services.storage import resolve_data_path
from tests.utils import create_assessment, create_user, login_headers

PDF = b"%PDF-1.7\nsigned letter"


async def test_upload_sets_reference_and_downloads(client, db) -> None:
    user = await create_user(db, email="assessor@example.test")
    assessment = await create_assessment(db, user=user)
    headers = await login_headers(client, user.email)

    uploaded = await client.post(
        f"/api/v1/assessments/{assessment.id}/authorization-document",
        headers=headers,
        files={"file": ("Signed letter.pdf", PDF, "application/pdf")},
    )
    assert uploaded.status_code == 200, uploaded.text
    body = uploaded.json()
    assert body["authorization_reference"] == "Signed letter.pdf"
    assert body["authorization_file_name"] == "Signed letter.pdf"
    assert body["authorization_file_size"] == len(PDF)
    assert len(body["authorization_file_sha256"]) == 64
    assert body["authorization_file_uploaded_at"] is not None
    assert "authorization_file_path" not in body

    stored = await db.get(Assessment, assessment.id)
    await db.refresh(stored)
    assert resolve_data_path(get_settings(), stored.authorization_file_path).is_file()

    downloaded = await client.get(
        f"/api/v1/assessments/{assessment.id}/authorization-document", headers=headers
    )
    assert downloaded.status_code == 200
    assert downloaded.content == PDF
    assert downloaded.headers["content-type"].startswith("application/pdf")
    assert "Signed%20letter.pdf" in downloaded.headers["content-disposition"]

    audit = await client.get(
        f"/api/v1/assessments/{assessment.id}/audit-log",
        headers=headers,
        params={"action": "assessment.authorization_document_uploaded"},
    )
    assert audit.status_code == 200
    assert audit.json()["total"] == 1


async def test_rejects_bad_files(client, db) -> None:
    user = await create_user(db, email="assessor@example.test")
    assessment = await create_assessment(db, user=user)
    headers = await login_headers(client, user.email)
    url = f"/api/v1/assessments/{assessment.id}/authorization-document"

    cases = [
        ("letter.txt", b"hello", "text/plain"),
        ("letter.exe", b"MZ", "application/octet-stream"),
        ("letter.pdf", b"not a pdf", "application/pdf"),
        ("letter.png", b"\x89PNG\r\n\x1a\nx", "application/pdf"),
        ("letter.pdf", b"", "application/pdf"),
    ]
    for name, data, mime in cases:
        response = await client.post(url, headers=headers, files={"file": (name, data, mime)})
        assert response.status_code == 422, (name, response.text)

    too_big = b"%PDF-" + b"0" * get_settings().max_upload_bytes
    response = await client.post(
        url, headers=headers, files={"file": ("big.pdf", too_big, "application/pdf")}
    )
    assert response.status_code == 413

    missing = await client.get(url, headers=headers)
    assert missing.status_code == 404


async def test_upload_confirms_authorization(client, db) -> None:
    user = await create_user(db, email="assessor@example.test")
    assessment = await create_assessment(db, user=user)
    headers = await login_headers(client, user.email)
    assert assessment.authorization_confirmed is False

    response = await client.post(
        f"/api/v1/assessments/{assessment.id}/authorization-document",
        headers=headers,
        files={"file": ("letter.pdf", PDF, "application/pdf")},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["authorization_confirmed"] is True
    assert body["authorization_confirmed_by"] == user.id
    assert body["authorization_confirmed_at"] is not None
    assert body["status"] == "ready"

    audit = await client.get(
        f"/api/v1/assessments/{assessment.id}/audit-log",
        headers=headers,
        params={"action": "assessment.authorization_confirmed"},
    )
    assert audit.json()["total"] == 1


async def test_replacing_document_keeps_it_confirmed(client, db) -> None:
    user = await create_user(db, email="assessor@example.test")
    assessment = await create_assessment(db, user=user, authorized=True)
    headers = await login_headers(client, user.email)

    response = await client.post(
        f"/api/v1/assessments/{assessment.id}/authorization-document",
        headers=headers,
        files={"file": ("new.png", b"\x89PNG\r\n\x1a\nscan", "image/png")},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["authorization_confirmed"] is True
    assert body["authorization_reference"] == "new.png"
    assert body["status"] == "ready"


async def test_archived_assessment_rejects_upload(client, db) -> None:
    user = await create_user(db, email="assessor@example.test")
    assessment = await create_assessment(db, user=user)
    headers = await login_headers(client, user.email)
    archived = await client.post(
        f"/api/v1/assessments/{assessment.id}/archive", headers=headers
    )
    assert archived.status_code == 200

    response = await client.post(
        f"/api/v1/assessments/{assessment.id}/authorization-document",
        headers=headers,
        files={"file": ("letter.pdf", PDF, "application/pdf")},
    )
    assert response.status_code == 403


def test_clean_filename_strips_paths_and_control_characters() -> None:
    from app.services.authorization_document import clean_filename

    assert clean_filename("C:\\Users\\me\\letter.pdf", ".pdf") == "letter.pdf"
    assert clean_filename("../../etc/letter.pdf", ".pdf") == "letter.pdf"
    assert clean_filename("bad\x00\nname.pdf", ".pdf") == "badname.pdf"
    assert clean_filename("..", ".pdf") == "authorization-letter.pdf"
    assert len(clean_filename("a" * 400 + ".pdf", ".pdf")) == 255
