from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    PROJECT_NAME: str = "THE LAW GO API"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    
    # Supabase credentials (loaded from .env / environment variables)
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""
    SUPABASE_ANON_KEY: str = ""
    
    # JWT Auth
    JWT_SECRET: str = ""
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # CORS
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://the-law-go.netlify.app",
        "https://thelawgo.netlify.app",
        "*"
    ]

    model_config = SettingsConfigDict(
        env_file=(".env.local", ".env"),
        extra="ignore"
    )


settings = Settings()
