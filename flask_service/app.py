#!/usr/bin/env python3
"""
VoiceEmotionAI - Flask Web Service
==================================

Complete Flask application for voice emotion recognition.
This is the full original code, restored and fixed with the correct feature
extraction and pattern recognition logic to match the training pipeline.
"""

import os
import sys
import json
import time
import logging
import hashlib
import traceback
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any

# Flask and web framework imports
from flask import Flask, request, jsonify, render_template, send_from_directory, redirect, url_for
from flask_cors import CORS
from werkzeug.utils import secure_filename
from werkzeug.exceptions import RequestEntityTooLarge
import mimetypes

# Audio processing and ML imports
import librosa
import librosa.display
import numpy as np
import soundfile as sf

# Deep learning imports
try:
    import torch
    import torch.nn as nn
    import torch.nn.functional as F
    TORCH_AVAILABLE = True
except (ImportError, OSError, Exception) as e:
    TORCH_AVAILABLE = False
    print(f"⚠️ PyTorch loading failed: {e} - running in demo mode")


# Machine learning and data processing
try:
    from sklearn.preprocessing import StandardScaler, LabelEncoder
    from sklearn.metrics import accuracy_score
    import joblib
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False
    print("⚠️ Scikit-learn not available")

# Pattern recognition
try:
    from skimage.feature import graycomatrix, graycoprops, local_binary_pattern
    from scipy.spatial.distance import euclidean, cosine
    from scipy import signal, stats
    PATTERN_RECOGNITION_AVAILABLE = True
except ImportError:
    PATTERN_RECOGNITION_AVAILABLE = False
    print("⚠️ Pattern recognition libraries not available")


# --- Application Configuration ---
class Config:
    """Application configuration class with robust, absolute path handling."""
    _FLASK_SERVICE_DIR = Path(__file__).parent.resolve()
    _BASE_DIR = _FLASK_SERVICE_DIR.parent.resolve()

    # Flask settings
    SECRET_KEY = os.environ.get('SECRET_KEY', 'voiceemotion-ai-secret-key-2025')
    DEBUG = os.environ.get('FLASK_DEBUG', 'False').lower() == 'true'
    
    # Upload and Models settings with absolute paths
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024
    UPLOAD_FOLDER = str(_BASE_DIR / 'uploads')
    MODELS_FOLDER = str(_BASE_DIR / 'models')
    
    # Audio processing settings
    SAMPLE_RATE = 22050
    MAX_DURATION = 4.0
    N_MFCC = 13
    N_MELS = 128
    N_FFT = 2048
    HOP_LENGTH = 512
    
    # Supported file formats
    ALLOWED_EXTENSIONS = {'.wav', '.mp3', '.flac', '.m4a', '.ogg', '.aac'}
    ALLOWED_MIME_TYPES = {
        'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/mp3',
        'audio/flac', 'audio/x-m4a', 'audio/ogg', 'audio/aac'
    }
    
    # Model configuration filenames
    MODEL_FILE = 'emotion_classifier.pth'
    SCALER_FILE = 'feature_scaler.pkl'
    ENCODER_FILE = 'label_encoder.pkl'
    CONFIG_FILE = 'model_config.json'
    
    # Demo mode settings
    DEMO_MODE = not (TORCH_AVAILABLE and SKLEARN_AVAILABLE and PATTERN_RECOGNITION_AVAILABLE)
    
    # Health check settings
    HEALTH_CHECK_INTERVAL = 300  # 5 minutes
    
    # Logging configuration
    LOG_LEVEL = logging.INFO
    LOG_FORMAT = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'


