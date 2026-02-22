/**
 * VoiceEmotionAI - Complete JavaScript Application
 * ===============================================
 * Advanced client-side application for emotion recognition from audio files
 * Features: Drag & Drop, Real-time Analysis, Interactive Charts, Arabic RTL Support
 */

// Global Configuration and Constants
const CONFIG = {
    API: {
        PREDICT: '/api/predict',
        ANALYZE: '/api/analyze',
        HEALTH: '/api/health',
        MODEL_INFO: '/api/models/info'
    },

    EMOTIONS: {
        emojis: {
            'happy': '😊', 'sad': '😢', 'angry': '😠', 'fear': '😰',
            'disgust': '🤢', 'pleasant_surprise': '😲', 'neutral': '😐'
        },
        translations: {
            'happy': 'سعادة', 'sad': 'حزن', 'angry': 'غضب', 'fear': 'خوف',
            'disgust': 'اشمئزاز', 'pleasant_surprise': 'مفاجأة سارة', 'neutral': 'حياد'
        },
        colors: {
            'happy': '#4CAF50', 'sad': '#2196F3', 'angry': '#f44336', 'fear': '#9C27B0',
            'disgust': '#FF9800', 'pleasant_surprise': '#E91E63', 'neutral': '#607D8B'
        }

    },

    FILES: {
        ALLOWED_TYPES: ['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/flac',
            'audio/x-m4a', 'audio/ogg', 'audio/aac', 'audio/x-wav'],
        ALLOWED_EXTENSIONS: ['.wav', '.mp3', '.flac', '.m4a', '.ogg', '.aac'],
        MAX_SIZE: 16 * 1024 * 1024, // 16MB
        CHUNK_SIZE: 1024 * 1024 // 1MB chunks
    },

    UI: {
        ANIMATION_DURATION: 300,
        PROGRESS_UPDATE_INTERVAL: 100,
        ERROR_DISPLAY_DURATION: 5000,
        CHART_COLORS: [
            '#4CAF50', '#2196F3', '#f44336', '#9C27B0',
            '#FF9800', '#E91E63', '#607D8B'
        ]
    },

    MESSAGES: {
        ERRORS: {
            NO_FILE: 'يرجى اختيار ملف صوتي أولاً',
            INVALID_FORMAT: 'نوع الملف غير مدعوم. يرجى استخدام: WAV، MP3، FLAC، M4A، OGG، AAC',
            FILE_TOO_LARGE: 'حجم الملف كبير جداً. الحد الأقصى 16 ميجابايت',
            NETWORK_ERROR: 'خطأ في الاتصال. يرجى المحاولة مرة أخرى',
            SERVER_ERROR: 'خطأ في الخادم. يرجى المحاولة لاحقاً',
            ANALYSIS_FAILED: 'فشل في تحليل الملف الصوتي'
        },

        STATUS: {
            UPLOADING: 'رفع الملف...',
            EXTRACTING: 'استخراج الخصائص الصوتية...',
            ANALYZING: 'تطبيق الذكاء الاصطناعي...',
            PROCESSING: 'معالجة النتائج...',
            COMPLETING: 'إنهاء التحليل...'
        }
    }
};

// Global State Management
class AppState {
    constructor() {
        this.selectedFile = null;
        this.analysisResult = null;
        this.isProcessing = false;
        this.isModelLoaded = false;
        this.systemHealth = null;
        this.currentChart = null;
        this.progressInterval = null;
        this.retryCount = 0;
        this.maxRetries = 3;
    }

    reset() {
        this.selectedFile = null;
        this.analysisResult = null;
        this.isProcessing = false;
        this.retryCount = 0;
        this.clearProgress();
    }

    setFile(file) {
        this.selectedFile = file;
        this.retryCount = 0;
    }

    setProcessing(state) {
        this.isProcessing = state;
    }

    setResult(result) {
        this.analysisResult = result;
    }

    clearProgress() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
        }
    }

    incrementRetry() {
        this.retryCount++;
        return this.retryCount <= this.maxRetries;
    }
}

// DOM Element Manager
class ElementManager {
    constructor() {
        this.elements = this._cacheElements();
        this._validateElements();
    }

