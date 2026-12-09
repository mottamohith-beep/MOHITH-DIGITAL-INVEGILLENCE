from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from app.models import ChainOfCustody, EvidenceItem, ForensicCase, TimelineEvent
from app.services.vault import compute_sha256_bytes, write_immutable_original

DEMO_CASE_ID = "DI-2026-019"


def _ts(year: int, month: int, day: int, hour: int, minute: int, second: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, second, tzinfo=timezone.utc)


def seed_demo_data(db: Session, vault_root: Path) -> None:
    """
    Idempotently seed the single shared 'Demo data' insider data-theft case (DI-2026-019)
    so Overview and Evidence Vault metrics, hashes, custody logs, and timeline align 1:1.
    """
    existing = db.get(ForensicCase, DEMO_CASE_ID)
    if existing is not None:
        return

    demo_case = ForensicCase(
        id=DEMO_CASE_ID,
        title="Helios R&D IP Transfer",
        description=(
            "Demo data: Investigation into suspected pre-departure exfiltration of proprietary "
            "battery-cathode CAD specifications from Helios R&D by departing principal engineer "
            "m.vance@helios-rd.internal between 2026-11-12 and 2026-11-18 UTC."
        ),
        lead_investigator="Det. Elena Rostova",
        status="active",
        is_demo=True,
        created_at=_ts(2026, 11, 18, 9, 15, 0),
    )
    db.add(demo_case)
    db.flush()

    artifacts = [
        {
            "id": "EV-019-01",
            "filename": "badge_access_2026-11.csv",
            "evidence_type": "CSV",
            "mime_type": "text/csv",
            "status": "verified",
            "status_reason": "SHA-256 verified against physical security controller export.",
            "collected_by": "Det. Elena Rostova",
            "source_system": "Lenel-OnGuard-Bldg4",
            "notes": "Physical badge swipes for Lab Wing B and Server Room 4B.",
            "ingested_at": _ts(2026, 11, 18, 9, 30, 0),
            "content": (
                b"timestamp_utc,badge_id,employee,door_id,result\n"
                b"2026-11-12T08:42:11Z,B-4419,m.vance,LAB-B-ENTRY,GRANTED\n"
                b"2026-11-14T23:18:04Z,B-4419,m.vance,LAB-B-VAULT,GRANTED\n"
                b"2026-11-16T22:51:39Z,B-4419,m.vance,LAB-B-VAULT,GRANTED\n"
                b"2026-11-18T08:55:02Z,B-4419,m.vance,HR-EXIT-DESK,REVOKED\n"
            ),
        },
        {
            "id": "EV-019-02",
            "filename": "usb_device_audit.log",
            "evidence_type": "LOG",
            "mime_type": "text/plain",
            "status": "anomaly",
            "status_reason": "Unapproved SanDisk NVMe enclosure mounted at 23:24 UTC; 4.8 GB written.",
            "collected_by": "Spec. Marcus Chen",
            "source_system": "WKSTN-RD-0419 (Windows 11 EDR)",
            "notes": "Kernel PnP and removable media telemetry from suspect workstation.",
            "ingested_at": _ts(2026, 11, 18, 10, 5, 0),
            "content": (
                b"2026-11-14T23:24:10Z KERNEL_PNP USBSTOR\\DISK&VEN_SANDISK&PROD_EXTREME_SSD SN=SD9921048A MOUNTED\n"
                b"2026-11-14T23:25:44Z VOL_WRITE drive=E: bytes_written=5153960755 target=cathode_gen4_cad.tar.zst\n"
                b"2026-11-14T23:31:12Z KERNEL_PNP USBSTOR\\DISK&VEN_SANDISK&PROD_EXTREME_SSD UNMOUNTED\n"
            ),
        },
        {
            "id": "EV-019-03",
            "filename": "hr_exit_interview_vance.pdf",
            "evidence_type": "PDF",
            "mime_type": "application/pdf",
            "status": "verified",
            "status_reason": "SHA-256 verified; signed NDA acknowledgment attached.",
            "collected_by": "Det. Elena Rostova",
            "source_system": "Workday-HR-Vault",
            "notes": "Exit attestation confirming resignation notice filed 2026-11-11.",
            "ingested_at": _ts(2026, 11, 18, 10, 22, 0),
            "content": (
                b"%PDF-1.4\n1 0 obj << /Type /Catalog /Title (Helios R&D Exit Attestation - M. Vance) >> endobj\n"
                b"% Notice Date: 2026-11-11 | Effective Separation: 2026-11-20 | Dest: Competitor Notice Declined\n"
                b"%%EOF\n"
            ),
        },
        {
            "id": "EV-019-04",
            "filename": "dlp_policy_trigger.xml",
            "evidence_type": "XML",
            "mime_type": "application/xml",
            "status": "anomaly",
            "status_reason": "High-severity DLP policy bypass: encrypted archive staged outside approved repo.",
            "collected_by": "Spec. Marcus Chen",
            "source_system": "Purview-DLP-Collector",
            "notes": "XML incident payload generated when archive fingerprint matched CAD IP classifier.",
            "ingested_at": _ts(2026, 11, 18, 10, 48, 0),
            "content": (
                b'<?xml version="1.0" encoding="UTF-8"?>\n'
                b'<dlpIncident id="DLP-88412" severity="HIGH" timestamp="2026-11-16T23:04:19Z">\n'
                b"  <user>m.vance@helios-rd.internal</user>\n"
                b"  <host>WKSTN-RD-0419</host>\n"
                b"  <matchedRule>HELIOS-CAD-PROPRIETARY-V4</matchedRule>\n"
                b"  <artifact>cathode_gen4_cad.tar.zst.gpg</artifact>\n"
                b"  <actionTaken>ALERT_ONLY_USB_BYPASS</actionTaken>\n"
                b"</dlpIncident>\n"
            ),
        },
        {
            "id": "EV-019-05",
            "filename": "exfil_mail_archive.eml",
            "evidence_type": "EMAIL",
            "mime_type": "message/rfc822",
            "status": "missing_conflict",
            "status_reason": (
                "Conflicting MIME boundary & missing 14.2 MB attachment segment in gateway journal."
            ),
            "collected_by": "Det. Elena Rostova",
            "source_system": "Exchange-Journal-Archive",
            "notes": "Outbound message to personal webmail; MIME part 2 truncated at SMTP relay.",
            "ingested_at": _ts(2026, 11, 18, 11, 12, 0),
            "content": (
                b"From: m.vance@helios-rd.internal\r\n"
                b"To: vance.personal.archive@proton.me\r\n"
                b"Date: Tue, 17 Nov 2026 02:14:08 +0000\r\n"
                b"Subject: Personal reference notes\r\n"
                b"MIME-Version: 1.0\r\n"
                b'Content-Type: multipart/mixed; boundary="BOUNDARY-991A"\r\n\r\n'
                b"--BOUNDARY-991A\r\n"
                b"Content-Type: text/plain; charset=utf-8\r\n\r\n"
                b"Backing up notes before laptop refresh.\r\n"
                b"--BOUNDARY-991A\r\n"
                b"X-Forensic-Note: [CONFLICTING HEADER / TRUNCATED ATTACHMENT SEGMENT - 14.2MB MISSING]\r\n"
            ),
        },
        {
            "id": "EV-019-06",
            "filename": "workstation_net_capture.pcap",
            "evidence_type": "PCAP",
            "mime_type": "application/vnd.tcpdump.pcap",
            "status": "verified",
            "status_reason": "SHA-256 verified against SPAN tap collector checksum.",
            "collected_by": "Spec. Marcus Chen",
            "source_system": "CoreSwitch-SPAN-Tap02",
            "notes": "Packet capture covering TLS egress bursts from 10.42.18.77 on 2026-11-17.",
            "ingested_at": _ts(2026, 11, 18, 11, 40, 0),
            "content": (
                b"\xd4\xc3\xb2\xa1\x02\x00\x04\x00\x00\x00\x00\x00\x00\x00\x00\x00"
                b"\xff\xff\x00\x00\x01\x00\x00\x00"
                b"HELIOS-PCAP-DEMO-CAPTURE-10.42.18.77->185.220.101.14:443-TLS1.3"
            ),
        },
        {
            "id": "EV-019-07",
            "filename": "iam_session_tokens.json",
            "evidence_type": "JSON",
            "mime_type": "application/json",
            "status": "verified",
            "status_reason": "SHA-256 verified against IdP immutable audit export.",
            "collected_by": "Det. Elena Rostova",
            "source_system": "Okta-SysLog-Export",
            "notes": "OAuth refresh tokens and VPN sign-ins for m.vance across Nov 12-18.",
            "ingested_at": _ts(2026, 11, 18, 12, 5, 0),
            "content": (
                b'{\n  "subject": "m.vance@helios-rd.internal",\n'
                b'  "sessions": [\n'
                b'    {"ts": "2026-11-12T08:45:00Z", "ip": "10.42.18.77", "mfa": "hardware_key"},\n'
                b'    {"ts": "2026-11-17T02:09:41Z", "ip": "172.16.90.14", "mfa": "session_refresh"},\n'
                b'    {"ts": "2026-11-18T08:56:10Z", "ip": "10.42.18.77", "event": "ACCOUNT_DISABLED"}\n'
                b"  ]\n}\n"
            ),
        },
    ]

    for item in artifacts:
        sha256_hex = compute_sha256_bytes(item["content"])
        rel_path = write_immutable_original(
            vault_root=vault_root,
            case_id=DEMO_CASE_ID,
            evidence_id=item["id"],
            filename=item["filename"],
            data=item["content"],
        )
        ev = EvidenceItem(
            id=item["id"],
            case_id=DEMO_CASE_ID,
            filename=item["filename"],
            evidence_type=item["evidence_type"],
            mime_type=item["mime_type"],
            size_bytes=len(item["content"]),
            sha256_hash=sha256_hex,
            storage_path=rel_path,
            is_immutable=True,
            status=item["status"],
            status_reason=item["status_reason"],
            collected_by=item["collected_by"],
            source_system=item["source_system"],
            notes=item["notes"],
            ingested_at=item["ingested_at"],
            last_verified_at=item["ingested_at"],
        )
        db.add(ev)
        db.flush()

        # Two append-only custody events per demo artifact (14 total custody events)
        db.add(
            ChainOfCustody(
                evidence_id=ev.id,
                action="INGESTED",
                actor=item["collected_by"],
                sha256_snapshot=sha256_hex,
                details=f"Acquired from {item['source_system']} and sealed read-only in vault.",
                timestamp=item["ingested_at"],
            )
        )
        second_action = (
            "FLAGGED_ANOMALY"
            if item["status"] == "anomaly"
            else "CONFLICT_RECORDED"
            if item["status"] == "missing_conflict"
            else "HASH_VERIFIED"
        )
        db.add(
            ChainOfCustody(
                evidence_id=ev.id,
                action=second_action,
                actor="Forensic Integrity Engine",
                sha256_snapshot=sha256_hex,
                details=item["status_reason"],
                timestamp=_ts(2026, 11, 18, 12, 30, 0),
            )
        )

    timeline_rows = [
        TimelineEvent(
            id="TL-019-01",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-01",
            timestamp=_ts(2026, 11, 12, 8, 42, 11),
            title="Routine morning badge access & workstation login",
            summary="M. Vance badged into Lab Wing B and authenticated with hardware MFA key.",
            severity="verified",
            actor="m.vance@helios-rd.internal",
        ),
        TimelineEvent(
            id="TL-019-02",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-01",
            timestamp=_ts(2026, 11, 14, 23, 18, 4),
            title="After-hours Lab Wing B vault entry",
            summary="Badge B-4419 unlocked restricted CAD vault outside standard engineering hours.",
            severity="verified",
            actor="m.vance@helios-rd.internal",
        ),
        TimelineEvent(
            id="TL-019-03",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-02",
            timestamp=_ts(2026, 11, 14, 23, 24, 10),
            title="Unapproved SanDisk NVMe USB mount & 4.8 GB write",
            summary="4.8 GB archive cathode_gen4_cad.tar.zst written to unapproved external SSD.",
            severity="anomaly",
            actor="WKSTN-RD-0419",
        ),
        TimelineEvent(
            id="TL-019-04",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-01",
            timestamp=_ts(2026, 11, 16, 22, 51, 39),
            title="Second late-night badge entry to Lab Vault",
            summary="Repeated after-hours physical entry recorded on Lenel controller.",
            severity="verified",
            actor="m.vance@helios-rd.internal",
        ),
        TimelineEvent(
            id="TL-019-05",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-04",
            timestamp=_ts(2026, 11, 16, 23, 4, 19),
            title="DLP policy HELIOS-CAD-PROPRIETARY-V4 triggered",
            summary="Encrypted CAD archive detected; DLP operated in alert-only mode due to USB exception.",
            severity="anomaly",
            actor="Purview-DLP-Collector",
        ),
        TimelineEvent(
            id="TL-019-06",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-05",
            timestamp=_ts(2026, 11, 17, 2, 14, 8),
            title="Outbound email to personal Proton address (truncated MIME)",
            summary="Gateway archive missing 14.2 MB attachment payload; conflicting MIME boundary.",
            severity="missing_conflict",
            actor="m.vance@helios-rd.internal",
        ),
        TimelineEvent(
            id="TL-019-07",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-06",
            timestamp=_ts(2026, 11, 17, 2, 19, 55),
            title="Sustained TLS 1.3 egress burst from WKSTN-RD-0419",
            summary="PCAP confirms 18.6 MB outbound TLS stream immediately following mail relay.",
            severity="anomaly",
            actor="10.42.18.77",
        ),
        TimelineEvent(
            id="TL-019-08",
            case_id=DEMO_CASE_ID,
            evidence_id="EV-019-07",
            timestamp=_ts(2026, 11, 18, 8, 56, 10),
            title="Badge revoked and IAM session tokens disabled",
            summary="Security operations revoked badge B-4419 and terminated Okta refresh tokens.",
            severity="verified",
            actor="SOC-Containment",
        ),
    ]
    db.add_all(timeline_rows)
    db.commit()
