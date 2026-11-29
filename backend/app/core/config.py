from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
 PROJECT_NAME: str = "Global Event Tracker (GET) API"
 EONET_BASE_URL: str = "https://eonet.gsfc.nasa.gov/api/v3/"
 CORS_ORIGINS: list[str] = ["http://localhost:5173"]

 model_config = SettingsConfigDict (env_prefix="GET_APP_")

settings = Settings()