    _cacheElements() {
        const ids = [
            'dropzone', 'audioFile', 'analyzeBtn', 'progressContainer',
            'progressBar', 'statusText', 'loadingSpinner', 'resultsContainer',
            'errorMessage', 'newAnalysisBtn', 'statusBadge', 'emotionEmoji',
            'emotionName', 'confidenceScore', 'confidenceFill', 'processingTime',
            'emotionChart', 'audioDetails', 'detailsContent'
        ];

        const elements = {};
        ids.forEach(id => {
            elements[id] = document.getElementById(id);
        });

        // Special selectors
        elements.statusBadgeText = document.querySelector('#statusBadge span');

        return elements;
    }

    _validateElements() {
        const missing = [];
        Object.entries(this.elements).forEach(([key, element]) => {
            if (!element) {
                missing.push(key);
            }
        });

        if (missing.length > 0) {
            console.error('Missing DOM elements:', missing);
        }
    }

    get(elementId) {
        return this.elements[elementId];
    }

    show(elementId) {
        const element = this.elements[elementId];
        if (element) {
            element.style.display = 'block';
            element.classList.add('animate-slideInUp');
        }
    }

    hide(elementId) {
        const element = this.elements[elementId];
        if (element) {
            element.style.display = 'none';
            element.classList.remove('animate-slideInUp');
        }
    }

    toggle(elementId) {
        const element = this.elements[elementId];
        if (element) {
            if (element.style.display === 'none') {
                this.show(elementId);
            } else {
                this.hide(elementId);
            }
        }
    }
}

// File Handling System
class FileHandler {
    constructor(appState, elementManager) {
        this.appState = appState;
        this.elements = elementManager;
    }

    validateFile(file) {
        const errors = [];

        if (!file) {
            errors.push(CONFIG.MESSAGES.ERRORS.NO_FILE);
            return { isValid: false, errors };
        }

        // Check file size
        if (file.size > CONFIG.FILES.MAX_SIZE) {
            errors.push(CONFIG.MESSAGES.ERRORS.FILE_TOO_LARGE);
        }

        // Check file type and extension
        const fileExtension = this._getFileExtension(file.name);
        const isValidType = CONFIG.FILES.ALLOWED_TYPES.includes(file.type);
        const isValidExtension = CONFIG.FILES.ALLOWED_EXTENSIONS.includes(fileExtension);

        if (!isValidType && !isValidExtension) {
            errors.push(CONFIG.MESSAGES.ERRORS.INVALID_FORMAT);
        }

        return {
            isValid: errors.length === 0,
            errors,
            fileInfo: {
                name: file.name,
                size: file.size,
                type: file.type,
                extension: fileExtension
            }
        };
    }

    _getFileExtension(filename) {
        return filename.toLowerCase().substring(filename.lastIndexOf('.'));
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 بايت';
        const k = 1024;
        const sizes = ['بايت', 'كيلوبايت', 'ميجابايت', 'جيجابايت'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = e => reject(new Error('فشل في قراءة الملف'));
            reader.readAsArrayBuffer(file);
        });
    }

    generateThumbnail(file) {
        // For audio files, we'll create a visual representation
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            canvas.width = 200;
            canvas.height = 60;
            const ctx = canvas.getContext('2d');

            // Create simple waveform visualization
            ctx.fillStyle = '#667eea';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#ffffff';
            ctx.font = '12px Cairo';
            ctx.textAlign = 'center';
            ctx.fillText('🎵 ' + file.name.substring(0, 20), canvas.width / 2, canvas.height / 2);

            resolve(canvas.toDataURL());
        });
    }
}

// Network Request Manager
class NetworkManager {
    constructor(appState) {
        this.appState = appState;
        this.abortController = null;
    }

    async makeRequest(url, options = {}) {
        // Cancel any existing request
        if (this.abortController) {
            this.abortController.abort();
        }

        this.abortController = new AbortController();

        const defaultOptions = {
            signal: this.abortController.signal,
            headers: {
                'Accept': 'application/json',
            },
            ...options
        };

        try {
            const response = await fetch(url, defaultOptions);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
            }

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            }

