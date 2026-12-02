from supabase import create_client, Client
from app.config import settings
import logging

logger = logging.getLogger("uvicorn.error")

try:
    supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
    logger.info("Supabase client initialized successfully with service role key.")
except Exception as e:
    logger.error(f"Failed to initialize Supabase client: {e}")
    supabase = None