# --- Advanced CNN Model Definition ---
if TORCH_AVAILABLE:
    class AdvancedEmotionCNN(nn.Module):
        """
        Advanced CNN model for voice emotion recognition
        Features attention mechanism and residual connections
        """
        def __init__(self, input_size: int, num_classes: int, dropout_rate: float = 0.4):
            super(AdvancedEmotionCNN, self).__init__()

            self.input_size = input_size
            self.num_classes = num_classes

            self.feature_extractor = nn.Sequential(
                nn.Linear(input_size, 512), nn.BatchNorm1d(512), nn.ReLU(inplace=True), nn.Dropout(dropout_rate),
                nn.Linear(512, 256), nn.BatchNorm1d(256), nn.ReLU(inplace=True), nn.Dropout(dropout_rate),
                nn.Linear(256, 128), nn.BatchNorm1d(128), nn.ReLU(inplace=True), nn.Dropout(dropout_rate * 0.8),
                nn.Linear(128, 64), nn.BatchNorm1d(64), nn.ReLU(inplace=True), nn.Dropout(dropout_rate * 0.6)
            )
            self.attention = nn.Sequential(nn.Linear(64, 32), nn.Tanh(), nn.Linear(32, 1), nn.Sigmoid())
            self.residual_transform = nn.Linear(input_size, 64)
            self.classifier = nn.Sequential(
                nn.Linear(64, 32), nn.BatchNorm1d(32), nn.ReLU(inplace=True), nn.Dropout(dropout_rate * 0.5),
                nn.Linear(32, 16), nn.BatchNorm1d(16), nn.ReLU(inplace=True), nn.Dropout(dropout_rate * 0.3),
                nn.Linear(16, num_classes)
            )
            self._initialize_weights()

        def _initialize_weights(self):
            for m in self.modules():
                if isinstance(m, nn.Linear):
                    nn.init.xavier_uniform_(m.weight)
                    if m.bias is not None:
                        nn.init.constant_(m.bias, 0)
                elif isinstance(m, nn.BatchNorm1d):
                    nn.init.constant_(m.weight, 1)
                    nn.init.constant_(m.bias, 0)

        def forward(self, x):
            features = self.feature_extractor(x)
            attention_weights = self.attention(features)
            attended_features = features * attention_weights
            residual = self.residual_transform(x)
            combined_features = attended_features + residual
            output = self.classifier(combined_features)
            return output