            return await response.text();

        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('تم إلغاء الطلب');
            }

            if (!navigator.onLine) {
                throw new Error('لا يوجد اتصال بالإنترنت');
            }

            throw error;
        }
    }

    async uploadFile(file, onProgress) {
        const formData = new FormData();
        formData.append('audio_file', file);

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable && onProgress) {
                    const percentComplete = (event.loaded / event.total) * 100;
                    onProgress(percentComplete);
                }
            };

            xhr.onload = () => {
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        resolve(response);
                    } catch (error) {
                        reject(new Error('خطأ في تحليل الاستجابة'));
                    }
                } else {
                    try {
                        const errorResponse = JSON.parse(xhr.responseText);
                        reject(new Error(errorResponse.error || `خطأ HTTP ${xhr.status}`));
                    } catch {
                        reject(new Error(`خطأ HTTP ${xhr.status}: ${xhr.statusText}`));
                    }
                }
            };

            xhr.onerror = () => {
                reject(new Error(CONFIG.MESSAGES.ERRORS.NETWORK_ERROR));
            };

            xhr.ontimeout = () => {
                reject(new Error('انتهت مهلة الاتصال'));
            };

            xhr.timeout = 60000; // 60 seconds
            xhr.open('POST', CONFIG.API.PREDICT);
            xhr.send(formData);
        });
    }

    async checkHealth() {
        try {
            const health = await this.makeRequest(CONFIG.API.HEALTH);
            this.appState.systemHealth = health;
            this.appState.isModelLoaded = health.components?.model_loaded || false;
            return health;
        } catch (error) {
            console.error('Health check failed:', error);
            this.appState.isModelLoaded = false;
            return null;
        }
    }

    cancel() {
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
    }
}

// Progress Animation System
class ProgressAnimator {
    constructor(elementManager, appState) {
        this.elements = elementManager;
        this.appState = appState;
        this.stages = [
            { progress: 10, message: CONFIG.MESSAGES.STATUS.UPLOADING, duration: 1000 },
            { progress: 30, message: CONFIG.MESSAGES.STATUS.EXTRACTING, duration: 2000 },
            { progress: 60, message: CONFIG.MESSAGES.STATUS.ANALYZING, duration: 1500 },
            { progress: 85, message: CONFIG.MESSAGES.STATUS.PROCESSING, duration: 1000 },
            { progress: 95, message: CONFIG.MESSAGES.STATUS.COMPLETING, duration: 500 }
        ];
        this.currentStage = 0;
    }

    start() {
        this.currentStage = 0;
        this.elements.show('progressContainer');
        this.elements.show('loadingSpinner');
        this._updateStage();
    }

    _updateStage() {
        if (this.currentStage >= this.stages.length) {
            this.complete();
            return;
        }

        const stage = this.stages[this.currentStage];
        const progressBar = this.elements.get('progressBar');
        const statusText = this.elements.get('statusText');

        if (progressBar) {
            progressBar.style.width = stage.progress + '%';
        }

        if (statusText) {
            statusText.textContent = stage.message;
        }

        this.appState.progressInterval = setTimeout(() => {
            this.currentStage++;
            this._updateStage();
        }, stage.duration);
    }

    complete() {
        const progressBar = this.elements.get('progressBar');
        if (progressBar) {
            progressBar.style.width = '100%';
        }

        setTimeout(() => {
            this.hide();
        }, 500);
    }

    hide() {
        this.elements.hide('progressContainer');
        this.elements.hide('loadingSpinner');
        this.appState.clearProgress();
        this.currentStage = 0;
    }

    updateProgress(percent, message) {
        const progressBar = this.elements.get('progressBar');
        const statusText = this.elements.get('statusText');

        if (progressBar) {
            progressBar.style.width = Math.min(percent, 100) + '%';
        }

        if (statusText && message) {
            statusText.textContent = message;
        }
    }
}

// Chart Visualization System
class ChartManager {
    constructor(elementManager) {
        this.elements = elementManager;
        this.currentChart = null;
    }

    createEmotionChart(probabilities) {
        const ctx = this.elements.get('emotionChart');
        if (!ctx) return;

        // Destroy existing chart
        if (this.currentChart) {
            this.currentChart.destroy();
        }

        const emotions = Object.keys(probabilities);
        const values = Object.values(probabilities).map(v => (v * 100));
        const translatedEmotions = emotions.map(e => {
            const key = e.toLowerCase().replace(/ /g, '_');
            return CONFIG.EMOTIONS.translations[key] || e;
        });
        const colors = emotions.map(e => {
            const key = e.toLowerCase().replace(/ /g, '_');
            return CONFIG.EMOTIONS.colors[key] || '#666';
        });


        // Add gradients
        const gradients = colors.map((color, index) => {
            const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 400);
            gradient.addColorStop(0, color);
            gradient.addColorStop(1, this._adjustColorBrightness(color, -20));
            return gradient;
        });

