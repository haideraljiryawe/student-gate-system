from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    project_name: str = "University Forms Management System"
    database_url: str
    jwt_secret: str
    jwt_expire_minutes: int = 60
    incomplete_grade_deadline: str = "auto"
    pdf_min_status: str = "approved"
    cors_origins: list[str] = ["http://localhost:5174"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