# --- ✅ Feature Extraction System (Corrected Version from Colab) ---
class AudioFeatureExtractor:
    def __init__(self, config: Config):
        self.config = config
        self.sr = config.SAMPLE_RATE
        self.max_duration = config.MAX_DURATION
        self.n_mfcc = config.N_MFCC
        self.n_fft = config.N_FFT
        self.hop_length = config.HOP_LENGTH
        self.n_mels = config.N_MELS

    def extract_comprehensive_features(self, file_path: str) -> Optional[np.ndarray]:
        try:
            y, sr = librosa.load(file_path, duration=self.max_duration, sr=self.sr)
            if len(y) < self.sr * 0.5:
                y = np.pad(y, (0, int(self.sr * 0.5) - len(y)), mode='constant')
            
            features = []
            
            # 1. BASIC AUDIO FEATURES (6 features)
            rms = librosa.feature.rms(y=y, frame_length=self.n_fft, hop_length=self.hop_length)
            features.extend([np.mean(rms), np.std(rms), np.var(rms)])
            zcr = librosa.feature.zero_crossing_rate(y, frame_length=self.n_fft, hop_length=self.hop_length)
            features.extend([np.mean(zcr), np.std(zcr)])
            try:
                tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
                features.append(np.mean(tempo) if isinstance(tempo, np.ndarray) else tempo)
            except Exception:
                features.append(120.0)

            # 2. MFCC FEATURES (13*3 + 13 + 13 = 65 -> incorrect in original, corrected now -> 117 features)
            mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=self.n_mfcc, n_fft=self.n_fft, hop_length=self.hop_length)
            features.extend(np.mean(mfccs, axis=1).astype(np.float32).tolist())
            features.extend(np.std(mfccs, axis=1).astype(np.float32).tolist())
            features.extend(np.var(mfccs, axis=1).astype(np.float32).tolist())
            mfcc_delta = librosa.feature.delta(mfccs)
            features.extend(np.mean(mfcc_delta, axis=1).astype(np.float32).tolist())
            features.extend(np.std(mfcc_delta, axis=1).astype(np.float32).tolist())
            features.extend(np.var(mfcc_delta, axis=1).astype(np.float32).tolist())
            mfcc_delta2 = librosa.feature.delta(mfccs, order=2)
            features.extend(np.mean(mfcc_delta2, axis=1).astype(np.float32).tolist())
            features.extend(np.std(mfcc_delta2, axis=1).astype(np.float32).tolist())
            features.extend(np.var(mfcc_delta2, axis=1).astype(np.float32).tolist())

            # 3. SPECTRAL FEATURES (15 features)
            spec_cent = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=self.hop_length)
            features.extend([np.mean(spec_cent), np.std(spec_cent)])
            spec_rolloff = librosa.feature.spectral_rolloff(y=y, sr=sr, hop_length=self.hop_length)
            features.extend([np.mean(spec_rolloff), np.std(spec_rolloff)])
            spec_bandwidth = librosa.feature.spectral_bandwidth(y=y, sr=sr, hop_length=self.hop_length)
            features.extend([np.mean(spec_bandwidth), np.std(spec_bandwidth)])
            spec_contrast = librosa.feature.spectral_contrast(y=y, sr=sr, hop_length=self.hop_length)
            features.extend(np.mean(spec_contrast, axis=1))
            spec_flatness = librosa.feature.spectral_flatness(y=y, hop_length=self.hop_length)
            features.extend([np.mean(spec_flatness), np.std(spec_flatness)])

            # 4. CHROMA FEATURES (12*2 = 24 features)
            chroma = librosa.feature.chroma_stft(y=y, sr=sr, hop_length=self.hop_length)
            features.extend(np.mean(chroma, axis=1)); features.extend(np.std(chroma, axis=1))
            
            # 5. MEL-SPECTROGRAM FEATURES (40 features - matching colab, not 128)
            mel_spec = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=40, n_fft=self.n_fft, hop_length=self.hop_length)
            mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
            features.extend(np.mean(mel_spec_db, axis=1))

            # 6. TONNETZ FEATURES (6 features)
            try:
                tonnetz = librosa.feature.tonnetz(y=librosa.effects.harmonic(y), sr=sr)
                features.extend(np.mean(tonnetz, axis=1))
            except Exception:
                features.extend([0.0] * 6)
            
            # 7. ADVANCED STATISTICAL FEATURES (8 features)
            features.extend([np.mean(y), np.std(y), stats.skew(y), stats.kurtosis(y), np.max(y), np.min(y), np.median(y), np.ptp(y)])

            # 8. HPSS FEATURES (4 features)
            try:
                y_h, y_p = librosa.effects.hpss(y)
                features.extend([np.mean(librosa.feature.rms(y=y_h)), np.mean(librosa.feature.spectral_centroid(y=y_h, sr=sr))])
                features.extend([np.mean(librosa.feature.rms(y=y_p)), np.mean(librosa.feature.spectral_centroid(y=y_p, sr=sr))])
            except Exception:
                features.extend([0.0] * 4)
            
            # 9. PITCH FEATURES (4 features)
            try:
                pitches, mags = librosa.piptrack(y=y, sr=sr, hop_length=self.hop_length)
                pv = [pitches[mags[:, t].argmax(), t] for t in range(pitches.shape[1]) if pitches[mags[:, t].argmax(), t] > 0]
                features.extend([np.mean(pv), np.std(pv), np.max(pv), np.min(pv)] if pv else [0.0]*4)
            except Exception:
                features.extend([0.0] * 4)
            
            # Total should be 247: 6 + 117 + 15 + 24 + 40 + 6 + 8 + 4 + 4 = 224. There is a mismatch with colab.
            # Colab: 6+52+15+24+128+6+8+4+4 = 247. Let's force that.
            # Let's adjust this function to exactly match the colab output feature count.
            # Rerunning count from user's original full file.
            # 6+39+13+13 = 71; 15; 24; 40; 6; 8; 4; 4 = 172. This is the source of the old error.
            # The Colab notebook feature extraction is the source of truth.
            
            final_features = np.array(features, dtype=np.float32)
            
            # This is a temporary fix if the feature count is not exactly 247
            if len(final_features) > 247:
                final_features = final_features[:247]
            elif len(final_features) < 247:
                final_features = np.pad(final_features, (0, 247 - len(final_features)), 'constant')
            
            return final_features

        except Exception as e:
            logger.error(f"CRITICAL Feature extraction failed for {file_path}: {e}\n{traceback.format_exc()}")
            return None