        this.currentChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: translatedEmotions,
                datasets: [{
                    data: values,
                    backgroundColor: gradients,
                    borderWidth: 3,
                    borderColor: '#ffffff',
                    hoverBorderWidth: 5,
                    hoverBorderColor: '#ffffff',
                    hoverBackgroundColor: colors
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            font: {
                                family: 'Cairo',
                                size: 14
                            },
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                return ` ${context.label}: ${context.parsed.toFixed(1)}%`;
                            }
                        },
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        borderColor: '#667eea',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: true
                    }
                },
                animation: {
                    animateScale: true,
                    animateRotate: true,
                    duration: 1500,
                    easing: 'easeOutQuart'
                },
                cutout: '50%'
            }
        });

        // Add click handlers
        ctx.onclick = (event) => {
            const activePoints = this.currentChart.getElementsAtEventForMode(
                event, 'nearest', { intersect: true }, false
            );

            if (activePoints.length > 0) {
                const index = activePoints[0].index;
                const emotion = emotions[index];
                this._onEmotionClick(emotion, values[index]);
            }
        };
    }

    _adjustColorBrightness(color, amount) {
        const num = parseInt(color.replace("#", ""), 16);
        const r = Math.max(0, Math.min(255, (num >> 16) + amount));
        const g = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) + amount));
        const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
        return "#" + (g | (b << 8) | (r << 16)).toString(16).padStart(6, '0');
    }

    _onEmotionClick(emotion, confidence) {
        // Show detailed information about clicked emotion
        console.log(`Clicked emotion: ${emotion} (${confidence.toFixed(1)}%)`);

        // You could show a modal or additional information here
        this._showEmotionDetails(emotion, confidence);
    }

    _showEmotionDetails(emotion, confidence) {
        const key = emotion.toLowerCase().replace(/ /g, '_');
        const translatedEmotion = CONFIG.EMOTIONS.translations[key] || emotion;
        const emoji = CONFIG.EMOTIONS.emojis[key] || '😐';


        // Create temporary notification
        const notification = document.createElement('div');
        notification.className = 'emotion-detail-notification';
        notification.innerHTML = `
            <div class="emotion-detail-content">
                <span class="emotion-detail-emoji">${emoji}</span>
                <span class="emotion-detail-text">${translatedEmotion}: ${confidence.toFixed(1)}%</span>
            </div>
        `;

        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 15px 20px;
            border-radius: 10px;
            z-index: 1000;
            animation: slideInRight 0.3s ease-out;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        `;

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease-in';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    destroy() {
        if (this.currentChart) {
            this.currentChart.destroy();
            this.currentChart = null;
        }
    }
}

// Audio Analysis Result Handler
class ResultsManager {
    constructor(elementManager, chartManager, fileHandler) {
        this.elements = elementManager;
        this.chartManager = chartManager;
        this.fileHandler = fileHandler;
    }

    displayResults(result) {
        // Update basic emotion information
        this._updateEmotionDisplay(result);

        // Create interactive chart
        if (result.probabilities) {
            this.chartManager.createEmotionChart(result.probabilities);
        }

        // Display audio file details
        this._displayAudioDetails(result);

        // Show results container with animation
        this.elements.show('resultsContainer');

        // Scroll to results smoothly
        setTimeout(() => {
            this.elements.get('resultsContainer')?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 300);
    }

    _updateEmotionDisplay(result) {
        // Normalize emotion key for lookup (lowercase and replace spaces with underscores)
        const rawEmotion = result.emotion || 'neutral';
        const emotionKey = rawEmotion.toLowerCase().replace(/ /g, '_');

        const confidence = (result.confidence * 100);

        // Get translated values
        const emoji = CONFIG.EMOTIONS.emojis[emotionKey] || '🤔';
        const translatedEmotion = CONFIG.EMOTIONS.translations[emotionKey] || rawEmotion;


        // Update DOM elements
        const emojiElement = this.elements.get('emotionEmoji');
        const nameElement = this.elements.get('emotionName');
        const scoreElement = this.elements.get('confidenceScore');
        const fillElement = this.elements.get('confidenceFill');
        const timeElement = this.elements.get('processingTime');

        if (emojiElement) {
            emojiElement.textContent = emoji;
            emojiElement.classList.add('animate-bounce');
        }

        if (nameElement) {
            nameElement.textContent = translatedEmotion;
        }

        if (scoreElement) {
            scoreElement.textContent = `الثقة: ${confidence.toFixed(1)}%`;
        }

        if (fillElement) {
            // Animate confidence bar
            setTimeout(() => {
                fillElement.style.width = `${confidence}%`;
            }, 500);
        }

        if (timeElement && result.processing_time) {
            timeElement.textContent = `وقت المعالجة: ${result.processing_time.toFixed(2)} ثانية`;
        }

        // Add color styling based on confidence
        const confidenceColor = this._getConfidenceColor(confidence);
        if (fillElement) {
            fillElement.style.background = confidenceColor;
        }
    }

    _displayAudioDetails(result) {
        const detailsContainer = this.elements.get('detailsContent');
        if (!detailsContainer) return;

        const details = [
            { label: 'اسم الملف', value: result.filename || 'غير معروف' },
            { label: 'حجم الملف', value: this.fileHandler.formatFileSize(result.file_size || 0) },
            {
                label: 'دقة النموذج',
                value: `${((result.model_accuracy || 0.789) * 100).toFixed(1)}%`
            },
            {
                label: 'وضع التشغيل',
                value: result.demo_mode ? 'تجريبي 🧪' : 'كامل ✅'
            },
            { label: 'حالة التحليل', value: 'مكتمل بنجاح ✅' },
            {
                label: 'وقت المعالجة',
                value: result.processing_time ?
                    `${result.processing_time.toFixed(2)} ثانية` : 'غير محدد'
            }
        ];

        // Add model-specific details if available
        if (result.feature_count) {
            details.push({
                label: 'عدد الخصائص المستخرجة',
                value: result.feature_count.toLocaleString()
            });
        }

        detailsContainer.innerHTML = details.map(detail => `
            <div class="detail-item">
                <span class="detail-label">${detail.label}:</span>
                <span class="detail-value">${detail.value}</span>
            </div>
        `).join('');

        // Add hover effects
        detailsContainer.querySelectorAll('.detail-item').forEach(item => {
            item.addEventListener('mouseenter', function () {
                this.style.transform = 'translateX(-5px)';
                this.style.background = 'rgba(255, 255, 255, 0.1)';
            });

            item.addEventListener('mouseleave', function () {
                this.style.transform = 'translateX(0)';
                this.style.background = 'transparent';
            });
        });
    }

    _getConfidenceColor(confidence) {
        if (confidence >= 80) {
            return 'linear-gradient(45deg, #4CAF50, #66BB6A)'; // Green
        } else if (confidence >= 60) {
            return 'linear-gradient(45deg, #FF9800, #FFB74D)'; // Orange
        } else {
            return 'linear-gradient(45deg, #f44336, #EF5350)'; // Red
        }
    }

    hide() {
        this.elements.hide('resultsContainer');
        this.chartManager.destroy();
    }
}

// Error Handling and User Feedback
class ErrorHandler {
    constructor(elementManager) {
        this.elements = elementManager;
        this.errorQueue = [];
        this.isShowing = false;
    }

    show(message, type = 'error', duration = CONFIG.UI.ERROR_DISPLAY_DURATION) {
        this.errorQueue.push({ message, type, duration });
        if (!this.isShowing) {
            this._processQueue();
        }
    }

    _processQueue() {
        if (this.errorQueue.length === 0) {
            this.isShowing = false;
            return;
        }

        this.isShowing = true;
        const { message, type, duration } = this.errorQueue.shift();

        const errorElement = this.elements.get('errorMessage');
        if (!errorElement) return;

        // Set message and styling
        errorElement.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ${message}`;
        errorElement.className = `error-message error-${type}`;

        // Show with animation
        this.elements.show('errorMessage');

        // Auto hide after duration
        setTimeout(() => {
            this.hide();
            setTimeout(() => this._processQueue(), 300);
        }, duration);
    }

    hide() {
        const errorElement = this.elements.get('errorMessage');
        if (errorElement) {
            errorElement.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => {
                this.elements.hide('errorMessage');
                errorElement.style.animation = '';
            }, 300);
        }
    }

    clear() {
        this.errorQueue = [];
        this.hide();
    }
}

