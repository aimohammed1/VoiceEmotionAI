#!/usr/bin/env python3
"""
VoiceEmotionAI - Automated Setup Script
=======================================

This script automatically sets up the VoiceEmotionAI project
"""

import os
import sys
import subprocess
import platform
from pathlib import Path

def print_banner():
    print("""
🎤 VoiceEmotionAI - Automated Setup
===================================

Setting up your academic project environment...
    """)

def check_python():
    """Check Python version"""
    version = sys.version_info
    if version.major < 3 or (version.major == 3 and version.minor < 8):
        print("❌ Python 3.8+ required. Current:", f"{version.major}.{version.minor}")
        return False
    
    print(f"✅ Python {version.major}.{version.minor}.{version.micro}")
    return True

def install_requirements():
    """Install Python requirements"""
    print("\n📦 Installing Python packages...")
    
    try:
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', '--upgrade', 'pip'])
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-r', 'requirements.txt'])
        print("✅ All packages installed successfully")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install packages: {e}")
        return False

def create_directories():
    """Create necessary directories"""
    print("\n📁 Creating project directories...")
    
    directories = [
        'flask_service/models',
        'flask_service/uploads', 
        'data',
        'logs'
    ]
    
    for directory in directories:
        Path(directory).mkdir(parents=True, exist_ok=True)
        print(f"✅ Created: {directory}")

def setup_environment():
    """Setup environment variables"""
    print("\n🔧 Setting up environment...")
    
    env_content = """# VoiceEmotionAI Environment Variables
FLASK_ENV=development
FLASK_DEBUG=True
SECRET_KEY=your-secret-key-here
MAX_CONTENT_LENGTH=16777216
"""
    
    with open('.env', 'w') as f:
        f.write(env_content)
    
    print("✅ Environment file created")

def check_optional_dependencies():
    """Check for optional system dependencies"""
    print("\n🔍 Checking optional dependencies...")
    
    # Check for ffmpeg (for audio processing)
    try:
        subprocess.run(['ffmpeg', '-version'], 
                      stdout=subprocess.DEVNULL, 
                      stderr=subprocess.DEVNULL, 
                      check=True)
        print("✅ FFmpeg found")
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("⚠️ FFmpeg not found (optional, but recommended for audio processing)")
        if platform.system() == "Darwin":  # macOS
            print("  Install with: brew install ffmpeg")
        elif platform.system() == "Linux":
            print("  Install with: sudo apt-get install ffmpeg")
        elif platform.system() == "Windows":
            print("  Download from: https://ffmpeg.org/download.html")

def test_installation():
    """Test the installation"""
    print("\n🧪 Testing installation...")
    
    try:
        import flask
        import torch
        import librosa
        import sklearn
        import numpy as np
        
        print("✅ All core packages imported successfully")
        
        # Test PyTorch
        if torch.cuda.is_available():
            print(f"✅ CUDA available: {torch.cuda.get_device_name(0)}")
        else:
            print("ℹ️ CUDA not available (CPU mode)")
            
        return True
        
    except ImportError as e:
        print(f"❌ Import error: {e}")
        return False

def print_next_steps():
    """Print instructions for next steps"""
    print("""
🎉 Setup Complete!

Next Steps:
-----------

1. Start the Flask development server:
   cd flask_service
   python app.py

2. Open your browser to:
   http://localhost:5000

3. For training (optional):
   Open notebooks/emotion_training.ipynb in Jupyter

4. For production deployment:
   See docs/deployment.md

Project Structure:
-----------------
- flask_service/     # Main web application
- notebooks/         # Jupyter training notebooks  
- docs/             # Documentation
- data/             # Training data (add your own)
- logs/             # Application logs

Need Help?
----------
- Check README.md for detailed documentation
- See docs/ folder for guides
- Review notebooks/ for training examples

🚀 Happy coding! Your academic project is ready!
    """)

def main():
    """Main setup function"""
    print_banner()
    
    # Check prerequisites
    if not check_python():
        sys.exit(1)
    
    # Setup steps
    steps = [
        create_directories,
        install_requirements, 
        setup_environment,
        check_optional_dependencies,
        test_installation
    ]
    
    for step in steps:
        if not step():
            print(f"❌ Setup failed at step: {step.__name__}")
            sys.exit(1)
    
    print_next_steps()

if __name__ == '__main__':
    main()