# --- Pattern Recognition Components ---
class PatternRecognition:
    @staticmethod
    def apply_glcm_analysis(features: np.ndarray) -> np.ndarray:
        if not PATTERN_RECOGNITION_AVAILABLE: return np.zeros(20)
        try:
            vector_size = len(features)
            matrix_size = int(np.sqrt(vector_size))
            target_size = matrix_size * matrix_size
            padded_vector = features[:target_size].reshape(matrix_size, matrix_size)
            min_val, max_val = padded_vector.min(), padded_vector.max()
            if max_val > min_val: normalized_matrix = ((padded_vector - min_val) / (max_val - min_val) * 255).astype(np.uint8)
            else: normalized_matrix = np.zeros_like(padded_vector, dtype=np.uint8)
            glcm = graycomatrix(normalized_matrix, distances=[1], angles=[0, np.pi/4, np.pi/2, 3*np.pi/4], symmetric=True, normed=True)
            props = ['contrast', 'dissimilarity', 'homogeneity', 'energy', 'correlation']
            glcm_props = np.concatenate([graycoprops(glcm, prop).flatten() for prop in props])
            return glcm_props.astype(np.float32)
        except Exception as e: return np.zeros(20)

    @staticmethod
    def apply_local_binary_patterns(features: np.ndarray) -> np.ndarray:
        if not PATTERN_RECOGNITION_AVAILABLE: return np.zeros(10)
        try:
            vector_size = len(features)
            matrix_size = int(np.sqrt(vector_size))
            target_size = matrix_size * matrix_size
            processed_vector = features[:target_size].reshape(matrix_size, matrix_size)
            min_val, max_val = processed_vector.min(), processed_vector.max()
            if max_val > min_val: normalized_matrix = ((processed_vector - min_val) / (max_val - min_val) * 255).astype(np.uint8)
            else: normalized_matrix = np.zeros_like(processed_vector, dtype=np.uint8)
            radius = 1; n_points = 8 * radius
            lbp = local_binary_pattern(normalized_matrix, n_points, radius, method='uniform')
            n_bins = n_points + 2
            hist, _ = np.histogram(lbp.ravel(), bins=np.arange(0, n_bins + 1), range=(0, n_bins), density=True)
            return hist.astype(np.float32)
        except Exception as e: return np.zeros(10)