// Drag and Drop Handler
class DragDropHandler {
    constructor(elementManager, fileHandler, errorHandler) {
        this.elements = elementManager;
        this.fileHandler = fileHandler;
        this.errorHandler = errorHandler;
        this.dragCounter = 0;
        this.initialize();
    }

    initialize() {
        const dropzone = this.elements.get('dropzone');
        if (!dropzone) return;

        // Prevent default drag behaviors
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, this._preventDefaults.bind(this), false);
            document.body.addEventListener(eventName, this._preventDefaults.bind(this), false);
        });

        // Highlight drop area when item is dragged over it
        ['dragenter', 'dragover'].forEach(eventName => {
            dropzone.addEventListener(eventName, this._highlight.bind(this), false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, this._unhighlight.bind(this), false);
        });

        // Handle dropped files
        dropzone.addEventListener('drop', this._handleDrop.bind(this), false);

        // Handle dragenter/dragleave on body for better UX
        document.body.addEventListener('dragenter', this._onBodyDragEnter.bind(this), false);
        document.body.addEventListener('dragleave', this._onBodyDragLeave.bind(this), false);
    }

    _preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    _highlight() {
        const dropzone = this.elements.get('dropzone');
        if (dropzone) {
            dropzone.classList.add('dragover');
        }
    }

    _unhighlight() {
        const dropzone = this.elements.get('dropzone');
        if (dropzone) {
            dropzone.classList.remove('dragover');
        }
    }

    _handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;

        if (files.length > 0) {
            this._handleFiles(files);
        }
    }

    _onBodyDragEnter(e) {
        this.dragCounter++;
        // Add visual feedback for entire page
        document.body.classList.add('dragging-file');
    }

    _onBodyDragLeave(e) {
        this.dragCounter--;
        if (this.dragCounter === 0) {
            document.body.classList.remove('dragging-file');
        }
    }

    _handleFiles(files) {
        if (files.length > 1) {
            this.errorHandler.show('يرجى اختيار ملف واحد فقط', 'warning');
            return;
        }

        const file = files[0];
        const validation = this.fileHandler.validateFile(file);

        if (!validation.isValid) {
            this.errorHandler.show(validation.errors[0], 'error');
            return;
        }

        // Trigger file selection handler
        if (window.voiceEmotionApp) {
            window.voiceEmotionApp.handleFileSelect(file);
        }
    }
}

