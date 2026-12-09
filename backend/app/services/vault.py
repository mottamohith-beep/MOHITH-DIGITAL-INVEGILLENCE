import hashlib
import os
import re
import stat
from pathlib import Path

ALLOWED_EXTENSION_TYPES: dict[str, str] = {
    ".log": "LOG",
    ".txt": "LOG",
    ".eml": "EMAIL",
    ".msg": "EMAIL",
    ".mbox": "EMAIL",
    ".pcap": "PCAP",
    ".pcapng": "PCAP",
    ".csv": "CSV",
    ".json": "JSON",
    ".xml": "XML",
    ".pdf": "PDF",
}


def compute_sha256_bytes(data: bytes) -> str:
    """Return lowercase hexadecimal SHA-256 digest for raw bytes."""
    return hashlib.sha256(data).hexdigest()


def compute_sha256_file(file_path: Path) -> str:
    """Stream file from disk and return lowercase hexadecimal SHA-256 digest."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def detect_evidence_type(filename: str) -> str:
    """Validate file extension against supported forensic formats and return normalized type."""
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSION_TYPES:
        supported = ", ".join(sorted(ALLOWED_EXTENSION_TYPES.keys()))
        raise ValueError(f"Unsupported file format '{ext or 'none'}'. Supported: {supported}")
    return ALLOWED_EXTENSION_TYPES[ext]


def sanitize_filename(filename: str) -> str:
    """Strip directory traversal and unsafe characters while preserving extension."""
    base = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", base).strip("._")
    return cleaned or "artifact.bin"


def write_immutable_original(
    vault_root: Path, case_id: str, evidence_id: str, filename: str, data: bytes
) -> str:
    """
    Persist original evidence bytes to an exclusive path and mark read-only.
    Returns the relative path under vault_root.
    """
    safe_name = sanitize_filename(filename)
    case_dir = vault_root / case_id
    case_dir.mkdir(parents=True, exist_ok=True)
    rel_path = f"{case_id}/{evidence_id}_{safe_name}"
    dest = vault_root / rel_path

    if dest.exists():
        raise FileExistsError(f"Immutable evidence file already exists: {rel_path}")

    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    fd = os.open(dest, flags, 0o444)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
    except Exception:
        if dest.exists():
            os.chmod(dest, stat.S_IWRITE | stat.S_IREAD)
            dest.unlink(missing_ok=True)
        raise

    # Enforce read-only permissions across POSIX and Windows so originals are never modified.
    os.chmod(dest, stat.S_IREAD | 0o444)
    return rel_path


def is_file_readonly(file_path: Path) -> bool:
    """Check whether stored file lacks write bits."""
    mode = file_path.stat().st_mode
    return not bool(mode & stat.S_IWRITE)


def verify_stored_file(
    vault_root: Path, storage_rel_path: str, expected_sha256: str
) -> tuple[bool, str | None, bool, str]:
    """
    Re-hash the stored original file on disk and verify immutability.
    Returns (matches, computed_sha256, is_immutable, message).
    """
    target = vault_root / storage_rel_path
    if not target.exists() or not target.is_file():
        return (
            False,
            None,
            False,
            "Original evidence file is missing from immutable vault storage.",
        )

    computed = compute_sha256_file(target)
    readonly = is_file_readonly(target)
    matches = computed.lower() == expected_sha256.lower()

    if not matches:
        return (
            False,
            computed,
            readonly,
            f"Hash mismatch detected: expected {expected_sha256[:12]}..., got {computed[:12]}...",
        )

    if not readonly:
        return (
            True,
            computed,
            False,
            "SHA-256 matches original digest, but read-only attribute was modified.",
        )

    return (
        True,
        computed,
        True,
        "SHA-256 verified against immutable original on disk.",
    )