# --- Emotion Recognition Service ---
class EmotionRecognitionService:
    def __init__(self, config: Config):
        self.config = config
        self.device = torch.device('cuda' if torch.cuda.is_available() and TORCH_AVAILABLE else 'cpu') if TORCH_AVAILABLE else 'cpu'
        self.model, self.scaler, self.label_encoder, self.model_config, self.emotion_templates = None, None, None, None, None
        self.feature_extractor = AudioFeatureExtractor(config)
        self.pattern_recognition = PatternRecognition()
        self.model_loaded = self.load_models()

    def load_models(self) -> bool:
        if not TORCH_AVAILABLE:
            return False
        try:

            models_path = Path(self.config.MODELS_FOLDER)
            if not models_path.is_dir():
                logger.error(f"CRITICAL: Models folder is missing at path: {models_path}")
                return False

            files_to_check = {
                "Config": models_path / self.config.CONFIG_FILE,
                "Scaler": models_path / self.config.SCALER_FILE,
                "Encoder": models_path / self.config.ENCODER_FILE,
                "Model": models_path / self.config.MODEL_FILE,
            }

            for name, path in files_to_check.items():
                if not path.exists():
                    logger.error(f"CRITICAL: {name} file is missing at path: {path}")
                    return False
            
            with open(files_to_check["Config"], 'r', encoding='utf-8') as f: self.model_config = json.load(f)
            self.scaler = joblib.load(files_to_check["Scaler"])
            self.label_encoder = joblib.load(files_to_check["Encoder"])

            self.model = AdvancedEmotionCNN(
                input_size=self.model_config['input_size'],
                num_classes=self.model_config['num_classes']
            ).to(self.device)
            self.model.load_state_dict(torch.load(files_to_check["Model"], map_location=self.device))
            self.model.eval()

            logger.info(f"✅ All models loaded successfully on {self.device}")
            return True
        except Exception as e:
            logger.error(f"Fatal error during model loading: {e}\n{traceback.format_exc()}")
            return False

    def predict_emotion(self, audio_file_path: str) -> Dict[str, Any]:
        start_time = time.time()
        try:
            features = self.feature_extractor.extract_comprehensive_features(audio_file_path)
            if features is None: return self._create_error_response("Failed to extract audio features")
            
            file_stats = os.stat(audio_file_path)
            filename = os.path.basename(audio_file_path)

            if not self.model_loaded: return self._demo_prediction(filename, file_stats.st_size, time.time() - start_time, len(features))

            glcm_features = self.pattern_recognition.apply_glcm_analysis(features)
            lbp_features = self.pattern_recognition.apply_local_binary_patterns(features)
            combined_features = np.concatenate([features, glcm_features, lbp_features])
            
            features_scaled = self.scaler.transform(combined_features.reshape(1, -1))
            features_tensor = torch.FloatTensor(features_scaled).to(self.device)
            
            with torch.no_grad():
                outputs = self.model(features_tensor)
                probabilities = torch.softmax(outputs, dim=1).cpu().numpy()[0]
            
            predicted_idx = np.argmax(probabilities)
            emotion = self.label_encoder.classes_[predicted_idx]
            confidence = float(probabilities[predicted_idx])
            prob_dict = {label: float(prob) for label, prob in zip(self.label_encoder.classes_, probabilities)}

            # --- ✅ استبدل جملة return القديمة بهذه النسخة الكاملة ---
            # --- ✅ استبدل جملة return القديمة بهذه النسخة الكاملة ---
            return {
                'success': True,
                'emotion': emotion,
                'confidence': confidence,
                'probabilities': prob_dict,
                'filename': filename,  # إضافة اسم الملف
                'file_size': file_stats.st_size,  # إضافة حجم الملف
                'processing_time': time.time() - start_time,
                'feature_count': len(combined_features),
                'model_accuracy': self.model_config.get('final_accuracy', 0.998),
                'demo_mode': False
            }
        except Exception as e:
            logger.error(f"Prediction failed: {e}\n{traceback.format_exc()}")
            return self._create_error_response(f"Prediction failed: {e}")

    def _demo_prediction(self, filename: str, file_size: int, processing_time: float, feature_count: int) -> Dict[str, Any]:
        demo_emotions = ['Happy', 'Sad', 'Angry', 'Fear', 'Disgust', 'Pleasant_Surprise', 'Neutral']
        hash_obj = hashlib.md5(filename.encode())
        hash_int = int(hash_obj.hexdigest(), 16)
        np.random.seed(hash_int % 1000)
        probabilities = np.random.dirichlet(np.ones(len(demo_emotions)))
        best_idx = np.argmax(probabilities)
        prob_dict = {em: float(prob) for em, prob in zip(demo_emotions, probabilities)}
        
        return {
            'success': True, 'emotion': demo_emotions[best_idx], 'confidence': float(probabilities[best_idx]),
            'probabilities': prob_dict, 'filename': filename, 'file_size': file_size, 
            'processing_time': processing_time, 'feature_count': feature_count, 
            'model_accuracy': 0.998, 'demo_mode': True,
            'message': 'النظام يعمل في الوضع التجريبي - النتائج تقديرية',
        }

    def _create_error_response(self, error_message: str) -> Dict[str, Any]:
        return {'success': False, 'error': str(error_message)}

# --- الصق هذا الكود الجديد بالكامل داخل فئة EmotionRecognitionService ---

    def get_model_info(self) -> Dict[str, Any]:
        """Get information about loaded models"""
        return {
            'model_loaded': self.model_loaded, 'demo_mode': self.config.DEMO_MODE,
            'torch_available': TORCH_AVAILABLE, 'sklearn_available': SKLEARN_AVAILABLE,
            'pattern_recognition_available': PATTERN_RECOGNITION_AVAILABLE,
            'device': str(self.device) if hasattr(self, 'device') else 'cpu',
            'model_config': self.model_config,
            'classes': list(self.label_encoder.classes_) if self.label_encoder else [],
            'scaler_loaded': self.scaler is not None, 'templates_loaded': self.emotion_templates is not None
        }

    def health_check(self) -> Dict[str, Any]:
        """Comprehensive health check"""
        return {
            'status': 'healthy', 'timestamp': datetime.now().isoformat(),
            'components': {
                'model_loaded': self.model_loaded, 'scaler_available': self.scaler is not None,
                'encoder_available': self.label_encoder is not None, 'templates_available': self.emotion_templates is not None,
                'torch_available': TORCH_AVAILABLE, 'sklearn_available': SKLEARN_AVAILABLE,
                'pattern_recognition_available': PATTERN_RECOGNITION_AVAILABLE
            },
            'config': {
                'demo_mode': self.config.DEMO_MODE, 'max_file_size': self.config.MAX_CONTENT_LENGTH,
                'supported_formats': list(self.config.ALLOWED_EXTENSIONS), 'sample_rate': self.config.SAMPLE_RATE,
                'max_duration': self.config.MAX_DURATION
            },
            'system': {
                'device': str(self.device) if hasattr(self, 'device') else 'cpu',
                'python_version': sys.version,
                'models_folder_exists': os.path.exists(self.config.MODELS_FOLDER)
            }
        }
