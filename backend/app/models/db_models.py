import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, JSON, ForeignKey
from sqlalchemy.orm import declarative_base

Base = declarative_base()
def now(): return datetime.datetime.now(datetime.timezone.utc)

class ModelRecord(Base):
    __tablename__ = "models"
    id = Column(String, primary_key=True)          # catalog id, e.g. "f5-tts"
    name = Column(String, nullable=False)
    model_type = Column(String, nullable=False)    # tts | stt
    repository = Column(String)
    version = Column(String)
    license = Column(String)
    installation_path = Column(String, nullable=True)
    installation_status = Column(String, default="not_installed")  # not_installed|downloading|installed|failed
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=now)

class VoiceProfile(Base):
    __tablename__ = "voice_profiles"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    model_id = Column(String, ForeignKey("models.id"))
    reference_audio_path = Column(String)
    language = Column(String)
    profile_metadata = Column(JSON, default=dict)
    created_at = Column(DateTime, default=now)

class Generation(Base):
    __tablename__ = "generations"
    id = Column(Integer, primary_key=True, autoincrement=True)
    model_id = Column(String, ForeignKey("models.id"))
    voice_profile_id = Column(Integer, ForeignKey("voice_profiles.id"), nullable=True)
    input_text = Column(String)
    output_audio_path = Column(String)
    duration = Column(Float, nullable=True)
    generation_time = Column(Float, nullable=True)
    created_at = Column(DateTime, default=now)

class Transcription(Base):
    __tablename__ = "transcriptions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    model_id = Column(String, ForeignKey("models.id"))
    source_path = Column(String)
    text = Column(String)
    segments = Column(JSON, default=list)
    language = Column(String, nullable=True)
    created_at = Column(DateTime, default=now)

class Recording(Base):
    __tablename__ = "recordings"
    id = Column(Integer, primary_key=True, autoincrement=True)
    filename = Column(String)
    file_path = Column(String)
    duration = Column(Float, nullable=True)
    format = Column(String)
    created_at = Column(DateTime, default=now)
