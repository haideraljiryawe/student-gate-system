# Student Gate System — Class Diagram

Updated from `backend/app/models/` (post role-restructure, courses catalog, notifications, attachments, and audit log).

```mermaid
classDiagram
    direction TB

    class User {
        +id : int
        +name : string
        +email : string
        +password_hash : string
        +role : UserRole
        +faculty : string
        +created_at : datetime
    }

    class Student {
        +id : int
        +user_id : int
        +univ_id : string
        +faculty : string
        +major : string
        +mobile : string
        +is_special_study : bool
    }

    class FormRequest {
        +id : int
        +student_id : int
        +form_type : FormType
        +semester : Semester
        +academic_year : string
        +status : RequestStatus
        +entered_by_name / entered_signature / entered_at
        +confirmed_by_name / confirmed_signature / confirmed_at
        +created_at, updated_at
    }

    class AddDropDetail {
        +total_credits_after : int
        +requires_dean_approval : bool
        +is_visitor : bool
        +student_signature : string
    }

    class CourseEntry {
        +action : CourseAction
        +course_no : string
        +title : string
        +cr_hrs : int
        +section : string
    }

    class ChangeMajorDetail {
        +from_faculty, from_major
        +to_faculty, to_major
        +cumulative_avg : decimal
        +high_school_avg : decimal
        +high_school_stream : string
        +year_obtained : int
        +total_passed_credits : int
        +student_signature : string
    }

    class IncompleteGradeDetail {
        +course_no, course_title, section
        +reason : text
        +midterm, participation, project : decimal
        +instructor_marks_entered : bool
        +instructor_marks_entered_at : datetime
        +makeup_exam_datetime : datetime
        +student_signature : string
    }

    class Approval {
        +approver_role : UserRole
        +approver_name : string
        +sequence_order : int
        +step_key : string
        +faculty : string
        +decision : ApprovalDecision
        +comment : text
        +signature : text
        +decided_at : datetime
    }

    class Attachment {
        +filename : string
        +path : string
        +content_type : string
        +size : bigint
    }

    class AuditLog {
        +action : string
        +timestamp : datetime
    }

    class Notification {
        +type : string
        +message : text
        +is_read : bool
        +created_at : datetime
    }

    class Course {
        +course_no : string
        +title : string
        +cr_hrs : int
        +faculty : string
        +department : string
        +prerequisites : text
        +description : text
        +is_active : bool
    }

    User "1" -- "0..1" Student : has profile
    Student "1" --> "*" FormRequest : submits
    FormRequest "1" --> "0..1" AddDropDetail : add/drop
    FormRequest "1" --> "*" CourseEntry : contains
    FormRequest "1" --> "0..1" ChangeMajorDetail : change major
    FormRequest "1" --> "0..1" IncompleteGradeDetail : incomplete grade
    FormRequest "1" --> "*" Approval : routed through
    FormRequest "1" --> "*" Attachment : has
    FormRequest "1" --> "*" AuditLog : logged in
    User "1" --> "*" AuditLog : acts as actor
    User "1" --> "*" Notification : receives
    FormRequest "1" ..> "*" Notification : about
    CourseEntry ..> Course : references catalog
```

## Enums

| Enum | Values |
|---|---|
| UserRole | student, advisor, instructor, dean, registrar |
| Faculty | IT, Engineering |
| FormType | add_drop, change_major, incomplete_grade |
| Semester | fall, spring, summer |
| RequestStatus | draft, submitted, under_review, approved, rejected, recorded |
| CourseAction | add, drop |
| ApprovalDecision | pending, approved, rejected |