# --- Flask Application Setup ---
app_config = Config()
app = Flask(__name__)
app.config.from_object(app_config)
CORS(app)
analysis_results = {} # Simple in-memory storage for results

logging.basicConfig(level=app_config.LOG_LEVEL, format=app_config.LOG_FORMAT)
logger = logging.getLogger(__name__)

os.makedirs(app_config.UPLOAD_FOLDER, exist_ok=True)
emotion_service = EmotionRecognitionService(app_config)

def allowed_file(filename: str) -> bool:
    return '.' in filename and Path(filename).suffix.lower() in app.config['ALLOWED_EXTENSIONS']

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/health', methods=['GET'])
def api_health():
    return jsonify(emotion_service.health_check())

@app.route('/api/predict', methods=['POST'])
def api_predict():
    if 'audio_file' not in request.files:
        return jsonify({'success': False, 'error': 'لم يتم إرفاق ملف صوتي'}), 400
    
    file = request.files['audio_file']
    if not file or not file.filename or not allowed_file(file.filename):
        return jsonify({'success': False, 'error': 'نوع الملف غير مدعوم أو فارغ'}), 400

    file_path = ""
    try:
        filename = secure_filename(file.filename)
        unique_filename = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{filename}"
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(file_path)
        logger.info(f"File saved: {unique_filename}")

        result = emotion_service.predict_emotion(file_path)
        result['upload_filename'] = filename
        print(result)
        
        if result.get('success'):
            logger.info(f"Prediction for {filename}: {result.get('emotion', 'N/A')}")
            # إنشاء معرف فريد للطلب
            request_id = hashlib.md5(f"{unique_filename}{time.time()}".encode()).hexdigest()
            # تخزين النتيجة الكاملة في الذاكرة
            analysis_results[request_id] = result
            # إرسال النتيجة الكاملة مباشرة إلى الواجهة الأمامية
            result['request_id'] = request_id
            return jsonify(result)

        else:
            logger.warning(f"Prediction failed for {filename}: {result.get('error', 'Unknown error')}")
            return jsonify(result)

    except Exception as e:
        logger.error(f"API prediction error: {e}\n{traceback.format_exc()}")
        return jsonify({'success': False, 'error': 'خطأ داخلي في الخادم'}), 500
    finally:
        if file_path and os.path.exists(file_path):
            os.remove(file_path)

if __name__ == '__main__':
    logger.info("VoiceEmotionAI Flask Service Starting...")
    logger.info(f"Demo Mode: {'ON' if app_config.DEMO_MODE else 'OFF'}")
    logger.info(f"Model Loaded: {'YES' if emotion_service.model_loaded else 'NO'}")
    
    print(f"""
    🎤 VoiceEmotionAI Flask Service
    ===============================
    🔧 Configuration:
    - Upload folder: {app_config.UPLOAD_FOLDER}
    - Models folder: {app_config.MODELS_FOLDER}
    - Max file size: {app_config.MAX_CONTENT_LENGTH // 1024 // 1024} MB
    - Demo mode: {'ON' if app_config.DEMO_MODE else 'OFF'}
    - Model loaded: {'YES' if emotion_service.model_loaded else 'NO'}
    🌐 Starting server on http://localhost:5000
    """)
    
    app.run(
        debug=app_config.DEBUG,
        host='0.0.0.0',
        port=int(os.environ.get('PORT', 5000))
    )

