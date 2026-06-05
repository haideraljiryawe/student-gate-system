import argparse
import csv
import json
from pathlib import Path
from typing import Any
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.course import Course


def normalize_course(row: dict[str, Any]) -> dict[str, Any]:
    course_no = row.get("course_no") or row.get("Course Code") or row.get("course_code")
    title = row.get("title") or row.get("Course Name") or row.get("course_name")
    return {
        "course_no": str(course_no).strip(),
        "title": str(title).strip(),
        "cr_hrs": int(row.get("cr_hrs") or row.get("credits") or 0),
        "faculty": str(row.get("faculty") or "Unknown").strip(),
        "department": str(row.get("department") or "Unknown").strip(),
        "prerequisites": row.get("prerequisites") or None,
        "description": row.get("description") or None,
        "is_active": bool(row.get("is_active", True)),
    }


def load_courses(path: Path) -> list[dict[str, Any]]:
    if path.suffix.lower() == ".json":
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError("JSON course seed file must contain a list of course objects")
        return [normalize_course(item) for item in data]
    if path.suffix.lower() == ".csv":
        with path.open(newline="", encoding="utf-8") as file:
            return [normalize_course(row) for row in csv.DictReader(file)]
    if path.suffix.lower() == ".xlsx":
        return [normalize_course(row) for row in load_xlsx_rows(path)]
    raise ValueError("Course seed file must be .csv, .json, or .xlsx")


def load_xlsx_rows(path: Path) -> list[dict[str, Any]]:
    ns = {"a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    rel_ns = {"r": "http://schemas.openxmlformats.org/package/2006/relationships"}
    with ZipFile(path) as archive:
        shared_strings = read_shared_strings(archive, ns)
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        first_sheet = workbook.find("a:sheets/a:sheet", ns)
        if first_sheet is None:
            return []
        relationship_id = first_sheet.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels.findall("r:Relationship", rel_ns)}
        target = targets[relationship_id]
        sheet_path = "xl/" + target.lstrip("/") if not target.startswith("xl/") else target
        sheet = ET.fromstring(archive.read(sheet_path))

        rows = []
        for row in sheet.findall("a:sheetData/a:row", ns):
            rows.append([cell_value(cell, shared_strings, ns) for cell in row.findall("a:c", ns)])
        if not rows:
            return []
        headers = [str(value).strip() for value in rows[0]]
        return [dict(zip(headers, row, strict=False)) for row in rows[1:] if any(row)]


def read_shared_strings(archive: ZipFile, ns: dict[str, str]) -> list[str]:
    if "xl/sharedStrings.xml" not in archive.namelist():
        return []
    root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    values = []
    for item in root.findall("a:si", ns):
        values.append("".join(text.text or "" for text in item.findall(".//a:t", ns)))
    return values


def cell_value(cell: ET.Element, shared_strings: list[str], ns: dict[str, str]) -> str | None:
    value = cell.find("a:v", ns)
    if value is None:
        inline = cell.find(".//a:t", ns)
        return inline.text if inline is not None else None
    if cell.attrib.get("t") == "s":
        return shared_strings[int(value.text or "0")]
    return value.text


def upsert_courses(db: Session, courses: list[dict[str, Any]]) -> int:
    changed = 0
    for item in courses:
        course = db.scalar(select(Course).where(Course.course_no == item["course_no"]))
        if course is None:
            db.add(Course(**item))
            changed += 1
            continue
        for key, value in item.items():
            setattr(course, key, value)
        changed += 1
    db.commit()
    return changed


def seed_courses(path: Path) -> int:
    courses = load_courses(path)
    db = SessionLocal()
    try:
        return upsert_courses(db, courses)
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed the course catalog from a CSV or JSON file.")
    parser.add_argument("path", type=Path, help="Path to a .csv or .json course seed file inside the container.")
    args = parser.parse_args()
    changed = seed_courses(args.path)
    print(f"Seeded {changed} course rows from {args.path}")


if __name__ == "__main__":
    main()
