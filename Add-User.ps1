$Name = "New Student"
$Email = "newstudent@aum.local"
$Password = "Pass123!"

# student, advisor, instructor, dean, registrar
$Role = "student"

# ignore if not s
$UniversityId = "20260001"
$StudentFaculty = "IT"
$StudentMajor = "Software Engineering"
$StudentMobile = "0791234567"
$IsSpecialStudy = $false

# Dean - IT or Engineering.
$DeanFaculty = "IT"

$ErrorActionPreference = "Stop"

$payload = @{
  name = $Name
  email = $Email
  password = $Password
  role = $Role
  university_id = $UniversityId
  student_faculty = $StudentFaculty
  student_major = $StudentMajor
  student_mobile = $StudentMobile
  is_special_study = $IsSpecialStudy
  dean_faculty = $DeanFaculty
} | ConvertTo-Json -Compress

$payload | docker compose exec -T backend python -m app.create_user