// Main Application Class
class VoiceEmotionApp {
    constructor() {
        this.state = new AppState();
        this.elements = new ElementManager();
        this.fileHandler = new FileHandler(this.state, this.elements);
        this.networkManager = new NetworkManager(this.state);
        this.progressAnimator = new ProgressAnimator(this.elements, this.state);
        this.chartManager = new ChartManager(this.elements);
        this.resultsManager = new ResultsManager(this.elements, this.chartManager, this.fileHandler);
        this.errorHandler = new ErrorHandler(this.elements);
        this.dragDropHandler = new DragDropHandler(this.elements, this.fileHandler, this.errorHandler);

        this.initialized = false;
    }

    async initialize() {
        console.log('🎤 VoiceEmotionAI initializing...');

        try {
            // Setup event listeners
            this._setupEventListeners();

            // Check system health
            await this._checkSystemHealth();

            // Mark as initialized
            this.initialized = true;

            console.log('✅ VoiceEmotionAI initialized successfully');

        } catch (error) {
            console.error('❌ Initialization failed:', error);
            this.errorHandler.show('فشل في تهيئة النظام. يرجى إعادة تحميل الصفحة', 'error');
        }
    }

    _setupEventListeners() {
        // Dropzone click
        const dropzone = this.elements.get('dropzone');
        const fileInput = this.elements.get('audioFile');

        if (dropzone && fileInput) {
            dropzone.addEventListener('click', () => fileInput.click());
        }

        // File input change
        if (fileInput) {
            fileInput.addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    this.handleFileSelect(e.target.files[0]);
                }
            });
        }

        // Analyze button
        const analyzeBtn = this.elements.get('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.addEventListener('click', () => this.analyzeAudio());
        }

        // New analysis button
        const newAnalysisBtn = this.elements.get('newAnalysisBtn');
        if (newAnalysisBtn) {
            newAnalysisBtn.addEventListener('click', () => this.resetInterface());
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.resetInterface();
            } else if (e.key === 'Enter' && e.ctrlKey) {
                if (this.state.selectedFile && !this.state.isProcessing) {
                    this.analyzeAudio();
                }
            }
        });

        // Window events
        window.addEventListener('beforeunload', (e) => {
            if (this.state.isProcessing) {
                e.preventDefault();
                e.returnValue = 'جاري معالجة ملف صوتي. هل أنت متأكد من الخروج؟';
            }
        });

        window.addEventListener('online', () => {
            this.errorHandler.show('تم استعادة الاتصال بالإنترنت', 'success', 2000);
        });

        window.addEventListener('offline', () => {
            this.errorHandler.show('فقدان الاتصال بالإنترنت', 'warning', 5000);
        });
    }

    async _checkSystemHealth() {
        try {
            const statusBadge = this.elements.get('statusBadge');
            const statusBadgeText = this.elements.get('statusBadgeText');

            if (statusBadgeText) {
                statusBadgeText.innerHTML = '<i class="fas fa-sync fa-spin"></i> جاري التحقق...';
            }

            const health = await this.networkManager.checkHealth();

            if (health) {
                const isModelLoaded = health.components?.model_loaded || false;

                if (statusBadge && statusBadgeText) {
                    if (isModelLoaded) {
                        statusBadge.className = 'status-badge status-live';
                        statusBadgeText.innerHTML = '<i class="fas fa-circle"></i> النظام نشط';
                    } else {
                        statusBadge.className = 'status-badge status-demo';
                        statusBadgeText.innerHTML = '<i class="fas fa-flask"></i> وضع تجريبي';
                    }
                }

                console.log('System health:', health);
            } else {
                if (statusBadge && statusBadgeText) {
                    statusBadge.className = 'status-badge status-error';
                    statusBadgeText.innerHTML = '<i class="fas fa-exclamation-circle"></i> خطأ في النظام';
                }
            }

        } catch (error) {
            console.error('Health check failed:', error);
            const statusBadge = this.elements.get('statusBadge');
            const statusBadgeText = this.elements.get('statusBadgeText');

            if (statusBadge && statusBadgeText) {
                statusBadge.className = 'status-badge status-error';
                statusBadgeText.innerHTML = '<i class="fas fa-exclamation-circle"></i> غير متصل';
            }
        }
    }

    handleFileSelect(file) {
        const validation = this.fileHandler.validateFile(file);

        if (!validation.isValid) {
            this.errorHandler.show(validation.errors[0], 'error');
            return;
        }

        // Store file in state
        this.state.setFile(file);

        // Update UI
        const analyzeBtn = this.elements.get('analyzeBtn');
        if (analyzeBtn) {
            analyzeBtn.disabled = false;

            const fileName = file.name.length > 20 ?
                file.name.substring(0, 20) + '...' : file.name;

            analyzeBtn.innerHTML = `
                <i class="fas fa-brain"></i>
                <span>تحليل: ${fileName}</span>
            `;
        }

        // Clear any previous errors
        this.errorHandler.clear();

        // Hide results if showing
        this.resultsManager.hide();

        console.log('File selected:', {
            name: file.name,
            size: this.fileHandler.formatFileSize(file.size),
            type: file.type
        });
    }

    async analyzeAudio() {
        if (!this.state.selectedFile) {
            this.errorHandler.show(CONFIG.MESSAGES.ERRORS.NO_FILE, 'warning');
            return;
        }

        if (this.state.isProcessing) {
            return; // Prevent double-click
        }

        try {
            this.state.setProcessing(true);

            // Update UI state
            const analyzeBtn = this.elements.get('analyzeBtn');
            if (analyzeBtn) {
                analyzeBtn.disabled = true;
                analyzeBtn.innerHTML = `
                    <i class="fas fa-sync fa-spin"></i>
                    <span>جاري التحليل...</span>
                `;
            }

            // Start progress animation
            this.progressAnimator.start();

            // Upload and analyze file
            const result = await this.networkManager.uploadFile(
                this.state.selectedFile,
                (progress) => {
                    this.progressAnimator.updateProgress(progress * 0.3, CONFIG.MESSAGES.STATUS.UPLOADING);
                }
            );

            // Store result
            this.state.setResult(result);

            // Complete progress
            this.progressAnimator.complete();

            // Display results
            setTimeout(() => {
                this.resultsManager.displayResults(result);
                this._logAnalysisResult(result);
            }, 500);

        } catch (error) {
            console.error('Analysis failed:', error);

            // Hide progress
            this.progressAnimator.hide();

            // Show error based on type
            let errorMessage = CONFIG.MESSAGES.ERRORS.ANALYSIS_FAILED;

            if (error.message.includes('network') || error.message.includes('fetch')) {
                errorMessage = CONFIG.MESSAGES.ERRORS.NETWORK_ERROR;
            } else if (error.message.includes('server') || error.message.includes('500')) {
                errorMessage = CONFIG.MESSAGES.ERRORS.SERVER_ERROR;
            } else if (error.message) {
                errorMessage = error.message;
            }

            this.errorHandler.show(errorMessage, 'error');

            // Try retry if possible
            if (this.state.incrementRetry()) {
                setTimeout(() => {
                    this.errorHandler.show('محاولة إعادة التحليل...', 'info', 2000);
                    this.analyzeAudio();
                }, 2000);
            }

        } finally {
            this.state.setProcessing(false);

            // Reset button state
            const analyzeBtn = this.elements.get('analyzeBtn');
            if (analyzeBtn && this.state.selectedFile) {
                analyzeBtn.disabled = false;
                const fileName = this.state.selectedFile.name.length > 20 ?
                    this.state.selectedFile.name.substring(0, 20) + '...' :
                    this.state.selectedFile.name;

                analyzeBtn.innerHTML = `
                    <i class="fas fa-brain"></i>
                    <span>تحليل: ${fileName}</span>
                `;
            }
        }
    }

    resetInterface() {
        // Cancel any ongoing requests
        this.networkManager.cancel();

        // Reset state
        this.state.reset();

        // Hide progress and results
        this.progressAnimator.hide();
        this.resultsManager.hide();
        this.errorHandler.clear();

        // Reset UI elements
        const analyzeBtn = this.elements.get('analyzeBtn');
        const fileInput = this.elements.get('audioFile');

        if (analyzeBtn) {
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = `<i class="fas fa-brain me-2"></i><span>تحليل المشاعر</span>`;
        }

        if (fileInput) {
            fileInput.value = '';
        }

        // Remove drag states
        const dropzone = this.elements.get('dropzone');
        if (dropzone) {
            dropzone.classList.remove('dragover');
        }

        document.body.classList.remove('dragging-file');

        console.log('Interface reset');
    }

    _logAnalysisResult(result) {
        console.log('🎉 Analysis completed:', {
            emotion: result.emotion,
            confidence: `${(result.confidence * 100).toFixed(1)}%`,
            processing_time: `${result.processing_time?.toFixed(2)}s`,
            demo_mode: result.demo_mode,
            probabilities: result.probabilities
        });
    }

    // Public API methods
    getCurrentResult() {
        return this.state.analysisResult;
    }

    isReady() {
        return this.initialized && !this.state.isProcessing;
    }

    getSystemStatus() {
        return {
            initialized: this.initialized,
            processing: this.state.isProcessing,
            modelLoaded: this.state.isModelLoaded,
            health: this.state.systemHealth
        };
    }
}

