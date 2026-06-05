from enum import StrEnum


class UserRole(StrEnum):
    STUDENT = "student"
    ADVISOR = "advisor"
    INSTRUCTOR = "instructor"
    DEAN = "dean"
    REGISTRAR = "registrar"


class Faculty(StrEnum):
    IT = "IT"
    ENGINEERING = "Engineering"


class FormType(StrEnum):
    ADD_DROP = "add_drop"
    CHANGE_MAJOR = "change_major"
    INCOMPLETE_GRADE = "incomplete_grade"


class Semester(StrEnum):
    FALL = "fall"
    SPRING = "spring"
    SUMMER = "summer"


class RequestStatus(StrEnum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    RECORDED = "recorded"


class CourseAction(StrEnum):
    ADD = "add"
    DROP = "drop"


class ApprovalDecision(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
