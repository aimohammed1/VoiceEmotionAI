FROM python:3.9-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy project files
COPY . .

# Create necessary directories
RUN mkdir -p flask_service/uploads flask_service/models logs data

# Expose port
EXPOSE 5000

# Set environment variables
ENV FLASK_APP=flask_service/app.py
ENV FLASK_ENV=production

# Run the application
CMD ["python", "flask_service/app.py"]
