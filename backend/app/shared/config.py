from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "local"
    postgres_host: str = "db"
    postgres_port: int = 5432
    postgres_db: str = "nature"
    postgres_user: str = "nature"
    postgres_password: str = "change-me"
    app_port: int = 8000
    log_level: str = "INFO"
    max_upload_mb: int = 10
    run_migrations_on_start: bool = True
    frontend_dist_dir: str | None = None

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


def get_settings() -> Settings:
    return Settings()
