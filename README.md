# 🎤 VoiceEmotionAI

[![Python](https://img.shields.io/badge/Python-3.12%2B-blue.svg)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.0%2B-ee4c2c.svg)](https://pytorch.org/)
[![Flask](https://img.shields.io/badge/Flask-3.0%2B-black.svg)](https://flask.palletsprojects.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Accuracy](https://img.shields.io/badge/Accuracy-99.82%25-brightgreen.svg)](#-model-performance)

**VoiceEmotionAI** is an advanced, end-to-end academic project for Voice Emotion Recognition (VER). It combines state-of-the-art Deep Learning, Natural Language Processing (NLP), and Pattern Recognition to classify human emotions from audio recordings with extreme precision.

---

## 🚀 Key Features

-   **Deep Learning Engine**: Advanced CNN model featuring **Self-Attention Mechanisms** and **Residual Connections**.
-   **Rich Feature Extraction**: Processes over **250+ acoustic features**, including MFCCs, Spectral Centroids, Chroma, Mel-spectrograms, and GLCM texture analysis.
-   **High-End Web Interface**: A premium, responsive dashboard with:
    -   Real-time audio processing & analysis.
    -   Interactive **Chart.js** visualizations.
    -   Arabic (RTL) and English support.
    -   Seamless Drag & Drop interface.
-   **Robust Service**: Flask-based backend with efficient file handling and graceful fallbacks.

---

## 📊 Model Performance

Our model was trained on the TESS (Toronto Emotional Speech Set) dataset, achieving industry-leading results:

| Metric | Value |
| :--- | :--- |
| **Final Test Accuracy** | **99.82%** |
| **Training Epochs** | 67 |
| **Best Validation Accuracy**| 100% |
| **Parameters** | 339,464 |

### Supported Emotions
| Emotion | Accuracy | Emoji |
| :--- | :--- | :--- |
| Happy | 100% | 😊 |
| Sad | 100% | 😢 |
| Angry | 100% | 😠 |
| Fear | 100% | 😰 |
| Disgust | 98.8% | 🤢 |
| Pleasant Surprise | 100% | 😲 |
| Neutral | 100% | 😐 |

---

## 🛠️ Installation & Setup

### Prerequisites
-   Python 3.12 or 3.13 (Recommended)
-   Pip package manager

### 1. Clone & Environment Setup
```bash
git clone https://github.com/your-username/VoiceEmotionAI.git
cd VoiceEmotionAI/flask_service
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the Service
```bash
python app.py
```
Open your browser and navigate to `http://localhost:5000`.

---

## 📂 Project Structure

```text
VoiceEmotionAI/
├── flask_service/        # Main Flask application
│   ├── static/           # UI Assets (JS, CSS, Images)
│   ├── templates/        # HTML Layouts
│   ├── uploads/          # Temporary audio storage
│   └── app.py            # Backend Server
├── models/               # Pre-trained core models
├── data/                 # Dataset processing scripts
├── notebooks/            # Research & Training Colabs
└── requirements.txt      # Global dependencies
```

---

## 🧠 Technical Stack

-   **Backend**: Flask, PyTorch, Librosa, Scikit-learn, Scipy, NumPy.
-   **Frontend**: Vanilla JavaScript (ES6+), CSS3 (Modern Flexbox/Grid), HTML5, Chart.js, FontAwesome.
-   **Research**: Jupyter Notebooks, Google Colab.

---

## 🤝 Contributing

This is an academic project. Feedback and suggestions are welcome! Feel free to open an issue or submit a pull request.

---

## 🎓 Academic Context
Developed as a comprehensive project combining:
-   **Deep Learning** (Advanced CNNs)
-   **NLP** (Acoustic Feature Semantic Analysis)
-   **Pattern Recognition** (Statistical signal analysis)

**Developed by Mohammed Fadhel Al-Hagri**
