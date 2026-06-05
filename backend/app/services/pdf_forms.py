from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from io import BytesIO
from typing import Iterable

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.add_drop import CourseEntry
from app.models.approval import Approval
from app.models.enums import CourseAction, FormType
from app.models.form_request import FormRequest

PAGE_WIDTH, _ = A4
CONTENT_WIDTH = PAGE_WIDTH - 30 * mm


def generate_request_pdf(request: FormRequest) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=15 * mm,
        leftMargin=15 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title=f"Request {request.id} PDF",
    )
    styles = _styles()
    story = [
        *_header(request, styles),
        Spacer(1, 5 * mm),
        _section_title("Student Information", styles),
        _student_info_table(request, styles),
        Spacer(1, 5 * mm),
        _section_title(_form_title(request), styles),
        *_form_body(request, styles),
        Spacer(1, 5 * mm),
        _section_title("Approvals", styles),
        _approvals_table(request.approvals, styles),
        Spacer(1, 5 * mm),
        _section_title("For Official Use", styles),
        _official_use_table(request, styles),
    ]
    doc.build(story)
    return buffer.getvalue()


def _styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle("FormTitle", parent=base["Title"], fontName="Helvetica-Bold", fontSize=14, leading=17, alignment=1),
        "subtitle": ParagraphStyle("FormSubtitle", parent=base["Normal"], fontSize=9, leading=11, alignment=1),
        "small": ParagraphStyle("Small", parent=base["Normal"], fontSize=7, leading=9),
        "label": ParagraphStyle("Label", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=7, leading=9),
        "cell": ParagraphStyle("Cell", parent=base["Normal"], fontSize=7, leading=9),
        "section": ParagraphStyle("Section", parent=base["Heading3"], fontName="Helvetica-Bold", fontSize=9, leading=11),
    }


def _header(request: FormRequest, styles: dict[str, ParagraphStyle]) -> list:
    # ReportLab needs extra bidi/shaping libraries and an Arabic font for correct Arabic rendering.
    # This slim container does not include that stack, so the Arabic header is omitted to avoid broken glyph order.
    table = Table(
        [
            [p(f"Form Code: {_form_code(request.form_type)}", styles["small"]), p("American University of Madaba", styles["title"]), p("Version: 1.0", styles["small"])],
            ["", p("Admission and Registration Department", styles["subtitle"]), ""],
        ],
        colWidths=[38 * mm, CONTENT_WIDTH - 76 * mm, 38 * mm],
    )
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.8, colors.black),
                ("INNERGRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#d1d5db")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f9fafb")),
            ]
        )
    )
    return [table]


def _section_title(text: str, styles: dict[str, ParagraphStyle]) -> Paragraph:
    return p(text, styles["section"])


def _student_info_table(request: FormRequest, styles: dict[str, ParagraphStyle]) -> Table:
    student = request.student
    user = student.user if student is not None else None
    visitor = "Visitor" if request.add_drop_detail is not None and request.add_drop_detail.is_visitor else "Regular"
    rows = [
        ["Student Univ. ID", _blank(student.univ_id if student else None), "Student's Name", _blank(user.name if user else None)],
        ["Faculty", _blank(student.faculty if student else None), "Major", _blank(student.major if student else None)],
        ["Mobile #", _blank(student.mobile if student else None), "Regular/Visitor", visitor],
        ["Semester", _blank(request.semester.value), "Academic Year", _blank(request.academic_year)],
    ]
    return _label_value_table(rows, styles)


def _form_body(request: FormRequest, styles: dict[str, ParagraphStyle]) -> list:
    if request.form_type == FormType.ADD_DROP:
        return _add_drop_body(request, styles)
    if request.form_type == FormType.CHANGE_MAJOR:
        return _change_major_body(request, styles)
    return _incomplete_grade_body(request, styles)


def _add_drop_body(request: FormRequest, styles: dict[str, ParagraphStyle]) -> list:
    dropped = [entry for entry in request.course_entries if entry.action == CourseAction.DROP]
    added = [entry for entry in request.course_entries if entry.action == CourseAction.ADD]
    total = request.add_drop_detail.total_credits_after if request.add_drop_detail else None
    return [
        p("Courses to be dropped", styles["label"]),
        _course_table(dropped, styles),
        Spacer(1, 3 * mm),
        p("Courses to be added", styles["label"]),
        _course_table(added, styles),
        Spacer(1, 3 * mm),
        _label_value_table([["Total number of credit hours after Add/Drop", _blank(total), "", ""]], styles),
    ]


def _change_major_body(request: FormRequest, styles: dict[str, ParagraphStyle]) -> list:
    detail = request.change_major_detail
    rows = [
        ["From Faculty", _blank(detail.from_faculty if detail else None), "From Major", _blank(detail.from_major if detail else None)],
        ["To Faculty", _blank(detail.to_faculty if detail else None), "To Major", _blank(detail.to_major if detail else None)],
        ["Effective Semester", _blank(request.semester.value), "Academic Year", _blank(request.academic_year)],
        ["Cumulative Avg.", _blank(detail.cumulative_avg if detail else None), "High School Avg.", _blank(detail.high_school_avg if detail else None)],
        ["High School Stream", _blank(detail.high_school_stream if detail else None), "Year Obtained", _blank(detail.year_obtained if detail else None)],
        ["Total Passed Credits", _blank(detail.total_passed_credits if detail else None), "", ""],
    ]
    return [_label_value_table(rows, styles)]