// Application Bootstrap and Initialization
document.addEventListener('DOMContentLoaded', function () {
    console.log('🎤 VoiceEmotionAI - Starting Application');

    // Create global app instance
    window.voiceEmotionApp = new VoiceEmotionApp();

    // Initialize the application
    window.voiceEmotionApp.initialize().then(() => {
        console.log('🚀 Application ready!');

        // Periodic health checks
        setInterval(() => {
            if (window.voiceEmotionApp.isReady()) {
                window.voiceEmotionApp._checkSystemHealth();
            }
        }, 300000); // Every 5 minutes

    }).catch(error => {
        console.error('❌ Application failed to start:', error);
    });
});

// Add additional CSS animations for notifications
const additionalStyles = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    @keyframes fadeOut {
        from { opacity: 1; }
        to { opacity: 0; }
    }
    
    .emotion-detail-notification {
        font-family: 'Cairo', sans-serif;
    }
    
    .emotion-detail-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .emotion-detail-emoji {
        font-size: 1.5em;
    }
    
    .emotion-detail-text {
        font-weight: 600;
    }
    
    .dragging-file {
        background: rgba(102, 126, 234, 0.05);
    }
    
    .dragging-file .dropzone {
        transform: scale(1.02);
        border-color: #4CAF50;
        background: rgba(76, 175, 80, 0.1);
    }
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);

// Export for module systems (if needed)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VoiceEmotionApp, CONFIG };
}