def _incomplete_grade_body(request: FormRequest, styles: dict[str, ParagraphStyle]) -> list:
    detail = request.incomplete_grade_detail
    rows = [
        ["Course No.", _blank(detail.course_no if detail else None), "Course Title", _blank(detail.course_title if detail else None)],
        ["Section", _blank(detail.section if detail else None), "Reason", _blank(detail.reason if detail else None)],
        ["Midterm 30%", _blank(detail.midterm if detail else None), "Participation/Assignments/Quizzes 10%", _blank(detail.participation if detail else None)],
        ["Project 20%", _blank(detail.project if detail else None), "Makeup Exam Day/Date/Time", _blank(_format_datetime(detail.makeup_exam_datetime) if detail else None)],
    ]
    return [_label_value_table(rows, styles)]


def _course_table(entries: Iterable[CourseEntry], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [["Course No", "Course Title", "Cr. Hrs.", "Section"]]
    for entry in entries:
        rows.append([entry.course_no, entry.title, _blank(entry.cr_hrs), _blank(entry.section)])
    if len(rows) == 1:
        rows.append(["", "", "", ""])
    table = Table(_paragraph_rows(rows, styles), colWidths=[28 * mm, CONTENT_WIDTH - 78 * mm, 25 * mm, 25 * mm])
    table.setStyle(_grid_style(header=True))
    return table


def _approvals_table(approvals: Iterable[Approval], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [["Role", "Name", "Decision", "Signature", "Date"]]
    for approval in sorted(approvals, key=lambda item: item.sequence_order):
        rows.append([approval.approver_role.value, approval.approver_name, approval.decision.value, _blank(approval.signature), _blank(_format_datetime(approval.decided_at))])
    if len(rows) == 1:
        rows.append(["", "", "", "", ""])
    table = Table(_paragraph_rows(rows, styles), colWidths=[28 * mm, 38 * mm, 28 * mm, 45 * mm, CONTENT_WIDTH - 139 * mm])
    table.setStyle(_grid_style(header=True))
    return table


def _official_use_table(request: FormRequest, styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        ["Entered by", _blank(request.entered_by_name), "Signature", _blank(request.entered_signature), "Date", _blank(_format_datetime(request.entered_at))],
        ["Confirmed by", _blank(request.confirmed_by_name), "Signature", _blank(request.confirmed_signature), "Date", _blank(_format_datetime(request.confirmed_at))],
    ]
    table = Table(_paragraph_rows(rows, styles), colWidths=[24 * mm, 36 * mm, 22 * mm, 38 * mm, 18 * mm, CONTENT_WIDTH - 138 * mm])
    table.setStyle(_grid_style(header=False))
    return table


def _label_value_table(rows: list[list[object]], styles: dict[str, ParagraphStyle]) -> Table:
    table = Table(_paragraph_rows(rows, styles), colWidths=[38 * mm, 52 * mm, 38 * mm, CONTENT_WIDTH - 128 * mm])
    table.setStyle(_grid_style(header=False))
    return table


def _paragraph_rows(rows: list[list[object]], styles: dict[str, ParagraphStyle]) -> list[list[Paragraph]]:
    out = []
    for row_index, row in enumerate(rows):
        style = styles["label"] if row_index == 0 and len(rows) > 2 else styles["cell"]
        out.append([p(_blank(value), style) for value in row])
    return out


def _grid_style(*, header: bool) -> TableStyle:
    commands = [
        ("BOX", (0, 0), (-1, -1), 0.7, colors.black),
        ("INNERGRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#9ca3af")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]
    if header:
        commands.extend([("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e5e7eb")), ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold")])
    return TableStyle(commands)


def _form_title(request: FormRequest) -> str:
    return {
        FormType.ADD_DROP: "Add / Drop Form",
        FormType.CHANGE_MAJOR: "Change of Major Form",
        FormType.INCOMPLETE_GRADE: "Incomplete Grade Request Form",
    }[request.form_type]


def _form_code(form_type: FormType) -> str:
    return {
        FormType.ADD_DROP: "ARD 03",
        FormType.CHANGE_MAJOR: "ARD 013",
        FormType.INCOMPLETE_GRADE: "ARD 06",
    }[form_type]


def _format_datetime(value: datetime | None) -> str:
    if value is None:
        return ""
    return value.strftime("%Y-%m-%d %H:%M")


def _blank(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, Decimal):
        return str(value)
    return str(value)


def p(text: str, style: ParagraphStyle) -> Paragraph:
    safe = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return Paragraph(safe, style)
